import type { ColorRepresentation } from 'three';
import { MeshPhysicalNodeMaterial } from 'three/webgpu';
import { abs, atan, cos, length, materialColor, normalView, positionGeometry, sin, smoothstep, vec2, vec3, vec4, vertexColor, fwidth } from 'three/tsl';
import { BIND_JOINTS } from '../rig/skeleton';
import { describe } from '../../substance';
import { tiltBySlope, valueNoise } from './surface';

/** Ribs to the whole way round an ankle, and rows of stitches to a metre up it. */
const [RIBS, ROWS] = [46, 520];

/** Ribbed wool, for a sock that stands in its bind pose where it was modelled. */
export function createSockKnitMaterial(colour: ColorRepresentation): MeshPhysicalNodeMaterial {
  const material = new MeshPhysicalNodeMaterial({ color: colour, roughness: 0.96, specularIntensity: 0.3, sheen: 0.25, sheenRoughness: 0.7 });
  const at = positionGeometry;
  const [ankle, knee] = [BIND_JOINTS.footL, BIND_JOINTS.shinL];
  // The ribs run up the shin, which leans.
  const up = at.y.sub(ankle[1]).div(knee[1] - ankle[1]);
  const [x, z] = [abs(at.x).sub(up.mul(knee[0] - ankle[0]).add(ankle[0])), at.z.sub(up.mul(knee[2] - ankle[2]).add(ankle[2]))];
  const turn = atan(z, x).mul(RIBS);
  const pixel = length(fwidth(at));
  const near = smoothstep(0.0006, 0.0022, pixel).oneMinus();
  const groove = smoothstep(-0.9, 0.2, cos(turn)).oneMinus().mul(near);
  const stitches = sin(at.y.mul(ROWS * 2 * Math.PI)).mul(smoothstep(0.0002, 0.0007, pixel).oneMinus());
  const heather = valueNoise(at.mul(700)).sub(0.5).mul(0.3).add(valueNoise(at.mul(120)).sub(0.5).mul(0.12));
  const tone = heather.add(1).sub(groove.mul(0.42)).add(stitches.mul(0.07));
  material.colorNode = vec4(materialColor.rgb.mul(vertexColor().rgb).mul(tone), 1);
  const round = vec3(vec2(z.negate(), x).div(length(vec2(x, z)).max(1e-4)), 0).xzy;
  material.normalNode = tiltBySlope(normalView, at, round.mul(sin(turn)).mul(-0.5).mul(near).add(vec3(0, stitches.mul(0.15), 0)));
  return describe(material, { kind: 'thing', colour: materialColor.rgb.mul(vertexColor().rgb) });
}
