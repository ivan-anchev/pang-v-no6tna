import { Matrix4, Vector3 } from 'three';
import { createRandom } from '../../../geometry/noise';
import { GROUND, PLATFORM, squareTo } from '../layout';
import type { Paint, Solids, Span } from '../solid/solids';

/** Each step is one massive course, high enough to sit on. */
const COURSES = 4;
const RISE = -GROUND / COURSES;
const TREAD = 0.82;
/** Where a step meets the next one up: how high that is, and how far out, both from the edge of the platform. */
export const CORNERS = Array.from({ length: COURSES - 1 }, (_, i) => ({ up: -(i + 1) * RISE, out: i * TREAD }));
/** How far the blocks along the edge reach in over the paving, and how far they stand out of it. */
const COPING = { deep: 0.5, proud: 0.004 };

/** Darker than the monument. */
const STEPS = { colour: 0x6b7070, grain: 1, varied: 0.025, worn: 0.022, stain: 0.32 } as const satisfies Paint;
const MORTAR: Paint = { colour: 0x8b897f, grain: 0.4, worn: STEPS.worn };
/** How long a block is, at least and at most, in metres. */
const LONG: Span = [1.5, 2];
const JOINT = 0.01;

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
  return ([from, to], y, z) => {
    for (let x = from; x < to; ) {
      const end = to - x < LONG[1] ? to : x + LONG[0] + random() * (LONG[1] - LONG[0]);
      solids.chipped(frame, [x + JOINT / 2, end - JOINT / 2], y, z, STEPS);
      // The mortar lies a little behind their faces.
      if (end < to) solids.box(frame, [end - JOINT, end + JOINT], [y[0], y[1] - 0.007], [z[0], z[1] - 0.006], MORTAR);
      x = end;
    }
  };
}

function buildEnd(solids: Solids): void {
  const frame = new Matrix4().setPosition(PLATFORM.left, 0, PLATFORM.front);
  const [foot, middle, top] = END.stones;
  for (const y of [[foot, middle], [middle + 0.006, top]] as const) solids.chipped(frame, [-0.05, END.wide], y, [-END.back, END.out], STEPS);
}

/** The flat step the monument stands on: its front left corner, and from where to where it reaches from there, to the right and back. */
export const PLINTH = { corner: [0.77, 7.86], from: -0.62, to: 2.6, stones: 2 } as const;

function buildPlinth(solids: Solids): void {
  const { corner, from, to, stones } = PLINTH;
  const frame = squareTo(corner);
  const at = (n: number) => from + ((to - from) * n) / stones;
  for (let i = 0; i < stones; i++) for (let j = 0; j < stones; j++) solids.box(frame, [at(i) + 0.004, at(i + 1) - 0.004], [0, 0.16], [-at(j + 1) + 0.004, -at(j) - 0.004], STEPS);
}
