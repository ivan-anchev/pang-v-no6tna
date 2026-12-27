import type { Vec3 } from '../../../geometry/sdf';
import type { Spot } from './course';

/** A foot on the floor of the stage: where the ball of it is, in metres, and which way it points. */
export interface Print {
  along: number;
  near: number;
  way: number;
}

/** Both feet, as his poses call them. */
export type Prints = Record<'L' | 'R', Print>;

/** How his poses get onto the stage: how tall he is, and 1, or -1 if what they call his left is his right there. */
export interface Build {
  stature: number;
  side: 1 | -1;
}

/** Where on the stage a foot is that a pose puts at `foot`, turned by `turn`, with him at `spot`. */
export function printOf([x, , z]: Vec3, turn: number, { along, near, heading }: Spot, { stature, side }: Build): Print {
  const [aside, ahead] = [side * stature * x, stature * z];
  const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
  return { along: along + aside * cos + ahead * sin, near: near - aside * sin + ahead * cos, way: heading + side * turn };
}

/** The other way round: where a pose has to put a foot, and how it has to turn it, for it to be there. */
export function footAt(print: Print, { along, near, heading }: Spot, { stature, side }: Build): { x: number; z: number; turn: number } {
  const [right, forward] = [print.along - along, print.near - near];
  const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
  return { x: (side * (right * cos - forward * sin)) / stature, z: (right * sin + forward * cos) / stature, turn: side * (print.way - heading) };
}
