import type { Matrix4 } from 'three';
import { squareTo } from '../layout';
import type { Paint, Solids, Span } from '../solid/solids';

/** Its front left corner on the plinth. */
const CORNER = [0.8, 8.06] as const;
/** How wide and deep it is, in metres. */
const WIDE = 1.97;
/** The posts at its corners, and the slimmer steps beside them that stand back a little. */
const POST = 0.44;
const STEP = { to: 0.64, back: 0.09 };

/** Where its courses meet, up from the photographer's eyes: tall stones, with a flat one after each that stands out by a hair. */
const COURSES = [0.16, 0.73, 0.92, 1.53, 1.73, 2.29, 2.49, 3.08, 3.27, 3.84, 4.04, 4.61, 4.8, 5.41, 5.59, 6.16, 6.39, 6.9, 7.2];
const LEDGE = 0.007;
/** The stone that joins the four high up, and the beams under it. */
const CROWN = { from: 6.18, to: 7.72, in: 0.23 };
const BEAM = { from: 5.86, in: 0.27, deep: 0.24 };

const GRANITE: Paint = {
  colour: 0x757a7a, grain: 1, varied: 0.07, worn: 0.012,
  // Rain has run down from the top.
  stain: (height) => 0.25 + Math.max(0, (height - 3) / 4.6) ** 1.6 * 0.75,
};
/** No rain or sun gets to it. */
const UNDERSIDE: Paint = { colour: 0x37322e };
const REDDISH: Paint = { colour: 0x5e4a46, grain: 0.35, varied: 0.03, roughness: 0.62, worn: 0.015 };

/** Four stepped piers that carry one massive block, with a low reddish block between their feet. */
export function buildMonument(solids: Solids): void {
  const frame = squareTo(CORNER);
  buildPiers(solids, frame);
  buildCrown(solids, frame);
  const [from, to] = [STEP.to + 0.03, WIDE - STEP.to - 0.03];
  solids.box(frame, [from, to], [0.16, 0.62], [-to, -from], REDDISH).box(frame, [from, to], [0.625, 1.11], [-to, -from], REDDISH);
}

function buildPiers(solids: Solids, frame: Matrix4): void {
  for (let i = 1; i < COURSES.length; i++) {
    const [low, high] = [COURSES[i - 1]!, COURSES[i]!];
    const out = i % 2 === 0 ? LEDGE : 0;
    for (const isRight of [false, true]) for (const isBack of [false, true]) {
      const across = (from: number, to: number): Span => (isRight ? [WIDE - to, WIDE - from] : [from, to]);
      const inwards = (from: number, to: number): Span => (isBack ? [from - WIDE, to - WIDE] : [-to, -from]);
      solids.box(frame, across(-out, POST + out), [low, high], inwards(-out, POST + out), GRANITE);
      solids.box(frame, across(STEP.back - out, STEP.to + out), [low, high], inwards(STEP.back - out, STEP.to + out), GRANITE);
    }
  }
}

function buildCrown(solids: Solids, frame: Matrix4): void {
  const block: Span = [CROWN.in, WIDE - CROWN.in];
  const between: Span = [STEP.to - 0.05, WIDE - STEP.to + 0.05];
  const back = ([from, to]: Span): Span => [-to, -from];
  const middle = 7.2;
  solids.box(frame, block, [CROWN.from, middle], back(block), GRANITE).box(frame, block, [middle, CROWN.to], back(block), GRANITE);
  solids.box(frame, between, [CROWN.from - 0.02, CROWN.from - 0.004], back(between), UNDERSIDE);
  // Beams all round, which leave the underside of the block deep and dark.
  const [near, far]: [Span, Span] = [[BEAM.in, BEAM.in + BEAM.deep], [WIDE - BEAM.in - BEAM.deep, WIDE - BEAM.in]];
  for (const side of [near, far]) {
    solids.box(frame, between, [BEAM.from, CROWN.from], back(side), GRANITE);
    solids.box(frame, side, [BEAM.from, CROWN.from], back(between), GRANITE);
  }
}
