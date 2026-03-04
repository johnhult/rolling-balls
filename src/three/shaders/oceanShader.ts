/**
 * oceanShader.ts — Stylized water surface (TSL / WebGPU).
 * Depth-buffer based colour gradient: thin water = teal, thick water = dark blue.
 */

import {
  Fn,
  uniform,
  vec2,
  vec3,
  vec4,
  float,
  mix,
  smoothstep,
  clamp,
  max,
  time,
  positionLocal,
  positionWorld,
  positionView,
  viewportDepthTexture,
  perspectiveDepthToViewZ,
  cameraNear,
  cameraFar,
  mx_fractal_noise_float,
  mx_worley_noise_float,
} from "three/tsl";
import { MeshStandardNodeMaterial, DoubleSide } from "three/webgpu";

// ---------------------------------------------------------------------------
// Exported shader factory
// ---------------------------------------------------------------------------

export interface OceanShaderOptions {
  shallowColor?: [number, number, number];
  deepColor?: [number, number, number];
  displacementColor?: [number, number, number];
  maxDepth?: number;
  waveDisplacement?: number;
  speed?: number;
  voronoi1Size?: number;
  voronoi1Dir?: [number, number];
  voronoi1Intensity?: number;
  warp1Size?: number;
  warp1Intensity?: number;
  voronoi2Size?: number;
  voronoi2Dir?: [number, number];
  voronoi2Intensity?: number;
  warp2Size?: number;
  warp2Intensity?: number;
}

export interface OceanShader {
  material: MeshStandardNodeMaterial;
  uniforms: {
    shallowColor: ReturnType<typeof uniform>;
    deepColor: ReturnType<typeof uniform>;
    maxDepth: ReturnType<typeof uniform>;
    speed: ReturnType<typeof uniform>;
  };
}

export function createOceanShader(opts: OceanShaderOptions = {}): OceanShader {
  // ── Colour palette (driven by uniforms) ──────────────────────────────
  const sc = opts.shallowColor ?? [0.15, 0.65, 0.68];
  const dc = opts.deepColor ?? [0.02, 0.18, 0.28];
  const uShallowColor = uniform(vec3(sc[0], sc[1], sc[2]));
  const uDeepColor = uniform(vec3(dc[0], dc[1], dc[2]));

  // Colour blended in at wave peaks
  const dsc = opts.displacementColor ?? [0.45, 0.85, 0.9];
  const uDisplacementColor = uniform(vec3(dsc[0], dsc[1], dsc[2]));

  // How many world-units of water thickness maps to "fully deep"
  const uMaxDepth = uniform(opts.maxDepth ?? 0.1);

  // Overall wave height scale
  const uWaveDisplacement = uniform(opts.waveDisplacement ?? 1.0);

  // Animation speed multiplier
  const uSpeed = uniform(opts.speed ?? 1.0);

  // Voronoi layer 1 — large cells
  const uVoronoi1Size = uniform(opts.voronoi1Size ?? 0.1);
  const v1d = opts.voronoi1Dir ?? [0.1, 0.07];
  const uVoronoi1Dir = uniform(vec2(v1d[0], v1d[1]));
  const uVoronoi1Intensity = uniform(opts.voronoi1Intensity ?? 0.4);
  const uWarp1Size = uniform(opts.warp1Size ?? 0.08);
  const uWarp1Intensity = uniform(opts.warp1Intensity ?? 1.5);

  // Voronoi layer 2 — smaller, more irregular, scrolls another direction
  const uVoronoi2Size = uniform(opts.voronoi2Size ?? 0.18);
  const v2d = opts.voronoi2Dir ?? [-0.08, 0.12];
  const uVoronoi2Dir = uniform(vec2(v2d[0], v2d[1]));
  const uVoronoi2Intensity = uniform(opts.voronoi2Intensity ?? 0.25);
  const uWarp2Size = uniform(opts.warp2Size ?? 0.15);
  const uWarp2Intensity = uniform(opts.warp2Intensity ?? 1.2);

  // ── Wave displacement function (shared between vertex & fragment) ───
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const computeWaveOffset = Fn(([px, py]: [any, any]) => {
    const t = time.mul(uSpeed);

    // Domain-warped voronoi layer 1
    const warpCoord1 = vec3(
      px.mul(uWarp1Size).add(t.mul(0.12)),
      py.mul(uWarp1Size).add(t.mul(0.08)),
      t.mul(0.06),
    );
    const warp1 = mx_fractal_noise_float(warpCoord1, 2, 2.0, 0.5).mul(
      uWarp1Intensity,
    );
    const v1Coord = vec3(
      px.mul(uVoronoi1Size).add(t.mul(uVoronoi1Dir.x)).add(warp1),
      py.mul(uVoronoi1Size).add(t.mul(uVoronoi1Dir.y)).add(warp1),
      t.mul(0.05),
    );
    const voronoi1 = mx_worley_noise_float(v1Coord, 1.0).mul(
      uVoronoi1Intensity,
    );

    // Domain-warped voronoi layer 2 — smaller cells, different scroll direction
    const warpCoord2 = vec3(
      px.mul(uWarp2Size).add(t.mul(0.09)),
      py.mul(uWarp2Size).sub(t.mul(0.11)),
      t.mul(0.04),
    );
    const warp2 = mx_fractal_noise_float(warpCoord2, 2, 2.0, 0.6).mul(
      uWarp2Intensity,
    );
    const v2Coord = vec3(
      px.mul(uVoronoi2Size).add(t.mul(uVoronoi2Dir.x)).add(warp2),
      py.mul(uVoronoi2Size).add(t.mul(uVoronoi2Dir.y)).add(warp2),
      t.mul(0.03),
    );
    const voronoi2 = mx_worley_noise_float(v2Coord, 1.0).mul(
      uVoronoi2Intensity,
    );

    return voronoi1.add(voronoi2);
  });

  // ── Vertex displacement ─────────────────────────────────────────────
  const positionNode = Fn(() => {
    // Use world XZ for noise sampling (plane is rotated, so world X→local X, world Z→local Y)
    const px = positionWorld.x;
    const py = positionWorld.z;

    const zOffset = computeWaveOffset(px, py).mul(uWaveDisplacement);

    // PlaneGeometry lies in XY; mesh is rotated -π/2 on X, so local Z → world Y
    return vec3(positionLocal.x, positionLocal.y, positionLocal.z.add(zOffset));
  })();

  // ── Fragment colour — depth-buffer based gradient ───────────────────
  const colorNode = Fn(() => {
    // Convert the raw depth-buffer value to a view-space distance (positive)
    const sceneViewZ = perspectiveDepthToViewZ(
      viewportDepthTexture(),
      cameraNear,
      cameraFar,
    ).negate();

    // View-space distance of this water fragment (positionView.z is negative)
    const waterViewZ = positionView.z.negate();

    // Thickness = how much water the camera ray passes through (world units)
    const thickness = max(sceneViewZ.sub(waterViewZ), float(0.0));

    // Normalise thickness into 0..1 range for the gradient
    const t = clamp(thickness.div(uMaxDepth), float(0.0), float(1.0));
    // Smoothstep for a nicer falloff
    const factor = smoothstep(float(0.0), float(1.0), t);

    const col = mix(uShallowColor, uDeepColor, factor);

    // Recompute the wave mask in the fragment shader so colour updates
    // even on flat geometry with no vertices to displace
    const waveRaw = computeWaveOffset(positionWorld.x, positionWorld.z);
    const waveHeight = clamp(waveRaw, float(0.0), float(1.0));
    const finalCol = mix(col, uDisplacementColor, waveHeight);

    return vec4(finalCol.x, finalCol.y, finalCol.z, float(0.82));
  })();

  // ── Material ────────────────────────────────────────────────────────
  const mat = new MeshStandardNodeMaterial({
    roughness: 0.15,
    metalness: 0.0,
    transparent: true,
    side: DoubleSide,
    depthWrite: true,
  });

  mat.positionNode = positionNode;
  mat.colorNode = colorNode;

  return {
    material: mat,
    uniforms: {
      shallowColor: uShallowColor,
      deepColor: uDeepColor,
      maxDepth: uMaxDepth,
      speed: uSpeed,
    },
  };
}
