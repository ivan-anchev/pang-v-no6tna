import { noise3 } from '../../../geometry/noise';
import { smoothstep, type Vec3 } from '../../../geometry/sdf';
import type { Tuft } from './fur';

/** A stroke across one side of his face, the same on the other: how high its middle is and how far it reaches up and down, by how far it is from the middle of his face. */
export interface Stroke {
  from: number;
  to: number;
  height: (aside: number) => number;
  half: (aside: number) => number;
}

/** Hair that grows along a stroke, from 0 at its edge to 1 in its middle, and less than that outside. */
export const alongStroke = ({ from, to, height, half }: Stroke) => ([x, y, z]: Vec3): number => {
  if (z < 4) return -1;
  const aside = Math.abs(x);
  const beyond = Math.max(from - aside, aside - to, 0);
  return Math.max(-1, 1 - Math.hypot((y - height(aside)) / half(Math.min(Math.max(aside, from), to)), beyond / 0.4));
};

/** From 0 to 1 and back to 0, highest at `peak`. */
export const arch = (at: number, from: number, peak: number, to: number): number => smoothstep(from, peak, at) * smoothstep(to, peak, at);

/** 1 at the nape, counted round his head from his left ear over the top, and 0 elsewhere. */
export const atNape = (turn: number): number => arch(turn, 0.58, 0.75, 0.92);

/** How high a round tuft stands `aside` from its middle, from -1 to 1. */
const round = (aside: number) => Math.max(0, 1 - aside * aside);

/** Every tuft hangs over the next row, and is so long, in centimetres. */
const TUFT = { long: 2.6, every: 1.5 };

/** Pointed tufts in rows that hang over each other, so many from one ear round to the other. No two are alike. */
export const hangingTufts = (many: number) => ([x, y, z]: Vec3): Tuft => {
  const down = -y;
  const across = Math.atan2(x, z + 1) * many * 0.8 + 0.3 * noise3(x * 0.4, y * 0.1, z * 0.4 + 5) + 0.2 * Math.sin(down * 1.1 + x);
  const last = Math.floor(down / TUFT.every);
  let shown: Tuft = { across, along: down, raised: 0 };
  for (const row of [last - 1, last]) {
    // Every other row lies half a tuft further.
    const shifted = across + (row % 2) * 0.5 + 0.18 * noise3(row, Math.floor(across), 2);
    const begins = row * TUFT.every + 0.5 * noise3(Math.floor(shifted) * 1.7, row * 2.3, 7);
    const share = (down - begins) / TUFT.long;
    if (share < 0 || share > 1) continue;
    const wide = 1.25 * Math.sqrt(1 - share ** 2.5);
    const raised = round((2 * (shifted - Math.floor(shifted)) - 1) / Math.max(wide, 0.05)) * (0.35 + 0.65 * smoothstep(0, 0.6, share));
    if (raised > shown.raised) shown = { across: shifted, along: down, raised };
  }
  return shown;
};

const sideBySide = (across: number, along: number): Tuft => ({ across, along, raised: round(2 * (across - Math.floor(across)) - 1) });

/** Tufts that part under his nose and sweep outwards and down. */
export const moustacheTufts = ([x, y]: Vec3): Tuft => sideBySide(y * 1.1 + Math.abs(x) * 0.62 + 0.3 * noise3(x, y, 9), Math.abs(x));

/** Tufts that lie along a brow. */
export const browTufts = ([x, y]: Vec3): Tuft => sideBySide(y * 0.9 - Math.abs(x) * 0.25, Math.abs(x));
