import {
  handleApiError,
  jsonResponse,
  readMultipartFile,
} from "@/server/api";
import {
  importLibraryBackup,
  MAX_BACKUP_IMPORT_BYTES,
} from "@/server/import-export";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const file = await readMultipartFile(request, MAX_BACKUP_IMPORT_BYTES);
    const result = await importLibraryBackup(file.bytes);
    return jsonResponse(result);
  } catch (error) {
    return handleApiError(error);
  }
}
