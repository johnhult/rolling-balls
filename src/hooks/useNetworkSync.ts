// ---------------------------------------------------------------------------
// useNetworkSync
// ---------------------------------------------------------------------------
// Subscribe to all server events that affect in-game state:
//   - lobby-state / player-joined / player-left  → update remotePlayers store
//   - world-state (authoritative server snapshot) →
//       own ball data   → reconciliationRef (spring-corrects local prediction)
//       remote balls    → snapshotBufferMap  (drives entity interpolation)
// ---------------------------------------------------------------------------

import { useEffect } from "react";
import { network } from "../network/network";
import { useGameStore } from "../store/useGameStore";
import { LOCAL_PLAYER_ID } from "../game/gameConfig";
import type { PlayerStateSnapshot } from "../../shared/events.ts";

/** One entry in a remote ball's snapshot ring buffer. */
export type SnapshotEntry = { receivedAt: number; snap: PlayerStateSnapshot };

/** Authoritative correction data written for the local ball after each world-state. */
export type ReconciliationData = {
  snap: PlayerStateSnapshot;
  lastSeq: number;
};

/** Maximum entries kept per remote player (covers ~267 ms at 60 Hz). */
const MAX_BUFFER = 16;

export function useNetworkSync(
  reconciliationRef: React.RefObject<ReconciliationData | null>,
  snapshotBufferMap: React.RefObject<Map<string, SnapshotEntry[]>>,
) {
  const setRemotePlayers = useGameStore((s) => s.setRemotePlayers);
  const addRemotePlayer = useGameStore((s) => s.addRemotePlayer);
  const removeRemotePlayer = useGameStore((s) => s.removeRemotePlayer);
  const setMySlotIndex = useGameStore((s) => s.setMySlotIndex);
  const clearLobby = useGameStore((s) => s.clearLobby);
  const setScreen = useGameStore((s) => s.setScreen);
  const addPlayer = useGameStore((s) => s.addPlayer);
  const setLives = useGameStore((s) => s.setLives);
  const resetAll = useGameStore((s) => s.resetAll);

  useEffect(() => {
    return network.onEvent((event) => {
      const myId = network.getSocketId();

      if (event.type === "lobby-state") {
        const me = event.state.players.find((p) => p.id === myId);
        if (me) setMySlotIndex(me.slotIndex);
        setRemotePlayers(event.state.players.filter((p) => p.id !== myId));
        // Seed snapshot buffers with any positions the server attached
        // (happens when joining a lobby where players have already moved)
        if (event.state.positions && snapshotBufferMap.current) {
          const now = Date.now();
          for (const [playerId, snap] of Object.entries(
            event.state.positions,
          )) {
            if (playerId === myId) continue;
            // Back-extrapolate a 50 ms-earlier snapshot using linear velocity so
            // the interpolator starts with the correct momentum instead of frozen.
            const dt = 0.05;
            const [vx, vy, vz] = snap.linearVelocity;
            const prevSnap: PlayerStateSnapshot = {
              ...snap,
              position: [
                snap.position[0] - vx * dt,
                snap.position[1] - vy * dt,
                snap.position[2] - vz * dt,
              ],
            };
            snapshotBufferMap.current.set(playerId, [
              { receivedAt: now - 50, snap: prevSnap },
              { receivedAt: now, snap },
            ]);
          }
        }
      } else if (event.type === "player-joined") {
        if (event.player.id !== myId) addRemotePlayer(event.player);
      } else if (event.type === "player-left") {
        removeRemotePlayer(event.playerId);
        snapshotBufferMap.current?.delete(event.playerId);
      } else if (event.type === "remote-lobby-position") {
        if (!snapshotBufferMap.current) return;
        const { playerId, ...snap } = event;
        const lobbySnap = snap as PlayerStateSnapshot;
        const now = Date.now();
        const dt = 0.05;
        const [vx, vy, vz] = lobbySnap.linearVelocity;
        const prevSnap: PlayerStateSnapshot = {
          ...lobbySnap,
          position: [
            lobbySnap.position[0] - vx * dt,
            lobbySnap.position[1] - vy * dt,
            lobbySnap.position[2] - vz * dt,
          ],
        };
        let buf = snapshotBufferMap.current.get(playerId);
        if (!buf) {
          buf = [];
          snapshotBufferMap.current.set(playerId, buf);
        }
        buf.push({ receivedAt: now - 50, snap: prevSnap });
        buf.push({ receivedAt: now, snap: lobbySnap });
        if (buf.length > MAX_BUFFER) buf.splice(0, buf.length - MAX_BUFFER);
      } else if (event.type === "game-starting") {
        // Clear stale lobby-phase snapshots so remote balls reset to spawn
        // positions until the first authoritative world-state arrives.
        snapshotBufferMap.current?.clear();

        // Reset all existing players to full lives, then add remote players
        resetAll();
        for (const rp of useGameStore.getState().remotePlayers) {
          addPlayer(rp.id);
        }
      } else if (event.type === "player-died") {
        // Server is authoritative — set lives to the exact value it reports
        // Map socket ID → LOCAL_PLAYER_ID for the local player
        const storeId =
          event.playerId === myId ? LOCAL_PLAYER_ID : event.playerId;
        setLives(storeId, event.livesRemaining);
      } else if (event.type === "world-state") {
        if (!myId) return;
        const now = Date.now();

        // Own ball → reconciliation ref
        const mySnap = event.balls[myId];
        if (mySnap && reconciliationRef) {
          (
            reconciliationRef as React.MutableRefObject<ReconciliationData | null>
          ).current = {
            snap: mySnap,
            lastSeq: event.lastProcessedSeq[myId] ?? 0,
          };
        }

        // Remote balls → append to per-player ring buffers
        for (const [playerId, snap] of Object.entries(event.balls)) {
          if (playerId === myId || !snapshotBufferMap.current) continue;
          let buf = snapshotBufferMap.current.get(playerId);
          if (!buf) {
            buf = [];
            snapshotBufferMap.current.set(playerId, buf);
          }
          buf.push({ receivedAt: now, snap });
          if (buf.length > MAX_BUFFER) buf.shift();
        }
      } else if (event.type === "lobby-dissolved") {
        // Host left — clear everything and go back to menu.
        // Only act if we're in the game screen; lobby UI screens handle this
        // event themselves to avoid overriding the host's own navigation.
        snapshotBufferMap.current?.clear();
        if (useGameStore.getState().screen === "game") {
          clearLobby();
          setScreen("menu");
        }
      }
    });
  }, [
    setRemotePlayers,
    addRemotePlayer,
    removeRemotePlayer,
    setMySlotIndex,
    clearLobby,
    setScreen,
    addPlayer,
    setLives,
    resetAll,
    reconciliationRef,
    snapshotBufferMap,
  ]);
}
