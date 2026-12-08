"use client";

import {
  useMemo,
  useRef,
  type ChangeEvent,
} from "react";
import {
  Asterisk,
  Download,
  FileArchive,
  FileText,
  LoaderCircle,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";

import type { NoteSummary, NoteView } from "@/lib/types";

import { Button } from "../ui/Button";
import { IconButton } from "../ui/IconButton";
import { Menu } from "../ui/Menu";
import styles from "./Sidebar.module.css";

type SidebarProps = {
  view: NoteView;
  notes: NoteSummary[];
  query: string;
  selectedId: string | null;
  loading: boolean;
  creating: boolean;
  busyNoteId: string | null;
  error: string | null;
  onViewChange: (view: NoteView) => void;
  onSearchChange: (query: string) => void;
  onSelectNote: (id: string) => void;
  onNewNote: () => void;
  onRestoreNote: (id: string) => void;
  onPermanentDelete: (id: string) => void;
  onEmptyTrash: () => void;
  onImportFile: (file: File, backup: boolean) => void;
  onExportAll: () => void;
  onRetry: () => void;
  onClose: () => void;
};

const timeFormatter = new Intl.DateTimeFormat("zh-CN", {
  hour: "2-digit",
  minute: "2-digit",
});
const dateFormatter = new Intl.DateTimeFormat("zh-CN", {
  month: "numeric",
  day: "numeric",
});
const yearFormatter = new Intl.DateTimeFormat("zh-CN", {
  year: "numeric",
  month: "numeric",
  day: "numeric",
});

function formatTimestamp(timestamp: number) {
  const value = new Date(timestamp);
  const now = new Date();
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  ).getTime();
  const startOfValue = new Date(
    value.getFullYear(),
    value.getMonth(),
    value.getDate(),
  ).getTime();
  const dayDifference = Math.round(
    (startOfToday - startOfValue) / 86_400_000,
  );

  if (dayDifference === 0) {
    return timeFormatter.format(value);
  }
  if (dayDifference === 1) {
    return "昨天";
  }
  if (dayDifference > 1 && dayDifference < 7) {
    return `${dayDifference} 天前`;
  }
  if (value.getFullYear() === now.getFullYear()) {
    return dateFormatter.format(value);
  }
  return yearFormatter.format(value);
}

function noteLabel(note: NoteSummary) {
  return note.title.trim() || "无标题笔记";
}

export function Sidebar({
  view,
  notes,
  query,
  selectedId,
  loading,
  creating,
  busyNoteId,
  error,
  onViewChange,
  onSearchChange,
  onSelectNote,
  onNewNote,
  onRestoreNote,
  onPermanentDelete,
  onEmptyTrash,
  onImportFile,
  onExportAll,
  onRetry,
  onClose,
}: SidebarProps) {
  const noteInputRef = useRef<HTMLInputElement>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);
  const sortedNotes = useMemo(
    () =>
      [...notes].sort(
        (left, right) =>
          (right.deletedAt ?? right.updatedAt) -
          (left.deletedAt ?? left.updatedAt),
      ),
    [notes],
  );

  function handleImportSelection(
    event: ChangeEvent<HTMLInputElement>,
    backup: boolean,
  ) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) {
      onImportFile(file, backup);
    }
  }

  return (
    <aside className={styles.sidebar}>
      <div className={styles.brandRow}>
        <div className={styles.brand}>
          <span aria-hidden="true" className={styles.brandMark}>
            <Asterisk strokeWidth={2.2} />
          </span>
          <span>AstraNote</span>
        </div>
        <IconButton
          className={styles.mobileClose}
          icon={X}
          label="关闭笔记列表"
          onClick={onClose}
          size="small"
        />
      </div>

      <div className={styles.primaryActions}>
        <Button
          disabled={creating}
          fullWidth
          leadingIcon={
            creating ? (
              <LoaderCircle className={styles.spinner} />
            ) : (
              <Plus />
            )
          }
          onClick={onNewNote}
          variant="primary"
        >
          {creating ? "正在创建…" : "新建笔记"}
        </Button>

        <label className={styles.searchBox}>
          <Search aria-hidden="true" strokeWidth={1.8} />
          <span className="sr-only">搜索笔记</span>
          <input
            autoComplete="off"
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="搜索标题与正文"
            spellCheck={false}
            type="search"
            value={query}
          />
          {query ? (
            <button
              aria-label="清除搜索"
              className={styles.clearSearch}
              onClick={() => onSearchChange("")}
              type="button"
            >
              <X aria-hidden="true" />
            </button>
          ) : null}
        </label>
      </div>

      <div className={styles.viewBar} role="tablist" aria-label="笔记视图">
        <button
          aria-selected={view === "active"}
          className={styles.viewTab}
          data-active={view === "active" || undefined}
          onClick={() => onViewChange("active")}
          role="tab"
          type="button"
        >
          笔记
        </button>
        <button
          aria-selected={view === "trash"}
          className={styles.viewTab}
          data-active={view === "trash" || undefined}
          onClick={() => onViewChange("trash")}
          role="tab"
          type="button"
        >
          回收站
        </button>
      </div>

      <div className={styles.listMeta}>
        <span>
          {query.trim()
            ? `搜索结果 · ${sortedNotes.length}`
            : view === "active"
              ? `全部笔记 · ${sortedNotes.length}`
              : `已删除 · ${sortedNotes.length}`}
        </span>
        {view === "trash" && sortedNotes.length > 0 ? (
          <button
            className={styles.emptyTrashButton}
            onClick={onEmptyTrash}
            type="button"
          >
            清空
          </button>
        ) : null}
      </div>

      <div
        aria-busy={loading}
        aria-label={view === "active" ? "笔记列表" : "回收站列表"}
        className={styles.noteList}
        role="list"
      >
        {loading ? (
          <div className={styles.skeletonList} aria-label="正在加载笔记">
            {[0, 1, 2, 3, 4].map((item) => (
              <div className={styles.skeletonRow} key={item}>
                <span />
                <span />
                <span />
              </div>
            ))}
          </div>
        ) : null}

        {!loading && error ? (
          <div className={styles.statePanel}>
            <p>{error}</p>
            <Button onClick={onRetry} size="compact" variant="secondary">
              重新加载
            </Button>
          </div>
        ) : null}

        {!loading && !error && sortedNotes.length === 0 ? (
          <div className={styles.statePanel}>
            <span aria-hidden="true" className={styles.stateIcon}>
              {view === "active" ? <FileText /> : <Trash2 />}
            </span>
            <strong>
              {query.trim()
                ? "没有匹配的笔记"
                : view === "active"
                  ? "还没有笔记"
                  : "回收站为空"}
            </strong>
            <p>
              {query.trim()
                ? "换个关键词试试。"
                : view === "active"
                  ? "记录第一段文字，之后可以从这里继续。"
                  : "删除的笔记会暂时保留在这里。"}
            </p>
            {!query.trim() && view === "active" ? (
              <Button
                disabled={creating}
                leadingIcon={<Plus />}
                onClick={onNewNote}
                size="compact"
                variant="secondary"
              >
                创建第一篇笔记
              </Button>
            ) : null}
          </div>
        ) : null}

        {!loading && !error
          ? sortedNotes.map((note) => {
              const selected = note.id === selectedId;
              const busy = busyNoteId === note.id;
              return (
                <article
                  className={styles.noteRow}
                  data-selected={selected || undefined}
                  key={note.id}
                  role="listitem"
                >
                  <button
                    aria-current={selected ? "true" : undefined}
                    className={styles.noteSelect}
                    disabled={busy}
                    onClick={() => onSelectNote(note.id)}
                    type="button"
                  >
                    <span className={styles.noteTitleLine}>
                      <strong>{noteLabel(note)}</strong>
                      <span
                        className={styles.formatBadge}
                        title={note.format === "markdown" ? "Markdown" : "纯文本"}
                      >
                        {note.format === "markdown" ? "MD" : "TXT"}
                      </span>
                    </span>
                    <span className={styles.excerpt}>
                      {note.excerpt.trim() || "空白笔记"}
                    </span>
                    <span className={styles.noteMeta}>
                      {formatTimestamp(note.deletedAt ?? note.updatedAt)}
                    </span>
                  </button>

                  {view === "trash" ? (
                    <span className={styles.rowActions}>
                      <IconButton
                        disabled={busy}
                        icon={RotateCcw}
                        label="恢复笔记"
                        onClick={() => onRestoreNote(note.id)}
                        size="small"
                        tooltipSide="top"
                      />
                      <IconButton
                        disabled={busy}
                        icon={Trash2}
                        label="永久删除"
                        onClick={() => onPermanentDelete(note.id)}
                        size="small"
                        tone="danger"
                        tooltipSide="top"
                      />
                    </span>
                  ) : null}
                </article>
              );
            })
          : null}
      </div>

      <div className={styles.sidebarFooter}>
        <div className={styles.serviceNote}>
          <span aria-hidden="true" />
          仅存储在此设备
        </div>
        <div className={styles.footerActions}>
          <Menu
            align="start"
            actions={[
              {
                label: "导入 Markdown / 文本",
                description: "每个文件创建一篇新笔记",
                icon: Upload,
                onSelect: () => noteInputRef.current?.click(),
              },
              {
                label: "恢复完整备份",
                description: "导入 AstraNote ZIP，不覆盖现有内容",
                icon: FileArchive,
                onSelect: () => backupInputRef.current?.click(),
              },
            ]}
            icon={Upload}
            label="导入笔记"
            placement="above"
            tooltipSide="top"
          />
          <Menu
            align="start"
            actions={[
              {
                label: "导出全部备份",
                description: "下载包含全部笔记的 ZIP 文件",
                icon: Download,
                onSelect: onExportAll,
              },
            ]}
            icon={Download}
            label="导出与备份"
            placement="above"
            tooltipSide="top"
          />
          <span className={styles.footerHint}>导入 / 导出</span>
        </div>
        <input
          accept=".md,.txt,text/markdown,text/plain"
          aria-hidden="true"
          hidden
          onChange={(event) => handleImportSelection(event, false)}
          ref={noteInputRef}
          tabIndex={-1}
          type="file"
        />
        <input
          accept=".zip,application/zip"
          aria-hidden="true"
          hidden
          onChange={(event) => handleImportSelection(event, true)}
          ref={backupInputRef}
          tabIndex={-1}
          type="file"
        />
      </div>
    </aside>
  );
}
