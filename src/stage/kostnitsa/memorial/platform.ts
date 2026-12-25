import { Matrix4 } from 'three';
import { createRandom } from '../../../geometry/noise';
import { PAVING, squareTo } from '../layout';
import type { Paint, Solids, Span } from '../solid/solids';

/** The middle of the topmost riser, as the photographer saw it. */
const TOP_RISER = [0, 5.25] as const;
/** How high the platform and each step below it lie, up from his eyes, and how far each stands out from the topmost, in metres. */
const TOP = 0.03;
const RISE = (TOP - PAVING) / 7;
const OUT = [0, 0.5, 1.0, 1.46, 1.94, 2.42, 2.9];
/** Where each begins on the left: the wall between is higher there. */
const BEGINS = [-42, -1.9, -42, -2.5, -2.9, -3.3, -3.7];
const ENDS = 34;
/** The platform behind, whose slabs run back this far. */
const DEEP = 15;

/** The steps nearest to us: how high and how deep each is. */
export const EDGE = { rise: 0.17, tread: 0.42 };

/** Darker than the monument. */
const STEPS: Paint = { colour: 0x787974, grain: 1, varied: 0.08, worn: 0.02, stain: 0.22 };
/** As light as the paving they end. */
const TRODDEN: Paint = { ...STEPS, colour: 0x8f918a };
const MORTAR: Paint = { colour: 0xa3a096, grain: 0.3 };
/** Blocks are this long, give or take a third. */
const LONG = 1.55;
const JOINT = 0.011;

/** Broad, low steps of long granite blocks up to the platform of the monument, ended on the left by a heavy block. */
export function buildPlatform(solids: Solids): void {
  const frame = squareTo(TOP_RISER);
  const row = createRow(solids, frame);
  OUT.forEach((out, step) => {
    const top = TOP - step * RISE;
    const next = OUT[step + 1] ?? out;
    // Each goes down behind the ones in front of it, as far as those leave it bare on the left.
    row(BEGINS[step]!, ENDS, [top - RISE, top], [step === 0 ? -0.9 : OUT[step - 1]! - 0.1, out]);
    const isBareBelow = next !== out && BEGINS[step + 1]! > BEGINS[step]!;
    if (isBareBelow) row(BEGINS[step]!, BEGINS[step + 1]!, [top - 2 * RISE, top - RISE - 0.004], [out - 0.5, out - 0.004]);
  });
  // On the left the wall goes straight down from the third step.
  for (let step = 4; step < 7; step++) row(BEGINS[2]!, BEGINS[step]!, [TOP - (step + 1) * RISE, TOP - step * RISE - 0.004], [0.5, OUT[2]! - 0.004]);
  for (let z = -0.9; z > -DEEP; z -= 1.3) row(-42, ENDS, [TOP - 0.2, TOP - 0.002], [z - 1.29, z]);
  buildEnd(solids);
  buildPlinth(solids);
}

/** The two steps down from the paving the men fight on, nearest to us. `front` is where that ends, on the stage, and `side` how far they run each way. */
export function buildEdge(solids: Solids, front: number, side: number): void {
  const row = createRow(solids, new Matrix4().setPosition(0, 0, front));
  // Mortar fills the seam between the paving and the first row too.
  solids.box(new Matrix4().setPosition(0, 0, front), [-side, side], [-EDGE.rise, -0.012], [-0.4, EDGE.tread - 0.03], MORTAR);
  row(-side, side, [-EDGE.rise, 0], [0, EDGE.tread], TRODDEN);
  row(-side, side, [-2 * EDGE.rise, -EDGE.rise], [EDGE.tread - 0.1, 2 * EDGE.tread], TRODDEN);
}

/** Lays blocks side by side in `frame`, from one x to another, with mortar between them. */
function createRow(solids: Solids, frame: Matrix4) {
  const random = createRandom(43);
  return (from: number, to: number, y: Span, z: Span, paint = STEPS): void => {
    // The mortar lies a little behind their faces.
    solids.box(frame, [from, to], [y[0], y[1] - 0.03], [z[0], z[1] - 0.012], MORTAR);
    for (let x = from; x < to; ) {
      const end = Math.min(to, x + LONG * (0.72 + random() * 0.62));
      solids.box(frame, [x + JOINT / 2, end - JOINT / 2], y, z, paint);
      x = end;
    }
  };
}

/** The heavy block at the left. */
function buildEnd(solids: Solids): void {
  const frame = squareTo(TOP_RISER);
  const low = TOP - 2 * RISE;
  solids.box(frame, [-7.1, -4.0], [low, low + 0.4], [-0.6, 0.86], STEPS).box(frame, [-7.1, -4.0], [low + 0.405, 0.43], [-0.6, 0.86], STEPS);
}

/** The flat step the monument stands on. */
function buildPlinth(solids: Solids): void {
  const frame = squareTo([0.77, 7.86]);
  const [from, to, stones] = [-0.62, 2.6, 4];
  for (let i = 0; i < stones; i++) for (let j = 0; j < stones; j++) {
    const at = (n: number) => from + ((to - from) * n) / stones;
    solids.box(frame, [at(i) + 0.004, at(i + 1) - 0.004], [TOP, 0.16], [-at(j + 1) + 0.004, -at(j) - 0.004], STEPS);
  }
}
