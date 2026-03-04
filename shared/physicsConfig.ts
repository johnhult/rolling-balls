// ---------------------------------------------------------------------------
// Shared physics configuration — single source of truth
// ---------------------------------------------------------------------------
// Both the server (physicsWorld.ts) and client (ball.tsx, remoteBall.tsx,
// arena.tsx, useSceneControls.ts) import from here.
// ---------------------------------------------------------------------------

// ── Simulation ──────────────────────────────────────────────────────────────

export const PHYSICS_HZ = 60;
export const STEPS_PER_TICK = 1;

// ── Arena ───────────────────────────────────────────────────────────────────

export const ARENA_RADIUS = 7;
export const ARENA_FLOOR_THICKNESS = 5;
export const ARENA_FLOOR_HALF_HEIGHT = ARENA_FLOOR_THICKNESS / 2; // 2.5
export const GROUND_PLANE = 1;
export const ARENA_FLOOR_CENTER_Y = -(ARENA_FLOOR_THICKNESS / 2) + GROUND_PLANE; // -1.5
export const ARENA_FLOOR_FRICTION = 0.25;
export const ARENA_SEGMENTS = 64; // visual only (client)

// ── Ball ────────────────────────────────────────────────────────────────────

export const BALL_RADIUS = 0.5;
export const BALL_DENSITY = 0.75;
export const BALL_RESTITUTION = 0.3;
export const BALL_FRICTION = 1.0;
export const LINEAR_DAMPING = 0.4;
export const ANGULAR_DAMPING = 0.01;

// ── Movement ────────────────────────────────────────────────────────────────

export const TORQUE_STRENGTH = 0.025;
export const MAX_SPEED = 25;
export const DASH_FORCE = 1;
export const DASH_COOLDOWN = 0.35; // seconds (client-only prediction cooldown)

// ── Spawn ───────────────────────────────────────────────────────────────────

export const SPAWN_RADIUS = 2;
export const SPAWN_ANGLES = [
  Math.PI, // slot 0 — West
  0, // slot 1 — East
  -Math.PI / 2, // slot 2 — North
  Math.PI / 2, // slot 3 — South
] as const;

// ── Death / Respawn ─────────────────────────────────────────────────────────

export const DEATH_Y = GROUND_PLANE - 1;
export const RESPAWN_DELAY_S = 3; // seconds
export const RESPAWN_DELAY_TICKS = Math.round(RESPAWN_DELAY_S * PHYSICS_HZ);
export const RESPAWN_GRACE_S = 0.5; // seconds
export const RESPAWN_GRACE_TICKS = Math.round(RESPAWN_GRACE_S * PHYSICS_HZ);
export const RESPAWN_GRACE_MS = RESPAWN_GRACE_S * 1000; // milliseconds (client)

// ── Lives ───────────────────────────────────────────────────────────────────

export const MAX_LIVES = 5;

// ── Game flow ───────────────────────────────────────────────────────────────

export const GAME_START_COUNTDOWN = 3; // seconds
