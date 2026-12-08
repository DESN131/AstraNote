"use client";

import {
  CloudOff,
  Download,
  FileText,
  LoaderCircle,
  Menu as MenuIcon,
  Moon,
  MoreHorizontal,
  RotateCcw,
  Sun,
  Trash2,
  Wifi,
} from "lucide-react";

import type {
  CollabConnectionState,
  NoteFormat,
  NoteView,
  PresenceState,
} from "@/lib/types";

import { IconButton } from "../ui/IconButton";
import { Menu } from "../ui/Menu";
import { Tooltip } from "../ui/Tooltip";
import styles from "./MainToolbar.module.css";

type MainToolbarProps = {
  title?: string;
  format?: NoteFormat;
  view: NoteView;
  theme: "dark" | "light";
  connectionState: CollabConnectionState;
  presence: PresenceState[];
  hasSelectedNote: boolean;
  noteBusy: boolean;
  onOpenSidebar: () => void;
  onToggleTheme: () => void;
  onExportNote: (format: "md" | "txt") => void;
  onDeleteNote: () => void;
  onRestoreNote: () => void;
  onPermanentDeleteNote: () => void;
};

const connectionCopy: Record<
  CollabConnectionState,
  { label: string; shortLabel: string }
> = {
  connecting: { label: "正在连接同步服务", shortLabel: "连接中" },
  connected: { label: "已实时同步", shortLabel: "已同步" },
  disconnected: { label: "离线编辑，重连后自动同步", shortLabel: "离线" },
};

const idleConnectionCopy = {
  label: "等待打开笔记",
  shortLabel: "待命",
};

function ConnectionIcon({
  state,
}: {
  state: CollabConnectionState | "idle";
}) {
  if (state === "idle") {
    return <FileText strokeWidth={1.8} />;
  }
  if (state === "connecting") {
    return <LoaderCircle className={styles.spin} />;
  }
  if (state === "disconnected") {
    return <CloudOff />;
  }
  return <Wifi />;
}

export function MainToolbar({
  title,
  format,
  view,
  theme,
  connectionState,
  presence,
  hasSelectedNote,
  noteBusy,
  onOpenSidebar,
  onToggleTheme,
  onExportNote,
  onDeleteNote,
  onRestoreNote,
  onPermanentDeleteNote,
}: MainToolbarProps) {
  const displayConnectionState = hasSelectedNote ? connectionState : "idle";
  const connection =
    displayConnectionState === "idle"
      ? idleConnectionCopy
      : connectionCopy[connectionState];
  const effectivePresence =
    presence.length > 0
      ? presence
      : hasSelectedNote && connectionState === "connected"
        ? [
            {
              clientId: 0,
              color: "var(--accent)",
              deviceId: "local",
              deviceName: "当前设备",
            },
          ]
        : [];
  const visibleDevices = effectivePresence.slice(0, 3);
  const hiddenDeviceCount = Math.max(
    0,
    effectivePresence.length - visibleDevices.length,
  );

  const menuActions =
    view === "trash"
      ? [
          {
            label: "恢复笔记",
            description: "将这篇笔记移回笔记列表",
            disabled: !hasSelectedNote || noteBusy,
            icon: RotateCcw,
            onSelect: onRestoreNote,
          },
          {
            danger: true,
            label: "永久删除",
            description: "此操作无法撤销",
            disabled: !hasSelectedNote || noteBusy,
            icon: Trash2,
            onSelect: onPermanentDeleteNote,
          },
        ]
      : [
          {
            label:
              format === "plain" ? "导出纯文本" : "导出 Markdown",
            description:
              format === "plain"
                ? "下载为 .txt 文件"
                : "保留 Markdown 源文本",
            disabled: !hasSelectedNote || noteBusy,
            icon: Download,
            onSelect: () =>
              onExportNote(format === "plain" ? "txt" : "md"),
          },
          {
            danger: true,
            label: "移到回收站",
            description: "可稍后恢复",
            disabled: !hasSelectedNote || noteBusy,
            icon: Trash2,
            onSelect: onDeleteNote,
          },
        ];

  return (
    <header className={styles.toolbar}>
      <div className={styles.left}>
        <IconButton
          className={styles.sidebarToggle}
          icon={MenuIcon}
          label="打开笔记列表"
          onClick={onOpenSidebar}
        />
        <span aria-hidden="true" className={styles.titleIcon}>
          <FileText strokeWidth={1.8} />
        </span>
        <div className={styles.titleContext}>
          <span className={styles.eyebrow}>
            {view === "trash" ? "回收站" : "笔记"}
            {format && hasSelectedNote ? (
              <span className={styles.formatLabel}>
                {format === "markdown" ? "Markdown" : "纯文本"}
              </span>
            ) : null}
          </span>
          <span className={styles.title}>
            {hasSelectedNote ? title?.trim() || "无标题笔记" : "未选择笔记"}
          </span>
        </div>
      </div>

      <div className={styles.right}>
        <div className={styles.devices}>
          <span className={styles.deviceDots}>
            {visibleDevices.map((device) => (
              <Tooltip
                key={`${device.clientId}-${device.deviceId}`}
                label={`${device.deviceName} · ${
                  connectionState === "connected" ? "在线" : "离线"
                }`}
                side="bottom"
              >
                <span
                  aria-label={`${device.deviceName}，${
                    connectionState === "connected" ? "在线" : "离线"
                  }`}
                  className={styles.deviceDot}
                  style={{ backgroundColor: device.color }}
                  tabIndex={0}
                />
              </Tooltip>
            ))}
            {hiddenDeviceCount > 0 ? (
              <span className={styles.moreDevices}>+{hiddenDeviceCount}</span>
            ) : null}
          </span>
          <span className={styles.deviceCount}>
            {effectivePresence.length} 台设备
          </span>
        </div>

        <Tooltip
          label={connection.label}
          side="bottom"
        >
          <span
            aria-live="polite"
            className={styles.connection}
            data-state={displayConnectionState}
          >
            <ConnectionIcon state={displayConnectionState} />
            <span className={styles.connectionFull}>
              {connection.label}
            </span>
            <span className={styles.connectionShort}>
              {connection.shortLabel}
            </span>
          </span>
        </Tooltip>

        <span className={styles.divider} />

        <IconButton
          icon={theme === "dark" ? Sun : Moon}
          label={theme === "dark" ? "切换到亮色主题" : "切换到暗色主题"}
          onClick={onToggleTheme}
        />

        <Menu
          actions={menuActions}
          icon={MoreHorizontal}
          label={view === "trash" ? "回收站操作" : "笔记操作"}
        />
      </div>
    </header>
  );
}
