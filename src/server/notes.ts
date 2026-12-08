import {
  and,
  desc,
  eq,
  isNotNull,
  isNull,
  sql,
} from "drizzle-orm";
import { randomUUID } from "node:crypto";

import type {
  Note,
  NoteFormat,
  NoteSummary,
  NoteView,
} from "@/lib/types";

import { getDatabase, type AppDatabase } from "./db";
import {
  noteYjsState,
  notes,
  type NoteRow,
} from "./schema";
import {
  createInitialNoteState,
  type DecodedNoteDocument,
} from "./yjs";

export type CreateNoteInput = {
  title?: string;
  content?: string;
  format?: NoteFormat;
  createdAt?: number;
  updatedAt?: number;
  deletedAt?: number | null;
};

export type ListNotesOptions = {
  view?: NoteView;
  query?: string;
};

type SearchRow = {
  id: string;
  title: string;
  content: string;
  format: NoteFormat;
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
};

export type NotesRepository = ReturnType<typeof createNotesRepository>;

function normalizeTitle(title: string | undefined): string {
  return (title ?? "").trim();
}

function truncateCodePoints(value: string, maxLength: number): string {
  const codePoints = Array.from(value);
  if (codePoints.length <= maxLength) {
    return value;
  }

  return `${codePoints.slice(0, maxLength).join("")}...`;
}

export function createExcerpt(content: string, maxLength = 180): string {
  const normalized = content
    .replace(/\uFEFF/g, "")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n+/g, " ")
    .trim();

  return truncateCodePoints(normalized, maxLength);
}

function toNote(row: NoteRow): Note {
  return {
    id: row.id,
    title: row.title,
    content: row.content,
    format: row.format,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    deletedAt: row.deletedAt,
  };
}

function toSummary(row: NoteRow): NoteSummary {
  const note = toNote(row);
  return {
    id: note.id,
    title: note.title,
    format: note.format,
    createdAt: note.createdAt,
    updatedAt: note.updatedAt,
    deletedAt: note.deletedAt,
    excerpt: createExcerpt(note.content),
  };
}

function quoteFtsPhrase(query: string): string {
  return `"${query.replaceAll('"', '""')}"`;
}

function escapeLikePattern(query: string): string {
  return query.replace(/[\\%_]/g, (character) => `\\${character}`);
}

function searchRows(
  database: AppDatabase,
  view: NoteView,
  query: string,
): NoteRow[] {
  const viewClause =
    view === "active"
      ? sql`n.deleted_at IS NULL`
      : sql`n.deleted_at IS NOT NULL`;
  const orderClause =
    view === "active"
      ? sql`n.updated_at DESC`
      : sql`n.deleted_at DESC, n.updated_at DESC`;
  const selectColumns = sql`
    n.id AS id,
    n.title AS title,
    n.content AS content,
    n.format AS format,
    n.created_at AS createdAt,
    n.updated_at AS updatedAt,
    n.deleted_at AS deletedAt
  `;

  if (Array.from(query).length >= 3) {
    return database.all<SearchRow>(sql`
      SELECT ${selectColumns}
      FROM notes n
      INNER JOIN notes_fts ON notes_fts.rowid = n.rowid
      WHERE notes_fts MATCH ${quoteFtsPhrase(query)}
        AND ${viewClause}
      ORDER BY ${orderClause}
    `);
  }

  const likePattern = `%${escapeLikePattern(query)}%`;
  return database.all<SearchRow>(sql`
    SELECT ${selectColumns}
    FROM notes n
    WHERE ${viewClause}
      AND (
        n.title LIKE ${likePattern} ESCAPE ${"\\"}
        OR n.content LIKE ${likePattern} ESCAPE ${"\\"}
      )
    ORDER BY ${orderClause}
  `);
}

export function createNotesRepository(database: AppDatabase) {
  const repository = {
    list(options: ListNotesOptions = {}): NoteSummary[] {
      const view = options.view ?? "active";
      const query = options.query?.trim() ?? "";

      if (query) {
        return searchRows(database, view, query).map(toSummary);
      }

      const viewCondition =
        view === "active" ? isNull(notes.deletedAt) : isNotNull(notes.deletedAt);
      const orderBy =
        view === "active"
          ? [desc(notes.updatedAt)]
          : [desc(notes.deletedAt), desc(notes.updatedAt)];

      return database
        .select()
        .from(notes)
        .where(viewCondition)
        .orderBy(...orderBy)
        .all()
        .map(toSummary);
    },

    get(id: string): Note | null {
      const row = database
        .select()
        .from(notes)
        .where(eq(notes.id, id))
        .get();

      return row ? toNote(row) : null;
    },

    getActive(id: string): Note | null {
      const row = database
        .select()
        .from(notes)
        .where(and(eq(notes.id, id), isNull(notes.deletedAt)))
        .get();

      return row ? toNote(row) : null;
    },

    getAll(): Note[] {
      return database
        .select()
        .from(notes)
        .orderBy(desc(notes.updatedAt))
        .all()
        .map(toNote);
    },

    getState(id: string): Buffer | null {
      const row = database
        .select({ state: noteYjsState.state })
        .from(noteYjsState)
        .where(eq(noteYjsState.noteId, id))
        .get();

      return row?.state ?? null;
    },

    create(input: CreateNoteInput = {}): Note {
      return repository.createMany([input])[0];
    },

    createMany(inputs: CreateNoteInput[]): Note[] {
      if (inputs.length === 0) {
        return [];
      }

      return database.transaction((transaction) =>
        inputs.map((input) => {
          const now = Date.now();
          const format = input.format ?? "markdown";
          const title = normalizeTitle(input.title);
          const content = input.content ?? "";
          const createdAt = input.createdAt ?? now;
          const updatedAt = input.updatedAt ?? createdAt;
          const deletedAt = input.deletedAt ?? null;
          const id = randomUUID();
          const state = createInitialNoteState({ title, content, format });

          transaction
            .insert(notes)
            .values({
              id,
              title,
              content,
              format,
              createdAt,
              updatedAt,
              deletedAt,
            })
            .run();
          transaction
            .insert(noteYjsState)
            .values({
              noteId: id,
              state,
              updatedAt,
            })
            .run();

          return {
            id,
            title,
            content,
            format,
            createdAt,
            updatedAt,
            deletedAt,
          } satisfies Note;
        }),
      );
    },

    storeMaterializedDocument(
      id: string,
      document: DecodedNoteDocument,
    ): Note | null {
      const now = Date.now();

      return database.transaction((transaction) => {
        const updateResult = transaction
          .update(notes)
          .set({
            title: document.title,
            content: document.content,
            format: document.format,
            updatedAt: now,
          })
          .where(and(eq(notes.id, id), isNull(notes.deletedAt)))
          .run();

        if (updateResult.changes === 0) {
          return null;
        }

        transaction
          .insert(noteYjsState)
          .values({
            noteId: id,
            state: document.state,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: noteYjsState.noteId,
            set: {
              state: document.state,
              updatedAt: now,
            },
          })
          .run();

        const row = transaction
          .select()
          .from(notes)
          .where(eq(notes.id, id))
          .get();

        return row ? toNote(row) : null;
      });
    },

    softDelete(id: string): boolean {
      const now = Date.now();
      const result = database
        .update(notes)
        .set({ deletedAt: now, updatedAt: now })
        .where(and(eq(notes.id, id), isNull(notes.deletedAt)))
        .run();

      return result.changes > 0;
    },

    restore(id: string): Note | null {
      const now = Date.now();
      const result = database
        .update(notes)
        .set({ deletedAt: null, updatedAt: now })
        .where(and(eq(notes.id, id), isNotNull(notes.deletedAt)))
        .run();

      if (result.changes === 0) {
        return null;
      }

      return repository.get(id);
    },

    permanentDelete(id: string): boolean {
      const result = database
        .delete(notes)
        .where(and(eq(notes.id, id), isNotNull(notes.deletedAt)))
        .run();

      return result.changes > 0;
    },

    emptyTrash(): number {
      const result = database
        .delete(notes)
        .where(isNotNull(notes.deletedAt))
        .run();

      return result.changes;
    },
  };

  return repository;
}

let defaultRepository: NotesRepository | null = null;

export function getNotesRepository(): NotesRepository {
  defaultRepository ??= createNotesRepository(getDatabase());
  return defaultRepository;
}
