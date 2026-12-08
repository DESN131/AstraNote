import {
  handleApiError,
  jsonResponse,
  readMultipartFile,
} from "@/server/api";
import {
  MAX_TEXT_IMPORT_BYTES,
  parseTextImport,
} from "@/server/import-export";
import { getNotesRepository } from "@/server/notes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const file = await readMultipartFile(request, MAX_TEXT_IMPORT_BYTES);
    const imported = parseTextImport(file.filename, file.bytes);
    const note = getNotesRepository().create(imported);

    return jsonResponse(
      {
        note,
        imported: 1,
        warnings: [],
      },
      201,
    );
  } catch (error) {
    return handleApiError(error);
  }
}
