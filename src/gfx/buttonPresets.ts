import { COLORS } from "../types/colors";
import type { ColorName } from "../types/colors";

/** Visual style of the button. */
export type ButtonVariant = "game" | "filled" | "outline";

/** Named color presets for the game (shaped) button. */
export type ButtonGameColor =
  | "blue"
  | "red"
  | "green"
  | "grey"
  | "aqua"
  | "charcoal"
  | "orange"
  | "pink"
  | "violet";

/** All named colors available to the button — presets + palette. */
export type ButtonColorName = ButtonGameColor | ColorName;

export interface ButtonShapeColors {
  baseColor: string;
  highlightColor: string;
}

export const GAME_COLOR_PRESETS: Record<ButtonGameColor, ButtonShapeColors> = {
  blue: { baseColor: "#0194DE", highlightColor: "#4BA1E8" },
  red: { baseColor: "#DE0101", highlightColor: "#E84B4B" },
  green: { baseColor: "#98DE01", highlightColor: "#B6E84B" },
  grey: { baseColor: "#B9B9B9", highlightColor: "#B1B1B1" },
  aqua: { baseColor: "#01DE98", highlightColor: "#4BE8B1" },
  charcoal: { baseColor: "#525252", highlightColor: "#4F4F4F" },
  orange: { baseColor: "#DE5601", highlightColor: "#E8874B" },
  pink: { baseColor: "#DE01C1", highlightColor: "#E84BB4" },
  violet: { baseColor: "#6C01DE", highlightColor: "#854BE8" },
};

/** Lighten a hex color ~30% toward white to produce an auto highlight. */
function autoHighlight(hex: string): string {
  const h = hex.replace("#", "");
  const lerp = (c: number) => Math.round(c + (255 - c) * 0.3);
  const [r, g, b] = [0, 2, 4].map((i) => lerp(parseInt(h.slice(i, i + 2), 16)));
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

/**
 * Resolve a color name or raw CSS string to game button shape colors
 * (baseColor + highlightColor for the SVG gradient).
 */
export function resolveGameColors(
  color: string | undefined,
): ButtonShapeColors {
  if (!color) return GAME_COLOR_PRESETS.blue;
  if (color in GAME_COLOR_PRESETS)
    return GAME_COLOR_PRESETS[color as ButtonGameColor];
  if (color in COLORS) {
    const hex = COLORS[color as ColorName].hex;
    return { baseColor: hex, highlightColor: autoHighlight(hex) };
  }
  return { baseColor: color, highlightColor: autoHighlight(color) };
}

/**
 * Resolve a color name or raw CSS string to a single flat CSS color value
 * for use with filled / outline variants.
 */
export function resolveFlatColor(color: string | undefined): string {
  if (!color) return "white";
  if (color in GAME_COLOR_PRESETS)
    return GAME_COLOR_PRESETS[color as ButtonGameColor].baseColor;
  if (color in COLORS) return COLORS[color as ColorName].hex;
  return color;
}
