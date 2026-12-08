import {
  assertNoteId,
  conflict,
  handleApiError,
  jsonResponse,
  notFound,
} from "@/server/api";
import { getNotesRepository } from "@/server/notes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function POST(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const noteId = assertNoteId(id);
    const repository = getNotesRepository();
    const existing = repository.get(noteId);
    if (!existing) {
      notFound();
    }
    if (existing.deletedAt === null) {
      return jsonResponse({ note: existing });
    }

    const note = repository.restore(noteId);
    if (!note) {
      conflict("The note could not be restored");
    }

    return jsonResponse({ note });
  } catch (error) {
    return handleApiError(error);
  }
}
