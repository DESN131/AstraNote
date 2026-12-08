"use client";

import { forwardRef, type ButtonHTMLAttributes } from "react";
import type { LucideIcon } from "lucide-react";

import { Tooltip } from "./Tooltip";
import styles from "./ui.module.css";

type IconButtonProps = Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "aria-label" | "children"
> & {
  label: string;
  icon: LucideIcon;
  size?: "small" | "regular";
  tooltipSide?: "top" | "bottom";
  tone?: "neutral" | "danger";
};

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(
  function IconButton(
    {
      label,
      icon: Icon,
      size = "regular",
      tooltipSide = "bottom",
      tone = "neutral",
      className,
      type = "button",
      ...props
    },
    ref,
  ) {
    return (
      <Tooltip label={label} side={tooltipSide}>
        <button
          aria-label={label}
          className={[
            styles.iconButton,
            styles[`iconButton_${size}`],
            styles[`iconButton_${tone}`],
            className,
          ]
            .filter(Boolean)
            .join(" ")}
          ref={ref}
          type={type}
          {...props}
        >
          <Icon aria-hidden="true" strokeWidth={1.8} />
        </button>
      </Tooltip>
    );
  },
);
