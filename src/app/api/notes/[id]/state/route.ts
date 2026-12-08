import {
  assertNoteId,
  handleApiError,
  notFound,
} from "@/server/api";
import { getNotesRepository } from "@/server/notes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const noteId = assertNoteId(id);
    const repository = getNotesRepository();

    if (!repository.get(noteId)) {
      notFound();
    }

    const state = repository.getState(noteId);
    if (!state) {
      notFound("Yjs state not found");
    }

    return new Response(Uint8Array.from(state), {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
        "Content-Length": String(state.byteLength),
        "Content-Type": "application/octet-stream",
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
