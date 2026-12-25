import { MeshBasicNodeMaterial } from 'three/webgpu';
import { cameraProjectionMatrix, clamp, dot, fract, hash, length, mix, modelViewMatrix, normalize, positionGeometry, select, smoothstep, sqrt, varying, vec2, vec3, vec4 } from 'three/tsl';
import { valueNoise } from '../../character/materials/surface';
import type { Puff } from '../../substance';
import { paintOf } from '../drawing/colours';

/** One puff in so many is drawn, and small ones that much bigger, so that each can be seen. It swells by so much more, in metres, by the time it is gone. None gets bigger than `most`, in metres. */
const ONE_IN = 6;
const BIGGER = { times: 2, more: 0.012, swells: 0.035, most: 0.095 };
/** Puffs that make one thread are numbered in order, about that far apart. Going by it spaces out those that are drawn. */
const APART = 0.045;
/** How far out of line a puff strays by the time it is gone, in metres. In line, they would draw the thread they are let go in. */
const STRAYS = 0.09;
/** Drawn out so far, in metres from one puff to the next, smoke starts to thin, and from there on there is nothing left of it to see. The few that are drawn would be a string of beads. */
const DRAWN_OUT = { from: 0.002, all: 0.008 };
/** From above, as light mostly does, and a little towards the camera. */
const LIT_FROM = normalize(vec3(0, 0.9, 0.4));

/** Smoke as a film would model it: round soft puffs, light on top and cool underneath, that swell and melt away. */
export function softPuffs({ at, radius, age, seed, apart }: Puff): MeshBasicNodeMaterial {
  const material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false });
  const turn = seed.div(APART * ONE_IN);
  const grown = radius.mul(BIGGER.times).add(BIGGER.more).add(age.mul(BIGGER.swells));
  const size = select(fract(turn).lessThan(1 / ONE_IN), grown.div(grown.div(BIGGER.most).pow(2).add(1).sqrt()), 0);
  const straying = vec2(hash(turn.floor()), hash(turn.floor().add(0.5))).sub(0.5).mul(age.sqrt().mul(STRAYS));
  const centre = modelViewMatrix.mul(vec4(at, 1)).add(vec4(straying, 0, 0));
  material.positionNode = at;
  material.vertexNode = cameraProjectionMatrix.mul(vec4(centre.xy.add(positionGeometry.xy.mul(size)), centre.zw));

  const [corner, old, own, big] = [varying(positionGeometry.xy), varying(age), varying(turn.floor().mul(7.3)), varying(size.div(BIGGER.most))];
  const left = varying(smoothstep(DRAWN_OUT.all, DRAWN_OUT.from, apart));
  // Its edge billows, more and more as it opens up.
  const billow = valueNoise(vec3(corner.mul(1.7).add(own), old.mul(2))).sub(0.5).mul(mix(0.25, 0.7, old));
  const from = clamp(length(corner).add(billow.mul(length(corner))), 0, 1);
  const facing = normalize(vec3(corner, sqrt(from.mul(from).oneMinus())));
  const lit = smoothstep(-0.7, 0.9, dot(facing, LIT_FROM));
  material.colorNode = mix(paintOf(0x9fb0c4), paintOf(0xfffaf2), lit);
  material.opacityNode = smoothstep(1, 0.35, from).mul(smoothstep(0, 0.05, old)).mul(smoothstep(1, 0.25, old)).mul(mix(0.42, 0.2, big)).mul(left);
  return material;
}
