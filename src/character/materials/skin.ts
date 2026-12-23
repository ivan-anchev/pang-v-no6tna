import { MeshPhysicalMaterial, type Texture } from 'three';
import { DIRECT_LIGHTING, REST_FRAGMENT_PARS, REST_VERTEX_MAIN, REST_VERTEX_PARS, patchShader } from './patch';

/** Tiles of pore relief per metre of skin. */
const PORE_SCALE = 34;

/**
 * Skin that lets light in: red light carries furthest past the shadow line, thin ears glow when lit
 * from behind, and two highlights (oily film over rough skin) break up over pore relief.
 */
export function createSkinMaterial(relief: Texture): MeshPhysicalMaterial {
  const material = new MeshPhysicalMaterial({ roughness: 1, metalness: 0, ior: 1.4 });
  patchShader(material, 'skin', {
    uniforms: { relief: { value: relief } },
    vertexPars: `${REST_VERTEX_PARS}
      attribute vec3 aTone;
      attribute vec4 aSurface;
      varying vec3 vTone;
      varying vec4 vSurface;`,
    vertexMain: `${REST_VERTEX_MAIN}
      vTone = aTone;
      vSurface = aSurface;`,
    fragmentPars: `${REST_FRAGMENT_PARS}
      uniform sampler2D relief;
      varying vec3 vTone;
      varying vec4 vSurface; // roughness, ambient light, translucency, pore depth
      vec3 smoothNormal;
      float poreDepth;`,
    colour: `
      vec3 poreWeights = projectionWeights(normalize(vRestNormal), 4.0);
      vec3 poreAt = vRest * ${PORE_SCALE.toFixed(1)};
      vec4 poreX = texture2D(relief, poreAt.zy);
      vec4 poreY = texture2D(relief, poreAt.xz);
      vec4 poreZ = texture2D(relief, poreAt.xy);
      float pore = poreX.b * poreWeights.x + poreY.b * poreWeights.y + poreZ.b * poreWeights.z;
      poreDepth = (0.75 - pore) * vSurface.w;
      diffuseColor.rgb = vTone * (1.0 - 0.3 * poreDepth);`,
    roughness: `roughnessFactor = clamp(vSurface.x + 0.25 * poreDepth, 0.2, 1.0);`,
    normal: `
      smoothNormal = normal;
      vec3 slope = vec3(0.0, poreX.g - 0.5, poreX.r - 0.5) * poreWeights.x
        + vec3(poreY.r - 0.5, 0.0, poreY.g - 0.5) * poreWeights.y
        + vec3(poreZ.r - 0.5, poreZ.g - 0.5, 0.0) * poreWeights.z;
      normal = normalize(normal - restToView(slope) * 1.15 * vSurface.w);`,
    direct: `${DIRECT_LIGHTING} {
      vec3 L = directLight.direction;
      vec3 light = directLight.color;
      float grain = dot(geometryNormal, L);
      float broad = dot(smoothNormal, L);
      // Blue stops at the surface; red spreads under it and softens both relief and shadow edges.
      vec3 facing = vec3(mix(grain, broad, 0.85), mix(grain, broad, 0.5), mix(grain, broad, 0.3));
      vec3 wrap = vec3(0.34, 0.13, 0.07);
      vec3 lit = clamp((facing + wrap) / (1.0 + wrap), 0.0, 1.0);
      reflectedLight.directDiffuse += light * lit * lit * (1.0 + wrap) * BRDF_Lambert(material.diffuseColor);

      float through = pow(saturate(dot(geometryViewDir, -normalize(L + smoothNormal * 0.35))), 2.5) + 0.25 * saturate(-broad);
      reflectedLight.directDiffuse += light * through * vSurface.z * vec3(0.5, 0.09, 0.045);

      vec3 irradiance = saturate(grain) * light;
      PhysicalMaterial film = material;
      film.roughness = max(material.roughness * 0.55, 0.16);
      reflectedLight.directSpecular += irradiance * (0.72 * BRDF_GGX(L, geometryViewDir, geometryNormal, material)
        + 0.28 * BRDF_GGX(L, geometryViewDir, geometryNormal, film));
    }`,
    afterLighting: `
      vec3 bounce = mix(vec3(vSurface.y), vec3(1.0), vec3(0.32, 0.12, 0.08) * (1.0 - vSurface.y));
      reflectedLight.indirectDiffuse *= bounce;
      reflectedLight.directDiffuse *= mix(vec3(1.0), bounce, 0.45);
      reflectedLight.indirectSpecular *= vSurface.y * vSurface.y;
      reflectedLight.directSpecular *= smoothstep(0.1, 0.7, vSurface.y);`,
  });
  return material;
}
