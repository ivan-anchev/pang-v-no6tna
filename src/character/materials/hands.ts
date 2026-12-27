import type { Node } from 'three/webgpu';
import { attribute, clamp, dot, exp, float, mix, normalGeometry, positionGeometry, sign, sin, smoothstep, vec3 } from 'three/tsl';
import { BIND_JOINTS, bindHandFrame } from '../rig/skeleton';

/** What is drawn on the skin of a hand: creases over its finger joints, nails, and veins on its back. */
export interface HandMarks {
  /** What its colour is multiplied by. */
  tint: Node<'vec3'>;
  /** How high the skin stands, in metres. */
  height: Node<'float'>;
  /** How much of a place is nail, from 0 to 1. */
  nail: Node<'float'>;
}

/** The middle of a nail along a finger, in joints from the knuckle, and half its length and width, as shares of the last bone and of the finger's thickness. */
const NAIL = { at: 2.74, long: 0.3, wide: 0.72 };
const NAIL_TINT = [1.16, 1.02, 1.0] as const;
/** Creases on the back of the fingers, along them; and one inside each joint, where they fold. */
const BACK_CREASES = [0.86, 0.95, 1.04, 1.13, 1.95, 2.05];
const INSIDE_CREASES = [0.08, 1, 2];
/** Veins over the back of the hand, in metres from the wrist towards the knuckles and towards the thumb: where each starts, how far it slants, and where it bends. */
const VEINS = [{ from: 0.018, slant: -0.1, bends: 0.4 }, { from: 0.003, slant: -0.02, bends: 2.2 }, { from: -0.012, slant: -0.14, bends: 3.9 }, { from: -0.004, slant: 0.32, bends: 5.1 }];

export interface HandLook {
  /** Whether his nails are to be drawn, for a hand that has none of its own. */
  nails: boolean;
  /** How far his veins stand out, from 0 on a hand well padded to 1 on a lean one. */
  veins: number;
}

/** Goes by `aFinger`: see `fingerPlace`. */
export function drawHands(look: HandLook): HandMarks {
  const place = attribute<'vec3'>('aFinger', 'vec3').toVar();
  const [along, side, back] = [place.x, place.y, place.z];
  const [onBack, inside] = [smoothstep(0.15, 0.7, back), smoothstep(-0.1, -0.6, back)];
  const line = (at: number, wide: number, wave: number) => bell(along.sub(at).add(sin(side.mul(7).add(at * 31)).mul(wave)), wide);
  const backCreases = BACK_CREASES.reduce<Node<'float'>>((sum, at) => sum.add(line(at, 0.016, 0.012)), float(0)).mul(onBack);
  const insideCreases = INSIDE_CREASES.reduce<Node<'float'>>((sum, at) => sum.add(line(at, 0.022, 0.012)), float(0)).mul(inside);

  const nailward = [along.sub(NAIL.at).div(NAIL.long), side.div(NAIL.wide)] as const;
  const fromMiddle = nailward[0].pow(4).add(nailward[1].pow(4)).pow(0.25);
  const drawn = smoothstep(0, 0.2, back).mul(look.nails ? 1 : 0);
  const nail = smoothstep(1, 0.93, fromMiddle).mul(drawn);
  const groove = bell(fromMiddle.sub(1), 0.07).mul(drawn).mul(smoothstep(0.9, 0.6, nailward[0]));
  // The half-moon at its root, and the edge that is free of the finger.
  const pale = smoothstep(0.35, 0.2, nailward[0].add(1).add(nailward[1].mul(nailward[1]))).mul(0.5).add(smoothstep(0.82, 0.9, nailward[0])).mul(nail);

  const vein = veins().mul(look.veins);
  const creased = backCreases.mul(0.8).add(insideCreases);
  const shade = vec3(1).sub(vec3(0.16, 0.24, 0.24).mul(clamp(creased, 0, 1))).sub(vec3(0.2, 0.3, 0.3).mul(groove)).sub(vec3(0.075, 0.03, 0.01).mul(vein));
  return {
    tint: mix(shade, mix(vec3(...NAIL_TINT), vec3(1.3, 1.35, 1.4), pale), nail),
    height: vein.mul(0.0005).sub(backCreases.mul(0.0003)).sub(insideCreases.mul(0.0004)).sub(groove.mul(0.0004)).add(nail.mul(0.0002)),
    nail,
  };
}

function veins(): Node<'float'> {
  const { out, back, thumb } = bindHandFrame('L');
  // The right hand is the left one in a mirror.
  const asLeft = (v: Node<'vec3'>) => vec3(v.x.mul(sign(positionGeometry.x)), v.y, v.z);
  const at = asLeft(positionGeometry).sub(vec3(...BIND_JOINTS.handL));
  const [ahead, towardsThumb] = [dot(at, vec3(...out.toArray())), dot(at, vec3(...thumb.toArray()))];
  const onBack = smoothstep(0.35, 0.8, dot(asLeft(normalGeometry), vec3(...back.toArray())));
  // They come down his forearm, less and less clear the further up it.
  const shown = smoothstep(-0.25, -0.05, ahead).mul(smoothstep(0.085, 0.06, ahead)).mul(onBack);
  const each = VEINS.map(({ from, slant, bends }) => (
    bell(towardsThumb.sub(from).sub(ahead.mul(slant)).sub(sin(ahead.mul(75).add(bends)).mul(0.0028)), 0.0017)
  ));
  return each.reduce<Node<'float'>>((sum, one) => sum.add(one), float(0)).min(1).mul(shown);
}

const bell = (off: Node<'float'>, wide: number): Node<'float'> => exp(off.div(wide).mul(off.div(wide)).mul(-0.5));
