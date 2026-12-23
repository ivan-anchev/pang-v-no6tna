import { Color, DoubleSide, MeshPhysicalMaterial, Vector2 } from 'three';
import { DIRECT_LIGHTING, patchShader } from './patch';

export interface HairLook {
  root: Color;
  tip: Color;
  /** Strength of the highlight that slides along the strands. */
  shine: number;
}

/** Drawing buffer size, shared by every hair material so strands never get thinner than a pixel. */
export const hairViewport = { value: new Vector2(1920, 1080) };

/** Strands thinner than this many pixels are drawn this wide and faded instead, which stops them crawling. */
const THINNEST_PIXELS = 1.1;

/**
 * Ribbons turned to face the camera and lit as fibres: a sharp highlight off the surface, a wider
 * coloured one from light that crossed the hair, and a glow when lit from behind.
 */
export function createHairMaterial(name: string, look: HairLook): MeshPhysicalMaterial {
  const material = new MeshPhysicalMaterial({ roughness: 0.5, metalness: 0, side: DoubleSide, alphaToCoverage: true });
  patchShader(material, `hair-${name}`, {
    uniforms: {
      hairViewport,
      hairRoot: { value: look.root },
      hairTip: { value: look.tip },
      hairShine: { value: look.shine },
    },
    vertexPars: `
      uniform vec2 hairViewport;
      attribute vec3 aTangent;
      attribute vec4 aStrand;
      varying vec3 vStrandTangent;
      varying vec3 vMassNormal;
      varying vec4 vStrand; // across, along, shade, exposure
      varying float vCover;`,
    vertexProject: `
      vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
      vec3 strandTangent = normalize(mat3(modelViewMatrix) * aTangent);
      vec3 across = normalize(cross(strandTangent, normalize(-mvPosition.xyz)));
      float unitScale = length(modelViewMatrix[0].xyz);
      float thickness = abs(aStrand.x) * unitScale * (1.0 - 0.75 * smoothstep(0.55, 1.0, aStrand.y));
      float pixel = 2.0 * -mvPosition.z / (projectionMatrix[1][1] * hairViewport.y);
      float drawn = max(thickness, pixel * ${THINNEST_PIXELS.toFixed(2)});
      vCover = thickness / drawn;
      mvPosition.xyz += across * sign(aStrand.x) * drawn * 0.5;
      gl_Position = projectionMatrix * mvPosition;
      vStrandTangent = strandTangent;
      vMassNormal = normalize(normalMatrix * normal);
      vStrand = vec4(sign(aStrand.x), aStrand.yzw);`,
    fragmentPars: `
      uniform vec3 hairRoot;
      uniform vec3 hairTip;
      uniform float hairShine;
      varying vec3 vStrandTangent;
      varying vec3 vMassNormal;
      varying vec4 vStrand;
      varying float vCover;`,
    colour: `
      vec3 strandColour = mix(hairRoot, hairTip, clamp(vStrand.y * 0.55 + (vStrand.z - 0.35) * 0.9, 0.0, 1.0));
      diffuseColor.rgb = strandColour;
      diffuseColor.a = clamp(vCover * 1.35, 0.0, 1.0);`,
    normal: `
      vec3 strandT = normalize(vStrandTangent);
      vec3 toEye = normalize(vViewPosition);
      vec3 round = normalize(toEye - strandT * dot(toEye, strandT) + cross(strandT, toEye) * vStrand.x * 0.6);
      normal = normalize(mix(round, normalize(vMassNormal), 0.72));`,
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
      reflectedLight.directSpecular += light * facing * hairShine * (vec3(0.05) * primary + material.diffuseColor * 0.65 * secondary);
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
