"use client";

import {
  cloneElement,
  isValidElement,
  useId,
  type ReactElement,
  type ReactNode,
} from "react";

import styles from "./ui.module.css";

type TooltipProps = {
  label: string;
  children: ReactNode;
  side?: "top" | "bottom";
};

export function Tooltip({ label, children, side = "bottom" }: TooltipProps) {
  const tooltipId = useId();

  if (!isValidElement(children)) {
    return <>{children}</>;
  }

  const element = children as ReactElement<{
    "aria-describedby"?: string;
  }>;

  return (
    <span className={styles.tooltipHost}>
      {cloneElement(element, {
        "aria-describedby": tooltipId,
      })}
      <span
        className={styles.tooltip}
        data-side={side}
        id={tooltipId}
        role="tooltip"
      >
        {label}
      </span>
    </span>
  );
}
