import { z } from "zod";

import {
  assertNoteId,
  badRequest,
  handleApiError,
  notFound,
} from "@/server/api";
import {
  buildContentDisposition,
  createNoteExport,
} from "@/server/import-export";
import { getNotesRepository } from "@/server/notes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const formatSchema = z.enum(["md", "txt"]);

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const note = getNotesRepository().get(assertNoteId(id));
    if (!note) {
      notFound();
    }

    const rawFormat = new URL(request.url).searchParams.get("format");
    const formatResult = formatSchema.safeParse(rawFormat);
    if (rawFormat !== null && !formatResult.success) {
      badRequest("format must be md or txt");
    }

    const exported = createNoteExport(
      note,
      formatResult.success ? formatResult.data : undefined,
    );

    return new Response(Uint8Array.from(exported.body), {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
        "Content-Disposition": buildContentDisposition(exported.filename),
        "Content-Type": exported.contentType,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
