import { Matrix4, Vector3 } from 'three';
import { createRandom } from '../../../geometry/noise';
import { GROUND, PLATFORM, squareTo } from '../layout';
import type { Paint, Solids, Span } from '../solid/solids';

/** Each step is one massive course, high enough to sit on. */
const COURSES = 4;
const RISE = -GROUND / COURSES;
const TREAD = 0.82;
/** How far the blocks along the edge reach in over the paving, and how far they stand out of it. */
const COPING = { deep: 0.5, proud: 0.004 };

/** Darker than the monument. */
const STEPS: Paint = { colour: 0x6b7070, grain: 1, varied: 0.07, worn: 0.022, stain: 0.55 };
const MORTAR: Paint = { colour: 0x928f87, grain: 0.3 };
/** How long a block is, at least and at most, in metres. */
const LONG: Span = [1.5, 2];
const JOINT = 0.014;

/** The heavy block at the left end of the steps: how wide it is, how far it stands out from the edge and back from it, and how high its two stones are. */
const END = { wide: 3, out: 1.75, back: 2.1, stones: [-2 * RISE, -0.36, 0.42] } as const;

type Row = (along: Span, y: Span, z: Span) => void;

/** The platform of the monument, with broad steps of granite blocks down to the square in front of it, and a heavy block that ends them on the left. */
export function buildPlatform(solids: Solids): void {
  buildSteps(createRow(solids, new Matrix4().setPosition(0, 0, PLATFORM.front)));
  buildWalls(solids);
  buildEnd(solids);
  buildPlinth(solids);
}

function buildSteps(row: Row): void {
  for (let course = 0; course < COURSES; course++) {
    const top = -course * RISE;
    row([PLATFORM.left, PLATFORM.right], [top - RISE, top + COPING.proud], [course === 0 ? -COPING.deep : (course - 1) * TREAD - 0.1, course * TREAD]);
  }
}

/** The other three sides, which go straight down. */
function buildWalls(solids: Solids): void {
  const { left, right, back, front } = PLATFORM;
  const [wide, deep] = [right - left, front - back];
  const sides: readonly [at: Vector3, turn: number, long: number][] = [
    [new Vector3(left, 0, back), -Math.PI / 2, deep], [new Vector3(right, 0, front), Math.PI / 2, deep], [new Vector3(right, 0, back), Math.PI, wide],
  ];
  for (const [at, turn, long] of sides) {
    const row = createRow(solids, new Matrix4().makeRotationY(turn).setPosition(at));
    for (let course = 0; course < COURSES; course++) row([0, long], [-(course + 1) * RISE, -course * RISE + COPING.proud], [-COPING.deep, 0]);
  }
}

/** Lays blocks side by side in `frame`, with mortar between them. */
function createRow(solids: Solids, frame: Matrix4): Row {
  const random = createRandom(43);
  const paint = STEPS;
  return ([from, to], y, z) => {
    // The mortar lies a little behind their faces.
    solids.box(frame, [from, to], [y[0], y[1] - 0.012], [z[0] - 0.05, z[1] - 0.012], MORTAR);
    for (let x = from; x < to; ) {
      const end = to - x < LONG[1] ? to : x + LONG[0] + random() * (LONG[1] - LONG[0]);
      solids.box(frame, [x + JOINT / 2, end - JOINT / 2], y, z, paint);
      x = end;
    }
  };
}

function buildEnd(solids: Solids): void {
  const frame = new Matrix4().setPosition(PLATFORM.left, 0, PLATFORM.front);
  const [foot, middle, top] = END.stones;
  for (const y of [[foot, middle], [middle + 0.006, top]] as const) solids.box(frame, [-0.05, END.wide], y, [-END.back, END.out], STEPS);
}

/** The flat step the monument stands on. */
function buildPlinth(solids: Solids): void {
  const frame = squareTo([0.77, 7.86]);
  const [from, to, stones] = [-0.62, 2.6, 2];
  const at = (n: number) => from + ((to - from) * n) / stones;
  for (let i = 0; i < stones; i++) for (let j = 0; j < stones; j++) solids.box(frame, [at(i) + 0.004, at(i + 1) - 0.004], [0, 0.16], [-at(j + 1) + 0.004, -at(j) - 0.004], STEPS);
}
