import {
  assertNoteId,
  handleApiError,
  jsonResponse,
  notFound,
} from "@/server/api";
import { closeCollaborationNoteConnections } from "@/server/collab-control";
import { getNotesRepository } from "@/server/notes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const note = getNotesRepository().get(assertNoteId(id));
    if (!note) {
      notFound();
    }

    return jsonResponse({ note });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const noteId = assertNoteId(id);
    const repository = getNotesRepository();
    const note = repository.get(noteId);
    if (!note) {
      notFound();
    }

    if (note.deletedAt === null) {
      repository.softDelete(noteId);
      closeCollaborationNoteConnections(noteId);
    }

    return jsonResponse({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
