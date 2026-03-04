/**
 * oceanFloorShader.ts — iterative build, step 3: noisy concentric rings.
 */

import {
  Fn,
  uniform,
  vec2,
  vec3,
  vec4,
  float,
  sin,
  fract,
  floor,
  dot,
  mix,
  pow,
  length,
  normalize,
  transformNormalToView,
  positionWorld,
} from "three/tsl";
import { MeshStandardNodeMaterial } from "three/webgpu";

// Value noise (cubic Hermite) — compiled once at module scope
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const hash = Fn(([p]: [any]) =>
  fract(sin(dot(p, vec2(127.1, 311.7))).mul(43758.5453)),
);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const valueNoise = Fn(([p]: [any]) => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const i: any = floor(p);
  const f = p.sub(i);
  const u = f.mul(f).mul(vec2(3.0).sub(f.mul(2.0)));
  return mix(
    mix(hash(i), hash(i.add(vec2(1.0, 0.0))), u.x),
    mix(hash(i.add(vec2(0.0, 1.0))), hash(i.add(vec2(1.0, 1.0))), u.x),
    u.y,
  );
});

// Height field — continuous cosine ridge profile so gradients are non-zero
// everywhere (smoothstep was flat between edges, killing the normal).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const ringH = Fn(([p, freq, noiseAmt]: [any, any, any]) => {
  const warp = valueNoise(p.mul(0.35)).sub(0.5).mul(noiseAmt);
  const dist = length(p).add(warp);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const phase: any = fract(dist.mul(freq));
  // sin(phase × π): one smooth arch per ring, troughs depart with cubic slope
  // (never lingers flat). pow() sharpens only the peak without affecting trough shape.
  return pow(sin(phase.mul(3.14159)), float(3.0));
});

const EPS = 0.06;

export interface OceanFloorShader {
  material: MeshStandardNodeMaterial;
  uniforms: { time: ReturnType<typeof uniform> };
}

export function createOceanFloorShader(): OceanFloorShader {
  const time = uniform(0.0);

  const sandBase = vec3(0.95, 0.84, 0.52).mul(2);
  const sandHighlights = sandBase.mul(1.0);
  // const sandHighlights = vec3(0.95, 0, 0).mul(1.0);
  const frequency = float(0.4);
  const noiseIntensity = float(2);
  const normalIntensity = float(0.2);

  const colorNode = Fn(() => {
    const p = positionWorld.xz;
    const ring = ringH(p, frequency, noiseIntensity);

    const col = mix(sandBase, sandHighlights, ring.mul(1));
    return vec4(col.x, col.y, col.z, float(1.0));
  })();

  const normalNode = Fn(() => {
    const p = positionWorld.xz;
    const h0 = ringH(p, frequency, noiseIntensity);
    const hx = ringH(p.add(vec2(EPS, 0.0)), frequency, noiseIntensity);
    const hz = ringH(p.add(vec2(0.0, EPS)), frequency, noiseIntensity);
    const dx = hx.sub(h0).div(EPS).mul(normalIntensity);
    const dz = hz.sub(h0).div(EPS).mul(normalIntensity);
    return transformNormalToView(
      // Object-space normal for a plane rotated [-π/2, 0, 0]:
      // world (-dx, 1, -dz) → object (-dx, dz, 1).
      // transformNormalToView applies the mesh's normalMatrix (which includes
      // the rotation), so we must provide object-space, not world-space.
      normalize(vec3(dx.negate(), dz, float(1.0))),
    );
  })();

  const mat = new MeshStandardNodeMaterial({ roughness: 0.95, metalness: 0.0 });
  mat.colorNode = colorNode;
  mat.normalNode = normalNode;

  return { material: mat, uniforms: { time } };
}
