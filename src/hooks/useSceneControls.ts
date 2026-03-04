import { useControls, folder } from "leva";
import * as PC from "../../shared/physicsConfig";

/**
 * Leva debug controls for the scene.
 * Default values are imported from the shared physics config so they stay in
 * sync with the server. Tweak at runtime via Leva; production uses the defaults.
 */
export function useSceneControls() {
  const { spawnRadius, groundPlane, respawnDelay, axesHelper } = useControls({
    global: folder({
      debug: folder({
        axesHelper: { value: true, label: "axesHelper" },
      }),
      spawnRadius: {
        value: PC.SPAWN_RADIUS,
        min: 0.5,
        max: 10,
        step: 0.5,
        label: "spawnRadius",
      },
      groundPlane: {
        value: PC.GROUND_PLANE,
        min: -10,
        max: 10,
        step: 0.5,
        label: "groundPlane",
      },
      respawnDelay: {
        value: PC.RESPAWN_DELAY_S,
        min: 0.5,
        max: 10,
        step: 0.5,
        label: "respawnDelay",
      },
    }),
  });

  const { cameraEnable, cameraTilt, shadowCameraDebug } = useControls({
    camera: folder({
      cameraEnable: { value: true, label: "enable" },
      cameraTilt: {
        value: 35,
        min: 5,
        max: 90,
        step: 1,
        label: "tilt (deg)",
      },
      shadowCameraDebug: { value: false, label: "shadow cam" },
    }),
  });

  const { lightDebug, lightRotate } = useControls({
    light: folder({
      lightDebug: { value: false, label: "helper" },
      lightRotate: { value: false, label: "rotate" },
    }),
  });

  const {
    arrow,
    torqueStrength,
    linearDamping,
    angularDamping,
    dashForce,
    dashCooldown,
    maxSpeed,
  } = useControls({
    ball: folder({
      debug: folder({
        arrow: { value: true, label: "arrow" },
      }),
      torqueStrength: {
        value: PC.TORQUE_STRENGTH,
        min: 0.001,
        max: 0.2,
        step: 0.001,
      },
      linearDamping: { value: PC.LINEAR_DAMPING, min: 0, max: 1, step: 0.1 },
      angularDamping: { value: PC.ANGULAR_DAMPING, min: 0, max: 1, step: 0.01 },
      dashForce: {
        value: PC.DASH_FORCE,
        min: 1,
        max: 10,
        step: 0.5,
        label: "dashForce",
      },
      dashCooldown: {
        value: PC.DASH_COOLDOWN,
        min: 0.1,
        max: 5,
        step: 0.1,
        label: "dashCooldown",
      },
      maxSpeed: {
        value: PC.MAX_SPEED,
        min: 1,
        max: 50,
        step: 1,
        label: "maxSpeed",
      },
    }),
  });

  return {
    // global
    spawnRadius,
    groundPlane,
    respawnDelay,
    axesHelper,
    // camera
    cameraEnable,
    cameraTilt,
    // light
    lightDebug,
    lightRotate,
    shadowCameraDebug,
    // ball
    arrow,
    torqueStrength,
    linearDamping,
    angularDamping,
    dashForce,
    dashCooldown,
    maxSpeed,
  };
}
