import { Vector3, type Matrix4 } from 'three';
import { createRandom } from '../../../geometry/noise';
import { along, PAVING, type Seen } from '../layout';
import type { Paint, Solids, Span } from '../solid/solids';

const TRIM: Paint = { colour: 0xc2baab, varied: 0.03 };
const GLASS: Paint = { colour: 0x414b53, varied: 0.3, roughness: 0.25 };
const DOOR: Paint = { colour: 0x4b382c, varied: 0.15 };
const TILES: Paint = { colour: 0x6e4435, varied: 0.06, grain: 0.6 };
const AWNINGS = [0x7a3b34, 0x3f5a4c, 0xa08a5c] as const;

const FLOOR_HIGH = 3.3;
const SHOPS_HIGH = 3.9;
const BAY = 2.9;

export interface House {
  from: Seen;
  to: Seen;
  /** Over the shops. */
  floors: number;
  deep: number;
  wall: number;
}

/** A town house of plaster: shops under awnings, rows of framed windows over them, some with a balcony, and a tiled roof. No picture shows these, so they are only of the kind that stands there. */
export function buildHouse(solids: Solids, { from, to, floors, deep, wall }: House): void {
  const frame = along(from, to);
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const eaves = PAVING + SHOPS_HIGH + floors * FLOOR_HIGH;
  const bays = Math.round((long - 1) / BAY);
  const bay = (at: number): Span => [0.5 + (at * (long - 1)) / bays, 0.5 + ((at + 1) * (long - 1)) / bays];
  const random = createRandom(Math.round(from[0] * 10 + from[1]) + 1000);
  solids.box(frame, [0, long], [PAVING, eaves], [-deep, 0], { colour: wall, varied: 0.02 });
  solids.box(frame, [-0.1, long + 0.1], [PAVING + SHOPS_HIGH - 0.35, PAVING + SHOPS_HIGH], [-deep, 0.16], TRIM);
  solids.box(frame, [-0.35, long + 0.35], [eaves, eaves + 0.35], [-deep - 0.35, 0.45], TRIM);
  for (let i = 0; i < bays; i++) {
    buildShop(solids, frame, bay(i), AWNINGS[Math.floor(random() * AWNINGS.length)]!, i % 4 === 2);
    for (let floor = 0; floor < floors; floor++) buildWindow(solids, frame, bay(i), PAVING + SHOPS_HIGH + floor * FLOOR_HIGH, random() < 0.22);
  }
  buildRoof(solids, frame, [-0.35, long + 0.35], [-deep - 0.35, 0.45], eaves + 0.35);
}

function buildShop(solids: Solids, frame: Matrix4, [from, to]: Span, awning: number, isDoor: boolean): void {
  const [low, high] = [PAVING + (isDoor ? 0.1 : 0.6), PAVING + 2.75];
  solids.box(frame, [from + 0.2, to - 0.2], [low - 0.1, high + 0.1], [-0.1, 0.06], TRIM);
  solids.box(frame, [from + 0.32, to - 0.32], [low, high], [-0.1, 0.09], isDoor ? DOOR : GLASS);
  if (!isDoor) solids.box(frame, [from + 0.1, to - 0.1], [high + 0.12, high + 0.34], [0, 1.1], { colour: awning, varied: 0.05 });
}

/** A window with a frame, a sill and a bar down its middle, `foot` being its floor. */
function buildWindow(solids: Solids, frame: Matrix4, [from, to]: Span, foot: number, hasBalcony: boolean): void {
  const middle = (from + to) / 2;
  const [low, high] = [foot + (hasBalcony ? 0.15 : 0.95), foot + 2.55];
  solids.box(frame, [middle - 0.78, middle + 0.78], [low - 0.12, high + 0.14], [-0.1, 0.07], TRIM);
  for (const [a, b] of [[-0.64, -0.04], [0.04, 0.64]] as const) solids.box(frame, [middle + a, middle + b], [low, high], [-0.1, 0.1], GLASS);
  if (!hasBalcony) return;
  solids.box(frame, [middle - 1.15, middle + 1.15], [foot, foot + 0.14], [0, 1], TRIM);
  for (let x = -1.1; x <= 1.11; x += 0.22) solids.box(frame, [middle + x - 0.025, middle + x + 0.025], [foot + 0.14, foot + 1.05], [0.92, 0.97], DOOR);
  solids.box(frame, [middle - 1.15, middle + 1.15], [foot + 1.05, foot + 1.12], [0.9, 1], DOOR);
}

/** Slopes up from all four sides to a ridge. */
function buildRoof(solids: Solids, frame: Matrix4, [left, right]: Span, [back, front]: Span, foot: number): void {
  const half = (front - back) / 2;
  const [middle, top] = [(front + back) / 2, foot + half * 0.5];
  const [a, b, c, d] = [[left, front], [right, front], [right, back], [left, back]].map(([x, z]) => new Vector3(x, foot, z)) as [Vector3, Vector3, Vector3, Vector3];
  const [e, f] = [new Vector3(left + half, top, middle), new Vector3(right - half, top, middle)];
  for (const [corners, out] of [[[a, b, f, e], [0, 1, 0.5]], [[c, d, e, f], [0, 1, -0.5]], [[b, c, f], [0.5, 1, 0]], [[d, a, e], [-0.5, 1, 0]]] as const) {
    const facing = new Vector3(...out).normalize();
    solids.mesh(frame, corners, corners.map(() => facing), corners.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2], TILES);
  }
}
