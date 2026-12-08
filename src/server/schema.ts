import {
  blob,
  index,
  integer,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core";

import type { NoteFormat } from "@/lib/types";

export const noteFormatValues = ["plain", "markdown"] as const satisfies readonly NoteFormat[];

export const notes = sqliteTable(
  "notes",
  {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    content: text("content").notNull(),
    format: text("format", { enum: noteFormatValues }).notNull(),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
    deletedAt: integer("deleted_at"),
  },
  (table) => [
    index("notes_updated_at_idx").on(table.updatedAt),
    index("notes_deleted_at_idx").on(table.deletedAt),
  ],
);

export const noteYjsState = sqliteTable("note_yjs_state", {
  noteId: text("note_id")
    .primaryKey()
    .references(() => notes.id, { onDelete: "cascade" }),
  state: blob("state", { mode: "buffer" }).notNull(),
  updatedAt: integer("updated_at").notNull(),
});

export type NoteRow = typeof notes.$inferSelect;
export type NoteInsert = typeof notes.$inferInsert;
export type NoteYjsStateRow = typeof noteYjsState.$inferSelect;
