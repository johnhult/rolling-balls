import type React from "react";
import type { ElementType, HTMLAttributes } from "react";
import clsx from "clsx";
import styles from "./typography.module.scss";
import { COLORS } from "../types/colors";
import type { ColorName } from "../types/colors";

function isColorName(value: string): value is ColorName {
  return value in COLORS;
}

export type TypographyVariant =
  | "display"
  | "display-sm"
  | "label"
  | "label-sm"
  | "body"
  | "body-sm"
  | "caption"
  | "error";

/** Default HTML element for each variant. Override with the `as` prop. */
const DEFAULT_TAG: Record<TypographyVariant, ElementType> = {
  display: "h1",
  "display-sm": "h2",
  label: "span",
  "label-sm": "span",
  body: "p",
  "body-sm": "p",
  caption: "span",
  error: "span",
};

interface TypographyProps extends HTMLAttributes<HTMLElement> {
  variant?: TypographyVariant;
  shadow?: boolean;
  mb?: string | number;
  color?: ColorName | string;
  /** Override the rendered HTML element. */
  as?: ElementType;
}

export function Typography({
  variant = "body",
  shadow = false,
  as,
  className,
  children,
  mb = 0,
  color = "white",
  ...rest
}: TypographyProps) {
  const Tag = (as ?? DEFAULT_TAG[variant]) as React.ElementType<
    React.HTMLAttributes<HTMLElement>
  >;

  const colorClass = isColorName(color)
    ? styles[`ty-color-${color}`]
    : undefined;
  const colorStyle = isColorName(color) ? undefined : color;

  return (
    <Tag
      className={clsx(
        styles.typography,
        styles[`ty-${variant}`],
        colorClass,
        { [styles["ty-shadow"]]: shadow },
        className,
      )}
      style={{ marginBottom: mb, color: colorStyle, ...rest.style }}
      {...rest}
    >
      {children}
    </Tag>
  );
}
