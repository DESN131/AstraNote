import * as Y from "yjs";

import type { NoteFormat } from "@/lib/types";

export const YJS_TITLE_KEY = "title";
export const YJS_CONTENT_KEY = "content";
export const YJS_META_KEY = "meta";
export const YJS_FORMAT_KEY = "format";

export type DecodedNoteDocument = {
  title: string;
  content: string;
  format: NoteFormat;
  state: Buffer;
};

export type NoteTextSnapshot = {
  title: string;
  content: string;
  format: NoteFormat;
};

export function parseNoteFormat(
  value: unknown,
  fallback: NoteFormat = "markdown",
): NoteFormat {
  return value === "plain" || value === "markdown" ? value : fallback;
}

export function hydrateNoteDocument(
  document: Y.Doc,
  note: NoteTextSnapshot,
): void {
  const title = document.getText(YJS_TITLE_KEY);
  const content = document.getText(YJS_CONTENT_KEY);
  const meta = document.getMap<unknown>(YJS_META_KEY);

  if (title.length === 0 && note.title) {
    title.insert(0, note.title);
  }
  if (content.length === 0 && note.content) {
    content.insert(0, note.content);
  }
  if (meta.get(YJS_FORMAT_KEY) === undefined) {
    meta.set(YJS_FORMAT_KEY, note.format);
  }
}

export function decodeNoteDocument(
  document: Y.Doc,
  fallbackFormat: NoteFormat = "markdown",
): DecodedNoteDocument {
  const meta = document.getMap<unknown>(YJS_META_KEY);

  return {
    title: document.getText(YJS_TITLE_KEY).toString(),
    content: document.getText(YJS_CONTENT_KEY).toString(),
    format: parseNoteFormat(meta.get(YJS_FORMAT_KEY), fallbackFormat),
    state: Buffer.from(Y.encodeStateAsUpdate(document)),
  };
}

export function createInitialNoteState(note: NoteTextSnapshot): Buffer {
  const document = new Y.Doc();
  document.transact(() => {
    hydrateNoteDocument(document, note);
  });
  return Buffer.from(Y.encodeStateAsUpdate(document));
}
