import { RigidBody, CylinderCollider } from "@react-three/rapier";
import {
  ARENA_RADIUS,
  ARENA_FLOOR_THICKNESS,
  ARENA_SEGMENTS,
  ARENA_FLOOR_FRICTION,
} from "../../../shared/physicsConfig";

interface ArenaProps {
  groundPlane?: number;
}

function Arena({ groundPlane = 1 }: ArenaProps) {
  return (
    <group position={[0, -(ARENA_FLOOR_THICKNESS / 2) + groundPlane, 0]}>
      {/* Floor */}
      <RigidBody type="fixed" colliders={false} position={[0, 0, 0]}>
        <CylinderCollider
          args={[ARENA_FLOOR_THICKNESS / 2, ARENA_RADIUS]}
          friction={ARENA_FLOOR_FRICTION}
        />
        <mesh receiveShadow castShadow>
          <cylinderGeometry
            args={[
              ARENA_RADIUS,
              ARENA_RADIUS,
              ARENA_FLOOR_THICKNESS,
              ARENA_SEGMENTS,
            ]}
          />
          <meshStandardMaterial color="#008787" />
        </mesh>
      </RigidBody>
    </group>
  );
}

export default Arena;
