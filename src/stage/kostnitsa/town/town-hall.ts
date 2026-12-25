import type { Matrix4 } from 'three';
import { along, PAVING, type Seen } from '../layout';
import type { Paint, Solids, Span } from '../solid/solids';
import { buildClock } from './clock';

/** The corners of the tower that show, and of the wing that runs off it to the right. */
const TOWER: readonly [Seen, Seen, Seen] = [[-38.2, 99.8], [-27.7, 93.5], [-18.3, 109.2]];
const WING: readonly [Seen, Seen, Seen] = [[-24.9, 98.2], [-3.1, 85.5], [19.4, 71.5]];

const PLASTER: Paint = { colour: 0xb4b2ab, varied: 0.03, grain: 0.15, stain: 0.05 };
const PANEL: Paint = { colour: 0xa8a69f, varied: 0.03 };
const FRIEZE: Paint = { colour: 0xb0aca2, varied: 0.02 };
const CONCRETE: Paint = { colour: 0x928b7f, varied: 0.05, grain: 0.4 };
const DEEP_SHADE: Paint = { colour: 0x5d5a55 };
const GLASS: Paint = { colour: 0x505c66, varied: 0.25, roughness: 0.22 };
const RUBBLE: Paint = { colour: 0x93866f, varied: 0.08, grain: 0.7 };
const GREEN: Paint = { colour: 0x234c22, varied: 0.06 };

/** Heights up from the photographer's eyes. */
const TOWER_AT = { band: 28.2, louvres: 29.8, beam: 38.7, wall: 39.5, fins: 42.2 };
const FLOOR_HIGH = 3.33;
/** The middle of the topmost row of windows. */
const TOP_WINDOWS = 27.2;
const CLOCK = { at: 33.9, radius: 2.85 };

/** The town hall: a tower with fins and a clock on each side that shows, and a long wing with a strict grid of windows. */
export function buildTownHall(solids: Solids): void {
  const [left, corner, right] = TOWER;
  const east = along(left, corner);
  const [wide, deep] = [distance(left, corner), distance(corner, right)];
  solids.box(east, [0.5, wide - 0.95], [PAVING, TOWER_AT.wall], [0.5 - deep, -0.6], PANEL);
  buildFrontOfTower(solids, east, wide);
  buildSideOfTower(solids, along(corner, right), deep);
  buildMast(solids, east, wide, deep);
  buildWing(solids);
}

const distance = (a: Seen, b: Seen): number => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** Four tall fins, with two columns of windows between each pair and a thinner fin between those. */
function buildFrontOfTower(solids: Solids, frame: Matrix4, wide: number): void {
  const fin = 0.72;
  const bay = (wide - fin) / 3;
  for (let i = 0; i <= 3; i++) solids.box(frame, [i * bay, i * bay + fin], [PAVING, TOWER_AT.fins], [i === 3 ? -2.6 : -3.2, 0.35], PLASTER);
  for (let i = 0; i < 3; i++) {
    const [from, to] = [i * bay + fin, (i + 1) * bay];
    const middle = (from + to) / 2;
    solids.box(frame, [from, to], [TOWER_AT.band, TOWER_AT.louvres], [-0.6, -0.12], CONCRETE);
    solids.box(frame, [middle - 0.14, middle + 0.14], [PAVING + 3, TOWER_AT.band], [-0.6, 0.02], PLASTER);
    louvres(solids, frame, [from, to], 5);
    for (let floor = 0; floor < 8; floor++) for (const [a, b] of [[from + 0.2, middle - 0.3], [middle + 0.3, to - 0.2]] as const) {
      const at = TOP_WINDOWS - floor * FLOOR_HIGH;
      solids.box(frame, [a, b], [at - 0.95, at + 0.75], [-0.7, -0.56], GLASS);
      // The ledge under each, which draws the floors across the tower.
      solids.box(frame, [a - 0.12, b + 0.12], [at - 1.18, at - 0.98], [-0.6, -0.36], PLASTER);
    }
    solids.box(frame, [from + 0.3, to - 0.3], [PAVING, PAVING + 2.5], [-0.7, -0.55], i === 1 ? DEEP_SHADE : GLASS);
  }
  buildClock(solids, frame, [wide / 2, CLOCK.at], CLOCK.radius);
}

/** Blank walls with a column of wide windows between two fins, and a green one that stands back at the foot. */
function buildSideOfTower(solids: Solids, frame: Matrix4, deep: number): void {
  const fin = 0.7;
  const fins = [0, 6.35, 11.75, deep - fin];
  for (const x of fins) solids.box(frame, [x, x + fin], [PAVING, x === 0 || x > 12 ? TOWER_AT.fins : TOWER_AT.fins - 0.2], [-0.8, x === 0 || x > 12 ? 0 : 0.42], PLASTER);
  // Beams from fin to fin round the roof, with the sky under them.
  solids.box(frame, [0, deep], [40.9, 42.1], [-0.6, -0.1], CONCRETE);
  for (let i = 0; i < 3; i++) {
    const [from, to] = [fins[i]! + fin, fins[i + 1]!];
    louvres(solids, frame, [from, to], i === 1 ? 5 : 6);
    solids.box(frame, [from, to], [TOWER_AT.band, TOWER_AT.louvres], [-0.6, -0.12], CONCRETE);
    if (i !== 1) solids.box(frame, [from, to], [i === 0 ? 12.3 : PAVING, TOWER_AT.band - 0.02], [-0.6, -0.18], PLASTER);
  }
  for (let floor = 0; floor < 5; floor++) {
    const at = TOP_WINDOWS - 0.6 - floor * FLOOR_HIGH;
    solids.box(frame, [7.35, 11.45], [at - 1.35, at + 1.0], [-0.7, -0.5], GLASS);
    for (const x of [8.7, 10.1]) solids.box(frame, [x, x + 0.12], [at - 1.35, at + 1.0], [-0.6, -0.42], PLASTER);
  }
  solids.box(frame, [0.7, 2.1], [PAVING, 12.3], [-0.6, -0.18], PLASTER);
  solids.box(frame, [2.1, 6.6], [2.9, 12.3], [-2.2, -0.5], GREEN);
  for (let floor = 0; floor < 3; floor++) for (const x of [2.6, 4.5]) solids.box(frame, [x, x + 1.5], [4.1 + floor * 3, 5.7 + floor * 3], [-0.6, -0.44], { ...GLASS, colour: 0x24402a });
  solids.box(frame, [2.1, 6.6], [PAVING, 2.9], [-1.4, -0.4], RUBBLE);
  buildClock(solids, frame, [9.4, CLOCK.at], CLOCK.radius);
}

/** Upright blades in front of the dark under the roof. */
function louvres(solids: Solids, frame: Matrix4, [from, to]: Span, blades: number): void {
  solids.box(frame, [from, to], [TOWER_AT.louvres, TOWER_AT.beam], [-1.1, -0.95], DEEP_SHADE);
  solids.box(frame, [from, to], [TOWER_AT.beam, TOWER_AT.wall], [-0.9, -0.1], PLASTER);
  for (let i = 0; i < blades; i++) {
    const x = from + ((to - from) * (i + 0.5)) / blades;
    solids.box(frame, [x - 0.11, x + 0.11], [TOWER_AT.louvres, TOWER_AT.beam], [-0.95, -0.12], PLASTER);
  }
}

function buildMast(solids: Solids, frame: Matrix4, wide: number, deep: number): void {
  const [x, z] = [wide * 0.62, -deep * 0.42];
  const steel: Paint = { colour: 0x47464a, roughness: 0.6 };
  for (const [half, y] of [[0.24, [TOWER_AT.wall, 48]], [0.15, [48, 55]], [0.07, [55, 61]]] as const) solids.box(frame, [x - half, x + half], y, [z - half, z + half], steel);
  for (const [dx, dz] of [[-0.9, 0.3], [0.7, 0.6], [0.2, -0.8]] as const) solids.box(frame, [x + dx - 0.16, x + dx + 0.16], [TOWER_AT.wall, 45.4], [z + dz - 0.16, z + dz + 0.16], PLASTER);
}

/** Four floors: windows in every bay between slim fins, under a broad blank band. */
function buildWing(solids: Solids): void {
  const [start, bend, end] = WING;
  for (const [from, to] of [[start, bend], [bend, end]] as const) {
    const frame = along(from, to);
    const long = distance(from, to);
    const bays = Math.round(long / 1.87);
    const bay = long / bays;
    solids.box(frame, [0, long], [1.7, 12.8], [-12, -0.35], PANEL).box(frame, [-0.05, long + 0.05], [12.8, 14.45], [-12, 0.1], FRIEZE);
    solids.box(frame, [0, long], [PAVING, 1.7], [-12, -1.1], RUBBLE).box(frame, [0, long], [1.45, 1.85], [-1.2, 0.35], CONCRETE);
    for (let i = 0; i <= bays; i++) solids.box(frame, [i * bay - 0.13, i * bay + 0.13], [1.85, 12.8], [-0.35, 0.06], PLASTER);
    for (let i = 0; i < bays; i++) {
      for (const [low, high] of [[2.85, 4.5], [6.05, 7.35], [9.35, 10.75]] as const) {
        solids.box(frame, [i * bay + 0.42, (i + 1) * bay - 0.42], [low, high], [-0.45, -0.3], GLASS);
        solids.box(frame, [i * bay + 0.3, (i + 1) * bay - 0.3], [low - 0.16, low - 0.02], [-0.35, -0.2], PLASTER);
      }
      if (i % 4 !== 3) solids.box(frame, [i * bay + 0.1, (i + 1) * bay - 0.1], [PAVING + 0.7, 1.2], [-1.2, -1.04], GLASS);
    }
  }
}
