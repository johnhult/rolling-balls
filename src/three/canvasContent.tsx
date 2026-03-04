import { Physics } from "@react-three/rapier";
import Arena from "./arena/arena";
import Ball from "./ball/ball";
import RemoteBall, { SLOT_COLORS } from "./ball/remoteBall";
import OceanFloor from "./oceanFloor/oceanFloor";
import Ocean from "./ocean/ocean";
import SceneCamera from "./sceneCamera/sceneCamera";
import { Environment, Plane, useHelper } from "@react-three/drei";
import { useSceneControls } from "../hooks/useSceneControls";
import hdriUrl from "../assets/hdri/sunflowers_puresky_1k.hdr?url";
import { useNetworkSync } from "../hooks/useNetworkSync";
import type {
  SnapshotEntry,
  ReconciliationData,
} from "../hooks/useNetworkSync";
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type React from "react";
import { CameraHelper, DirectionalLight, DirectionalLightHelper } from "three";
import { createGridShader } from "./shaders/gridShader";
import { useGameStore } from "../store/useGameStore";

const FOG_NEAR_DISTANCE = 40;
const FOG_FAR_DISTANCE = 60;
const SHADOW_DISTANCE = 10;

/** Shows a CameraHelper for a directional light's shadow frustum. */
function ShadowCameraHelper({
  lightRef,
}: {
  lightRef: React.RefObject<DirectionalLight | null>;
}) {
  const { scene } = useThree();
  const helperRef = useRef<CameraHelper | null>(null);
  useEffect(() => {
    const light = lightRef.current;
    if (!light) return;
    const helper = new CameraHelper(light.shadow.camera);
    scene.add(helper);
    helperRef.current = helper;
    return () => {
      scene.remove(helper);
      helper.dispose();
      helperRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useFrame(() => helperRef.current?.update());
  return null;
}

function CanvasContent() {
  const {
    groundPlane,
    lightDebug,
    lightRotate,
    shadowCameraDebug,
    axesHelper,
  } = useSceneControls();

  const snapshotBufferMap = useRef<Map<string, SnapshotEntry[]>>(new Map());
  const reconciliationRef = useRef<ReconciliationData | null>(null);
  useNetworkSync(reconciliationRef, snapshotBufferMap);
  const remotePlayers = useGameStore((s) => s.remotePlayers);
  const mySlotIndex = useGameStore((s) => s.mySlotIndex);
  const dirLightRef = useRef<DirectionalLight>(null);
  useHelper(
    (lightDebug ? dirLightRef : null) as React.RefObject<DirectionalLight>,
    DirectionalLightHelper,
    2,
  );
  useFrame(({ clock }) => {
    if (!dirLightRef.current || !lightRotate) return;
    const t = clock.getElapsedTime();
    const radius = 10;
    dirLightRef.current.position.set(
      Math.cos(t * 0.4) * radius,
      8,
      Math.sin(t * 0.4) * radius,
    );
  });
  const gridMaterial = useMemo(
    () => createGridShader({ majorGridDiv: 10 }),
    [],
  );

  return (
    <>
      <SceneCamera />
      <Environment
        background={false}
        backgroundBlurriness={0.2}
        environmentIntensity={0.5}
        backgroundIntensity={1}
        environmentRotation={[0, 0, 0]}
        files={hdriUrl}
      />
      <fog
        attach="fog"
        args={["#afab89", FOG_NEAR_DISTANCE, FOG_FAR_DISTANCE]}
      />
      <ambientLight intensity={0.1} />
      <directionalLight
        ref={dirLightRef}
        position={[5, 5, 5]}
        intensity={1}
        castShadow
        shadow-mapSize={[2048, 2048]}
      >
        <orthographicCamera
          attach="shadow-camera"
          args={[
            -SHADOW_DISTANCE,
            SHADOW_DISTANCE,
            SHADOW_DISTANCE,
            -SHADOW_DISTANCE,
            0.1,
            40,
          ]}
        />
      </directionalLight>
      {axesHelper && <axesHelper args={[5]} position={[0, groundPlane, 0]} />}
      {shadowCameraDebug && <ShadowCameraHelper lightRef={dirLightRef} />}
      <Physics debug>
        <Arena groundPlane={groundPlane} />
        <Ball
          isLocalPlayer
          playerIndex={mySlotIndex}
          color={SLOT_COLORS[mySlotIndex]}
          reconciliationRef={reconciliationRef}
        />
        {remotePlayers.map((p) => (
          <RemoteBall
            key={p.id}
            playerId={p.id}
            slotIndex={p.slotIndex}
            snapshotBufferMap={snapshotBufferMap}
          />
        ))}
        <OceanFloor />
      </Physics>
      <Ocean />
      <Plane
        args={[100, 100]}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.01, 0]}
        material={gridMaterial}
      />
    </>
  );
}

export default CanvasContent;
