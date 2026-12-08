import { z } from "zod";

import { handleApiError, jsonResponse, parseJsonBody } from "@/server/api";
import { getNotesRepository } from "@/server/notes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const viewSchema = z.enum(["active", "trash"]);
const createNoteSchema = z.object({
  title: z.string().max(500).trim().optional(),
  content: z.string().max(5 * 1024 * 1024).optional(),
  format: z.enum(["plain", "markdown"]).optional(),
});

export async function GET(request: Request) {
  try {
    const searchParams = new URL(request.url).searchParams;
    const rawView = searchParams.get("view") ?? "active";
    const viewResult = viewSchema.safeParse(rawView);
    if (!viewResult.success) {
      return jsonResponse(
        {
          error: {
            code: "BAD_REQUEST",
            message: "view must be active or trash",
          },
        },
        400,
      );
    }

    const query = searchParams.get("q")?.slice(0, 500) ?? "";
    const repository = getNotesRepository();
    return jsonResponse({
      notes: repository.list({
        view: viewResult.data,
        query,
      }),
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const input = await parseJsonBody(request, createNoteSchema);
    const note = getNotesRepository().create(input);
    return jsonResponse({ note }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
