import type { Vec3 } from '../../../geometry/sdf';
import { add } from '../../../geometry/vec';
import type { Hairs } from '../hair/locks';
import type { Clay } from './clay';
import { Nearest } from './nearest';

/** A face before and after it was modelled, and what it is painted with. */
export interface ModelledFace {
  before: Float32Array;
  clay: Clay;
  paint: Float32Array;
}

/** Puts hairs that grew on his head as it was onto the modelled one: each goes where its root goes. */
export function onto({ before, clay, paint }: ModelledFace): (hairs: Hairs) => Hairs {
  const nearest = new Nearest(before);
  const read = (values: Float32Array, place: number): Vec3 => [values[place * 3]!, values[place * 3 + 1]!, values[place * 3 + 2]!];
  const shifts = clay.at.map((value, i) => value - before[i]!);
  const known = new Map<Hairs, Uint32Array>();
  const placesOf = (hairs: Hairs) => {
    const places = known.get(hairs) ?? Uint32Array.from({ length: hairs.count }, (_, hair) => nearest.to(hairs.at(hair, 0)));
    known.set(hairs, places);
    return places;
  };
  return (hairs) => {
    const places = placesOf(hairs);
    return {
      count: hairs.count,
      steps: hairs.steps,
      at: (hair, step) => add(hairs.at(hair, step), read(shifts, places[hair]!)),
      outwards: (hair, step) => hairs.outwards(hair, step),
      colour: (hair) => hairs.colour(hair),
      under: (hair) => read(paint, places[hair]!),
      moves: (hair) => clay.moves.map((move) => read(move, places[hair]!)),
    };
  };
}
