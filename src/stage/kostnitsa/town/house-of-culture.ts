import { ExtrudeGeometry, Matrix4, Shape, Vector2, Vector3 } from 'three';
import { along, PAVING } from '../layout';
import type { Paint, Solids, Span } from '../solid/solids';

const PALE: Paint = { colour: 0xaeaba3, varied: 0.02 };
const TRIM: Paint = { colour: 0xbab7af, varied: 0.02 };
/** The walls stand in the shade of the porch, and are yellower than what is in front of them. */
const WALL: Paint = { colour: 0x9d9382, varied: 0.02 };
const GREY: Paint = { colour: 0x8f8c85, varied: 0.03 };
const GLASS: Paint = { colour: 0x353d44, varied: 0.2, roughness: 0.25 };
const BRONZE: Paint = { colour: 0x33302c, roughness: 0.6 };

const LONG = 36;
const DEEP = 50;
/** Up from the photographer's eyes: where the columns stand, what they carry, and where the hall behind begins and ends. */
const AT = { base: 9.5, beam: 20.4, cornice: 21.9, roof: 24, hall: 33 };
const COLUMNS = 9;

/** The house of culture on its rise at the far left: a porch of round columns under a heavy cornice, with bronze horsemen on it, and a taller hall behind. */
export function buildHouseOfCulture(solids: Solids): void {
  const frame = along([-97, 135], [-61, 136]);
  solids.box(frame, [-1, LONG + 1], [PAVING, AT.base], [-DEEP, 1], GREY).box(frame, [0, LONG], [AT.base, AT.beam], [-DEEP, -3.4], WALL);
  buildPorch(solids, frame);
  buildCornice(solids, frame);
  buildHall(solids, frame);
  for (const x of [LONG - 25, LONG - 2.2]) buildHorseman(solids, frame.clone().multiply(new Matrix4().makeTranslation(x, AT.cornice + 1.7, -1.8)));
}

function buildPorch(solids: Solids, frame: Matrix4): void {
  const apart = (LONG - 2) / (COLUMNS - 1);
  for (let i = 0; i < COLUMNS; i++) {
    const x = 1 + i * apart;
    buildColumn(solids, frame, x);
    if (i === COLUMNS - 1) continue;
    solids.box(frame, [x + 1.3, x + 2.95], [AT.base + 0.4, AT.base + 4.6], [-3.5, -3.3], GLASS);
    solids.box(frame, [x + 1.5, x + 2.75], [AT.base + 6.4, AT.base + 8.6], [-3.5, -3.3], GLASS);
  }
}

function buildColumn(solids: Solids, frame: Matrix4, x: number): void {
  // Wheels on edge, laid flat and drawn out.
  const upright = frame.clone().multiply(new Matrix4().makeTranslation(x, 0, -0.75)).multiply(new Matrix4().makeRotationX(-Math.PI / 2));
  const drum = (radius: number, up: Span) => solids.ring(upright, [0, 0], [0, radius], up, TRIM, 14);
  drum(0.78, [AT.base, AT.base + 0.45]);
  drum(0.55, [AT.base + 0.45, AT.beam - 0.9]);
  drum(0.7, [AT.beam - 0.9, AT.beam - 0.45]);
  solids.box(frame, [x - 0.85, x + 0.85], [AT.beam - 0.45, AT.beam], [-1.6, 0.1], TRIM);
}

/** A beam, a row of small blocks, a shelf that stands far out, and two steps back up to the roof. */
function buildCornice(solids: Solids, frame: Matrix4): void {
  const layers: readonly [out: number, up: Span, paint: Paint][] = [
    [0, [AT.beam, AT.beam + 0.8], TRIM], [-0.2, [AT.beam + 0.8, AT.cornice - 0.3], PALE], [0.95, [AT.cornice - 0.3, AT.cornice], TRIM],
    [0.6, [AT.cornice, AT.cornice + 0.45], PALE], [-2.6, [AT.cornice + 0.45, AT.cornice + 1.2], PALE], [-5, [AT.cornice + 1.2, AT.roof], TRIM],
  ];
  for (const [out, up, paint] of layers) solids.box(frame, [-out, LONG + out], up, [-DEEP, out], paint);
  for (let x = 0.3; x < LONG; x += 0.95) solids.box(frame, [x, x + 0.45], [AT.cornice - 0.62, AT.cornice - 0.3], [-0.3, 0.45], TRIM);
}

/** The tall hall behind: windows in three panes between slim piers, a cornice, and a low gable between two blocks. */
function buildHall(solids: Solids, frame: Matrix4): void {
  const [from, to, front] = [15, LONG + 2, -26];
  solids.box(frame, [from, to], [AT.roof - 2, AT.hall], [-46, front], PALE).box(frame, [from - 0.7, to + 0.7], [AT.hall, AT.hall + 0.9], [-46.7, front + 0.7], TRIM);
  solids.box(frame, [from, to], [AT.hall + 0.9, AT.hall + 2.1], [-46, front], PALE);
  for (const x of [from - 0.2, to - 4]) solids.box(frame, [x, x + 4.2], [AT.hall + 0.9, AT.hall + 2.8], [-46, front + 0.25], TRIM);
  const bays = 7;
  const bay = (to - from - 2) / bays;
  for (let i = 0; i < bays; i++) {
    const x = from + 1 + i * bay;
    for (let pane = 0; pane < 3; pane++) solids.box(frame, [x + 0.5, x + bay - 0.5], [AT.hall - 7.6 + pane * 2.4, AT.hall - 5.5 + pane * 2.4], [front - 0.1, front + 0.2], GLASS);
    solids.box(frame, [x - 0.28, x + 0.28], [AT.roof - 1, AT.hall], [front, front + 0.5], TRIM);
  }
}

/** The outline of a rider with a raised arm on a rearing horse, in metres from between its feet. */
const HORSEMAN: readonly [x: number, y: number][] = [
  [1.2, 0], [0.7, 0], [0.75, 0.7], [0.45, 1.2], [-0.35, 1.7], [-0.95, 1.35], [-1.3, 0.95], [-1.5, 1.1], [-1.2, 1.7], [-1.8, 1.75], [-1.9, 1.98], [-1.1, 2.15],
  [-1.15, 2.65], [-1.65, 2.45], [-1.85, 2.65], [-1.35, 3.25], [-1.15, 3.45], [-0.75, 3], [-0.45, 2.6], [-0.45, 3.2], [-0.95, 3.75], [-0.85, 3.98], [-0.35, 3.65],
  [-0.38, 3.95], [-0.2, 4.15], [0, 3.95], [0, 3.65], [0.22, 3.4], [0.35, 2.3], [0.95, 2], [1.25, 1.5], [1.65, 1.1], [1.75, 0.5], [1.45, 0.65], [1.2, 1.05], [1.1, 0.6],
];

/** One of the bronzes on the corners of the roof, on its foot. */
function buildHorseman(solids: Solids, frame: Matrix4): void {
  const cast = new ExtrudeGeometry(new Shape(HORSEMAN.map(([x, y]) => new Vector2(x, y))), { depth: 0.5, bevelSize: 0.02, bevelThickness: 0.12, bevelSegments: 2 });
  const points = (name: 'position' | 'normal') => Array.from({ length: cast.getAttribute(name).count }, (_, i) => new Vector3().fromBufferAttribute(cast.getAttribute(name), i));
  const at = points('position');
  solids.box(frame, [-1.7, 1.7], [-0.6, 0.05], [-0.4, 1.1], TRIM).mesh(frame, at, points('normal'), at.map((_, i) => i), BRONZE);
}
