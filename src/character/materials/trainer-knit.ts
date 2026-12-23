import { MeshPhysicalMaterial } from 'three';
import { REST_FRAGMENT_PARS, REST_VERTEX_MAIN, REST_VERTEX_PARS, patchShader } from './patch';

/** The trainers' uppers: matt charcoal yarn, closely woven, with lighter threads through it. */
export function createTrainerKnitMaterial(): MeshPhysicalMaterial {
  const material = new MeshPhysicalMaterial({ color: 0x43464d, roughness: 0.92, specularIntensity: 0.5, vertexColors: true });
  patchShader(material, 'trainer-knit', {
    vertexPars: REST_VERTEX_PARS,
    vertexMain: REST_VERTEX_MAIN,
    fragmentPars: `${REST_FRAGMENT_PARS}
      // Fades out before the weave gets finer than a pixel and starts to shimmer.
      float weaveShare() { return 1.0 - smoothstep(0.0004, 0.0011, length(fwidth(vRest))); }
      float thread(vec2 id) { return fract(sin(dot(id, vec2(12.9898, 78.233))) * 43758.5453); }`,
    colour: `
      vec2 weave = vec2(vRest.z, abs(vRestNormal.y) > 0.6 ? vRest.x : vRest.y) * 620.0;
      weave.x += step(1.0, mod(weave.y, 2.0)) * 0.5;
      vec2 stitch = fract(weave) - 0.5;
      float mound = 1.0 - smoothstep(0.1, 0.5, length(stitch * vec2(1.0, 1.25)));
      float light = step(0.86, thread(floor(weave)));
      diffuseColor.rgb *= mix(1.0, 0.62 + 0.62 * mound + 0.8 * light * mound, weaveShare());`,
    normal: `
      normal = normalize(normal + restToView(vec3(0.0, stitch.y, stitch.x)) * 0.5 * weaveShare());`,
  });
  return material;
}
