// ---------------------------------------------------------------------------
// Ben Golus "Pristine Grid" — TSL / WebGPU implementation
// https://bgolus.medium.com/the-best-darn-grid-shader-yet-727f9278b9d8
//
// Uses Three.js TSL (node materials) so it works with WebGPURenderer.
// positionWorld.xz provides world-XZ UVs; cameraPosition centring avoids
// float-precision drift far from the origin.
// ---------------------------------------------------------------------------

import {
  Fn,
  uniform,
  vec2,
  vec4,
  float,
  abs,
  fract,
  floor,
  round,
  clamp,
  mix,
  smoothstep,
  length,
  max,
  min,
  step,
  dFdx,
  dFdy,
  positionWorld,
  cameraPosition,
} from "three/tsl";
import { MeshBasicNodeMaterial } from "three/webgpu";
import { Color } from "three";

export interface GridShaderOptions {
  /** Minor cells between each pair of major lines (default 10). */
  majorGridDiv?: number;
  majorLineWidth?: number;
  minorLineWidth?: number;
  axisLineWidth?: number;
  baseColor?: Color;
  /** 0 = transparent background (default). */
  baseAlpha?: number;
  majorLineColor?: Color;
  majorLineAlpha?: number;
  minorLineColor?: Color;
  minorLineAlpha?: number;
  /** Colour of the line where X == 0 (the Z-axis). */
  xAxisColor?: Color;
  /** Colour of the line where Z == 0 (the X-axis). */
  zAxisColor?: Color;
}

/**
 * Creates a TSL-based node material implementing Ben Golus's Pristine Grid.
 *
 * Apply to a horizontal PlaneGeometry (rotated -PI/2 on X).
 * Set renderOrder > 0 to avoid z-fighting with other floor geometry.
 *
 * @example
 * const mat = createGridShader();
 * // In R3F:
 * <mesh rotation={[-Math.PI/2, 0, 0]} renderOrder={1}>
 *   <planeGeometry args={[200, 200]} />
 *   <primitive object={mat} attach="material" />
 * </mesh>
 */
export function createGridShader(
  options: GridShaderOptions = {},
): MeshBasicNodeMaterial {
  const {
    majorGridDiv = 10,
    majorLineWidth = 0.02,
    minorLineWidth = 0.01,
    axisLineWidth = 0.04,
    baseColor = new Color(0, 0, 0),
    baseAlpha = 0,
    majorLineColor = new Color(1, 1, 1),
    majorLineAlpha = 0.5,
    minorLineColor = new Color(1, 1, 1),
    minorLineAlpha = 0.25,
    xAxisColor = new Color(1, 0.2, 0.2),
    zAxisColor = new Color(0.2, 0.4, 1.0),
  } = options;

  const uMajorGridDiv = uniform(majorGridDiv);
  const uMajorLineWidth = uniform(majorLineWidth);
  const uMinorLineWidth = uniform(minorLineWidth);
  const uAxisLineWidth = uniform(axisLineWidth);
  const uBaseColor = uniform(baseColor.clone());
  const uBaseAlpha = uniform(baseAlpha);
  const uMajorLineColor = uniform(majorLineColor.clone());
  const uMajorLineAlpha = uniform(majorLineAlpha);
  const uMinorLineColor = uniform(minorLineColor.clone());
  const uMinorLineAlpha = uniform(minorLineAlpha);
  const uXAxisColor = uniform(xAxisColor.clone());
  const uZAxisColor = uniform(zAxisColor.clone());

  const gridNode = Fn(() => {
    const div = max(float(2.0), round(uMajorGridDiv));

    // World XZ position of this fragment.
    const uvRaw = positionWorld.xz; // vec2(worldX, worldZ)

    // Camera-centring: keep numbers small to avoid float-precision drift.
    const camOffset = floor(cameraPosition.xz.div(div)).mul(div);
    const uvCentered = uvRaw.sub(camOffset);

    // ---- Derivatives (length form for correct anisotropic AA) --------------
    const dxUV = dFdx(uvCentered);
    const dyUV = dFdy(uvCentered);
    const uvDeriv = vec2(
      length(vec2(dxUV.x, dyUV.x)),
      length(vec2(dxUV.y, dyUV.y)),
    );

    // ---- Axis lines --------------------------------------------------------
    // axisLines2.x → worldX ≈ 0 (Z-axis line)
    // axisLines2.y → worldZ ≈ 0 (X-axis line)
    const axisLW = max(uMajorLineWidth, uAxisLineWidth);
    const axisDrawW = max(vec2(axisLW), uvDeriv);
    const axisAA = uvDeriv.mul(1.5);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const axisLines2 = (smoothstep as any)(
      axisDrawW.add(axisAA),
      axisDrawW.sub(axisAA),
      abs(uvRaw),
    ).mul(clamp(vec2(axisLW).div(axisDrawW), vec2(0.0), vec2(1.0)));

    // ---- Major grid --------------------------------------------------------
    const majorUVD = uvDeriv.div(div);
    const majorLW = uMajorLineWidth.div(div);
    const majorDrawW = clamp(vec2(majorLW), majorUVD, vec2(0.5));
    const majorAA = majorUVD.mul(1.5);

    // Fold to [0..1] bump; push the axis cell out of range so axis lines
    // don't get overdrawn by the major grid.
    const majorGridUV = vec2(1.0)
      .sub(abs(fract(uvCentered.div(div)).mul(2.0).sub(1.0)))
      .add(
        vec2(1.0)
          .sub(clamp(abs(uvRaw.div(div)).mul(2.0), vec2(0.0), vec2(1.0)))
          .mul(2.0),
      );
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const majorGrid2a = (smoothstep as any)(
      majorDrawW.add(majorAA),
      majorDrawW.sub(majorAA),
      majorGridUV,
    ).mul(clamp(vec2(majorLW).div(majorDrawW), vec2(0.0), vec2(1.0)));
    const majorGrid2b = clamp(
      majorGrid2a.sub(axisLines2),
      vec2(0.0),
      vec2(1.0),
    );
    // Moiré suppression.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const majorMoireMask: any = clamp(
      majorUVD.mul(2.0).sub(1.0),
      vec2(0.0),
      vec2(1.0),
    );
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const majorGrid2: any = mix(majorGrid2b, vec2(majorLW), majorMoireMask);

    // ---- Minor grid --------------------------------------------------------
    const minorLW = min(uMinorLineWidth, uMajorLineWidth);
    // step(0.5, minorLW) = float-boolean: 1 when lineWidth > 0.5
    const invertMask = step(float(0.5), minorLW);
    const minorTargetW = mix(minorLW, float(1.0).sub(minorLW), invertMask);
    const minorDrawW = clamp(vec2(minorTargetW), uvDeriv, vec2(0.5));
    const minorAA = uvDeriv.mul(1.5);

    const minorGridUVBase = abs(fract(uvCentered).mul(2.0).sub(1.0));
    // mix(flipped, base, invertMask): flipped when invertMask=1, base when 0.
    const minorGridUV0 = mix(
      vec2(1.0).sub(minorGridUVBase),
      minorGridUVBase,
      invertMask,
    );
    // Skip cells coinciding with major division lines.
    const minorGridUV = minorGridUV0.add(
      vec2(1.0)
        .sub(
          clamp(
            vec2(1.0)
              .sub(abs(fract(uvRaw.div(div)).mul(2.0).sub(1.0)))
              .mul(div),
            vec2(0.0),
            vec2(1.0),
          ),
        )
        .mul(2.0),
    );

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const minorGrid2a = (smoothstep as any)(
      minorDrawW.add(minorAA),
      minorDrawW.sub(minorAA),
      minorGridUV,
    ).mul(clamp(vec2(minorTargetW).div(minorDrawW), vec2(0.0), vec2(1.0)));
    const minorGrid2b = clamp(
      minorGrid2a.sub(axisLines2),
      vec2(0.0),
      vec2(1.0),
    );
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const minorMoireMask: any = clamp(
      uvDeriv.mul(2.0).sub(1.0),
      vec2(0.0),
      vec2(1.0),
    );
    const minorGrid2c = mix(minorGrid2b, vec2(minorTargetW), minorMoireMask);
    // Flip back for inverted-line mode.
    const minorGrid2d = mix(
      minorGrid2c,
      vec2(1.0).sub(minorGrid2c),
      invertMask,
    );
    // Zero out minor lines inside the axis strip (±0.5 world units).
    const minorGrid2 = vec2(
      minorGrid2d.x.mul(step(float(0.5), abs(uvRaw.x))),
      minorGrid2d.y.mul(step(float(0.5), abs(uvRaw.y))),
    );

    // ---- Coverage (premultiplied-alpha blend) --------------------------------
    const minorGrid = mix(minorGrid2.x, float(1.0), minorGrid2.y);
    const majorGrid = mix(majorGrid2.x, float(1.0), majorGrid2.y);

    // ---- Axis colour --------------------------------------------------------
    const axisCol = mix(
      uZAxisColor.mul(axisLines2.y),
      uXAxisColor,
      axisLines2.x,
    );
    const axisAlpha = mix(axisLines2.y, float(1.0), axisLines2.x);

    // ---- Composite ----------------------------------------------------------
    const minorContrib = minorGrid.mul(uMinorLineAlpha);
    const col1 = mix(uBaseColor, uMinorLineColor, minorContrib);
    const alpha1 = max(uBaseAlpha, minorContrib);

    const majorContrib = majorGrid.mul(uMajorLineAlpha);
    const col2 = mix(col1, uMajorLineColor, majorContrib);
    const alpha2 = max(alpha1, majorContrib);

    const colFinal = col2
      .mul(float(1.0).sub(axisAlpha))
      .add(axisCol.mul(axisAlpha));
    const alphaFinal = max(alpha2, axisAlpha);

    return vec4(colFinal, alphaFinal);
  })();

  const mat = new MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
  });
  mat.colorNode = gridNode.xyz;
  mat.opacityNode = gridNode.w;

  return mat;
}
