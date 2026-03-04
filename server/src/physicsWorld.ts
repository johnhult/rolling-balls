// ---------------------------------------------------------------------------
// LobbyPhysicsWorld
// ---------------------------------------------------------------------------
// Authoritative Rapier physics simulation for one lobby.
// All physics constants are imported from the shared config.
// ---------------------------------------------------------------------------

import RAPIER from "@dimforge/rapier3d-compat";
import type { PlayerStateSnapshot } from "../../shared/events.ts";
import {
  PHYSICS_HZ,
  STEPS_PER_TICK,
  ARENA_RADIUS,
  ARENA_FLOOR_HALF_HEIGHT,
  ARENA_FLOOR_CENTER_Y,
  ARENA_FLOOR_FRICTION,
  BALL_RADIUS,
  BALL_DENSITY,
  BALL_RESTITUTION,
  BALL_FRICTION,
  LINEAR_DAMPING,
  ANGULAR_DAMPING,
  TORQUE_STRENGTH,
  MAX_SPEED,
  DASH_FORCE,
  SPAWN_RADIUS,
  SPAWN_ANGLES,
  GROUND_PLANE,
  DEATH_Y,
  RESPAWN_DELAY_TICKS,
  RESPAWN_GRACE_TICKS,
  MAX_LIVES,
} from "../../shared/physicsConfig.ts";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface BallEntry {
  rigidBody: RAPIER.RigidBody;
  lastSeq: number;
  /** Sticky input — persists across ticks until a [0,0] stop signal arrives. */
  stickyInput: { ix: number; iz: number } | null;
  /** Slot index — needed to compute spawn position for respawn. */
  slotIndex: number;
  /** Ticks remaining until respawn. 0 = alive and playing. */
  respawnCountdown: number;
  /** Grace ticks remaining after respawn — immune to death. */
  graceCountdown: number;
  /** Remaining lives. Starts at MAX_LIVES. */
  lives: number;
}

export interface DeathEvent {
  playerId: string;
  livesRemaining: number;
}

interface QueuedInput {
  inputVector: [number, number];
  seq: number;
}

interface QueuedDash {
  direction: [number, number];
  seq: number;
}

export interface WorldSnapshot {
  tick: number;
  lastProcessedSeq: Record<string, number>;
  balls: Record<string, PlayerStateSnapshot>;
}

// ---------------------------------------------------------------------------
// WASM init — runs once at module import (top-level await, ESM only)
// ---------------------------------------------------------------------------

await RAPIER.init();

// ---------------------------------------------------------------------------
// LobbyPhysicsWorld
// ---------------------------------------------------------------------------

export class LobbyPhysicsWorld {
  private world: RAPIER.World;
  private balls = new Map<string, BallEntry>();
  private inputQueues = new Map<string, QueuedInput[]>();
  private dashQueues = new Map<string, QueuedDash[]>();
  private tick = 0;

  constructor() {
    this.world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    this.world.timestep = 1 / PHYSICS_HZ;

    // Arena floor — fixed cylinder collider matching arena.tsx
    const floorBodyDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(
      0,
      ARENA_FLOOR_CENTER_Y,
      0,
    );
    const floorBody = this.world.createRigidBody(floorBodyDesc);
    this.world.createCollider(
      RAPIER.ColliderDesc.cylinder(
        ARENA_FLOOR_HALF_HEIGHT,
        ARENA_RADIUS,
      ).setFriction(ARENA_FLOOR_FRICTION),
      floorBody,
    );
  }

  // ── Ball management ───────────────────────────────────────────────────

  addBall(playerId: string, slotIndex: number): void {
    const angle = SPAWN_ANGLES[slotIndex] ?? SPAWN_ANGLES[0];
    const x = Math.cos(angle) * SPAWN_RADIUS;
    const y = GROUND_PLANE + BALL_RADIUS;
    const z = Math.sin(angle) * SPAWN_RADIUS;

    const bodyDesc = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(x, y, z)
      .setLinearDamping(LINEAR_DAMPING)
      .setAngularDamping(ANGULAR_DAMPING)
      .setCcdEnabled(true); // prevent tunneling at high speed (dash)

    const rigidBody = this.world.createRigidBody(bodyDesc);
    this.world.createCollider(
      RAPIER.ColliderDesc.ball(BALL_RADIUS)
        .setDensity(BALL_DENSITY)
        .setRestitution(BALL_RESTITUTION)
        .setFriction(BALL_FRICTION),
      rigidBody,
    );

    this.balls.set(playerId, {
      rigidBody,
      lastSeq: -1,
      stickyInput: null,
      slotIndex,
      respawnCountdown: 0,
      graceCountdown: 0,
      lives: MAX_LIVES,
    });
    this.inputQueues.set(playerId, []);
    this.dashQueues.set(playerId, []);
  }

  removeBall(playerId: string): void {
    const entry = this.balls.get(playerId);
    if (!entry) return;
    this.world.removeRigidBody(entry.rigidBody);
    this.balls.delete(playerId);
    this.inputQueues.delete(playerId);
    this.dashQueues.delete(playerId);
  }

  // ── Input queuing ─────────────────────────────────────────────────────

  queueInput(
    playerId: string,
    inputVector: [number, number],
    seq: number,
  ): void {
    this.inputQueues.get(playerId)?.push({ inputVector, seq });
  }

  queueDash(playerId: string, direction: [number, number], seq: number): void {
    this.dashQueues.get(playerId)?.push({ direction, seq });
  }

  // ── Simulation step ───────────────────────────────────────────────────

  /**
   * Apply all queued inputs, step the world STEPS_PER_TICK times, return snapshot.
   * Called at SERVER_HZ (every 50 ms).
   *
   * Input strategy: take the LATEST queued input vector (most recent key state)
   * and apply it once per sub-step. This matches the client which applies one
   * torque impulse per frame — so at 3 sub-steps per tick the accumulated torque
   * is identical to the client's 3 frames per 50 ms.
   * Applying all N queued inputs before stepping would give N× the torque.
   */
  step(): { world: WorldSnapshot; deaths: DeathEvent[] } {
    this.tick++;
    const deaths: DeathEvent[] = [];

    // Phase 1: drain queues, update sticky input per player, apply all dashes.
    for (const [playerId, entry] of this.balls) {
      // --- Grace period tick-down (invincibility after respawn) ---
      if (entry.graceCountdown > 0) entry.graceCountdown--;

      // --- Death detection: ball fell off arena ---
      const pos = entry.rigidBody.translation();
      if (
        entry.respawnCountdown === 0 &&
        entry.graceCountdown === 0 &&
        pos.y < DEATH_Y
      ) {
        entry.respawnCountdown = RESPAWN_DELAY_TICKS;
        entry.lives = Math.max(0, entry.lives - 1);
        deaths.push({ playerId, livesRemaining: entry.lives });
        // Ball keeps its momentum — player just loses control until respawn.
      }

      // --- Respawn tick-down ---
      if (entry.respawnCountdown > 0) {
        entry.respawnCountdown--;
        if (entry.respawnCountdown === 0) {
          // Teleport back to spawn
          const angle = SPAWN_ANGLES[entry.slotIndex] ?? SPAWN_ANGLES[0];
          const sx = Math.cos(angle) * SPAWN_RADIUS;
          const sy = GROUND_PLANE + BALL_RADIUS;
          const sz = Math.sin(angle) * SPAWN_RADIUS;
          entry.rigidBody.setTranslation({ x: sx, y: sy, z: sz }, true);
          entry.rigidBody.setLinvel({ x: 0, y: 0, z: 0 }, true);
          entry.rigidBody.setAngvel({ x: 0, y: 0, z: 0 }, true);
          entry.graceCountdown = RESPAWN_GRACE_TICKS;
        }
        // Still process queued inputs while dead so stickyInput stays
        // up to date with the player's held keys — ready to go on respawn.
        // Only dashes are discarded (can't dash while dead).
        {
          const inputs = this.inputQueues.get(playerId)!;
          if (inputs.length > 0) {
            const latest = inputs[inputs.length - 1];
            if (latest.seq > entry.lastSeq) entry.lastSeq = latest.seq;
            const [ix, iz] = latest.inputVector;
            entry.stickyInput = ix === 0 && iz === 0 ? null : { ix, iz };
          }
          this.inputQueues.set(playerId, []);
        }
        this.dashQueues.set(playerId, []);
        continue;
      }

      const inputs = this.inputQueues.get(playerId)!;
      const dashes = this.dashQueues.get(playerId)!;

      // Update sticky input with the most recent queued direction.
      // A [0,0] vector is the "stop" signal — clears the sticky input.
      // If the queue is empty the previous sticky input persists.
      if (inputs.length > 0) {
        const latest = inputs[inputs.length - 1];
        if (latest.seq > entry.lastSeq) entry.lastSeq = latest.seq;
        const [ix, iz] = latest.inputVector;
        if (ix === 0 && iz === 0) {
          entry.stickyInput = null;
        } else {
          entry.stickyInput = { ix, iz };
        }
      }
      this.inputQueues.set(playerId, []);

      // Dashes are discrete events — apply all of them once each.
      for (const dash of dashes) {
        const [dx, dz] = dash.direction;
        entry.rigidBody.applyImpulse(
          { x: dx * DASH_FORCE, y: 0, z: dz * DASH_FORCE },
          true,
        );
        if (dash.seq > entry.lastSeq) entry.lastSeq = dash.seq;
      }
      this.dashQueues.set(playerId, []);
    }

    // Phase 2: sub-step loop — apply input for every player, then advance world.
    // World is stepped AFTER all players receive their impulse, ensuring all
    // balls are in the same physics tick (collision detection works correctly).
    for (let i = 0; i < STEPS_PER_TICK; i++) {
      for (const [, entry] of this.balls) {
        if (entry.respawnCountdown > 0) continue; // dead — skip torque
        const input = entry.stickyInput;
        if (!input) continue;
        const angVel = entry.rigidBody.angvel();
        const angSpeed = Math.sqrt(
          angVel.x ** 2 + angVel.y ** 2 + angVel.z ** 2,
        );
        if (angSpeed < MAX_SPEED) {
          // Same torque formula as ball.tsx: axis = (dir.z, 0, -dir.x)
          entry.rigidBody.applyTorqueImpulse(
            {
              x: input.iz * TORQUE_STRENGTH,
              y: 0,
              z: -input.ix * TORQUE_STRENGTH,
            },
            true,
          );
        }
      }
      this.world.step();
    }

    return { world: this.snapshot(), deaths };
  }

  // ── Snapshot ──────────────────────────────────────────────────────────

  snapshot(): WorldSnapshot {
    const balls: Record<string, PlayerStateSnapshot> = {};
    const lastProcessedSeq: Record<string, number> = {};

    for (const [playerId, entry] of this.balls) {
      const pos = entry.rigidBody.translation();
      const rot = entry.rigidBody.rotation();
      const linvel = entry.rigidBody.linvel();
      const angvel = entry.rigidBody.angvel();

      balls[playerId] = {
        tick: this.tick,
        position: [pos.x, pos.y, pos.z],
        quaternion: [rot.x, rot.y, rot.z, rot.w],
        linearVelocity: [linvel.x, linvel.y, linvel.z],
        angularVelocity: [angvel.x, angvel.y, angvel.z],
      };
      lastProcessedSeq[playerId] = entry.lastSeq;
    }

    return { tick: this.tick, lastProcessedSeq, balls };
  }

  // ── Cleanup ───────────────────────────────────────────────────────────

  destroy(): void {
    this.world.free();
    this.balls.clear();
    this.inputQueues.clear();
    this.dashQueues.clear();
  }
}
