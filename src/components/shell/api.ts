import type {
  ApiError,
  Note,
  NoteFormat,
  NoteListResponse,
  NoteSummary,
  NoteView,
} from "@/lib/types";

type UnknownRecord = Record<string, unknown>;

export class ApiRequestError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
  }
}

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function readBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) {
    return null;
  }

  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function getApiError(body: unknown, response: Response) {
  if (isRecord(body) && isRecord(body.error)) {
    const apiError = body as ApiError;
    if (typeof apiError.error.message === "string") {
      return apiError.error.message;
    }
  }

  if (typeof body === "string" && body.trim()) {
    return body.trim();
  }

  return response.statusText || "请求未能完成";
}

async function request(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<unknown> {
  let response: Response;

  try {
    response = await fetch(input, init);
  } catch (error) {
    if ((error as Error).name === "AbortError") {
      throw error;
    }
    throw new ApiRequestError("无法连接本地服务，请检查网络后重试。", 0);
  }

  const body = await readBody(response);

  if (!response.ok) {
    throw new ApiRequestError(
      getApiError(body, response),
      response.status,
    );
  }

  return body;
}

function extractArray(body: unknown): unknown[] {
  if (Array.isArray(body)) {
    return body;
  }

  if (isRecord(body) && Array.isArray(body.notes)) {
    return body.notes;
  }

  if (isRecord(body) && Array.isArray(body.data)) {
    return body.data;
  }

  return [];
}

export async function fetchNotes(
  view: NoteView,
  query: string,
  signal?: AbortSignal,
): Promise<NoteListResponse> {
  const params = new URLSearchParams({ view });
  if (query.trim()) {
    params.set("q", query.trim());
  }

  const body = await request(`/api/notes?${params.toString()}`, {
    cache: "no-store",
    signal,
  });

  return {
    notes: extractArray(body) as NoteSummary[],
  };
}

function noteFromPayload(body: unknown): Note | null {
  if (!isRecord(body)) {
    return null;
  }

  const candidate =
    isRecord(body.note) ? body.note : isRecord(body.data) ? body.data : body;

  if (typeof candidate.id !== "string") {
    return null;
  }

  return candidate as Note;
}

export async function createNote(format: NoteFormat = "markdown"): Promise<Note> {
  const body = await request("/api/notes", {
    body: JSON.stringify({
      title: "",
      format,
    }),
    headers: {
      "Content-Type": "application/json",
    },
    method: "POST",
  });

  const note = noteFromPayload(body);
  if (!note) {
    throw new ApiRequestError("新笔记已创建，但没有返回有效数据。", 500);
  }
  return note;
}

export async function fetchNote(id: string): Promise<Note | null> {
  try {
    const body = await request(`/api/notes/${encodeURIComponent(id)}`, {
      cache: "no-store",
    });
    return noteFromPayload(body);
  } catch (error) {
    if (error instanceof ApiRequestError && error.status === 404) {
      return null;
    }
    throw error;
  }
}

export function noteFromSummary(summary: NoteSummary): Note {
  return {
    id: summary.id,
    title: summary.title,
    content: "",
    format: summary.format,
    createdAt: summary.createdAt,
    updatedAt: summary.updatedAt,
    deletedAt: summary.deletedAt,
  };
}

export async function softDeleteNote(id: string): Promise<void> {
  await request(`/api/notes/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export async function restoreNote(id: string): Promise<void> {
  await request(`/api/notes/${encodeURIComponent(id)}/restore`, {
    method: "POST",
  });
}

export async function permanentlyDeleteNote(id: string): Promise<void> {
  await request(`/api/trash/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export async function emptyTrash(): Promise<void> {
  await request("/api/trash", {
    method: "DELETE",
  });
}

export type ImportResult = {
  warnings: string[];
  importedCount?: number;
};

function readWarnings(body: unknown): string[] {
  if (!isRecord(body)) {
    return [];
  }

  const warnings = body.warnings;
  if (!Array.isArray(warnings)) {
    return [];
  }

  return warnings.filter(
    (warning): warning is string => typeof warning === "string",
  );
}

export async function importFile(
  file: File,
  backup: boolean,
): Promise<ImportResult> {
  const formData = new FormData();
  formData.append("file", file);

  const body = await request(backup ? "/api/import/backup" : "/api/import", {
    body: formData,
    method: "POST",
  });

  const importedCount =
    isRecord(body) &&
    typeof body.imported === "number" &&
    Number.isFinite(body.imported)
      ? body.imported
      : undefined;

  return {
    warnings: readWarnings(body),
    importedCount,
  };
}

function filenameFromDisposition(header: string | null): string | null {
  if (!header) {
    return null;
  }

  const encoded = header.match(/filename\*=UTF-8''([^;]+)/i);
  if (encoded?.[1]) {
    try {
      return decodeURIComponent(encoded[1]);
    } catch {
      return encoded[1];
    }
  }

  const plain = header.match(/filename="?([^";]+)"?/i);
  return plain?.[1] ?? null;
}

export async function downloadExport(
  url: string,
  fallbackFilename: string,
): Promise<void> {
  let response: Response;
  try {
    response = await fetch(url, { cache: "no-store" });
  } catch {
    throw new ApiRequestError("无法连接本地服务，请检查网络后重试。", 0);
  }

  if (!response.ok) {
    const body = await readBody(response);
    throw new ApiRequestError(
      getApiError(body, response),
      response.status,
    );
  }

  const blob = await response.blob();
  const filename =
    filenameFromDisposition(response.headers.get("Content-Disposition")) ??
    fallbackFilename;
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}
