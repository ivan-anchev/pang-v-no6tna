import { clamp, lerp, type Vec3 } from './sdf';
import { blend, distance, dot, subtract } from './vec';

/** Everything within a radius of a line from one place to another. The radius may change on the way. */
export interface Capsule {
  from: Vec3;
  to: Vec3;
  fromRadius: number;
  toRadius: number;
}

/** The same capsule some of the way from where it was to where it is. */
export const partWay = (was: Capsule, is: Capsule, share: number): Capsule => ({ ...is, from: blend(was.from, is.from, share), to: blend(was.to, is.to, share) });

/** The same capsule, thicker all round by so many metres. */
export const grown = (capsule: Capsule, by: number): Capsule => ({ ...capsule, fromRadius: capsule.fromRadius + by, toRadius: capsule.toRadius + by });

/** Where two capsules come nearest to each other. */
export interface Nearness {
  /** Metres of air between them; negative when they overlap. */
  apart: number;
  /** How far along each that is, from 0 at its `from` to 1. */
  along: number;
  alongOther: number;
}

export function nearness(one: Capsule, other: Capsule): Nearness {
  const [along, alongOther] = nearestOnLines(one, other);
  const [a, b] = [blend(one.from, one.to, along), blend(other.from, other.to, alongOther)];
  const radii = lerp(one.fromRadius, one.toRadius, along) + lerp(other.fromRadius, other.toRadius, alongOther);
  return { apart: distance(a, b) - radii, along, alongOther };
}

/** How far along two lines they are closest. */
function nearestOnLines(one: Capsule, other: Capsule): [number, number] {
  const [u, v, w] = [subtract(one.to, one.from), subtract(other.to, other.from), subtract(one.from, other.from)];
  const [uu, vv, uv, uw, vw] = [dot(u, u), dot(v, v), dot(u, v), dot(u, w), dot(v, w)];
  const onOther = (along: number) => clamp((uv * along + vw) / vv, 0, 1);
  const onOne = (alongOther: number) => clamp((uv * alongOther - uw) / uu, 0, 1);
  const crossing = uu * vv - uv * uv;
  // Side by side, any place along them does as well as another.
  const start = crossing > 1e-9 ? clamp((uv * vw - vv * uw) / crossing, 0, 1) : 0;
  const alongOther = onOther(start);
  return [onOne(alongOther), alongOther];
}
