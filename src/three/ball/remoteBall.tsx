// ---------------------------------------------------------------------------
// remoteBall — entity interpolation
// ---------------------------------------------------------------------------
// Displays a remote player's ball using Gambetta-style entity interpolation:
//   - Uses a kinematic RigidBody so Three/Rapier renders the ball without
//     applying autonomous physics (the server owns the simulation).
//   - Every world-state packet that arrives is timestamped and pushed into
//     a per-player ring buffer by useNetworkSync.
//   - Each frame we pick the two buffer entries that bracket
//     (Date.now() - INTERP_DELAY) and lerp/slerp between them, producing a
//     smooth, physics-consistent path even under variable network latency.
// ---------------------------------------------------------------------------

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { RigidBody, type RapierRigidBody } from "@react-three/rapier";
import * as THREE from "three";
import { useSceneControls } from "../../hooks/useSceneControls";
import { makeStripeTexture } from "../helpers/helpers";
import type { SnapshotEntry } from "../../hooks/useNetworkSync";
import { SLOT_COLORS } from "../../game/gameConfig";
import { useGameStore } from "../../store/useGameStore";
import { BALL_RADIUS, SPAWN_ANGLES } from "../../../shared/physicsConfig";

export { SLOT_COLORS };

/**
 * How far behind wall-clock time we render (ms).
 * Must be greater than one server tick period (~16.7 ms at 60 Hz) so there are
 * almost always two bracketing snapshots available.
 */
const INTERP_DELAY = 30;

interface RemoteBallProps {
  playerId: string;
  slotIndex: number;
  snapshotBufferMap: React.RefObject<Map<string, SnapshotEntry[]>>;
}

// Reuse scratch objects to avoid GC pressure
const _pos = new THREE.Vector3();
const _posB = new THREE.Vector3();
const _rot = new THREE.Quaternion();
const _rotB = new THREE.Quaternion();

function RemoteBall({
  playerId,
  slotIndex,
  snapshotBufferMap,
}: RemoteBallProps) {
  const rigidBodyRef = useRef<RapierRigidBody>(null);
  const gameCountdown = useGameStore((s) => s.gameCountdown);

  const { spawnRadius, groundPlane } = useSceneControls();

  const color = SLOT_COLORS[slotIndex] ?? "#ffffff";
  const stripeTexture = useMemo(() => makeStripeTexture(color), [color]);
  useEffect(() => () => stripeTexture.dispose(), [stripeTexture]);

  const angle = SPAWN_ANGLES[slotIndex] ?? SPAWN_ANGLES[0];
  const spawnPos: [number, number, number] = [
    Math.cos(angle) * spawnRadius,
    groundPlane + BALL_RADIUS,
    Math.sin(angle) * spawnRadius,
  ];

  useFrame(() => {
    const rb = rigidBodyRef.current;
    if (!rb) return;

    // During countdown, pin remote balls to spawn
    if (gameCountdown !== null && gameCountdown > 0) {
      rb.setNextKinematicTranslation({
        x: spawnPos[0],
        y: spawnPos[1],
        z: spawnPos[2],
      });
      return;
    }

    const buf = snapshotBufferMap.current?.get(playerId);
    if (!buf || buf.length < 1) {
      // No data — snap to spawn (e.g. buffers cleared on game start)
      rb.setNextKinematicTranslation({
        x: spawnPos[0],
        y: spawnPos[1],
        z: spawnPos[2],
      });
      return;
    }

    // Single entry — just snap (e.g. first lobby-state)
    if (buf.length === 1) {
      const { snap } = buf[0];
      rb.setNextKinematicTranslation({
        x: snap.position[0],
        y: snap.position[1],
        z: snap.position[2],
      });
      rb.setNextKinematicRotation({
        x: snap.quaternion[0],
        y: snap.quaternion[1],
        z: snap.quaternion[2],
        w: snap.quaternion[3],
      });
      return;
    }

    const renderTime = Date.now() - INTERP_DELAY;
    const newest = buf[buf.length - 1];

    // Dead reckoning: renderTime has overshot the buffer (no fresh snapshot yet).
    // Extrapolate from the newest snapshot using its velocity so the ball keeps
    // moving smoothly instead of freezing until the next packet arrives.
    if (renderTime >= newest.receivedAt) {
      const dt = (renderTime - newest.receivedAt) / 1000; // seconds
      const { snap } = newest;
      const [vx, vy, vz] = snap.linearVelocity;
      _pos.set(
        snap.position[0] + vx * dt,
        snap.position[1] + vy * dt,
        snap.position[2] + vz * dt,
      );
      rb.setNextKinematicTranslation({ x: _pos.x, y: _pos.y, z: _pos.z });
      // Rotation: extrapolate using angular velocity
      const [ax, ay, az] = snap.angularVelocity;
      const angleStep = Math.sqrt(ax * ax + ay * ay + az * az) * dt;
      if (angleStep > 0.0001) {
        _rot.set(
          snap.quaternion[0],
          snap.quaternion[1],
          snap.quaternion[2],
          snap.quaternion[3],
        );
        const axis = new THREE.Vector3(ax, ay, az).normalize();
        _rotB.setFromAxisAngle(axis, angleStep);
        _rot.premultiply(_rotB);
        rb.setNextKinematicRotation({
          x: _rot.x,
          y: _rot.y,
          z: _rot.z,
          w: _rot.w,
        });
      }
      return;
    }

    // Normal interpolation: find the pair of entries bracketing renderTime
    let lower = buf[0];
    let upper = buf[1];
    for (let i = 1; i < buf.length; i++) {
      if (buf[i].receivedAt <= renderTime) {
        lower = buf[i];
        upper = buf[Math.min(i + 1, buf.length - 1)];
      } else {
        break;
      }
    }

    const span = upper.receivedAt - lower.receivedAt;
    const t =
      span > 0 ? Math.min((renderTime - lower.receivedAt) / span, 1) : 1;

    const lp = lower.snap.position;
    const up = upper.snap.position;
    _pos.set(lp[0], lp[1], lp[2]);
    _posB.set(up[0], up[1], up[2]);
    _pos.lerp(_posB, t);

    const lq = lower.snap.quaternion;
    const uq = upper.snap.quaternion;
    _rot.set(lq[0], lq[1], lq[2], lq[3]);
    _rotB.set(uq[0], uq[1], uq[2], uq[3]);
    _rot.slerp(_rotB, t);

    rb.setNextKinematicTranslation({ x: _pos.x, y: _pos.y, z: _pos.z });
    rb.setNextKinematicRotation({ x: _rot.x, y: _rot.y, z: _rot.z, w: _rot.w });
  });

  return (
    <RigidBody
      ref={rigidBodyRef}
      type="kinematicPosition"
      colliders="ball"
      position={spawnPos}
    >
      <mesh castShadow>
        <sphereGeometry args={[BALL_RADIUS, 32, 32]} />
        <meshStandardMaterial map={stripeTexture} />
      </mesh>
    </RigidBody>
  );
}

export default RemoteBall;
