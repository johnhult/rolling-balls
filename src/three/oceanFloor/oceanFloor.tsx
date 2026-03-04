import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { RigidBody, ConeCollider } from "@react-three/rapier";
import { RingGeometry } from "three";
import { createOceanFloorShader } from "../shaders/oceanFloorShader";

const FLOOR_SIZE = 200;
const FLOOR_Y = -1;
const PHI_SEGMENTS = 64;
const DROP_PER_RING = 0.5; // metres each ring drops
const TOTAL_DROP = PHI_SEGMENTS * DROP_PER_RING; // 6.4m

function makeFloorGeometry() {
  const geo = new RingGeometry(0.01, FLOOR_SIZE / 2, 96, PHI_SEGMENTS);
  const pos = geo.attributes.position;
  const outerR = FLOOR_SIZE / 2;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const dist = Math.sqrt(x * x + y * y);
    // Normalise distance → ring index, then drop. Geometry Z becomes world -Y after rotation.
    const drop = (dist / outerR) * PHI_SEGMENTS * DROP_PER_RING;
    pos.setZ(i, -drop);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function OceanFloor() {
  const { material, uniforms } = useMemo(() => createOceanFloorShader(), []);
  const geometry = useMemo(() => makeFloorGeometry(), []);
  // Store in a ref so useFrame can mutate without triggering the React compiler
  // "cannot modify a value passed to a hook" warning.
  const uniformsRef = useRef(uniforms);

  useFrame(({ clock }) => {
    uniformsRef.current.time.value = clock.getElapsedTime();
  });

  return (
    <RigidBody type="fixed" colliders={false} position={[0, FLOOR_Y, 0]}>
      <ConeCollider
        args={[TOTAL_DROP / 2, FLOOR_SIZE / 2]}
        position={[0, -TOTAL_DROP / 2, 0]}
      />
      {/* Disc with concentric rings, each dropping 0.1m */}
      <mesh
        receiveShadow
        rotation={[-Math.PI / 2, 0, 0]}
        material={material}
        geometry={geometry}
      />
    </RigidBody>
  );
}

export default OceanFloor;
