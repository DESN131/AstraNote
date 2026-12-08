import { handleApiError } from "@/server/api";
import {
  buildContentDisposition,
  createLibraryBackup,
} from "@/server/import-export";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const archive = await createLibraryBackup();
    const date = new Date().toISOString().slice(0, 10);
    const filename = `astranote-backup-${date}.zip`;

    return new Response(Uint8Array.from(archive), {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
        "Content-Disposition": buildContentDisposition(filename),
        "Content-Type": "application/zip",
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
