import type { Node } from 'three/webgpu';
import { abs, atan, attribute, clamp, cos, dot, float, floor, fract, fwidth, length, max, min, mix, mod, positionGeometry, sin, smoothstep, step, vec2, vec3 } from 'three/tsl';
import type { Vec3 } from '../../geometry/sdf';
import { BIND_JOINTS, type BodyBone } from '../rig/skeleton';

/** Short dark hairs on arms and legs, drawn on the skin. */
export interface BodyHair {
  colour: Node<'vec3'>;
  /** How much of a place a hair covers, from 0 to 1. */
  cover: Node<'float'>;
}

/**
 * Hairs lie in cells, one to a cell: metres down the limb and how many go round it. Layers of them overlap. The cells of each
 * wind round the limb at a slant of their own, so that hairs can be long and lie along it, swept to one side.
 */
const CELL = { long: 0.024, round: 132 };
const LAYERS = [{ seed: 3, slant: 0.3 }, { seed: 17, slant: 0.05 }, { seed: 41, slant: 0.42 }, { seed: 67, slant: 0.18 }, { seed: 89, slant: 0.55 }, { seed: 103, slant: -0.08 }];
/** Hairs on a leg are coarser than on an arm, in metres. */
const THICK = { arm: 0.00019, leg: 0.0003 };

/** How thick a limb is about half-way, in metres. */
const USUAL_RADIUS = 0.04;

/** Grows where `aHair` says: see `Complexion.hairy`. */
export function growBodyHair([r, g, b]: Vec3): BodyHair {
  const thickness = attribute<'float'>('aHair', 'float');
  const onLeg = step(positionGeometry.y, 0.8);
  const [arm, leg] = [alongLimb('forearmL', 'handL'), alongLimb('shinL', 'footL')];
  const place = mix(arm, leg, onLeg).toVar();
  const thick = mix(float(THICK.arm), float(THICK.leg), onLeg);
  const pixel = length(fwidth(positionGeometry)).max(1e-6).toVar();
  const bare = LAYERS.reduce<Node<'float'>>((left, layer) => left.mul(hairOf(place, { dense: thickness, thick }, pixel, layer).oneMinus()), float(1));
  return { colour: vec3(r, g, b), cover: bare.oneMinus().mul(step(0.01, thickness)) };
}

/** Metres down a limb, radians round it, and how thick it is there. */
function alongLimb(from: BodyBone, to: BodyBone): Node<'vec3'> {
  const [start, end] = [BIND_JOINTS[from], BIND_JOINTS[to]];
  const run = [end[0] - start[0], end[1] - start[1], end[2] - start[2]] as const;
  const long = Math.hypot(...run);
  const along = vec3(run[0] / long, run[1] / long, run[2] / long);
  const off = vec3(abs(positionGeometry.x), positionGeometry.y, positionGeometry.z).sub(vec3(...start));
  const down = dot(off, along);
  const out = off.sub(along.mul(down));
  const beside = out.x.mul(along.y.negate()).add(out.y.mul(along.x));
  return vec3(down, atan(beside, out.z), length(out));
}

/** How much of the hair there can be grows in a place, from 0 to 1, and how thick each hair is, in metres. */
interface Growth {
  dense: Node<'float'>;
  thick: Node<'float'>;
}

/** One layer: how much of a pixel its hair covers, which on the whole stays the same however far off that is. */
function hairOf({ x: down, y: round, z: radius }: Node<'vec3'>, { dense, thick }: Growth, pixel: Node<'float'>, { seed, slant }: (typeof LAYERS)[number]): Node<'float'> {
  const turns = round.div(2 * Math.PI).add(0.5).mul(CELL.round).add(seed * 0.37).add(down.mul((slant * CELL.round) / (2 * Math.PI * USUAL_RADIUS)));
  const column = floor(turns);
  // Neighbouring columns start at different heights.
  const fall = down.div(CELL.long).add(random(vec2(mod(column, CELL.round), seed)));
  const cell = vec2(mod(column, CELL.round), floor(fall));
  const [here, bend, long] = [random(cell.add(seed)), random(cell.add(seed + 5.3)), random(cell.add(seed + 11.7))];
  const wide = radius.mul((2 * Math.PI) / CELL.round);
  const at = vec2(fract(turns).sub(0.5).mul(wide), fract(fall).sub(0.5).mul(CELL.long));
  // It curves a little on its way down.
  const lean = bend.sub(0.5).mul(0.16);
  const share = at.y.div(CELL.long / 2);
  const middle = lean.mul(at.y).add(share.mul(share).sub(0.5).mul(bend.sub(0.5)).mul(0.0024));
  const from = abs(at.x.sub(middle)).mul(cos(lean));
  const reach = mix(0.45, 0.95, long);
  const tapered = thick.mul(smoothstep(reach, reach.mul(0.2), abs(share)));
  const covered = clamp(tapered.mul(0.5).add(pixel.mul(0.5)).sub(from).div(pixel), 0, 1).mul(min(1, tapered.div(pixel)));
  const even = thick.mul(0.42).div(max(wide, 1e-4));
  const grows = step(here, dense);
  return mix(covered.mul(grows), even.mul(dense), smoothstep(0.0012, 0.003, pixel));
}

function random(cell: Node<'vec2'>): Node<'float'> {
  return fract(sin(dot(cell, vec2(12.9898, 78.233))).mul(43758.5453));
}
