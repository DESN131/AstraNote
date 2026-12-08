import { basename, extname, posix } from "node:path";

import JSZip from "jszip";
import { z } from "zod";

import type { Note, NoteFormat } from "@/lib/types";

import {
  getNotesRepository,
  type CreateNoteInput,
  type NotesRepository,
} from "./notes";

export const BACKUP_MANIFEST_VERSION = 1;
export const MAX_TEXT_IMPORT_BYTES = 10 * 1024 * 1024;
export const MAX_BACKUP_IMPORT_BYTES = 100 * 1024 * 1024;
export const MAX_BACKUP_NOTE_BYTES = 5 * 1024 * 1024;
export const MAX_BACKUP_TOTAL_NOTE_BYTES = 50 * 1024 * 1024;
export const MAX_BACKUP_NOTES = 5_000;

const manifestNoteSchema = z.object({
  id: z.string().max(128).optional(),
  title: z.string().max(10_000),
  format: z.enum(["plain", "markdown"]),
  createdAt: z.number().int().nonnegative(),
  updatedAt: z.number().int().nonnegative(),
  deletedAt: z.number().int().nonnegative().nullable().optional(),
  file: z.string().min(1).max(255),
});

const backupManifestSchema = z.object({
  app: z.literal("AstraNote"),
  version: z.literal(BACKUP_MANIFEST_VERSION),
  exportedAt: z.string().optional(),
  notes: z.array(manifestNoteSchema).max(MAX_BACKUP_NOTES),
});

type BackupManifest = z.infer<typeof backupManifestSchema>;

export type TextFileImport = {
  title: string;
  content: string;
  format: NoteFormat;
};

export type BackupImportResult = {
  imported: number;
  warnings: string[];
};

export class ImportValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ImportValidationError";
  }
}

function truncateCodePoints(value: string, maxLength: number): string {
  const values = Array.from(value);
  return values.length > maxLength
    ? values.slice(0, maxLength).join("")
    : value;
}

export function safeFilenameBase(
  value: string,
  fallback = "astranote-note",
): string {
  let safe = value
    .normalize("NFC")
    .replace(/[\u0000-\u001F\u007F<>:"/\\|?*]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[. ]+$/g, "");

  safe = truncateCodePoints(safe, 80).trim().replace(/[. ]+$/g, "");
  if (!safe) {
    safe = fallback;
  }

  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(safe)) {
    safe = `${safe}-note`;
  }

  return safe;
}

export function buildContentDisposition(filename: string): string {
  const fallback = filename
    .replace(/[^\x20-\x7E]/g, "_")
    .replace(/["\\]/g, "_")
    .slice(0, 150);
  const encoded = encodeURIComponent(filename).replace(
    /['()*]/g,
    (character) =>
      `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  );

  return `attachment; filename="${fallback || "astranote-export"}"; filename*=UTF-8''${encoded}`;
}

function decodeUtf8(data: Uint8Array): string {
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(data);
  } catch {
    throw new ImportValidationError("The file is not valid UTF-8 text");
  }

  if (text.includes("\u0000")) {
    throw new ImportValidationError("Binary files are not supported");
  }

  return text.replace(/^\uFEFF/, "");
}

function formatFromFilename(filename: string): NoteFormat {
  const extension = extname(filename).toLowerCase();
  if (extension === ".md" || extension === ".markdown") {
    return "markdown";
  }
  if (extension === ".txt") {
    return "plain";
  }

  throw new ImportValidationError("Only .md, .markdown, and .txt files are supported");
}

export function parseTextImport(
  filename: string,
  bytes: Uint8Array,
): TextFileImport {
  if (bytes.byteLength > MAX_TEXT_IMPORT_BYTES) {
    throw new ImportValidationError("The text file is too large");
  }

  const format = formatFromFilename(filename);
  const basenameTitle = basename(filename, extname(filename)).normalize("NFC");
  const title = basenameTitle.trim() || "Imported note";

  return {
    title,
    content: decodeUtf8(bytes),
    format,
  };
}

export function noteExportFilename(note: Note, extension: "md" | "txt"): string {
  const fallback = `note-${note.id.slice(0, 8)}`;
  return `${safeFilenameBase(note.title || fallback)}.${extension}`;
}

export function createNoteExport(
  note: Note,
  requestedFormat?: "md" | "txt",
): { filename: string; contentType: string; body: Uint8Array } {
  const noteExtension = note.format === "markdown" ? "md" : "txt";
  if (requestedFormat && requestedFormat !== noteExtension) {
    throw new ImportValidationError(
      `This note must be exported as .${noteExtension}`,
    );
  }

  return {
    filename: noteExportFilename(note, noteExtension),
    contentType:
      noteExtension === "md"
        ? "text/markdown; charset=utf-8"
        : "text/plain; charset=utf-8",
    body: new Uint8Array(Buffer.from(note.content, "utf8")),
  };
}

function archiveNotePath(note: Note, index: number): string {
  const extension = note.format === "markdown" ? "md" : "txt";
  const title = safeFilenameBase(
    note.title,
    `note-${note.id.slice(0, 8)}`,
  );
  return `notes/${String(index + 1).padStart(4, "0")}-${title}.${extension}`;
}

export async function createLibraryBackup(
  repository: NotesRepository = getNotesRepository(),
): Promise<Buffer> {
  const zip = new JSZip();
  const notes = repository.getAll();
  const manifest: BackupManifest = {
    app: "AstraNote",
    version: BACKUP_MANIFEST_VERSION,
    exportedAt: new Date().toISOString(),
    notes: notes.map((note, index) => {
      const file = archiveNotePath(note, index);
      zip.file(file, note.content, { binary: false });
      return {
        id: note.id,
        title: note.title,
        format: note.format,
        createdAt: note.createdAt,
        updatedAt: note.updatedAt,
        deletedAt: note.deletedAt,
        file,
      };
    }),
  };

  zip.file("manifest.json", `${JSON.stringify(manifest, null, 2)}\n`, {
    binary: false,
  });

  return zip.generateAsync({
    type: "nodebuffer",
    compression: "DEFLATE",
    compressionOptions: { level: 6 },
  });
}

function isSafeArchivePath(path: string): boolean {
  if (
    !path ||
    path.startsWith("/") ||
    path.includes("\\") ||
    path.includes("\u0000") ||
    path !== posix.normalize(path)
  ) {
    return false;
  }

  return path !== ".." && !path.startsWith("../");
}

export async function importLibraryBackup(
  bytes: Uint8Array,
  repository: NotesRepository = getNotesRepository(),
): Promise<BackupImportResult> {
  if (bytes.byteLength > MAX_BACKUP_IMPORT_BYTES) {
    throw new ImportValidationError("The backup archive is too large");
  }

  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(bytes, {
      checkCRC32: true,
      createFolders: false,
    });
  } catch {
    throw new ImportValidationError("The backup archive is not a valid ZIP file");
  }

  const manifestEntry = zip.file("manifest.json");
  if (!manifestEntry) {
    throw new ImportValidationError("The backup is missing manifest.json");
  }

  const manifestBytes = await manifestEntry.async("uint8array");
  let manifestJson: unknown;
  try {
    manifestJson = JSON.parse(decodeUtf8(manifestBytes)) as unknown;
  } catch (error) {
    if (error instanceof ImportValidationError) {
      throw error;
    }
    throw new ImportValidationError("The backup manifest is not valid JSON");
  }

  const parsedManifest = backupManifestSchema.safeParse(manifestJson);
  if (!parsedManifest.success) {
    throw new ImportValidationError(
      `The backup manifest is invalid: ${parsedManifest.error.issues[0]?.message ?? "unknown error"}`,
    );
  }

  const manifest = parsedManifest.data;
  const seenPaths = new Set<string>();
  const imports: CreateNoteInput[] = [];
  let totalBytes = 0;

  for (const entry of manifest.notes) {
    if (!isSafeArchivePath(entry.file)) {
      throw new ImportValidationError(
        `The backup contains an unsafe archive path: ${entry.file}`,
      );
    }
    if (seenPaths.has(entry.file)) {
      throw new ImportValidationError(
        `The backup references the same file more than once: ${entry.file}`,
      );
    }
    seenPaths.add(entry.file);

    const file = zip.file(entry.file);
    if (!file || file.dir) {
      throw new ImportValidationError(
        `The backup is missing note file: ${entry.file}`,
      );
    }

    const fileBytes = await file.async("uint8array");
    if (fileBytes.byteLength > MAX_BACKUP_NOTE_BYTES) {
      throw new ImportValidationError(`Note file is too large: ${entry.file}`);
    }

    totalBytes += fileBytes.byteLength;
    if (totalBytes > MAX_BACKUP_TOTAL_NOTE_BYTES) {
      throw new ImportValidationError("The backup expands beyond the size limit");
    }

    imports.push({
      title: entry.title,
      content: decodeUtf8(fileBytes),
      format: entry.format,
      createdAt: entry.createdAt,
      updatedAt: entry.updatedAt,
      deletedAt: entry.deletedAt ?? null,
    });
  }

  const imported = repository.createMany(imports);
  return {
    imported: imported.length,
    warnings: [],
  };
}
