import type { ApiError, ApiErrorCode } from "@/lib/types";
import type { z } from "zod";

import { ImportValidationError } from "./import-export";

const MAX_JSON_BODY_BYTES = 6 * 1024 * 1024;

export class ApiHttpError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;

  constructor(status: number, code: ApiErrorCode, message: string) {
    super(message);
    this.name = "ApiHttpError";
    this.status = status;
    this.code = code;
  }
}

export function errorResponse(
  status: number,
  code: ApiErrorCode,
  message: string,
): Response {
  const body: ApiError = {
    error: {
      code,
      message,
    },
  };

  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}

export function jsonResponse(
  body: unknown,
  status = 200,
  headers?: HeadersInit,
): Response {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      ...headers,
    },
  });
}

export function badRequest(message: string): never {
  throw new ApiHttpError(400, "BAD_REQUEST", message);
}

export function notFound(message = "Note not found"): never {
  throw new ApiHttpError(404, "NOT_FOUND", message);
}

export function conflict(message: string): never {
  throw new ApiHttpError(409, "CONFLICT", message);
}

export function assertNoteId(id: string): string {
  const value = id.trim();
  if (!value || value.length > 128 || /\s/.test(value)) {
    badRequest("Invalid note id");
  }

  return value;
}

export async function parseJsonBody<T extends z.ZodType>(
  request: Request,
  schema: T,
): Promise<z.infer<T>> {
  const contentLength = Number.parseInt(
    request.headers.get("content-length") ?? "",
    10,
  );
  if (Number.isFinite(contentLength) && contentLength > MAX_JSON_BODY_BYTES) {
    badRequest("Request body is too large");
  }

  let text: string;
  try {
    text = await request.text();
  } catch {
    badRequest("Unable to read request body");
  }

  if (new TextEncoder().encode(text).byteLength > MAX_JSON_BODY_BYTES) {
    badRequest("Request body is too large");
  }

  let body: unknown;
  try {
    body = JSON.parse(text) as unknown;
  } catch {
    badRequest("Request body must be valid JSON");
  }

  const result = schema.safeParse(body);
  if (!result.success) {
    badRequest(result.error.issues[0]?.message ?? "Invalid request body");
  }

  return result.data;
}

export async function readMultipartFile(
  request: Request,
  maxBytes: number,
  fileLabel = "file",
): Promise<{ filename: string; bytes: Uint8Array; contentType: string }> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("multipart/form-data")) {
    badRequest("Expected multipart/form-data");
  }

  const contentLength = Number.parseInt(
    request.headers.get("content-length") ?? "",
    10,
  );
  if (Number.isFinite(contentLength) && contentLength > maxBytes + 64 * 1024) {
    badRequest("Uploaded file is too large");
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    badRequest("Unable to read multipart form data");
  }

  const candidate = formData.get(fileLabel);
  if (!(candidate instanceof File)) {
    badRequest(`Expected a ${fileLabel} upload`);
  }
  if (candidate.size > maxBytes) {
    badRequest("Uploaded file is too large");
  }

  const buffer = Buffer.from(await candidate.arrayBuffer());
  return {
    filename: candidate.name || "import.txt",
    bytes: new Uint8Array(buffer),
    contentType: candidate.type,
  };
}

export function handleApiError(error: unknown): Response {
  if (error instanceof ApiHttpError) {
    return errorResponse(error.status, error.code, error.message);
  }
  if (error instanceof ImportValidationError) {
    return errorResponse(400, "IMPORT_FAILED", error.message);
  }

  console.error(error);
  return errorResponse(500, "INTERNAL_ERROR", "An unexpected error occurred");
}
