import { create } from "zustand";
import { MAX_LIVES } from "../game/gameConfig";
import { generateLobbyCode } from "../game/generateLobbyCode";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type GameScreen =
  | "menu"
  | "play-select"
  | "private-match"
  | "lobby-create"
  | "lobby-join"
  | "tutorial"
  | "game";

export type LobbyStatus = "idle" | "waiting" | "starting";

export interface RemotePlayer {
  id: string;
  slotIndex: number;
}

export interface LobbyState {
  code: string;
  status: LobbyStatus;
  isHost: boolean;
}

export interface PlayerState {
  id: string;
  lives: number;
  isAlive: boolean;
}

interface GameStore {
  // Navigation
  screen: GameScreen;
  setScreen: (screen: GameScreen) => void;

  // Countdown (seconds remaining before ball control is given; null = not counting)
  gameCountdown: number | null;
  setGameCountdown: (n: number | null) => void;

  // Lobby
  lobby: LobbyState | null;
  createLobby: () => void;
  joinLobby: (code: string) => void;
  clearLobby: () => void;
  setLobbyStatus: (status: LobbyStatus) => void;

  // Multiplayer
  remotePlayers: RemotePlayer[];
  mySlotIndex: number;
  setRemotePlayers: (players: RemotePlayer[]) => void;
  addRemotePlayer: (player: RemotePlayer) => void;
  removeRemotePlayer: (id: string) => void;
  setMySlotIndex: (slot: number) => void;

  // Players
  players: Record<string, PlayerState>;

  // Actions — called by UI, game logic, or a future network layer
  addPlayer: (id: string) => void;
  removePlayer: (id: string) => void;
  setLives: (id: string, lives: number) => void;
  loseLife: (id: string) => void;
  gainLife: (id: string) => void;
  resetPlayer: (id: string) => void;
  resetAll: () => void;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makePlayer(id: string): PlayerState {
  return { id, lives: MAX_LIVES, isAlive: true };
}

// ---------------------------------------------------------------------------
// Store
// ---------------------------------------------------------------------------

export const useGameStore = create<GameStore>()((set) => ({
  screen: "menu",
  setScreen: (screen) => set({ screen }),

  gameCountdown: null,
  setGameCountdown: (gameCountdown) => set({ gameCountdown }),

  lobby: null,
  createLobby: () =>
    set({
      lobby: { code: generateLobbyCode(), status: "waiting", isHost: true },
      screen: "lobby-create",
    }),
  joinLobby: (code) =>
    set({
      lobby: { code, status: "waiting", isHost: false },
      screen: "lobby-join",
    }),
  clearLobby: () => set({ lobby: null, remotePlayers: [], mySlotIndex: 0 }),
  setLobbyStatus: (status) =>
    set((state) => ({
      lobby: state.lobby ? { ...state.lobby, status } : null,
    })),

  remotePlayers: [],
  mySlotIndex: 0,
  setRemotePlayers: (players) => set({ remotePlayers: players }),
  addRemotePlayer: (player) =>
    set((state) => ({
      remotePlayers: state.remotePlayers.some((p) => p.id === player.id)
        ? state.remotePlayers
        : [...state.remotePlayers, player],
    })),
  removeRemotePlayer: (id) =>
    set((state) => ({
      remotePlayers: state.remotePlayers.filter((p) => p.id !== id),
    })),
  setMySlotIndex: (slot) => set({ mySlotIndex: slot }),

  players: {},

  addPlayer: (id) =>
    set((state) => ({
      players: { ...state.players, [id]: makePlayer(id) },
    })),

  removePlayer: (id) =>
    set((state) => {
      const players = { ...state.players };
      delete players[id];
      return { players };
    }),

  setLives: (id, lives) =>
    set((state) => {
      const player = state.players[id];
      if (!player) return state;
      return {
        players: {
          ...state.players,
          [id]: { ...player, lives, isAlive: lives > 0 },
        },
      };
    }),

  loseLife: (id) =>
    set((state) => {
      const player = state.players[id];
      if (!player) return state;
      const lives = Math.max(0, player.lives - 1);
      return {
        players: {
          ...state.players,
          [id]: { ...player, lives, isAlive: lives > 0 },
        },
      };
    }),

  gainLife: (id) =>
    set((state) => {
      const player = state.players[id];
      if (!player) return state;
      const lives = Math.min(MAX_LIVES, player.lives + 1);
      return {
        players: {
          ...state.players,
          [id]: { ...player, lives, isAlive: true },
        },
      };
    }),

  resetPlayer: (id) =>
    set((state) => ({
      players: { ...state.players, [id]: makePlayer(id) },
    })),

  resetAll: () =>
    set((state) => ({
      players: Object.fromEntries(
        Object.keys(state.players).map((id) => [id, makePlayer(id)]),
      ),
    })),
}));

// ---------------------------------------------------------------------------
// Selectors (stable references — avoids re-renders)
// ---------------------------------------------------------------------------

export const selectPlayer = (id: string) => (state: GameStore) =>
  state.players[id];

export const selectLives = (id: string) => (state: GameStore) =>
  state.players[id]?.lives ?? 0;

export const selectIsAlive = (id: string) => (state: GameStore) =>
  state.players[id]?.isAlive ?? false;

export const selectAllPlayers = (state: GameStore) =>
  Object.values(state.players);
