// ---------------------------------------------------------------------------
// Shared event types — used by both the server and the client.
// Never import server-only or browser-only modules from this file.
// ---------------------------------------------------------------------------

export type Vec3 = [number, number, number];
export type Quat = [number, number, number, number]; // x, y, z, w

// ── Player state snapshot ──────────────────────────────────────────────────
// Sent periodically (~100 ms) and on notable events (respawn, collision).
// angularVelocity is essential: movement is torque-driven, so it fully
// captures the rolling state. Without it, remote corrections look like
// the ball teleported and instantly stopped spinning.
export interface PlayerStateSnapshot {
  tick: number;
  position: Vec3;
  quaternion: Quat;
  linearVelocity: Vec3;
  angularVelocity: Vec3;
}

// ── Lobby ──────────────────────────────────────────────────────────────────
export interface LobbyPlayer {
  id: string;
  slotIndex: number; // 0-3, determines spawn position
}

export interface LobbyState {
  code: string;
  hostId: string;
  players: LobbyPlayer[];
  /** Latest known positions for each player — sent to newly joined players so
   *  they render everyone at the correct location immediately. */
  positions?: Record<string, PlayerStateSnapshot>;
}

// ── Client → Server events ─────────────────────────────────────────────────
export interface ClientToServerEvents {
  /** Create a new lobby with the given code. */
  "create-lobby": (code: string) => void;

  /** Join an existing lobby by code. */
  "join-lobby": (code: string, callback: (err: string | null) => void) => void;

  /** Leave the current lobby. */
  "leave-lobby": () => void;

  /** Host-only: start the game for everyone in the lobby. */
  "start-game": () => void;

  /**
   * Lobby-phase position report — sent periodically while in the lobby so the
   * server can forward the latest positions to players who join later.
   */
  "lobby-position": (snapshot: PlayerStateSnapshot) => void;

  /**
   * Input sync — sent every frame the local player is pressing keys.
   * The server applies this as a torque impulse in its authoritative sim.
   * seq is a monotonically increasing sequence number per client.
   */
  "player-input": (payload: {
    inputVector: [number, number];
    tick: number;
    seq: number;
  }) => void;

  /**
   * Dash event — sent once per dash.
   * The server applies the dash impulse in its authoritative sim.
   */
  "player-dash": (payload: {
    direction: [number, number];
    seq: number;
  }) => void;
}

// ── Server → Client events ─────────────────────────────────────────────────
export interface ServerToClientEvents {
  /** Full lobby state on join and whenever membership changes. */
  "lobby-state": (state: LobbyState) => void;

  /** A new player has joined the lobby. */
  "player-joined": (player: LobbyPlayer) => void;

  /** A player has left or disconnected. */
  "player-left": (playerId: string) => void;

  /**
   * Lobby-phase position relay — broadcast to all other players in the room
   * whenever a player sends lobby-position. Keeps remote balls moving during
   * the pre-game lobby.
   */
  "remote-lobby-position": (
    payload: { playerId: string } & PlayerStateSnapshot,
  ) => void;

  /**
   * Game will start in `countdown` seconds.
   * Clients should start the countdown UI then load the game scene.
   */
  "game-starting": (countdown: number) => void;

  /**
   * Authoritative world state — broadcast at SERVER_HZ (20 Hz) once the
   * game is in progress. Contains the current position/velocity of every
   * ball as simulated by the server's Rapier world, plus the last input
   * sequence number processed per player (for client-side reconciliation).
   */
  "world-state": (payload: {
    tick: number;
    lastProcessedSeq: Record<string, number>;
    balls: Record<string, PlayerStateSnapshot>;
  }) => void;

  /** A player fell off the arena. */
  "player-died": (payload: {
    playerId: string;
    livesRemaining: number;
  }) => void;

  /** Match has ended. */
  "game-over": (payload: { winnerId: string }) => void;

  /** The lobby has been dissolved (host left). All clients should return to menu. */
  "lobby-dissolved": () => void;

  /** Server-side error (e.g. lobby not found, lobby full). */
  error: (message: string) => void;
}

// ── Socket data (per-connection server-side metadata) ─────────────────────
export interface SocketData {
  lobbyCode: string | null;
  slotIndex: number | null;
}
