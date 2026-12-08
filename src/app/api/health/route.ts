import { handleApiError, jsonResponse } from "@/server/api";
import { getCollaborationStatus } from "@/server/collab-control";
import { getDatabase } from "@/server/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    getDatabase().$client.prepare("SELECT 1 AS ok").get();
    const collaboration = getCollaborationStatus();
    const ok = collaboration.state === "running";

    return jsonResponse(
      {
        ok,
        database: "up",
        collaboration: ok ? "up" : "down",
      },
      ok ? 200 : 503,
    );
  } catch (error) {
    return handleApiError(error);
  }
}
