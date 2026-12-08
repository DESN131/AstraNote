import { handleApiError, jsonResponse } from "@/server/api";
import { getNotesRepository } from "@/server/notes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE() {
  try {
    const deleted = getNotesRepository().emptyTrash();
    return jsonResponse({ ok: true, deleted });
  } catch (error) {
    return handleApiError(error);
  }
}
