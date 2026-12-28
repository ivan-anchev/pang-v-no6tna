import { MeshPhysicalNodeMaterial, type Node } from 'three/webgpu';
import { abs, attribute, clamp, dFdx, dFdy, dot, floor, fract, fwidth, length, materialColor, mix, mod, normalGeometry, normalView, positionGeometry, sin, smoothstep, step, vec2, vec3, vec4, vertexColor } from 'three/tsl';
import { tiltBySlope, valueNoise } from './surface';

/** Threads per metre, and how many of them there are from one little hole in the mesh to the next. */
const [GAUGE, HOLES] = [620, 4];

/** Metres from the edge of a panel to its row of stitches, and from one stitch to the next. */
const [STITCHED_IN, STITCH] = [0.0028, 0.0032];

/** The trainers' uppers: yarn of one `colour`, closely woven, with lighter threads through it, and darker suede panels stitched over that. */
export function createTrainerKnitMaterial(colour: number): MeshPhysicalNodeMaterial {
  const material = new MeshPhysicalNodeMaterial({ color: colour, roughness: 0.92, specularIntensity: 0.5 });
  const at = positionGeometry;
  const straight = vec2(at.z, abs(normalGeometry.y).greaterThan(0.6).select(at.x, at.y)).mul(GAUGE);
  const weave = vec2(straight.x.add(step(1, mod(straight.y, 2)).mul(0.5)), straight.y);
  const stitch = fract(weave).sub(0.5);
  const mound = smoothstep(0.1, 0.5, length(stitch.mul(vec2(1, 1.25)))).oneMinus();
  const light = step(0.86, random(floor(weave)));
  // Fades out before the weave gets finer than a pixel and starts to shimmer.
  const pixel = length(fwidth(at));
  const share = smoothstep(0.0004, 0.0011, pixel).oneMinus();
  const yarn = mix(1, mound.mul(0.62).add(0.62).add(light.mul(mound).mul(0.5)), share);
  const row = straight.y.div(HOLES);
  const fromHole = length(fract(vec2(straight.x.div(HOLES).add(step(1, mod(row, 2)).mul(0.5)), row)).sub(0.5));
  const hole = smoothstep(0.34, 0.14, fromHole).mul(smoothstep(0.0012, 0.004, pixel).oneMinus());
  const knit = yarn.mul(hole.mul(-0.32).add(1));

  const outside = attribute<'float'>('aPanel', 'float').toVar();
  const suede = smoothstep(pixel, pixel.negate(), outside).toVar();
  const nap = valueNoise(at.mul(900)).mul(0.25).add(valueNoise(at.mul(160)).mul(0.3)).add(0.62);
  const seam = smoothstep(0.0011, 0.0004, abs(outside.add(STITCHED_IN))).mul(smoothstep(0.0009, 0.0026, pixel).oneMinus());
  const stitched = seam.mul(smoothstep(0.5, 0.35, abs(fract(at.x.add(at.y).add(at.z).div(STITCH)).sub(0.5)))).toVar();
  const underEdge = smoothstep(0.0022, 0, outside).mul(suede.oneMinus()).mul(0.45);
  const tone = mix(knit, nap.mul(0.42), suede).mul(underEdge.oneMinus()).mul(seam.mul(-0.4).add(1)).add(stitched.mul(0.9));
  material.colorNode = vec4(materialColor.rgb.mul(vertexColor().rgb).mul(tone), 1);
  const rise = stitched.mul(0.0004).sub(seam.mul(0.0003));
  material.normalNode = tiltBySlope(normalView, at, vec3(0, stitch.y, stitch.x).mul(-0.5).mul(share).mul(suede.oneMinus()), { screen: vec2(dFdx(rise), dFdy(rise)), steepness: clamp(seam, 0, 1).mul(0.6) });
  return material;
}

function random(cell: Node<'vec2'>): Node<'float'> {
  return fract(sin(dot(cell, vec2(12.9898, 78.233))).mul(43758.5453));
}
