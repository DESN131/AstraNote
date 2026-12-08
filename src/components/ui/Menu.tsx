"use client";

import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import type { LucideIcon } from "lucide-react";

import { IconButton } from "./IconButton";
import styles from "./ui.module.css";

export type MenuAction = {
  label: string;
  icon: LucideIcon;
  description?: string;
  danger?: boolean;
  disabled?: boolean;
  onSelect: () => void;
};

type MenuProps = {
  label: string;
  icon: LucideIcon;
  actions: MenuAction[];
  tooltipSide?: "top" | "bottom";
  align?: "start" | "end";
  placement?: "above" | "below";
};

export function Menu({
  label,
  icon,
  actions,
  tooltipSide = "bottom",
  align = "end",
  placement = "below",
}: MenuProps) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const actionsRef = useRef(actions);

  useEffect(() => {
    actionsRef.current = actions;
  }, [actions]);

  useEffect(() => {
    if (!open) {
      return;
    }

    const frame = window.requestAnimationFrame(() => {
      const firstEnabledIndex = actionsRef.current.findIndex(
        (action) => !action.disabled,
      );
      if (firstEnabledIndex >= 0) {
        setActiveIndex(firstEnabledIndex);
        const firstItem =
          containerRef.current?.querySelector<HTMLButtonElement>(
            `[data-action-index="${firstEnabledIndex}"]`,
          );
        firstItem?.focus();
      }
    });

    function handlePointerDown(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
        setActiveIndex(-1);
      }
    }

    function handleKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        setActiveIndex(-1);
        triggerRef.current?.focus();
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  function focusItem(index: number) {
    const items = Array.from(
      containerRef.current?.querySelectorAll<HTMLButtonElement>(
        '[role="menuitem"]:not([disabled])',
      ) ?? [],
    );
    const nextIndex = (index + items.length) % items.length;
    setActiveIndex(nextIndex);
    items[nextIndex]?.focus();
  }

  function handleMenuKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const enabledActions = actions
      .map((action, index) => ({ action, index }))
      .filter(({ action }) => !action.disabled);

    if (event.key === "ArrowDown") {
      event.preventDefault();
      const current = enabledActions.findIndex(
        ({ index }) => index === activeIndex,
      );
      const next = enabledActions[(current + 1) % enabledActions.length];
      if (next) {
        focusItem(next.index);
      }
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      const current = enabledActions.findIndex(
        ({ index }) => index === activeIndex,
      );
      const next =
        enabledActions[
          (current - 1 + enabledActions.length) % enabledActions.length
        ];
      if (next) {
        focusItem(next.index);
      }
    } else if (event.key === "Home") {
      event.preventDefault();
      if (enabledActions[0]) {
        focusItem(enabledActions[0].index);
      }
    } else if (event.key === "End") {
      event.preventDefault();
      if (enabledActions.at(-1)) {
        focusItem(enabledActions.at(-1)!.index);
      }
    }
  }

  return (
    <div className={styles.menuHost} ref={containerRef}>
      <IconButton
        aria-expanded={open}
        aria-haspopup="menu"
        icon={icon}
        label={label}
        onClick={() => {
          setOpen((current) => !current);
          setActiveIndex(-1);
        }}
        ref={triggerRef}
        tooltipSide={tooltipSide}
      />
      {open ? (
        <div
          className={styles.menu}
          data-align={align}
          data-placement={placement}
          onKeyDown={handleMenuKeyDown}
          role="menu"
        >
          {actions.map((action, index) => {
            const ActionIcon = action.icon;
            return (
              <button
                className={styles.menuItem}
                data-action-index={index}
                data-danger={action.danger || undefined}
                disabled={action.disabled}
                key={action.label}
                onClick={() => {
                  setOpen(false);
                  setActiveIndex(-1);
                  action.onSelect();
                }}
                onFocus={() => setActiveIndex(index)}
                role="menuitem"
                tabIndex={activeIndex === index ? 0 : -1}
                type="button"
              >
                <ActionIcon aria-hidden="true" strokeWidth={1.8} />
                <span>
                  <strong>{action.label}</strong>
                  {action.description ? (
                    <small>{action.description}</small>
                  ) : null}
                </span>
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
