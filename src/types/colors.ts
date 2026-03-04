export type ColorName =
  | "darkTeal"
  | "deepOcean"
  | "paleOak"
  | "darkWine"
  | "platinum"
  | "black"
  | "white"
  | "dark"
  | "light";

export interface ColorEntry {
  name: string;
  hex: string;
  /** Accessible foreground colour to use on top of this colour. */
  contrast: string;
  rgb: [number, number, number];
  hsl: [number, number, number];
}

export const COLORS: Record<ColorName, ColorEntry> = {
  // ── Palette ────────────────────────────────────────────────────────────
  darkTeal: {
    name: "Dark Teal",
    hex: "#19535f",
    contrast: "#ffffff",
    rgb: [25, 83, 95],
    hsl: [190, 58, 24],
  },
  deepOcean: {
    name: "Deep Ocean",
    hex: "#0b7a75",
    contrast: "#ffffff",
    rgb: [11, 122, 117],
    hsl: [177, 83, 26],
  },
  paleOak: {
    name: "Pale Oak",
    hex: "#d7c9aa",
    contrast: "#0d0f12",
    rgb: [215, 201, 170],
    hsl: [41, 36, 75],
  },
  darkWine: {
    name: "Dark Wine",
    hex: "#7b2d26",
    contrast: "#ffffff",
    rgb: [123, 45, 38],
    hsl: [5, 53, 32],
  },
  platinum: {
    name: "Platinum",
    hex: "#f0f3f5",
    contrast: "#0d0f12",
    rgb: [240, 243, 245],
    hsl: [204, 20, 95],
  },
  // ── Neutrals ───────────────────────────────────────────────────────────
  black: {
    name: "Black",
    hex: "#0d0f12",
    contrast: "#ffffff",
    rgb: [13, 15, 18],
    hsl: [220, 16, 6],
  },
  white: {
    name: "White",
    hex: "#ffffff",
    contrast: "#0d0f12",
    rgb: [255, 255, 255],
    hsl: [0, 0, 100],
  },
  dark: {
    name: "Dark",
    hex: "#111827",
    contrast: "#ffffff",
    rgb: [17, 24, 39],
    hsl: [221, 39, 11],
  },
  light: {
    name: "Light",
    hex: "#dde4ed",
    contrast: "#0d0f12",
    rgb: [221, 228, 237],
    hsl: [213, 30, 90],
  },
};
