import type { useGameStore } from "../store/useGameStore";

declare global {
  interface Window {
    __game: typeof useGameStore;
  }
}
