import { useEffect } from "react";
import { useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { useSceneControls } from "../../hooks/useSceneControls";
import { ARENA_RADIUS, GROUND_PLANE } from "../../../shared/physicsConfig";

/** Extra margin (world units) so balls near the edge aren't clipped. */
const FIT_MARGIN = 2;

/**
 * Compute the camera distance along its look-axis so the full arena
 * (+ margin) fits in the smaller viewport dimension.
 */
function fitDistance(fovDeg: number, aspect: number): number {
  const extent = ARENA_RADIUS + FIT_MARGIN;
  const vFov = (fovDeg * Math.PI) / 180;
  const distForV = extent / Math.tan(vFov / 2);
  const distForH = extent / (Math.tan(vFov / 2) * aspect);
  return Math.max(distForV, distForH);
}

function SceneCamera() {
  const { cameraEnable, cameraTilt } = useSceneControls();
  const { camera, size } = useThree();

  useEffect(() => {
    const fov = "fov" in camera ? (camera as any).fov : 50;
    const aspect = size.width / size.height;
    const dist = fitDistance(fov, aspect);
    const tiltRad = (cameraTilt * Math.PI) / 180;

    const y = Math.cos(tiltRad) * dist + GROUND_PLANE;
    const z = Math.sin(tiltRad) * dist;
    camera.position.set(0, y, z);
    camera.lookAt(0, GROUND_PLANE, 0);
    camera.updateProjectionMatrix();
  }, [camera, size.width, size.height, cameraTilt]);

  return (
    <OrbitControls
      target={[0, GROUND_PLANE, 0]}
      enableRotate={cameraEnable}
      enableZoom={cameraEnable}
      enablePan={cameraEnable}
    />
  );
}

export default SceneCamera;
