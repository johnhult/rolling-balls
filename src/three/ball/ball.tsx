import { useRef, useEffect, useMemo } from "react";
import type React from "react";
import { useFrame } from "@react-three/fiber";
import { RigidBody, RapierRigidBody } from "@react-three/rapier";
import * as THREE from "three";
import { makeStripeTexture } from "../helpers/helpers";
import { useSceneControls } from "../../hooks/useSceneControls";
import { useGameStore } from "../../store/useGameStore";
import { LOCAL_PLAYER_ID } from "../../game/gameConfig";
import { network } from "../../network/network";
import type { ReconciliationData } from "../../hooks/useNetworkSync";
import {
  BALL_RADIUS,
  BALL_DENSITY,
  BALL_RESTITUTION,
  SPAWN_ANGLES,
  RESPAWN_GRACE_MS,
} from "../../../shared/physicsConfig";

const FREE_MODE_RESPAWN_MS = 1000;
/** How many frames between lobby-phase position broadcasts (~10 Hz at 60 fps). */
const LOBBY_POSITION_INTERVAL = 6;
/** Spring strength for reconciling client position against server authority. */
const RECONCILE_SPRING_K = 8;
const RECONCILE_HARD_SNAP = 1.5;

interface BallProps {
  /** Color of the ball */
  color?: string;
  /** Whether this ball is controlled by the local player (prep for multiplayer) */
  isLocalPlayer?: boolean;
  /** Slot index 0–3, determines spawn position */
  playerIndex?: number;
  /** Written by useNetworkSync on each world-state; springs the ball back to server truth. */
  reconciliationRef?: React.RefObject<ReconciliationData | null>;
}

const ARROW_HOVER = BALL_RADIUS + 0.7; // height above ball centre

function Ball({
  color = "red",
  isLocalPlayer = true,
  playerIndex = 0,
  reconciliationRef,
}: BallProps) {
  const rigidBodyRef = useRef<RapierRigidBody>(null);
  const arrowRef = useRef<THREE.ArrowHelper>(null);
  const tickRef = useRef(0);
  const seqRef = useRef(0);
  // Single source of truth for the ball's current facing direction
  const direction = useRef(new THREE.Vector3(0, 0, 1));
  const hasMovedOnce = useRef(false);
  const gameCountdown = useGameStore((s) => s.gameCountdown);

  const {
    spawnRadius,
    groundPlane,
    arrow,
    torqueStrength,
    linearDamping,
    angularDamping,
    dashForce,
    dashCooldown,
    maxSpeed,
    respawnDelay,
  } = useSceneControls();

  const SPAWN_Y = groundPlane + BALL_RADIUS;

  const angle = SPAWN_ANGLES[playerIndex] ?? SPAWN_ANGLES[0];
  const spawnPosition = useMemo<[number, number, number]>(
    () => [
      Math.cos(angle) * spawnRadius,
      SPAWN_Y,
      Math.sin(angle) * spawnRadius,
    ],
    [angle, spawnRadius, SPAWN_Y],
  );

  const stripeTexture = useMemo(() => makeStripeTexture(color), [color]);

  useEffect(() => () => stripeTexture.dispose(), [stripeTexture]);

  const arrowHelper = useMemo(() => {
    return new THREE.ArrowHelper(
      new THREE.Vector3(0, 0, 1), // initial direction
      new THREE.Vector3(0, 0, 0), // origin — updated every frame
      0.8, // length
      "#ffff00", // colour
      0.28, // headLength
      0.16, // headWidth
    );
  }, []);

  useEffect(() => () => arrowHelper.dispose(), [arrowHelper]);

  // Rapier doesn't react to prop changes on a mounted RigidBody — apply imperatively
  useEffect(() => {
    rigidBodyRef.current?.setLinearDamping(linearDamping);
  }, [linearDamping]);
  useEffect(() => {
    rigidBodyRef.current?.setAngularDamping(angularDamping);
  }, [angularDamping]);

  // When slot index changes (e.g. joining player gets real slot from server),
  // teleport ball to the correct spawn so it doesn't overlap another player.
  const prevSlotRef = useRef(playerIndex);
  useEffect(() => {
    if (playerIndex === prevSlotRef.current) return;
    prevSlotRef.current = playerIndex;
    const rb = rigidBodyRef.current;
    if (!rb) return;
    rb.setTranslation(
      { x: spawnPosition[0], y: spawnPosition[1], z: spawnPosition[2] },
      true,
    );
    rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
    rb.setAngvel({ x: 0, y: 0, z: 0 }, true);
  }, [playerIndex, spawnPosition]);

  // When the game countdown starts, teleport ball back to its spawn position
  // and zero all velocity so everyone begins from a clean state.
  useEffect(() => {
    if (gameCountdown === null || !rigidBodyRef.current) return;
    const rb = rigidBodyRef.current;
    rb.setTranslation(
      { x: spawnPosition[0], y: spawnPosition[1], z: spawnPosition[2] },
      true,
    );
    rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
    rb.setAngvel({ x: 0, y: 0, z: 0 }, true);
    hasMovedOnce.current = false;
    isDead.current = false;
    lastSentInput.current = null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameCountdown !== null]); // fire once when countdown transitions from null → number

  // Track which keys are held with a ref to avoid stale closures in useFrame
  const keys = useRef({ w: false, a: false, s: false, d: false });
  const dashReadyAt = useRef(0); // timestamp (ms) when next dash is available
  // Keep leva values accessible in event listeners without stale closures
  const dashForceRef = useRef(dashForce);
  const dashCooldownRef = useRef(dashCooldown);
  const respawnDelayRef = useRef(respawnDelay);
  // Dead-state tracking
  const isDead = useRef(false);
  const respawnAt = useRef(0); // timestamp (ms) when respawn fires
  const graceUntil = useRef(0); // timestamp (ms) — immune to death until this time
  // Track last sent input vector to avoid redundant network sends.
  // Re-sends only when direction changes meaningfully or movement starts/stops.
  const lastSentInput = useRef<[number, number] | null>(null);
  useEffect(() => {
    dashForceRef.current = dashForce;
  }, [dashForce]);
  useEffect(() => {
    dashCooldownRef.current = dashCooldown;
  }, [dashCooldown]);
  useEffect(() => {
    respawnDelayRef.current = respawnDelay;
  }, [respawnDelay]);

  useEffect(() => {
    if (!isLocalPlayer) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k in keys.current)
        keys.current[k as keyof typeof keys.current] = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k in keys.current)
        keys.current[k as keyof typeof keys.current] = false;
    };
    const onDash = (e: KeyboardEvent) => {
      if (e.code !== "Space") return;
      e.preventDefault();
      if (isDead.current) return;
      const now = performance.now();
      if (!rigidBodyRef.current || now < dashReadyAt.current) return;
      const dir = direction.current;
      const force = dashForceRef.current;
      seqRef.current++;
      network.sendDash([dir.x, dir.z], seqRef.current);
      rigidBodyRef.current.applyImpulse(
        { x: dir.x * force, y: 0, z: dir.z * force },
        true,
      );
      dashReadyAt.current = now + dashCooldownRef.current * 1000;
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("keydown", onDash);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("keydown", onDash);
    };
  }, [isLocalPlayer]);

  useFrame(({ camera }, delta) => {
    if (!isLocalPlayer || !rigidBodyRef.current) return;

    const now = performance.now();
    tickRef.current++;

    // Freeze ball during pre-game countdown — continuously pin to spawn
    // so Rapier physics steps don't let it drift.
    if (gameCountdown !== null && gameCountdown > 0) {
      const rb = rigidBodyRef.current;
      rb.setTranslation(
        { x: spawnPosition[0], y: spawnPosition[1], z: spawnPosition[2] },
        true,
      );
      rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
      rb.setAngvel({ x: 0, y: 0, z: 0 }, true);
      return;
    }
    if (
      useGameStore.getState().screen !== "game" &&
      tickRef.current % LOBBY_POSITION_INTERVAL === 0
    ) {
      const rb = rigidBodyRef.current;
      const pos = rb.translation();
      const rot = rb.rotation();
      const linvel = rb.linvel();
      const angvel = rb.angvel();
      network.sendLobbyPosition({
        tick: tickRef.current,
        position: [pos.x, pos.y, pos.z],
        quaternion: [rot.x, rot.y, rot.z, rot.w],
        linearVelocity: [linvel.x, linvel.y, linvel.z],
        angularVelocity: [angvel.x, angvel.y, angvel.z],
      });
    }

    // --- Server reconciliation (spring toward authoritative position + velocity) ---
    if (reconciliationRef?.current) {
      const rb = rigidBodyRef.current;
      const rData = reconciliationRef.current;
      const snap = rData.snap;
      const pos = rb.translation();
      const ex = snap.position[0] - pos.x;
      const ey = snap.position[1] - pos.y;
      const ez = snap.position[2] - pos.z;
      const drift = Math.sqrt(ex * ex + ey * ey + ez * ez);

      const svx = snap.linearVelocity[0];
      const svy = snap.linearVelocity[1];
      const svz = snap.linearVelocity[2];
      const linvel = rb.linvel();

      if (drift > RECONCILE_HARD_SNAP) {
        // Hard snap: teleport position and override velocity entirely.
        rb.setTranslation(
          { x: snap.position[0], y: snap.position[1], z: snap.position[2] },
          true,
        );
        rb.setLinvel({ x: svx, y: svy, z: svz }, true);
      } else {
        // Soft spring: blend position error into velocity correction.
        if (drift > 0.05) {
          const scale = RECONCILE_SPRING_K * delta;
          rb.setLinvel(
            {
              x: linvel.x + ex * scale,
              y: linvel.y + ey * scale,
              z: linvel.z + ez * scale,
            },
            true,
          );
        }
        // Velocity reconciliation — only for sudden server-side impulses (collisions,
        // dashes resolved on server). Normal movement lag between client prediction
        // and server keeps velocity error below ~1.5 m/s; a collision adds 2+ m/s
        // instantly, so we only spring-correct above that threshold.
        const vex = svx - linvel.x;
        const vey = svy - linvel.y;
        const vez = svz - linvel.z;
        const velErr = Math.sqrt(vex * vex + vey * vey + vez * vez);
        if (velErr > 2.5) {
          const vScale = RECONCILE_SPRING_K * delta;
          const curVel = rb.linvel();
          rb.setLinvel(
            {
              x: curVel.x + vex * vScale,
              y: curVel.y + vey * vScale,
              z: curVel.z + vez * vScale,
            },
            true,
          );
        }
      }
      // consume — will be re-written on next world-state
      (
        reconciliationRef as React.MutableRefObject<ReconciliationData | null>
      ).current = null;
    }

    // --- Respawn after death timer ---
    if (isDead.current) {
      if (now >= respawnAt.current) {
        rigidBodyRef.current.setTranslation(
          { x: spawnPosition[0], y: spawnPosition[1], z: spawnPosition[2] },
          true,
        );
        rigidBodyRef.current.setLinvel({ x: 0, y: 0, z: 0 }, true);
        rigidBodyRef.current.setAngvel({ x: 0, y: 0, z: 0 }, true);
        hasMovedOnce.current = false;
        isDead.current = false;
        graceUntil.current = now + RESPAWN_GRACE_MS;
      }
    }

    const { w, a, s, d } = keys.current;
    let inputDir: THREE.Vector3 | null = null;
    const pos = rigidBodyRef.current.translation();

    // --- Death trigger: lose control, start respawn timer ---
    if (
      !isDead.current &&
      pos.y <= groundPlane - 1 &&
      now >= graceUntil.current
    ) {
      // Ball keeps its momentum — player just loses control until respawn.
      lastSentInput.current = null; // force re-send of held keys after respawn
      isDead.current = true;
      const isFreeMode = useGameStore.getState().screen !== "game";
      respawnAt.current =
        now +
        (isFreeMode ? FREE_MODE_RESPAWN_MS : respawnDelayRef.current * 1000);
      if (isLocalPlayer && !isFreeMode) {
        // In multiplayer the server is authoritative — it will emit
        // "player-died" which sets the correct lives value.  Only
        // deduct locally in offline / solo mode.
        if (!network.getSocketId()) {
          useGameStore.getState().loseLife(LOCAL_PLAYER_ID);
        }
      }
    }

    if (!isDead.current) {
      arrowHelper.position.set(pos.x, pos.y + ARROW_HOVER, pos.z);
    }

    // --- Compute input direction & send to server (always, even while dead) ---
    if (w || a || s || d) {
      const camForward = camera
        .getWorldDirection(new THREE.Vector3())
        .setY(0)
        .normalize();
      const camRight = new THREE.Vector3(-camForward.z, 0, camForward.x);

      const dir = new THREE.Vector3();
      if (w) dir.addScaledVector(camForward, 1);
      if (s) dir.addScaledVector(camForward, -1);
      if (d) dir.addScaledVector(camRight, 1);
      if (a) dir.addScaledVector(camRight, -1);

      if (dir.lengthSq() > 0) {
        dir.normalize();
        inputDir = dir;
        // Only send over the network when direction has changed meaningfully
        const prev = lastSentInput.current;
        const changed =
          !prev ||
          Math.abs(prev[0] - dir.x) > 0.01 ||
          Math.abs(prev[1] - dir.z) > 0.01;
        if (changed) {
          seqRef.current++;
          network.sendInput([dir.x, dir.z], tickRef.current, seqRef.current);
          lastSentInput.current = [dir.x, dir.z];
        }
        // Apply torque only when alive
        if (!isDead.current) {
          const angVel = rigidBodyRef.current.angvel();
          const angSpeed = Math.sqrt(
            angVel.x ** 2 + angVel.y ** 2 + angVel.z ** 2,
          );
          if (angSpeed < maxSpeed) {
            const torque = new THREE.Vector3(dir.z, 0, -dir.x).multiplyScalar(
              torqueStrength,
            );
            rigidBodyRef.current.applyTorqueImpulse(torque, true);
          }
        }
      }
    } else if (lastSentInput.current !== null) {
      // Keys just released — immediately tell server to stop applying torque
      seqRef.current++;
      network.sendInput([0, 0], tickRef.current, seqRef.current);
      lastSentInput.current = null;
    }

    // --- Arrow direction priority: input > angVel > last known ---
    if (inputDir) {
      direction.current.copy(inputDir);
      hasMovedOnce.current = true;
    } else {
      const angVel = rigidBodyRef.current.angvel();
      const angVelFlat = new THREE.Vector3(-angVel.z, 0, angVel.x);
      if (angVelFlat.lengthSq() > 0.001) {
        direction.current.copy(angVelFlat.normalize());
        hasMovedOnce.current = true;
      } else if (!hasMovedOnce.current) {
        // No movement yet — point toward world origin on XZ
        const toOrigin = new THREE.Vector3(-pos.x, 0, -pos.z);
        if (toOrigin.lengthSq() > 0.0001) {
          direction.current.copy(toOrigin.normalize());
        }
      }
    }

    arrowHelper.setDirection(direction.current);
  });

  return (
    <>
      <RigidBody
        ref={rigidBodyRef}
        colliders="ball"
        position={spawnPosition}
        linearDamping={linearDamping}
        angularDamping={angularDamping}
        restitution={BALL_RESTITUTION}
        density={BALL_DENSITY}
      >
        <mesh castShadow>
          <sphereGeometry args={[BALL_RADIUS, 32, 32]} />
          <meshStandardMaterial map={stripeTexture} />
        </mesh>
      </RigidBody>
      {/* Sits outside RigidBody so it never inherits the ball's rotation */}
      {arrow && <primitive ref={arrowRef} object={arrowHelper} />}
    </>
  );
}

export default Ball;
