// ---------------------------------------------------------------------------
// LobbyManager — tracks all active lobbies and their players.
// Pure logic, no Socket.io imports — easy to unit test.
// ---------------------------------------------------------------------------

import type { LobbyPlayer, LobbyState } from "../../shared/events.ts";

export const MAX_PLAYERS = 4;

interface Lobby {
  code: string;
  hostId: string;
  players: LobbyPlayer[];
  status: "waiting" | "starting" | "in-progress";
}

export class LobbyManager {
  private lobbies = new Map<string, Lobby>();

  // ── Create ───────────────────────────────────────────────────────────────

  create(code: string, hostId: string): Lobby {
    if (this.lobbies.has(code)) {
      throw new Error(`Lobby ${code} already exists`);
    }
    const lobby: Lobby = {
      code,
      hostId,
      players: [{ id: hostId, slotIndex: 0 }],
      status: "waiting",
    };
    this.lobbies.set(code, lobby);
    return lobby;
  }

  // ── Join ────────────────────────────────────────────────────────────────

  join(code: string, playerId: string): LobbyPlayer {
    const lobby = this.getOrThrow(code);

    if (lobby.status !== "waiting") {
      throw new Error("Game already started");
    }
    if (lobby.players.length >= MAX_PLAYERS) {
      throw new Error("Lobby is full");
    }
    if (lobby.players.some((p) => p.id === playerId)) {
      throw new Error("Already in lobby");
    }

    const takenSlots = new Set(lobby.players.map((p) => p.slotIndex));
    const slotIndex = ([0, 1, 2, 3] as const).find((s) => !takenSlots.has(s));
    if (slotIndex === undefined) throw new Error("No free slot");

    const player: LobbyPlayer = { id: playerId, slotIndex };
    lobby.players.push(player);
    return player;
  }

  // ── Leave ───────────────────────────────────────────────────────────────

  /**
   * Remove a player from their lobby.
   * Returns the updated lobby, or null if the lobby was dissolved
   * (last player left, or host left with no remaining players).
   */
  leave(playerId: string): { lobby: Lobby; dissolved: boolean } | null {
    const lobby = this.findByPlayer(playerId);
    if (!lobby) return null;

    lobby.players = lobby.players.filter((p) => p.id !== playerId);

    if (lobby.players.length === 0) {
      this.lobbies.delete(lobby.code);
      return { lobby, dissolved: true };
    }

    // If the host left, dissolve the lobby entirely
    if (lobby.hostId === playerId) {
      this.lobbies.delete(lobby.code);
      return { lobby, dissolved: true };
    }

    return { lobby, dissolved: false };
  }

  // ── Start game ──────────────────────────────────────────────────────────

  startGame(code: string, requesterId: string): Lobby {
    const lobby = this.getOrThrow(code);
    if (lobby.hostId !== requesterId) {
      throw new Error("Only the host can start the game");
    }
    if (lobby.status !== "waiting") {
      throw new Error("Game already started");
    }
    lobby.status = "starting";
    return lobby;
  }

  setInProgress(code: string): void {
    const lobby = this.getOrThrow(code);
    lobby.status = "in-progress";
  }

  // ── Queries ─────────────────────────────────────────────────────────────

  get(code: string): Lobby | undefined {
    return this.lobbies.get(code);
  }

  getLobbyCode(playerId: string): string | null {
    return this.findByPlayer(playerId)?.code ?? null;
  }

  toState(code: string): LobbyState {
    const lobby = this.getOrThrow(code);
    return {
      code: lobby.code,
      hostId: lobby.hostId,
      players: [...lobby.players],
    };
  }

  // ── Helpers ─────────────────────────────────────────────────────────────

  private getOrThrow(code: string): Lobby {
    const lobby = this.lobbies.get(code);
    if (!lobby) throw new Error(`Lobby ${code} not found`);
    return lobby;
  }

  private findByPlayer(playerId: string): Lobby | undefined {
    for (const lobby of this.lobbies.values()) {
      if (lobby.players.some((p) => p.id === playerId)) return lobby;
    }
    return undefined;
  }
}
