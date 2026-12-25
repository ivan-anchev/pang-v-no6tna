import type { Vec3 } from '../../../geometry/sdf';
import { add, dot, scale, sub } from '../../../geometry/vec';
import type { Hairs } from '../hair/locks';
import type { Clay } from './clay';
import { Nearest } from './nearest';

/** A face before and after it was modelled, and what it is painted with. */
export interface ModelledFace {
  before: Float32Array;
  clay: Clay;
  paint: Float32Array;
}

/** No hair that lies on his skull stands off it further than that, in centimetres. */
const HIGHEST = 2;
/** His skull is so round that one place in so many tells well enough where it is. */
const ONE_IN = 10;

/** Combs places in his hair flat, `share` of the way down onto his skull. */
export function flattenOnto(clay: Clay): (share: (at: Vec3) => number) => (at: Vec3) => Vec3 {
  const places = Array.from({ length: Math.ceil(clay.count / ONE_IN) }, (_, i) => i * ONE_IN);
  const [nearest, normals] = [new Nearest(Float32Array.from(places.flatMap((place) => clay.place(place))), HIGHEST), clay.normals(clay.at)];
  return (share) => (at) => {
    const place = places[nearest.to(at)]!;
    const out: Vec3 = [normals[place * 3]!, normals[place * 3 + 1]!, normals[place * 3 + 2]!];
    const height = Math.max(0, dot(sub(at, clay.place(place)), out));
    return sub(at, scale(out, height * share(at)));
  };
}

/** So many hairs of one region are plenty to pick locks from. */
const MOST = 14000;

/** Puts hairs that grew on his head as it was onto the modelled one: each goes where its root goes. */
export function onto({ before, clay, paint }: ModelledFace): (hairs: Hairs) => Hairs {
  const nearest = new Nearest(before);
  const read = (values: Float32Array, place: number): Vec3 => [values[place * 3]!, values[place * 3 + 1]!, values[place * 3 + 2]!];
  const shifts = clay.at.map((value, i) => value - before[i]!);
  const known = new Map<Hairs, Uint32Array>();
  const placesOf = (hairs: Hairs) => {
    const places = known.get(hairs) ?? Uint32Array.from({ length: Math.min(hairs.count, MOST) }, (_, hair) => nearest.to(hairs.at(hair, 0)));
    known.set(hairs, places);
    return places;
  };
  return (hairs) => {
    const places = placesOf(hairs);
    return {
      count: places.length,
      steps: hairs.steps,
      at: (hair, step) => add(hairs.at(hair, step), read(shifts, places[hair]!)),
      outwards: (hair, step) => hairs.outwards(hair, step),
      colour: (hair) => hairs.colour(hair),
      under: (hair) => read(paint, places[hair]!),
      moves: (hair) => clay.moves.map((move) => read(move, places[hair]!)),
    };
  };
}
