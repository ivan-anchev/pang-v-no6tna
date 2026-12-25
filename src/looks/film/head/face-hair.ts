import type { Vec3 } from '../../../geometry/sdf';
import { add, blend } from '../../../geometry/vec';
import type { Hairs } from '../hair/locks';
import type { Clay } from './clay';
import { Nearest } from './nearest';

/** A face before and after it was modelled, and what it is painted with. */
export interface ModelledFace {
  before: Float32Array;
  clay: Clay;
  paint: Float32Array;
}

/** Puts hairs that grew on his face as it was onto the modelled one. Each goes where its root goes, and takes on a `share` of the colour of the skin there. */
export function onto({ before, clay, paint }: ModelledFace): (hairs: Hairs, share: number) => Hairs {
  const nearest = new Nearest(before);
  const read = (values: Float32Array, place: number): Vec3 => [values[place * 3]!, values[place * 3 + 1]!, values[place * 3 + 2]!];
  const shifts = clay.at.map((value, i) => value - before[i]!);
  return (hairs, share) => {
    const places = Uint32Array.from({ length: hairs.count }, (_, hair) => nearest.to(hairs.at(hair, 0)));
    return {
      count: hairs.count,
      steps: hairs.steps,
      at: (hair, step) => add(hairs.at(hair, step), read(shifts, places[hair]!)),
      outwards: (hair, step) => hairs.outwards(hair, step),
      colour: (hair) => blend(hairs.colour(hair), read(paint, places[hair]!), share),
      moves: (hair) => clay.moves.map((move) => read(move, places[hair]!)),
    };
  };
}
