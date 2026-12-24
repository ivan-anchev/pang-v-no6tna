import { MeshPhysicalNodeMaterial, type Node } from 'three/webgpu';
import { abs, dot, floor, fract, fwidth, length, materialColor, mix, mod, normalGeometry, normalView, positionGeometry, sin, smoothstep, step, vec2, vec3, vec4, vertexColor } from 'three/tsl';
import { tiltBySlope } from './surface';

/** Threads per metre. */
const GAUGE = 620;

/** The trainers' uppers: matt charcoal yarn, closely woven, with lighter threads through it. */
export function createTrainerKnitMaterial(): MeshPhysicalNodeMaterial {
  const material = new MeshPhysicalNodeMaterial({ color: 0x43464d, roughness: 0.92, specularIntensity: 0.5 });
  const at = positionGeometry;
  const straight = vec2(at.z, abs(normalGeometry.y).greaterThan(0.6).select(at.x, at.y)).mul(GAUGE);
  const weave = vec2(straight.x.add(step(1, mod(straight.y, 2)).mul(0.5)), straight.y);
  const stitch = fract(weave).sub(0.5);
  const mound = smoothstep(0.1, 0.5, length(stitch.mul(vec2(1, 1.25)))).oneMinus();
  const light = step(0.86, random(floor(weave)));
  // Fades out before the weave gets finer than a pixel and starts to shimmer.
  const share = smoothstep(0.0004, 0.0011, length(fwidth(at))).oneMinus();
  const thread = mix(1, mound.mul(0.62).add(0.62).add(light.mul(mound).mul(0.8)), share);
  material.colorNode = vec4(materialColor.rgb.mul(vertexColor().rgb).mul(thread), 1);
  material.normalNode = tiltBySlope(normalView, at, vec3(0, stitch.y, stitch.x).mul(-0.5).mul(share));
  return material;
}

function random(cell: Node<'vec2'>): Node<'float'> {
  return fract(sin(dot(cell, vec2(12.9898, 78.233))).mul(43758.5453));
}
