// ---------------------------------------------------------------------------
// Rolling Balls — WebSocket server
// Socket.io + Node HTTP + authoritative Rapier physics
// ---------------------------------------------------------------------------

import { createServer } from "node:http";
import { Server } from "socket.io";
import { LobbyManager } from "./lobbyManager.ts";
import { LobbyPhysicsWorld } from "./physicsWorld.ts";
import type {
  ClientToServerEvents,
  ServerToClientEvents,
  SocketData,
} from "../../shared/events.ts";
import {
  GAME_START_COUNTDOWN,
  PHYSICS_HZ,
} from "../../shared/physicsConfig.ts";

// ---------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------

const PORT = Number(process.env.PORT ?? 3002);
const HOST = process.env.HOST ?? "0.0.0.0";
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN ?? "*";
const SERVER_HZ = PHYSICS_HZ; // broadcast at same rate as physics

const httpServer = createServer((_req, res) => {
  res.writeHead(200, { "Content-Type": "text/plain" });
  res.end("rolling-balls server OK\n");
});

const io = new Server<
  ClientToServerEvents,
  ServerToClientEvents,
  Record<string, never>,
  SocketData
>(httpServer, {
  cors: { origin: CLIENT_ORIGIN, methods: ["GET", "POST"] },
});

const lobbyManager = new LobbyManager();

// One physics world + interval per active game
const physicsWorlds = new Map<string, LobbyPhysicsWorld>();
const physicsIntervals = new Map<string, NodeJS.Timeout>();

// Latest lobby-phase position per player, per lobby (cleared on game start)
const lobbyPositions = new Map<
  string,
  Map<string, import("../../shared/events.ts").PlayerStateSnapshot>
>();

// ---------------------------------------------------------------------------
// Connection handler
// ---------------------------------------------------------------------------

io.on("connection", (socket) => {
  console.log(`[+] ${socket.id} connected`);

  socket.data.lobbyCode = null;
  socket.data.slotIndex = null;

  // ── create-lobby ──────────────────────────────────────────────────────

  socket.on("create-lobby", (code) => {
    try {
      lobbyManager.create(code, socket.id);
      socket.data.lobbyCode = code;
      socket.data.slotIndex = 0;
      void socket.join(code);
      socket.emit("lobby-state", lobbyManager.toState(code));
      console.log(`[lobby] ${socket.id} created ${code}`);
    } catch (err) {
      socket.emit("error", String(err));
    }
  });

  // ── join-lobby ────────────────────────────────────────────────────────

  socket.on("join-lobby", (code, callback) => {
    try {
      const player = lobbyManager.join(code, socket.id);
      socket.data.lobbyCode = code;
      socket.data.slotIndex = player.slotIndex;
      void socket.join(code);
      const lobbyState = lobbyManager.toState(code);
      // Attach cached positions so the new joiner sees everyone at the right spot
      const posCache = lobbyPositions.get(code);
      if (posCache && posCache.size > 0) {
        lobbyState.positions = Object.fromEntries(posCache);
      }
      socket.emit("lobby-state", lobbyState);
      socket.to(code).emit("player-joined", player);
      console.log(
        `[lobby] ${socket.id} joined ${code} (slot ${player.slotIndex})`,
      );
      callback(null);
    } catch (err) {
      callback(String(err));
    }
  });

  // ── leave-lobby ───────────────────────────────────────────────────────

  socket.on("leave-lobby", () => handleLeave(socket.id));

  // ── start-game ────────────────────────────────────────────────────────

  socket.on("start-game", () => {
    const code = socket.data.lobbyCode;
    if (!code) return;
    try {
      lobbyManager.startGame(code, socket.id);
      io.to(code).emit("game-starting", GAME_START_COUNTDOWN);
      console.log(`[lobby] ${code} starting in ${GAME_START_COUNTDOWN}s`);

      setTimeout(() => {
        lobbyManager.setInProgress(code);

        // Create authoritative physics world for this lobby
        const physicsWorld = new LobbyPhysicsWorld();
        const lobbyState = lobbyManager.toState(code);
        for (const player of lobbyState.players) {
          physicsWorld.addBall(player.id, player.slotIndex);
        }
        physicsWorlds.set(code, physicsWorld);

        // Step at SERVER_HZ and broadcast authoritative world state
        const interval = setInterval(() => {
          const { world: snapshot, deaths } = physicsWorld.step();
          io.to(code).emit("world-state", snapshot);
          for (const death of deaths) {
            io.to(code).emit("player-died", death);
          }
        }, 1000 / SERVER_HZ);

        physicsIntervals.set(code, interval);
        console.log(`[physics] started for ${code}`);
      }, GAME_START_COUNTDOWN * 1000);
    } catch (err) {
      socket.emit("error", String(err));
    }
  });

  // ── lobby-position ─────────────────────────────────────────────────────
  // Cache the sender's latest position so newly joining players get it.

  socket.on("lobby-position", (snapshot) => {
    const code = socket.data.lobbyCode;
    if (!code || physicsWorlds.has(code)) return; // ignore once game is live
    let posCache = lobbyPositions.get(code);
    if (!posCache) {
      posCache = new Map();
      lobbyPositions.set(code, posCache);
    }
    posCache.set(socket.id, snapshot);
    // Relay to everyone else in the room so their remote balls stay in sync
    socket
      .to(code)
      .emit("remote-lobby-position", { playerId: socket.id, ...snapshot });
  });

  // ── player-input ──────────────────────────────────────────────────────
  // Queue input in the authoritative physics world (not relayed to clients).

  socket.on("player-input", (payload) => {
    const code = socket.data.lobbyCode;
    if (!code) return;
    physicsWorlds
      .get(code)
      ?.queueInput(socket.id, payload.inputVector, payload.seq);
  });

  // ── player-dash ───────────────────────────────────────────────────────

  socket.on("player-dash", (payload) => {
    const code = socket.data.lobbyCode;
    if (!code) return;
    physicsWorlds
      .get(code)
      ?.queueDash(socket.id, payload.direction, payload.seq);
  });

  // ── disconnect ────────────────────────────────────────────────────────

  socket.on("disconnect", (reason) => {
    console.log(`[-] ${socket.id} disconnected (${reason})`);
    handleLeave(socket.id);
  });

  // ── helpers ───────────────────────────────────────────────────────────

  function handleLeave(playerId: string) {
    const result = lobbyManager.leave(playerId);
    if (!result) return;

    const { lobby, dissolved } = result;

    // Clean up lobby position cache for this player
    lobbyPositions.get(lobby.code)?.delete(playerId);
    if (dissolved) lobbyPositions.delete(lobby.code);

    // Remove ball from physics world
    const physicsWorld = physicsWorlds.get(lobby.code);
    if (physicsWorld) {
      physicsWorld.removeBall(playerId);

      if (dissolved) {
        clearInterval(physicsIntervals.get(lobby.code));
        physicsIntervals.delete(lobby.code);
        physicsWorld.destroy();
        physicsWorlds.delete(lobby.code);
        console.log(`[physics] stopped for ${lobby.code} (dissolved)`);
      }
    }

    if (!dissolved) {
      io.to(lobby.code).emit("player-left", playerId);
    } else {
      // Lobby dissolved — notify remaining players.
      // Use io.to() (not socket.to()) so it works reliably on disconnect
      // when the socket may have already left the room.
      // The dissolving player won't receive this because they've either
      // already disconnected or already navigated away via their own UI handler.
      io.to(lobby.code).emit("lobby-dissolved");
    }

    void socket.leave(lobby.code);
    socket.data.lobbyCode = null;
    socket.data.slotIndex = null;
    console.log(
      `[lobby] ${playerId} left ${lobby.code}${dissolved ? " (dissolved)" : ""}`,
    );
  }
});

// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------

httpServer.listen(PORT, HOST, () => {
  console.log(`rolling-balls server listening on http://${HOST}:${PORT}`);
  console.log(`accepting connections from ${CLIENT_ORIGIN}`);
});
