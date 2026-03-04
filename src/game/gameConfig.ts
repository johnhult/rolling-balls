export { MAX_LIVES } from "../../shared/physicsConfig";
export const LOCAL_PLAYER_ID = "local";
export const MAX_PLAYERS = 4;

/** One colour per player slot — used for ball textures, HUD labels, etc. */
export const SLOT_COLORS = [
  "#4ade80", // slot 0 — green
  "#60a5fa", // slot 1 — blue
  "#fb923c", // slot 2 — orange
  "#c084fc", // slot 3 — purple
] as const;
