"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";

import styles from "./ui.module.css";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "regular" | "compact";
  leadingIcon?: ReactNode;
  fullWidth?: boolean;
};

export function Button({
  variant = "secondary",
  size = "regular",
  leadingIcon,
  fullWidth = false,
  className,
  children,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      className={[
        styles.button,
        styles[`button_${variant}`],
        styles[`button_${size}`],
        fullWidth ? styles.buttonFullWidth : "",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      type={type}
      {...props}
    >
      {leadingIcon ? (
        <span aria-hidden="true" className={styles.buttonIcon}>
          {leadingIcon}
        </span>
      ) : null}
      <span>{children}</span>
    </button>
  );
}
