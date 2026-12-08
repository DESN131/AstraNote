"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  CircleAlert,
  FileText,
  LoaderCircle,
  Plus,
  RotateCcw,
} from "lucide-react";

import NoteEditor from "@/components/editor/NoteEditor";
import type {
  CollabConnectionState,
  Note,
  NoteSummary,
  NoteView,
  PresenceState,
} from "@/lib/types";

import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import {
  ApiRequestError,
  createNote,
  downloadExport,
  emptyTrash,
  fetchNote,
  fetchNotes,
  importFile,
  noteFromSummary,
  permanentlyDeleteNote,
  restoreNote,
  softDeleteNote,
} from "./api";
import { MainToolbar } from "./MainToolbar";
import { Sidebar } from "./Sidebar";
import styles from "./AstraNoteShell.module.css";

type Theme = "dark" | "light";

type PendingDialog =
  | {
      kind: "delete";
      noteId: string;
      title: string;
    }
  | {
      kind: "permanent-delete";
      noteId: string;
      title: string;
    }
  | {
      kind: "empty-trash";
    }
  | {
      kind: "import";
      file: File;
      backup: boolean;
    }
  | {
      kind: "message";
      title: string;
      message: string;
      tone?: "default" | "danger" | "warning";
    };

const selectedNoteStorageKey = "astranote-selected-note";
const themeStorageKey = "astranote-theme";

function errorMessage(error: unknown) {
  if (error instanceof ApiRequestError) {
    return error.message;
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return "发生未知错误，请稍后重试。";
}

function makeExcerpt(content: string) {
  return content.replace(/\s+/g, " ").trim().slice(0, 140);
}

function summaryFromNote(note: Note): NoteSummary {
  const { content, ...metadata } = note;
  return {
    ...metadata,
    excerpt: makeExcerpt(content),
  };
}

function displayTitle(note: Pick<Note, "title">) {
  return note.title.trim() || "无标题笔记";
}

function safeFilename(title: string, extension: string) {
  const base =
    title
      .trim()
      .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "-")
      .replace(/\s+/g, " ")
      .slice(0, 80) || "无标题笔记";
  return `${base}.${extension}`;
}

function validImportFile(file: File, backup: boolean) {
  const extension = file.name.split(".").pop()?.toLowerCase();
  return backup
    ? extension === "zip"
    : extension === "md" || extension === "txt";
}

export function AstraNoteShell() {
  const [theme, setTheme] = useState<Theme>("dark");
  const [view, setView] = useState<NoteView>("active");
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [notes, setNotes] = useState<NoteSummary[]>([]);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedNote, setSelectedNote] = useState<Note | null>(null);
  const [noteLoading, setNoteLoading] = useState(false);
  const [editorError, setEditorError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [busyNoteId, setBusyNoteId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [connectionState, setConnectionState] =
    useState<CollabConnectionState>("connecting");
  const [remoteDeleted, setRemoteDeleted] = useState(false);
  const [presence, setPresence] = useState<PresenceState[]>([]);
  const [pendingDialog, setPendingDialog] =
    useState<PendingDialog | null>(null);
  const [dialogBusy, setDialogBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [refreshVersion, setRefreshVersion] = useState(0);

  const notesRef = useRef<NoteSummary[]>([]);
  const selectedIdRef = useRef<string | null>(null);
  const selectedNoteRef = useRef<Note | null>(null);
  const noteRequestRef = useRef(0);
  const autoSelectionDoneRef = useRef(false);

  useEffect(() => {
    const storedTheme = document.documentElement.dataset.theme;
    if (storedTheme === "light" || storedTheme === "dark") {
      setTheme(storedTheme);
    }
  }, []);

  useEffect(() => {
    notesRef.current = notes;
  }, [notes]);

  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);

  useEffect(() => {
    selectedNoteRef.current = selectedNote;
  }, [selectedNote]);

  useEffect(() => {
    if (!selectedId) {
      return;
    }
    try {
      localStorage.setItem(selectedNoteStorageKey, selectedId);
    } catch {
      // Local storage can be unavailable in hardened browser contexts.
    }
  }, [selectedId]);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setDebouncedQuery(query);
    }, 220);
    return () => window.clearTimeout(timeout);
  }, [query]);

  useEffect(() => {
    if (!notice) {
      return;
    }
    const timeout = window.setTimeout(() => setNotice(null), 4200);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  useEffect(() => {
    if (
      connectionState !== "disconnected" ||
      !selectedId ||
      view === "trash" ||
      remoteDeleted
    ) {
      return;
    }

    let active = true;
    const timeout = window.setTimeout(() => {
      void fetchNote(selectedId)
        .then((note) => {
          if (!active) {
            return;
          }

          if (!note) {
            setRemoteDeleted(true);
            setEditorError("这篇笔记已在其他设备上永久删除。");
            return;
          }

          if (note.deletedAt !== null) {
            setRemoteDeleted(true);
            setSelectedNote(note);
            setNotice("这篇笔记已在其他设备移到回收站，当前为只读。");
          }
        })
        .catch(() => {
          // A network outage must leave the local offline editor available.
        });
    }, 250);

    return () => {
      active = false;
      window.clearTimeout(timeout);
    };
  }, [connectionState, remoteDeleted, selectedId, view]);

  useEffect(() => {
    const controller = new AbortController();
    setListLoading(true);
    setListError(null);

    fetchNotes(view, debouncedQuery, controller.signal)
      .then(({ notes: nextNotes }) => {
        setNotes(nextNotes);
      })
      .catch((error: unknown) => {
        if ((error as Error).name !== "AbortError") {
          setListError(errorMessage(error));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setListLoading(false);
        }
      });

    return () => controller.abort();
  }, [debouncedQuery, refreshVersion, view]);

  useEffect(() => {
    function refreshOnFocus() {
      setRefreshVersion((current) => current + 1);
    }

    window.addEventListener("focus", refreshOnFocus);
    return () => window.removeEventListener("focus", refreshOnFocus);
  }, []);

  useEffect(() => {
    if (!drawerOpen) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setDrawerOpen(false);
      }
    }

    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [drawerOpen]);

  const loadNoteById = useCallback(async (id: string) => {
    const requestId = ++noteRequestRef.current;
    const summary = notesRef.current.find((note) => note.id === id);
    setSelectedId(id);
    const fallbackNote = summary ? noteFromSummary(summary) : null;
    selectedNoteRef.current = fallbackNote;
    setSelectedNote(fallbackNote);
    setNoteLoading(true);
    setEditorError(null);
    setRemoteDeleted(false);
    setConnectionState("connecting");
    setPresence([]);

    try {
      const note = await fetchNote(id);
      if (requestId !== noteRequestRef.current) {
        return;
      }
      if (note) {
        selectedNoteRef.current = note;
        setSelectedNote(note);
      } else if (!summary) {
        setEditorError("笔记不存在，可能已在其他设备上被删除。");
      }
    } catch (error) {
      if (requestId !== noteRequestRef.current) {
        return;
      }
      if (!summary) {
        setEditorError(errorMessage(error));
      }
    } finally {
      if (requestId === noteRequestRef.current) {
        setNoteLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (listLoading || listError || view !== "active") {
      return;
    }
    if (
      selectedIdRef.current &&
      notes.some((note) => note.id === selectedIdRef.current)
    ) {
      return;
    }
    if (autoSelectionDoneRef.current) {
      if (!debouncedQuery && notes[0]) {
        void loadNoteById(notes[0].id);
      }
      return;
    }

    let desiredId: string | null = null;
    try {
      const storedId = localStorage.getItem(selectedNoteStorageKey);
      if (storedId && notes.some((note) => note.id === storedId)) {
        desiredId = storedId;
      }
    } catch {
      // Ignore unavailable local storage.
    }

    desiredId ??= notes[0]?.id ?? null;
    autoSelectionDoneRef.current = true;
    if (desiredId) {
      void loadNoteById(desiredId);
    }
  }, [
    debouncedQuery,
    listError,
    listLoading,
    loadNoteById,
    notes,
    view,
  ]);

  function handleViewChange(nextView: NoteView) {
    if (nextView === view) {
      return;
    }
    autoSelectionDoneRef.current = false;
    noteRequestRef.current += 1;
    setListLoading(true);
    setView(nextView);
    setSelectedId(null);
    selectedNoteRef.current = null;
    setSelectedNote(null);
    setNoteLoading(false);
    setEditorError(null);
    setRemoteDeleted(false);
    setConnectionState("connecting");
    setPresence([]);
    setDrawerOpen(false);
  }

  function handleSelectNote(id: string) {
    setDrawerOpen(false);
    if (id === selectedId && selectedNote) {
      return;
    }
    void loadNoteById(id);
  }

  async function handleNewNote() {
    setCreating(true);
    setEditorError(null);
    try {
      const note = await createNote("markdown");
      autoSelectionDoneRef.current = true;
      setView("active");
      setQuery("");
      setDebouncedQuery("");
      setSelectedId(note.id);
      selectedNoteRef.current = note;
      setSelectedNote(note);
      setNotes((currentNotes) => {
        const visibleNotes = view === "active" ? currentNotes : [];
        return [
          summaryFromNote(note),
          ...visibleNotes.filter((item) => item.id !== note.id),
        ];
      });
      setDrawerOpen(false);
      setRemoteDeleted(false);
      setConnectionState("connecting");
      setPresence([]);
      window.requestAnimationFrame(() => {
        document
          .querySelector<HTMLInputElement | HTMLTextAreaElement>(
            '[data-note-title], [aria-label="笔记标题"]',
          )
          ?.focus();
      });
    } catch (error) {
      setPendingDialog({
        kind: "message",
        title: "无法新建笔记",
        message: errorMessage(error),
        tone: "danger",
      });
    } finally {
      setCreating(false);
    }
  }

  function handleNoteChange(
    patch: Partial<
      Pick<Note, "title" | "content" | "format" | "updatedAt">
    >,
  ) {
    const current = selectedNoteRef.current;
    if (!current) {
      return;
    }

    const nextNote: Note = {
      ...current,
      ...patch,
    };
    selectedNoteRef.current = nextNote;
    setSelectedNote(nextNote);
    setNotes((current) => {
      const summary = summaryFromNote(nextNote);
      const existingIndex = current.findIndex(
        (note) => note.id === nextNote.id,
      );
      if (existingIndex === -1) {
        return [summary, ...current];
      }
      const next = [...current];
      next[existingIndex] = summary;
      return next;
    });
  }

  function handleConnectionStateChange(
    nextState: CollabConnectionState,
  ) {
    setConnectionState(nextState);
    if (nextState !== "connected") {
      setPresence([]);
    }
  }

  function handlePresenceChange(nextPresence: PresenceState[]) {
    setPresence(nextPresence);
  }

  function toggleTheme() {
    const nextTheme: Theme = theme === "dark" ? "light" : "dark";
    setTheme(nextTheme);
    document.documentElement.dataset.theme = nextTheme;
    document.documentElement.style.colorScheme = nextTheme;
    try {
      localStorage.setItem(themeStorageKey, nextTheme);
    } catch {
      // Local storage can be unavailable in hardened browser contexts.
    }
  }

  function requestDelete(id: string, title: string) {
    setPendingDialog({
      kind: "delete",
      noteId: id,
      title,
    });
  }

  function requestPermanentDelete(id: string, title: string) {
    setPendingDialog({
      kind: "permanent-delete",
      noteId: id,
      title,
    });
  }

  async function handleRestore(id: string) {
    setBusyNoteId(id);
    try {
      await restoreNote(id);
      setNotes((current) => current.filter((note) => note.id !== id));
      if (selectedIdRef.current === id) {
        setSelectedId(null);
        selectedNoteRef.current = null;
        setSelectedNote(null);
      }
      autoSelectionDoneRef.current = false;
      setNotice("笔记已恢复。");
      setRefreshVersion((current) => current + 1);
    } catch (error) {
      setPendingDialog({
        kind: "message",
        title: "无法恢复笔记",
        message: errorMessage(error),
        tone: "danger",
      });
    } finally {
      setBusyNoteId(null);
    }
  }

  function handleImportFile(file: File, backup: boolean) {
    if (!validImportFile(file, backup)) {
      setPendingDialog({
        kind: "message",
        title: "无法导入此文件",
        message: backup
          ? "完整备份必须是 AstraNote 导出的 .zip 文件。"
          : "请选择 .md 或 .txt 文件。",
        tone: "warning",
      });
      return;
    }

    setPendingDialog({
      kind: "import",
      file,
      backup,
    });
  }

  async function handleConfirmDialog() {
    if (!pendingDialog) {
      return;
    }

    if (pendingDialog.kind === "message") {
      setPendingDialog(null);
      return;
    }

    setDialogBusy(true);
    try {
      if (pendingDialog.kind === "delete") {
        setListLoading(true);
        await softDeleteNote(pendingDialog.noteId);
        setNotes((current) =>
          current.filter((note) => note.id !== pendingDialog.noteId),
        );
        if (selectedIdRef.current === pendingDialog.noteId) {
          noteRequestRef.current += 1;
          setSelectedId(null);
          selectedNoteRef.current = null;
          setSelectedNote(null);
        }
        autoSelectionDoneRef.current = false;
        setNotice("笔记已移到回收站。");
        setRefreshVersion((current) => current + 1);
      } else if (pendingDialog.kind === "permanent-delete") {
        await permanentlyDeleteNote(pendingDialog.noteId);
        setNotes((current) =>
          current.filter((note) => note.id !== pendingDialog.noteId),
        );
        if (selectedIdRef.current === pendingDialog.noteId) {
          noteRequestRef.current += 1;
          setSelectedId(null);
          selectedNoteRef.current = null;
          setSelectedNote(null);
        }
        setNotice("笔记已永久删除。");
        setRefreshVersion((current) => current + 1);
      } else if (pendingDialog.kind === "empty-trash") {
        await emptyTrash();
        setNotes([]);
        setSelectedId(null);
        selectedNoteRef.current = null;
        setSelectedNote(null);
        setNotice("回收站已清空。");
        setRefreshVersion((current) => current + 1);
      } else if (pendingDialog.kind === "import") {
        const result = await importFile(
          pendingDialog.file,
          pendingDialog.backup,
        );
        setView("active");
        setQuery("");
        setDebouncedQuery("");
        setListLoading(true);
        setSelectedId(null);
        selectedNoteRef.current = null;
        setSelectedNote(null);
        setNotes([]);
        autoSelectionDoneRef.current = false;
        setRefreshVersion((current) => current + 1);

        if (result.warnings.length > 0) {
          setPendingDialog({
            kind: "message",
            title: "导入完成，但有需要留意的问题",
            message: result.warnings.join("\n"),
            tone: "warning",
          });
          return;
        }
        setNotice(
          result.importedCount
            ? `已导入 ${result.importedCount} 篇笔记。`
            : "导入完成。",
        );
      }

      setPendingDialog(null);
    } catch (error) {
      setPendingDialog({
        kind: "message",
        title:
          pendingDialog.kind === "import"
            ? "导入失败"
            : pendingDialog.kind === "empty-trash"
              ? "无法清空回收站"
              : "操作失败",
        message: errorMessage(error),
        tone: "danger",
      });
    } finally {
      setDialogBusy(false);
    }
  }

  async function handleExportNote(format: "md" | "txt") {
    if (!selectedNote) {
      return;
    }
    try {
      await downloadExport(
        `/api/notes/${encodeURIComponent(selectedNote.id)}/export?format=${format}`,
        safeFilename(selectedNote.title, format),
      );
    } catch (error) {
      setPendingDialog({
        kind: "message",
        title: "导出失败",
        message: errorMessage(error),
        tone: "danger",
      });
    }
  }

  async function handleExportAll() {
    try {
      await downloadExport("/api/export", "astranote-backup.zip");
    } catch (error) {
      setPendingDialog({
        kind: "message",
        title: "备份导出失败",
        message: errorMessage(error),
        tone: "danger",
      });
    }
  }

  const currentTitle = selectedNote ? displayTitle(selectedNote) : undefined;
  const dialogOpen = pendingDialog !== null;
  const dialogTone =
    pendingDialog?.kind === "message"
      ? pendingDialog.tone ?? "default"
      : pendingDialog?.kind === "delete" ||
          pendingDialog?.kind === "permanent-delete" ||
          pendingDialog?.kind === "empty-trash"
        ? "danger"
        : pendingDialog?.kind === "import"
          ? "warning"
          : "default";

  let dialogTitle = "";
  let dialogDescription: string | undefined;
  let dialogConfirmLabel: string | undefined;
  let dialogCancelLabel: string | undefined;
  let dialogContent: ReactNode = null;

  if (pendingDialog?.kind === "delete") {
    dialogTitle = "移到回收站？";
    dialogDescription = "笔记会保留在回收站，之后可以恢复。";
    dialogConfirmLabel = "移到回收站";
    dialogContent = (
      <div className={styles.dialogSubject}>{pendingDialog.title}</div>
    );
  } else if (pendingDialog?.kind === "permanent-delete") {
    dialogTitle = "永久删除这篇笔记？";
    dialogDescription = "笔记正文、标题和同步记录都会被删除，无法撤销。";
    dialogConfirmLabel = "永久删除";
    dialogContent = (
      <div className={styles.dialogSubject}>{pendingDialog.title}</div>
    );
  } else if (pendingDialog?.kind === "empty-trash") {
    dialogTitle = "清空回收站？";
    dialogDescription = `回收站中的 ${notes.length} 篇笔记将被永久删除，无法撤销。`;
    dialogConfirmLabel = "清空回收站";
  } else if (pendingDialog?.kind === "import") {
    dialogTitle = pendingDialog.backup ? "恢复完整备份？" : "导入笔记？";
    dialogDescription = pendingDialog.backup
      ? "备份中的笔记会作为新笔记导入，不会覆盖现有笔记。"
      : "文件会作为一篇新笔记导入，原始文件不会被修改。";
    dialogConfirmLabel = "开始导入";
    dialogContent = (
      <div className={styles.importSummary}>
        <span>{pendingDialog.backup ? "ZIP 备份" : "笔记文件"}</span>
        <strong>{pendingDialog.file.name}</strong>
        <small>
          {new Intl.NumberFormat("zh-CN", {
            maximumFractionDigits: 1,
            style: "unit",
            unit: "kilobyte",
          }).format(pendingDialog.file.size / 1024)}
        </small>
      </div>
    );
  } else if (pendingDialog?.kind === "message") {
    dialogTitle = pendingDialog.title;
    dialogDescription = pendingDialog.message;
    dialogCancelLabel = "关闭";
  }

  return (
    <main className={styles.shell}>
      <button
        aria-label="关闭笔记列表"
        className={styles.drawerBackdrop}
        data-open={drawerOpen || undefined}
        onClick={() => setDrawerOpen(false)}
        tabIndex={drawerOpen ? 0 : -1}
        type="button"
      />

      <div className={styles.sidebarPane} data-open={drawerOpen || undefined}>
        <Sidebar
          busyNoteId={busyNoteId}
          creating={creating}
          error={listError}
          loading={listLoading}
          notes={notes}
          onClose={() => setDrawerOpen(false)}
          onEmptyTrash={() =>
            setPendingDialog({ kind: "empty-trash" })
          }
          onExportAll={handleExportAll}
          onImportFile={handleImportFile}
          onNewNote={() => void handleNewNote()}
          onPermanentDelete={(id) => {
            const note = notes.find((item) => item.id === id);
            requestPermanentDelete(id, note ? displayTitle(note) : "无标题笔记");
          }}
          onRestoreNote={(id) => void handleRestore(id)}
          onRetry={() => setRefreshVersion((current) => current + 1)}
          onSearchChange={setQuery}
          onSelectNote={handleSelectNote}
          onViewChange={handleViewChange}
          query={query}
          selectedId={selectedId}
          view={view}
        />
      </div>

      <section className={styles.mainPane}>
        <MainToolbar
          connectionState={connectionState}
          format={selectedNote?.format}
          hasSelectedNote={Boolean(selectedNote)}
          noteBusy={busyNoteId === selectedNote?.id}
          onDeleteNote={() => {
            if (selectedNote) {
              requestDelete(selectedNote.id, displayTitle(selectedNote));
            }
          }}
          onExportNote={(format) => void handleExportNote(format)}
          onOpenSidebar={() => setDrawerOpen(true)}
          onPermanentDeleteNote={() => {
            if (selectedNote) {
              requestPermanentDelete(
                selectedNote.id,
                displayTitle(selectedNote),
              );
            }
          }}
          onRestoreNote={() => {
            if (selectedNote) {
              void handleRestore(selectedNote.id);
            }
          }}
          onToggleTheme={toggleTheme}
          presence={presence}
          theme={theme}
          title={currentTitle}
          view={view}
        />

        <div className={styles.workspace}>
          {remoteDeleted && selectedNote ? (
            <div className={styles.remoteDeletedBanner} role="status">
              <CircleAlert aria-hidden="true" />
              <span>此笔记已在其他设备移到回收站，当前内容为只读。</span>
              <button
                onClick={() => handleViewChange("trash")}
                type="button"
              >
                打开回收站
              </button>
            </div>
          ) : null}

          {noteLoading ? (
            <div className={styles.editorLoading} aria-label="正在加载笔记">
              <span />
              <span />
              <span />
              <span />
            </div>
          ) : null}

          {!noteLoading && editorError ? (
            <div className={styles.editorState}>
              <span aria-hidden="true" className={styles.editorStateIcon}>
                <CircleAlert />
              </span>
              <h1>无法打开这篇笔记</h1>
              <p>{editorError}</p>
              <Button
                leadingIcon={<RotateCcw />}
                onClick={() => {
                  setRefreshVersion((current) => current + 1);
                  if (selectedId) {
                    void loadNoteById(selectedId);
                  }
                }}
                variant="secondary"
              >
                重新加载
              </Button>
            </div>
          ) : null}

          {!noteLoading && !editorError && !selectedNote ? (
            <div className={styles.emptyState}>
              <span aria-hidden="true" className={styles.emptyMark}>
                <FileText />
              </span>
              <span className={styles.emptyEyebrow}>
                {view === "trash" ? "回收站" : "本地笔记空间"}
              </span>
              <h1>
                {view === "trash" ? "选择一篇已删除的笔记" : "开始写下一条想法"}
              </h1>
              <p>
                {view === "trash"
                  ? "可从左侧恢复笔记，或将其永久删除。"
                  : "笔记会在当前设备保存，并在其他已连接设备间实时同步。"}
              </p>
              {view === "active" && notes.length === 0 && !listLoading ? (
                <Button
                  disabled={creating}
                  leadingIcon={
                    creating ? (
                      <LoaderCircle className={styles.spin} />
                    ) : (
                      <Plus />
                    )
                  }
                  onClick={() => void handleNewNote()}
                  variant="primary"
                >
                  新建笔记
                </Button>
              ) : null}
            </div>
          ) : null}

          {!noteLoading && !editorError && selectedNote ? (
            <div className={styles.editorSurface}>
              <NoteEditor
                key={selectedNote.id}
                note={selectedNote}
                onConnectionStateChange={handleConnectionStateChange}
                onNoteChange={handleNoteChange}
                onPresenceChange={handlePresenceChange}
                readOnly={view === "trash" || remoteDeleted}
              />
            </div>
          ) : null}
        </div>
      </section>

      {notice ? (
        <div aria-live="polite" className={styles.notice} role="status">
          <span aria-hidden="true" />
          {notice}
        </div>
      ) : null}

      <Dialog
        busy={dialogBusy}
        cancelLabel={dialogCancelLabel}
        confirmLabel={dialogConfirmLabel}
        description={dialogDescription}
        onClose={() => {
          if (!dialogBusy) {
            setPendingDialog(null);
          }
        }}
        onConfirm={
          pendingDialog?.kind === "message" ? undefined : handleConfirmDialog
        }
        open={dialogOpen}
        title={dialogTitle}
        tone={dialogTone}
      >
        {dialogContent}
      </Dialog>
    </main>
  );
}
