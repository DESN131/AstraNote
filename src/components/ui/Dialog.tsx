"use client";

import {
  useEffect,
  useId,
  useRef,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

import { Button } from "./Button";
import { IconButton } from "./IconButton";
import styles from "./ui.module.css";

type DialogProps = {
  open: boolean;
  title: string;
  description?: string;
  children?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "default" | "danger" | "warning";
  busy?: boolean;
  onClose: () => void;
  onConfirm?: () => void;
};

const focusableSelector = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(",");

export function Dialog({
  open,
  title,
  description,
  children,
  confirmLabel,
  cancelLabel = "取消",
  tone = "default",
  busy = false,
  onClose,
  onConfirm,
}: DialogProps) {
  const titleId = useId();
  const descriptionId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    restoreFocusRef.current = document.activeElement as HTMLElement | null;
    const frame = window.requestAnimationFrame(() => {
      const firstTarget = panelRef.current?.querySelector<HTMLElement>(
        "[data-autofocus], button:not([disabled])",
      );
      (firstTarget ?? panelRef.current)?.focus();
    });

    return () => {
      window.cancelAnimationFrame(frame);
      restoreFocusRef.current?.focus();
    };
  }, [open]);

  useEffect(() => {
    if (!open) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        if (!busy) {
          onClose();
        }
        return;
      }

      if (event.key !== "Tab" || !panelRef.current) {
        return;
      }

      const focusable = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>(focusableSelector),
      );

      if (focusable.length === 0) {
        event.preventDefault();
        panelRef.current.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [busy, onClose, open]);

  if (!open) {
    return null;
  }

  return createPortal(
    <div
      className={styles.dialogBackdrop}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) {
          onClose();
        }
      }}
    >
      <div
        aria-describedby={description ? descriptionId : undefined}
        aria-labelledby={titleId}
        aria-modal="true"
        className={styles.dialog}
        data-tone={tone}
        ref={panelRef}
        role="dialog"
        tabIndex={-1}
      >
        <div className={styles.dialogHeader}>
          <div className={styles.dialogHeading}>
            <span aria-hidden="true" className={styles.dialogMarker} />
            <div>
              <h2 id={titleId}>{title}</h2>
              {description ? (
                <p id={descriptionId}>{description}</p>
              ) : null}
            </div>
          </div>
          <IconButton
            disabled={busy}
            icon={X}
            label="关闭对话框"
            onClick={onClose}
            size="small"
          />
        </div>

        {children ? <div className={styles.dialogBody}>{children}</div> : null}

        <div className={styles.dialogFooter}>
          <Button disabled={busy} onClick={onClose} variant="ghost">
            {cancelLabel}
          </Button>
          {onConfirm ? (
            <Button
              data-autofocus
              disabled={busy}
              onClick={onConfirm}
              variant={tone === "danger" ? "danger" : "primary"}
            >
              {busy ? "处理中…" : (confirmLabel ?? "确认")}
            </Button>
          ) : null}
        </div>
      </div>
    </div>,
    document.body,
  );
}
