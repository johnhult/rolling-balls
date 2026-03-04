import { useMemo } from "react";
import { createOceanShader } from "../shaders/oceanShader";

/** Size of the water plane — should be at least as large as the ocean floor. */
const WATER_SIZE = 200;
/** Y position of the water surface (just below the arena ground plane). */
const WATER_Y = -0.5;

// ── Colour / depth knobs ──────────────────────────────────────────────
const SHALLOW_COLOR: [number, number, number] = [0.15, 0.65, 0.68]; // teal-cyan
// const SHALLOW_COLOR: [number, number, number] = [0, 1, 0]; // teal-cyan
const DEEP_COLOR: [number, number, number] = [0.02, 0.18, 0.28]; // dark blue
// const DEEP_COLOR: [number, number, number] = [1, 0, 0]; // dark blue
const DISPLACEMENT_COLOR: [number, number, number] = [0.55, 0.95, 1.0]; // bright cyan at wave peaks
const MAX_DEPTH = 4.0; // world-units of water before "fully deep"
const WAVE_DISPLACEMENT = 1.0; // maximum vertical displacement of the water surface
const WAVE_SPEED = 0.5; // animation speed multiplier

// ── Voronoi noise layers ──────────────────────────────────────────────
const VORONOI_1_SIZE = 0.1; // spatial frequency of primary voronoi cells
const VORONOI_1_DIR: [number, number] = [0.5, 0.07]; // scroll direction (x, y)
const VORONOI_1_INTENSITY = 0.4; // noise intensity of primary voronoi
// const VORONOI_1_INTENSITY = 0; // noise intensity of primary voronoi
const WARP_1_SIZE = 0.03; // spatial frequency of warp noise for voronoi 1
const WARP_1_INTENSITY = 1.5; // how much the warp distorts voronoi 1

const VORONOI_2_SIZE = 0.18; // spatial frequency of secondary (finer) voronoi
const VORONOI_2_DIR: [number, number] = [0.4, 0.12]; // scroll direction (x, y)
const VORONOI_2_INTENSITY = 0.25; // noise intensity of secondary voronoi
// const VORONOI_2_INTENSITY = 0; // noise intensity of secondary voronoi
const WARP_2_SIZE = 0.25; // spatial frequency of warp noise for voronoi 2
const WARP_2_INTENSITY = 0.2; // how much the warp distorts voronoi 2

function Ocean() {
  const { material } = useMemo(
    () =>
      createOceanShader({
        shallowColor: SHALLOW_COLOR,
        deepColor: DEEP_COLOR,
        displacementColor: DISPLACEMENT_COLOR,
        maxDepth: MAX_DEPTH,
        waveDisplacement: WAVE_DISPLACEMENT,
        speed: WAVE_SPEED,
        voronoi1Size: VORONOI_1_SIZE,
        voronoi1Dir: VORONOI_1_DIR,
        voronoi1Intensity: VORONOI_1_INTENSITY,
        warp1Size: WARP_1_SIZE,
        warp1Intensity: WARP_1_INTENSITY,
        voronoi2Size: VORONOI_2_SIZE,
        voronoi2Dir: VORONOI_2_DIR,
        voronoi2Intensity: VORONOI_2_INTENSITY,
        warp2Size: WARP_2_SIZE,
        warp2Intensity: WARP_2_INTENSITY,
      }),
    [],
  );

  // Build 3×3 grid: center tile (0,0) has full geometry, surrounding tiles are flat
  const tiles = useMemo(() => {
    const result: {
      key: string;
      x: number;
      y: number;
      z: number;
      segments: number;
    }[] = [];
    for (let gx = -1; gx <= 1; gx++) {
      for (let gy = -1; gy <= 1; gy++) {
        const isCenter = gx === 0 && gy === 0;
        result.push({
          key: `${gx}_${gy}`,
          x: gx * WATER_SIZE,
          y: gy * WATER_SIZE,
          z: isCenter ? 0 : -0.5,
          segments: isCenter ? 512 : 1,
        });
      }
    }
    return result;
  }, []);

  return (
    <group position={[0, WATER_Y, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      {tiles.map((tile) => (
        <mesh
          key={tile.key}
          material={material}
          receiveShadow
          position={[tile.x, tile.y, tile.z]}
        >
          <planeGeometry
            args={[WATER_SIZE, WATER_SIZE, tile.segments, tile.segments]}
          />
        </mesh>
      ))}
    </group>
  );
}

export default Ocean;
