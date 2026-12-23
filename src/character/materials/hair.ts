import { DoubleSide, MeshPhysicalMaterial, Vector2 } from 'three';
import { DIRECT_LIGHTING, patchShader } from './patch';

interface HairLook {
  /** Strength of the highlight that slides along the strands. */
  shine: number;
  /** How much wider than themselves strands count, to make up for the ones that aren't modelled. */
  cover: number;
  /**
   * `mass` hides what is behind it, for hair in layers. `wisps` are see-through and lie on the skin,
   * whose own photographed hair shows between them.
   */
  body: 'mass' | 'wisps';
}

/** Drawing buffer size, shared by every hair material so strands never get thinner than a pixel. */
export const hairViewport = { value: new Vector2(1920, 1080) };

/** Strands never get thinner than this many pixels. */
const THINNEST_PIXELS = 0.9;

/**
 * The thinner a strand really is, the fainter it is drawn, down to `faintest`; beyond that some are left
 * out instead, always the same ones, so hair doesn't crawl. A mass always keeps the share `kept`.
 */
const BODIES = { mass: { faintest: 1, kept: 0.12 }, wisps: { faintest: 0.07, kept: 0 } };

/**
 * Ribbons turned to face the camera and lit as fibres: a sharp highlight off the surface, a wider
 * coloured one from light that crossed the hair, and a glow when lit from behind.
 */
export function createHairMaterial(name: string, look: HairLook): MeshPhysicalMaterial {
  const material = new MeshPhysicalMaterial({ roughness: 0.5, metalness: 0, side: DoubleSide });
  if (look.body === 'mass') material.alphaToCoverage = true;
  else Object.assign(material, { transparent: true, depthWrite: false });
  const [faintest, kept] = [BODIES[look.body].faintest.toFixed(2), BODIES[look.body].kept.toFixed(2)];
  patchShader(material, `hair-${name}`, {
    uniforms: {
      hairViewport,
      hairShine: { value: look.shine },
      hairCover: { value: look.cover },
    },
    vertexPars: `
      uniform vec2 hairViewport;
      uniform float hairCover;
      attribute vec3 aTangent;
      attribute vec4 aStrand;
      attribute vec3 aTint;
      varying vec3 vTint;
      varying vec3 vStrandTangent;
      varying vec3 vMassNormal;
      varying vec4 vStrand; // across, along, shade, exposure
      varying float vMerged;
      varying float vOpacity;`,
    vertexProject: `
      vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
      vec3 strandTangent = normalize(mat3(modelViewMatrix) * aTangent);
      vec3 across = normalize(cross(strandTangent, normalize(-mvPosition.xyz)));
      float unitScale = length(modelViewMatrix[0].xyz);
      float width = abs(aStrand.x) * unitScale;
      float thickness = width * (1.0 - 0.75 * smoothstep(0.55, 1.0, aStrand.y)) * mix(0.45, 1.0, smoothstep(0.0, 0.12, aStrand.y));
      float pixel = 2.0 * -mvPosition.z / (projectionMatrix[1][1] * hairViewport.y);
      float drawn = max(thickness, pixel * ${THINNEST_PIXELS.toFixed(2)});
      // A strand far thinner than a pixel stands in for its neighbours, so it takes on their average look.
      vMerged = 1.0 - smoothstep(0.15, 0.7, width / pixel);
      float covered = min(1.0, hairCover * width / drawn + ${kept});
      vOpacity = max(covered, ${faintest});
      float lot = fract(aStrand.z * 91.7 + aStrand.w * 47.3);
      if (lot * ${faintest} > covered) drawn = 0.0;
      mvPosition.xyz += across * sign(aStrand.x) * drawn * 0.5;
      gl_Position = projectionMatrix * mvPosition;
      vTint = aTint;
      vStrandTangent = strandTangent;
      vMassNormal = normalize(normalMatrix * normal);
      vStrand = vec4(sign(aStrand.x), aStrand.y, mix(aStrand.zw, vec2(0.6, 0.85), vMerged));`,
    fragmentPars: `
      uniform float hairShine;
      varying vec3 vTint;
      varying vec3 vStrandTangent;
      varying vec3 vMassNormal;
      varying vec4 vStrand;
      varying float vMerged;
      varying float vOpacity;`,
    colour: `
      diffuseColor.rgb = vTint * mix(0.7, 1.35, vStrand.z) * mix(0.75, 1.15, vStrand.y);
      diffuseColor.a = vOpacity * smoothstep(0.0, 0.1, vStrand.y) * (1.0 - smoothstep(0.6, 1.0, vStrand.y));`,
    normal: `
      vec3 strandT = normalize(vStrandTangent);
      vec3 toEye = normalize(vViewPosition);
      vec3 round = normalize(toEye - strandT * dot(toEye, strandT) + cross(strandT, toEye) * vStrand.x * 0.6);
      normal = normalize(mix(round, normalize(vMassNormal), mix(0.72, 1.0, vMerged)));`,
    direct: `
      float strandLobe(vec3 T, vec3 H, float shift, vec3 N, float power) {
        vec3 leaned = normalize(T + N * shift);
        float along = dot(leaned, H);
        return pow(sqrt(max(0.0, 1.0 - along * along)), power) * smoothstep(-1.0, 0.0, along);
      }
      ${DIRECT_LIGHTING} {
      vec3 T = normalize(vStrandTangent);
      vec3 L = directLight.direction;
      vec3 N = normalize(vMassNormal);
      vec3 H = normalize(L + geometryViewDir);
      float buried = mix(0.28, 1.0, vStrand.w);
      float facing = saturate((dot(N, L) + 0.3) / 1.3);
      float acrossLight = sqrt(max(0.0, 1.0 - pow2(dot(T, L))));
      float jitter = (vStrand.z - 0.5) * 0.16;
      vec3 light = directLight.color * buried;
      reflectedLight.directDiffuse += light * facing * mix(0.6, 1.0, acrossLight) * material.diffuseColor * RECIPROCAL_PI;
      float primary = strandLobe(T, H, 0.09 + jitter, N, 110.0);
      float secondary = strandLobe(T, H, -0.13 + jitter, N, 22.0);
      reflectedLight.directSpecular += light * facing * hairShine * (1.0 - 0.6 * vMerged) * (vec3(0.05) * primary + material.diffuseColor * 0.65 * secondary);
      float through = pow(saturate(-dot(L, geometryViewDir)), 5.0) * vStrand.w;
      reflectedLight.directSpecular += directLight.color * through * sqrt(material.diffuseColor) * 0.12;
    }`,
    afterLighting: `
      float reached = mix(0.25, 1.0, vStrand.w) * mix(0.65, 1.0, smoothstep(0.0, 0.5, vStrand.y));
      reflectedLight.indirectDiffuse *= reached;
      reflectedLight.indirectSpecular *= 0.35 * reached * hairShine;`,
  });
  return material;
}
