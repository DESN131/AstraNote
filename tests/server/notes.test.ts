import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import JSZip from "jszip";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import * as Y from "yjs";

import type { AppDatabase } from "@/server/db";
import { createDatabase } from "@/server/db";
import {
  buildContentDisposition,
  createLibraryBackup,
  importLibraryBackup,
  parseTextImport,
  safeFilenameBase,
} from "@/server/import-export";
import { ensureDatabaseMigrated } from "@/server/migrate";
import {
  createNotesRepository,
  type NotesRepository,
} from "@/server/notes";
import { decodeNoteDocument } from "@/server/yjs";

describe("notes persistence", () => {
  let database: AppDatabase;
  let repository: NotesRepository;
  let temporaryDirectory: string;

  beforeEach(() => {
    temporaryDirectory = mkdtempSync(join(tmpdir(), "astranote-test-"));
    database = createDatabase(join(temporaryDirectory, "test.db"));
    ensureDatabaseMigrated(database);
    repository = createNotesRepository(database);
  });

  afterEach(() => {
    database.$client.close();
    rmSync(temporaryDirectory, { recursive: true, force: true });
  });

  it("creates, searches, trashes, restores, and cascades Yjs state", () => {
    const note = repository.create({
      title: "知识管理",
      content: "这是一个本地知识管理工具，short note.",
      format: "markdown",
    });

    expect(repository.getState(note.id)).toBeInstanceOf(Buffer);
    expect(repository.list({ query: "知识管理" }).map((item) => item.id)).toEqual([
      note.id,
    ]);
    expect(repository.list({ query: "no" }).map((item) => item.id)).toContain(
      note.id,
    );

    expect(repository.softDelete(note.id)).toBe(true);
    expect(repository.list()).toHaveLength(0);
    expect(repository.list({ view: "trash" }).map((item) => item.id)).toEqual([
      note.id,
    ]);

    expect(repository.restore(note.id)?.deletedAt).toBeNull();
    expect(repository.softDelete(note.id)).toBe(true);
    expect(repository.permanentDelete(note.id)).toBe(true);
    expect(repository.get(note.id)).toBeNull();
    expect(repository.getState(note.id)).toBeNull();

    const second = repository.create({ title: "Second trash item" });
    expect(repository.softDelete(second.id)).toBe(true);
    expect(repository.emptyTrash()).toBe(1);
    expect(repository.list({ view: "trash" })).toHaveLength(0);
  });

  it("materializes a Yjs document transactionally and never revives trash", () => {
    const note = repository.create({
      title: "Draft",
      content: "Body",
      format: "markdown",
    });
    const document = new Y.Doc();
    Y.applyUpdate(document, repository.getState(note.id)!);

    document.getText("title").insert(0, "Updated ");
    document.getText("content").insert(0, "Preview ");
    document.getMap<unknown>("meta").set("format", "plain");

    const stored = repository.storeMaterializedDocument(
      note.id,
      decodeNoteDocument(document, note.format),
    );
    expect(stored).toMatchObject({
      title: "Updated Draft",
      content: "Preview Body",
      format: "plain",
    });
    expect(stored!.updatedAt).toBeGreaterThanOrEqual(note.updatedAt);

    repository.softDelete(note.id);
    document.getText("title").insert(0, "Deleted ");
    const deletedStore = repository.storeMaterializedDocument(
      note.id,
      decodeNoteDocument(document, note.format),
    );

    expect(deletedStore).toBeNull();
    expect(repository.get(note.id)).toMatchObject({
      title: "Updated Draft",
      content: "Preview Body",
      deletedAt: expect.any(Number),
    });
  });

  it("round-trips a version 1 backup without overwriting notes", async () => {
    const active = repository.create({
      title: "Active",
      content: "Active body",
      format: "markdown",
    });
    const trashed = repository.create({
      title: "Trashed",
      content: "Trashed body",
      format: "plain",
    });
    repository.softDelete(trashed.id);

    const archive = await createLibraryBackup(repository);
    const zip = await JSZip.loadAsync(archive);
    const manifestEntry = zip.file("manifest.json");
    expect(manifestEntry).not.toBeNull();

    const manifest = JSON.parse(
      await manifestEntry!.async("string"),
    ) as { version: number; notes: unknown[] };
    expect(manifest.version).toBe(1);
    expect(manifest.notes).toHaveLength(2);

    const result = await importLibraryBackup(archive, repository);
    const imported = repository.getAll();

    expect(result).toEqual({ imported: 2, warnings: [] });
    expect(imported).toHaveLength(4);
    expect(new Set(imported.map((note) => note.id)).size).toBe(4);
    expect(imported.filter((note) => note.id !== active.id && note.id !== trashed.id))
      .toHaveLength(2);
    expect(imported.filter((note) => note.deletedAt === null)).toHaveLength(2);
    expect(imported.filter((note) => note.deletedAt !== null)).toHaveLength(2);
  });

  it("validates text imports and UTF-8 content", () => {
    expect(
      parseTextImport("测试.md", Buffer.from("# 标题\n\n内容", "utf8")),
    ).toEqual({
      title: "测试",
      content: "# 标题\n\n内容",
      format: "markdown",
    });

    expect(() =>
      parseTextImport("binary.txt", Uint8Array.from([0xff, 0x00])),
    ).toThrow("not valid UTF-8");

    expect(safeFilenameBase("CON")).toBe("CON-note");
    expect(safeFilenameBase('a/b:c*?.txt')).toBe("a-b-c--.txt");
    expect(buildContentDisposition("测试.md")).toContain(
      "filename*=UTF-8''%E6%B5%8B%E8%AF%95.md",
    );
  });
});
