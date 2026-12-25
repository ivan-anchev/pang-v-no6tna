import { along, PAVING, type Seen } from '../layout';
import type { Paint, Solids } from '../solid/solids';
import { buildHouse, type House } from './houses';

const WHITE: Paint = { colour: 0xb9b4aa, varied: 0.03 };
const ROOF: Paint = { colour: 0xa8a49d };
const GREY: Paint = { colour: 0xa8a49b, varied: 0.03 };
const GLASS: Paint = { colour: 0x39434b, varied: 0.2, roughness: 0.2 };
const PALE: Paint = { colour: 0xaeaba3, varied: 0.03 };

/** Round the other three sides of the square, to the left, behind and to the right of whoever looks at the monument. */
const HOUSES: readonly House[] = [
  { from: [-62, -34], to: [-63, -13], floors: 2, deep: 14, wall: 0xb39f78 }, { from: [-63.5, -11.5], to: [-64.5, 9], floors: 3, deep: 14, wall: 0xb5a999 },
  { from: [-65, 11], to: [-66, 29], floors: 2, deep: 13, wall: 0xa9907a }, { from: [-67, 33], to: [-69, 56], floors: 3, deep: 14, wall: 0xafa58a },
  { from: [40, -46], to: [14, -44], floors: 3, deep: 14, wall: 0xb5a999 }, { from: [11, -44], to: [-14, -44], floors: 2, deep: 14, wall: 0xb39f78 }, { from: [-17, -44], to: [-44, -42], floors: 3, deep: 14, wall: 0xafa58a },
  { from: [62, 24], to: [63, 2], floors: 2, deep: 14, wall: 0xb39f78 }, { from: [63, 0], to: [62, -24], floors: 3, deep: 14, wall: 0xb5a999 },
];

/** Whatever stands round the square besides the town hall. */
export function buildNeighbours(solids: Solids): void {
  buildHall(solids);
  buildHouseOfCulture(solids);
  buildBlock(solids, [-52, 118], [-38.5, 110], 16, 14);
  for (const house of HOUSES) buildHouse(solids, house);
}

/** The low white hall to the right of the monument: a blank wall, then dark windows over a covered way in. */
function buildHall(solids: Solids): void {
  const frame = along([24.2, 67], [60, 58.6]);
  const long = 36.7;
  solids.box(frame, [0, long], [PAVING, 5.9], [-14, 0], WHITE).box(frame, [-0.5, long + 0.6], [5.9, 6.65], [-14.5, 0.9], ROOF);
  for (let x = 1.6; x < 9; x += 2.2) solids.box(frame, [x, x + 0.05], [0.4, 5.9], [0, 0.02], GREY);
  for (let x = 9.4; x < long - 2.6; x += 3.1) solids.box(frame, [x, x + 2.75], [2.7, 5.3], [-0.1, 0.03], GLASS).box(frame, [x + 1.3, x + 1.42], [2.7, 5.3], [0, 0.1], WHITE);
  solids.box(frame, [8.6, long], [1.5, 2.2], [0, 2.4], GREY);
  for (let x = 9.2; x < long; x += 5.2) solids.box(frame, [x, x + 0.4], [PAVING, 1.5], [1.4, 1.8], WHITE);
  solids.box(frame, [9.4, long - 1], [PAVING, 1.5], [-0.1, 0.05], GLASS);
}

/** The house of culture on its rise at the far left: a row of columns under a heavy cornice, and a taller hall behind. */
function buildHouseOfCulture(solids: Solids): void {
  const frame = along([-97, 135], [-61, 136]);
  const long = 36;
  const [base, top] = [9.5, 21.5];
  solids.box(frame, [-1, long + 1], [PAVING, base], [-50, 1], GREY).box(frame, [0, long], [base, top], [-50, -3.4], PALE);
  solids.box(frame, [-0.8, long + 0.8], [top, top + 2.3], [-50, 0.6], PALE).box(frame, [4, long - 4], [top + 2.3, top + 4], [-46, -2], PALE);
  for (let i = 0; i < 9; i++) {
    const x = 1 + (i * (long - 2)) / 8;
    solids.box(frame, [x - 0.65, x + 0.65], [base, top], [-1.4, -0.1], WHITE).box(frame, [x - 0.95, x + 0.95], [top - 0.8, top], [-1.7, 0.2], WHITE);
    if (i < 8) solids.box(frame, [x + 1.3, x + 3], [base + 2, top - 2.5], [-3.5, -3.3], GLASS);
  }
  solids.box(frame, [15, long + 2], [top, 34], [-46, -26], PALE).box(frame, [14, long + 3], [34, 36], [-47, -25], WHITE);
  for (let x = 17; x < long; x += 2.6) solids.box(frame, [x, x + 1.5], [27, 32.5], [-26.1, -25.9], GLASS);
}

/** A plain building of this height and depth, with rows of windows. */
function buildBlock(solids: Solids, from: Seen, to: Seen, high: number, deep: number): void {
  const frame = along(from, to);
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  solids.box(frame, [0, long], [PAVING, high], [-deep, 0], PALE).box(frame, [-0.3, long + 0.3], [high, high + 0.7], [-deep - 0.3, 0.3], GREY);
  for (let y = 0.6; y < high - 2; y += 3.4) for (let x = 1; x < long - 1.6; x += 2.7) solids.box(frame, [x, x + 1.5], [y, y + 1.7], [-0.1, 0.03], GLASS);
}
