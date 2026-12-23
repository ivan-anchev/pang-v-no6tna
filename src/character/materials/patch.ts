import type { Material } from 'three';

/** GLSL added to one of three's own shaders, so lights, shadows, skinning and tone mapping keep working. */
export interface ShaderPatch {
  uniforms?: Record<string, { value: unknown }>;
  vertexPars?: string;
  /** Runs once skinning matrices are known, before the vertex is projected. */
  vertexMain?: string;
  /** Replaces three's projection of `transformed` to `mvPosition` and `gl_Position`. */
  vertexProject?: string;
  fragmentPars?: string;
  /** Adjusts `diffuseColor`. */
  colour?: string;
  /** Adjusts `roughnessFactor`. */
  roughness?: string;
  /** Adjusts the view-space `normal`. */
  normal?: string;
  /** Replaces the response to a direct light: a function named `directLighting` with RE_Direct's signature. */
  direct?: string;
  /** Runs after all lighting, on `reflectedLight` and `material`. */
  afterLighting?: string;
}

const AFTER = (chunk: string, code?: string) => `#include <${chunk}>\n${code ?? ''}`;

export function patchShader(material: Material, key: string, patch: ShaderPatch): void {
  material.customProgramCacheKey = () => key;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, patch.uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', AFTER('common', patch.vertexPars))
      .replace('#include <skinning_vertex>', AFTER('skinning_vertex', patch.vertexMain))
      .replace('#include <project_vertex>', patch.vertexProject ?? '#include <project_vertex>');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', AFTER('common', patch.fragmentPars))
      .replace('#include <color_fragment>', AFTER('color_fragment', patch.colour))
      .replace('#include <roughnessmap_fragment>', AFTER('roughnessmap_fragment', patch.roughness))
      .replace('#include <normal_fragment_maps>', AFTER('normal_fragment_maps', patch.normal))
      .replace('#include <lights_physical_pars_fragment>', AFTER('lights_physical_pars_fragment', patch.direct && `${patch.direct}
        #undef RE_Direct
        #define RE_Direct directLighting`))
      .replace('#include <aomap_fragment>', AFTER('aomap_fragment', patch.afterLighting));
  };
}

export const DIRECT_LIGHTING = `void directLighting(const in IncidentLight directLight, const in vec3 geometryPosition,
  const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal,
  const in PhysicalMaterial material, inout ReflectedLight reflectedLight)`;

/**
 * Carries the bind pose into the fragment shader: where the point was, which way it faced, and how
 * the bind pose's x and y axes point in view space now, so surface detail sticks to a moving body.
 */
export const REST_VERTEX_PARS = `
  varying vec3 vRest;
  varying vec3 vRestNormal;
  varying vec3 vRestX;
  varying vec3 vRestY;`;

export const REST_VERTEX_MAIN = `
  vRest = position;
  vRestNormal = normal;
  #ifdef USE_SKINNING
    mat3 restTurn = mat3(skinMatrix);
  #else
    mat3 restTurn = mat3(1.0);
  #endif
  vRestX = normalMatrix * (restTurn * vec3(1.0, 0.0, 0.0));
  vRestY = normalMatrix * (restTurn * vec3(0.0, 1.0, 0.0));`;

export const REST_FRAGMENT_PARS = `
  varying vec3 vRest;
  varying vec3 vRestNormal;
  varying vec3 vRestX;
  varying vec3 vRestY;
  vec3 restToView(vec3 v) {
    vec3 x = normalize(vRestX);
    vec3 y = normalize(vRestY - x * dot(x, vRestY));
    return x * v.x + y * v.y + cross(x, y) * v.z;
  }
  vec3 projectionWeights(vec3 n, float sharpness) {
    vec3 w = pow(abs(n), vec3(sharpness));
    return w / (w.x + w.y + w.z);
  }`;
