import { ButtonShape } from "../gfx/buttonShape";
import { resolveGameColors, resolveFlatColor } from "../gfx/buttonPresets";
import type { ButtonVariant, ButtonColorName } from "../gfx/buttonPresets";
import clsx from "clsx";
import styles from "./button.module.scss";
import { Typography } from "./typography";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  /** Visual style. Defaults to "game" (shaped SVG button). */
  variant?: ButtonVariant;
  /** Named color preset (e.g. "blue", "darkWine") or raw CSS color string. */
  color?: ButtonColorName | string;
  onClick?: () => void;
  disabled?: boolean;
}

export function Button({
  label,
  variant = "game",
  color,
  onClick,
  disabled = false,
  ...rest
}: ButtonProps) {
  const handleClick = disabled ? undefined : onClick;

  if (variant === "filled" || variant === "outline") {
    const flatColor = resolveFlatColor(color);
    const mod = variant === "filled" ? styles.filled : styles.outline;
    return (
      <button
        className={clsx(styles.btn, mod, disabled && styles.disabled)}
        style={{ ["--btn-color" as string]: flatColor, ...rest.style }}
        onClick={handleClick}
        disabled={disabled}
        aria-label={label}
      >
        <Typography className={clsx(styles.label, "ty-body-sm")}>
          {label}
        </Typography>
      </button>
    );
  }

  const { baseColor, highlightColor } = resolveGameColors(color);

  return (
    <button
      className={clsx(styles.btn, styles.game, disabled && styles.disabled)}
      onClick={handleClick}
      disabled={disabled}
      aria-label={label}
      {...rest}
    >
      <ButtonShape
        baseColor={baseColor}
        highlightColor={highlightColor}
        className={styles.shape}
      />
      <Typography variant="label" className={clsx(styles.label, "ty-label")}>
        {label}
      </Typography>
    </button>
  );
}
