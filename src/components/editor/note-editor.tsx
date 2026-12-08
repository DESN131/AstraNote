"use client";

import {
  Eye,
  FileText,
  LoaderCircle,
  PencilLine,
  Type,
  UsersRound,
  Wifi,
  WifiOff,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactElement,
} from "react";

import type {
  CollabConnectionState,
  Note,
  NoteFormat,
  PresenceState,
} from "@/lib/types";
import { useCollaborativeNote } from "@/hooks/use-collaborative-note";

import { CodeMirrorEditor } from "./code-mirror-editor";
import { MarkdownPreview } from "./markdown-preview";
import styles from "./note-editor.module.css";

export type NoteEditorProps = {
  note: Note;
  readOnly?: boolean;
  onNoteChange?: (
    patch: Partial<
      Pick<Note, "title" | "content" | "format" | "updatedAt">
    >,
  ) => void;
  onConnectionStateChange?: (
    state: CollabConnectionState,
  ) => void;
  onPresenceChange?: (presence: PresenceState[]) => void;
};

type MobilePane = "editor" | "preview";

function ConnectionStatus({
  state,
  localPersistenceReady,
}: {
  state: CollabConnectionState;
  localPersistenceReady: boolean;
}) {
  if (state === "connected") {
    return (
      <span
        className={styles.connectionStatus}
        data-state="connected"
      >
        <Wifi aria-hidden="true" size={14} />
        <span className={styles.connectionFull}>已连接</span>
        <span className={styles.connectionShort}>在线</span>
      </span>
    );
  }

  if (state === "connecting") {
    return (
      <span
        className={styles.connectionStatus}
        data-state="connecting"
      >
        <LoaderCircle
          aria-hidden="true"
          className={styles.spin}
          size={14}
        />
        <span className={styles.connectionFull}>连接中</span>
        <span className={styles.connectionShort}>连接</span>
      </span>
    );
  }

  return (
    <span
      className={styles.connectionStatus}
      data-state="disconnected"
    >
      <WifiOff aria-hidden="true" size={14} />
      <span className={styles.connectionFull}>
        {localPersistenceReady
          ? "离线编辑 · 已保存本地"
          : "离线编辑"}
      </span>
      <span className={styles.connectionShort}>离线</span>
    </span>
  );
}

function DevicePresence({
  presence,
}: {
  presence: PresenceState[];
}) {
  const visibleDevices = presence.slice(0, 4);
  const deviceNames = presence.map((device) => device.deviceName).join("、");

  return (
    <span
      className={styles.presence}
      title={deviceNames || "当前设备"}
      aria-label={`${String(
        Math.max(presence.length, 1),
      )} 台在线设备${deviceNames ? `：${deviceNames}` : ""}`}
    >
      <UsersRound aria-hidden="true" size={14} />
      <span className={styles.deviceDots} aria-hidden="true">
        {visibleDevices.length > 0 ? (
          visibleDevices.map((device) => (
            <span
              key={`${String(device.clientId)}-${device.deviceId}`}
              className={styles.deviceDot}
              style={{ backgroundColor: device.color }}
              title={device.deviceName}
            />
          ))
        ) : (
          <span
            className={styles.deviceDot}
            data-empty="true"
          />
        )}
        {presence.length > visibleDevices.length ? (
          <span className={styles.moreDevices}>
            +{presence.length - visibleDevices.length}
          </span>
        ) : null}
      </span>
      <span className={styles.deviceCount}>
        {Math.max(presence.length, 1)}
      </span>
    </span>
  );
}

function FormatControl({
  format,
  disabled,
  onChange,
}: {
  format: NoteFormat;
  disabled: boolean;
  onChange: (format: NoteFormat) => void;
}) {
  return (
    <div
      className={styles.formatControl}
      role="group"
      aria-label="笔记格式"
    >
      <button
        type="button"
        className={styles.formatButton}
        aria-pressed={format === "plain"}
        disabled={disabled}
        title="纯文本格式"
        onClick={() => onChange("plain")}
      >
        <Type aria-hidden="true" size={15} />
        纯文本
      </button>
      <button
        type="button"
        className={styles.formatButton}
        aria-pressed={format === "markdown"}
        disabled={disabled}
        title="Markdown 格式"
        onClick={() => onChange("markdown")}
      >
        <FileText aria-hidden="true" size={15} />
        Markdown
      </button>
    </div>
  );
}

function CollaborativeTitle({
  title,
  readOnly,
  onTitleChange,
}: {
  title: string;
  readOnly: boolean;
  onTitleChange: (title: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const composingRef = useRef(false);

  useEffect(() => {
    const input = inputRef.current;
    if (!input || composingRef.current || input.value === title) {
      return;
    }

    const isFocused = input.ownerDocument.activeElement === input;
    const selectionStart = input.selectionStart ?? title.length;
    const selectionEnd = input.selectionEnd ?? selectionStart;

    input.value = title;

    if (isFocused) {
      const nextStart = Math.min(selectionStart, title.length);
      const nextEnd = Math.min(
        Math.max(selectionEnd, nextStart),
        title.length,
      );
      input.setSelectionRange(nextStart, nextEnd);
    }
  }, [title]);

  const commitTitle = useCallback(
    (input: HTMLInputElement) => {
      if (!readOnly && !composingRef.current) {
        onTitleChange(input.value);
      }
    },
    [onTitleChange, readOnly],
  );

  return (
    <input
      ref={inputRef}
      className={styles.titleInput}
      type="text"
      defaultValue={title}
      readOnly={readOnly}
      placeholder="无标题"
      aria-label="笔记标题"
      autoComplete="off"
      spellCheck
      onInput={(event) => commitTitle(event.currentTarget)}
      onCompositionStart={() => {
        composingRef.current = true;
      }}
      onCompositionEnd={(event) => {
        composingRef.current = false;
        commitTitle(event.currentTarget);
      }}
      onBlur={(event) => {
        if (!composingRef.current) {
          commitTitle(event.currentTarget);
        }
      }}
    />
  );
}

function NoteEditorSession({
  note,
  readOnly = false,
  onNoteChange,
  onConnectionStateChange,
  onPresenceChange,
}: NoteEditorProps) {
  const [mobilePane, setMobilePane] =
    useState<MobilePane>("editor");
  const session = useCollaborativeNote({
    note,
    onNoteChange,
    onConnectionStateChange,
    onPresenceChange,
  });

  return (
    <section
      className={styles.root}
      aria-label="笔记编辑器"
      data-readonly={readOnly ? "true" : "false"}
    >
      <header className={styles.header}>
        <CollaborativeTitle
          title={session.title}
          readOnly={readOnly || !session.ready}
          onTitleChange={session.setTitle}
        />
        <div className={styles.headerMeta}>
          <FormatControl
            format={session.format}
            disabled={readOnly || !session.ready}
            onChange={session.setFormat}
          />
          <div
            className={styles.syncStatus}
            role="status"
            aria-live="polite"
          >
            <ConnectionStatus
              state={session.connectionState}
              localPersistenceReady={session.localPersistenceReady}
            />
            <DevicePresence presence={session.presence} />
          </div>
        </div>
      </header>

      <div
        className={styles.mobileTabs}
        role="tablist"
        aria-label="编辑与预览"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mobilePane === "editor"}
          className={styles.tabButton}
          onClick={() => setMobilePane("editor")}
        >
          <PencilLine aria-hidden="true" size={16} />
          编辑
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobilePane === "preview"}
          className={styles.tabButton}
          onClick={() => setMobilePane("preview")}
        >
          <Eye aria-hidden="true" size={16} />
          预览
        </button>
      </div>

      <div
        className={styles.workspace}
        data-mobile-pane={mobilePane}
      >
        <section
          className={styles.editorPane}
          aria-label="编辑"
          role={mobilePane === "editor" ? "tabpanel" : undefined}
        >
          <div className={styles.paneLabel}>
            <PencilLine aria-hidden="true" size={14} />
            编辑
          </div>
          {session.ready && session.contentText ? (
            <CodeMirrorEditor
              contentText={session.contentText}
              awareness={session.awareness}
              format={session.format}
              readOnly={readOnly}
            />
          ) : (
            <div className={styles.loadingState}>
              <LoaderCircle
                aria-hidden="true"
                className={styles.spin}
                size={18}
              />
              正在载入本地笔记…
            </div>
          )}
        </section>

        <section
          className={styles.previewPane}
          aria-label="预览"
          role={mobilePane === "preview" ? "tabpanel" : undefined}
        >
          <div className={styles.paneLabel}>
            <Eye aria-hidden="true" size={14} />
            预览
          </div>
          <div className={styles.previewScroll}>
            {session.format === "markdown" ? (
              <MarkdownPreview
                content={session.content}
                onContentChange={session.setContent}
                readOnly={readOnly}
              />
            ) : (
              <pre className={styles.plainPreview}>
                {session.content || "暂无内容"}
              </pre>
            )}
          </div>
        </section>
      </div>
    </section>
  );
}

export function NoteEditor(props: NoteEditorProps): ReactElement {
  return <NoteEditorSession key={props.note.id} {...props} />;
}
