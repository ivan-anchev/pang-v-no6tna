import { MeshBasicNodeMaterial } from 'three/webgpu';
import { cameraProjectionMatrix, clamp, dot, fract, length, mix, modelViewMatrix, normalize, positionGeometry, select, smoothstep, sqrt, varying, vec3, vec4 } from 'three/tsl';
import { valueNoise } from '../../character/materials/surface';
import type { Puff } from '../../substance';
import { paintOf } from '../drawing/colours';

/** One puff in so many is drawn, and small ones that much bigger, so that each can be seen. None gets bigger than `most`, in metres. */
const ONE_IN = 6;
const BIGGER = { times: 2, more: 0.015, most: 0.095 };
/** Puffs that make one thread are numbered in order, about that far apart. Going by it spaces out those that are drawn. */
const APART = 0.045;
/** Towards the lamps, as the camera sees it. */
const LIT_FROM = normalize(vec3(-0.35, 0.85, 0.4));

/** Smoke as a film would model it: round soft puffs, light on top and cool underneath, that swell and melt away. */
export function softPuffs({ at, radius, age, seed }: Puff): MeshBasicNodeMaterial {
  const material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false });
  const turn = seed.div(APART * ONE_IN);
  const grown = radius.mul(BIGGER.times).add(BIGGER.more);
  const size = select(fract(turn).lessThan(1 / ONE_IN), grown.div(grown.div(BIGGER.most).pow(2).add(1).sqrt()), 0);
  const centre = modelViewMatrix.mul(vec4(at, 1));
  material.positionNode = at;
  material.vertexNode = cameraProjectionMatrix.mul(vec4(centre.xy.add(positionGeometry.xy.mul(size)), centre.zw));

  const [corner, old, own, big] = [varying(positionGeometry.xy), varying(age), varying(turn.floor().mul(7.3)), varying(size.div(BIGGER.most))];
  // Its edge billows, more and more as it opens up.
  const billow = valueNoise(vec3(corner.mul(1.7).add(own), old.mul(2))).sub(0.5).mul(mix(0.25, 0.7, old));
  const from = clamp(length(corner).add(billow.mul(length(corner))), 0, 1);
  const facing = normalize(vec3(corner, sqrt(from.mul(from).oneMinus())));
  const lit = smoothstep(-0.7, 0.9, dot(facing, LIT_FROM));
  material.colorNode = mix(paintOf(0x9fb0c4), paintOf(0xfffaf2), lit);
  material.opacityNode = smoothstep(1, 0.35, from).mul(smoothstep(0, 0.05, old)).mul(smoothstep(1, 0.25, old)).mul(mix(0.42, 0.2, big));
  return material;
}
