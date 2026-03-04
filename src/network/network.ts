// ---------------------------------------------------------------------------
// Network layer — Socket.io client adapter
// ---------------------------------------------------------------------------
// All game and UI code imports only from this file.
// Set VITE_SERVER_URL in your .env to enable the real adapter;
// leave it unset to use the no-op stub (default for solo dev).
// ---------------------------------------------------------------------------

import { io, type Socket } from "socket.io-client";
import type {
  ClientToServerEvents,
  ServerToClientEvents,
  PlayerStateSnapshot,
  LobbyState,
  LobbyPlayer,
} from "../../shared/events.ts";

// ── Public types ────────────────────────────────────────────────────────────

export type { LobbyState, LobbyPlayer, PlayerStateSnapshot };

export type NetworkEventHandler = (event: NetworkEvent) => void;

export type NetworkEvent =
  | { type: "lobby-state"; state: LobbyState }
  | { type: "player-joined"; player: LobbyPlayer }
  | { type: "player-left"; playerId: string }
  | { type: "game-starting"; countdown: number }
  | ({ type: "remote-lobby-position"; playerId: string } & PlayerStateSnapshot)
  | {
      type: "world-state";
      tick: number;
      lastProcessedSeq: Record<string, number>;
      balls: Record<string, PlayerStateSnapshot>;
    }
  | { type: "player-died"; playerId: string; livesRemaining: number }
  | { type: "game-over"; winnerId: string }
  | { type: "lobby-dissolved" }
  | { type: "error"; message: string };

export interface NetworkAdapter {
  connect: () => void;
  disconnect: () => void;
  /** Returns the socket's own id once connected, null before. */
  getSocketId: () => string | null;
  createLobby: (code: string) => Promise<void>;
  joinLobby: (code: string) => Promise<void>;
  leaveLobby: () => void;
  startGame: () => void;
  sendInput: (inputVector: [number, number], tick: number, seq: number) => void;
  sendDash: (direction: [number, number], seq: number) => void;
  sendLobbyPosition: (snapshot: PlayerStateSnapshot) => void;
  onEvent: (handler: NetworkEventHandler) => () => void;
}

// ── Socket.io adapter ───────────────────────────────────────────────────────

const SERVER_URL = import.meta.env.VITE_SERVER_URL ?? "http://localhost:3002";

function createSocketAdapter(): NetworkAdapter {
  const handlers = new Set<NetworkEventHandler>();
  let socket: Socket<ServerToClientEvents, ClientToServerEvents> | null = null;

  function getSocket() {
    if (!socket) connect();
    return socket!;
  }

  function emit(event: NetworkEvent) {
    handlers.forEach((h) => h(event));
  }

  function connect() {
    if (socket?.connected) return;
    socket = io(SERVER_URL, { autoConnect: true });
    socket.on("lobby-state", (state) => emit({ type: "lobby-state", state }));
    socket.on("player-joined", (player) =>
      emit({ type: "player-joined", player }),
    );
    socket.on("player-left", (id) =>
      emit({ type: "player-left", playerId: id }),
    );
    socket.on("game-starting", (cd) =>
      emit({ type: "game-starting", countdown: cd }),
    );
    socket.on("world-state", (p) => emit({ type: "world-state", ...p }));
    socket.on("remote-lobby-position", (p) =>
      emit({ type: "remote-lobby-position", ...p }),
    );
    socket.on("player-died", (p) => emit({ type: "player-died", ...p }));
    socket.on("game-over", (p) => emit({ type: "game-over", ...p }));
    socket.on("lobby-dissolved", () => emit({ type: "lobby-dissolved" }));
    socket.on("error", (msg) => emit({ type: "error", message: msg }));
    socket.on("connect", () => console.debug("[network] connected"));
    socket.on("disconnect", (reason) =>
      console.debug("[network] disconnected", reason),
    );
  }

  return {
    connect,
    disconnect: () => {
      socket?.disconnect();
      socket = null;
    },
    getSocketId: () => socket?.id ?? null,
    createLobby: async (code) => {
      getSocket().emit("create-lobby", code);
    },
    joinLobby: (code) =>
      new Promise((resolve, reject) => {
        getSocket().emit("join-lobby", code, (err) =>
          err ? reject(new Error(err)) : resolve(),
        );
      }),
    leaveLobby: () => getSocket().emit("leave-lobby"),
    startGame: () => getSocket().emit("start-game"),
    sendInput: (inputVector, tick, seq) =>
      getSocket().emit("player-input", { inputVector, tick, seq }),
    sendDash: (direction, seq) =>
      getSocket().emit("player-dash", { direction, seq }),
    sendLobbyPosition: (snapshot) =>
      getSocket().emit("lobby-position", snapshot),
    onEvent: (handler) => {
      handlers.add(handler);
      return () => handlers.delete(handler);
    },
  };
}

// ── Stub adapter ────────────────────────────────────────────────────────────

function createStubAdapter(): NetworkAdapter {
  const handlers = new Set<NetworkEventHandler>();
  const warn = (m: string, ...a: unknown[]) =>
    console.debug(`[network:stub] ${m}`, ...a);
  return {
    connect: () => warn("connect"),
    disconnect: () => warn("disconnect"),
    getSocketId: () => null,
    createLobby: async (code) => warn("createLobby", code),
    joinLobby: async (code) => warn("joinLobby", code),
    leaveLobby: () => warn("leaveLobby"),
    startGame: () => warn("startGame"),
    sendInput: (v, t, s) => warn("sendInput", v, t, s),
    sendDash: (d, s) => warn("sendDash", d, s),
    sendLobbyPosition: (snap) => warn("sendLobbyPosition", snap),
    onEvent: (handler) => {
      handlers.add(handler);
      return () => handlers.delete(handler);
    },
  };
}

// ── Singleton ───────────────────────────────────────────────────────────────

export const network: NetworkAdapter = import.meta.env.VITE_SERVER_URL
  ? createSocketAdapter()
  : createStubAdapter();
