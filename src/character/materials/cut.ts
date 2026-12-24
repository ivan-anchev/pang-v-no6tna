import type { Node } from 'three/webgpu';
import { abs, atan, attribute, cos, dFdx, dFdy, float, length, max, sign, sin, smoothstep, sqrt, vec2, vec3 } from 'three/tsl';

/** What every fabric needs to know about the garment it was sewn into: which way it runs, and where its seams and ribs are. */

const RIBS_ROUND = 58;

/** Where a point lies on the garment as it was cut out, before it was draped. */
export interface Cut {
  flat: Node<'vec3'>;
  /** Across the knit's columns, and down along them. */
  across: Node<'vec3'>;
  down: Node<'vec3'>;
  /** Signed distance to the nearest seam. */
  seam: Node<'float'>;
  rib: Node<'float'>;
  /** Which way round a cuff or a hem the point is. */
  round: Node<'float'>;
  /** How far inside the garment the turned-in edge has got, from 0 to 1. */
  inside: Node<'float'>;
  /** Distance across from the middle of the zip, and into the opening above it. */
  zip: Node<'float'>;
  parted: Node<'float'>;
}

/** Reads what `garment.ts` says about each point. `sleeveLean` is how far out a sleeve runs for each metre of its length. */
export function readCut(sleeveLean: number): Cut {
  const [cloth, finish, rib, zip] = [attribute('aCloth', 'vec4'), attribute('aFinish', 'vec3'), attribute('aRib', 'vec2'), attribute('aZip', 'vec2')];
  // Knit runs down each panel: straight down the body and legs, along the arm on sleeves.
  const sleeve = abs(cloth.w).greaterThan(sleeveLean / 2).select(sign(cloth.w).mul(sleeveLean), float(0));
  const down = vec3(sleeve, sqrt(sleeve.mul(sleeve).oneMinus()).negate(), 0);
  return {
    flat: cloth.xyz, across: vec3(down.y.negate(), down.x, 0), down,
    seam: finish.x, rib: finish.y, round: atan(rib.y, rib.x), inside: finish.z, zip: zip.x, parted: zip.y,
  };
}

/** How much cloth one pixel covers, in metres. */
export const pixelOf = (flat: Node<'vec3'>) => length(vec2(length(dFdx(flat)), length(dFdy(flat))));

/** The grooves of a ribbed cuff, hem or neckband. `deep` is 1 in a thick knit. */
export function ribbing({ rib, round, across }: Cut, deep = 1) {
  const turn = round.mul(RIBS_ROUND);
  return {
    groove: rib.mul(deep).mul(smoothstep(-0.9, 0.1, cos(turn)).oneMinus()),
    slope: across.mul(sin(turn).mul(-0.42 * deep).mul(rib)),
  };
}

/** The two sides of a seam pull down into it, and a row of stitches holds each of them flat a little further out. */
const SEAM = { depth: 0.0013, width: 0.0017, plump: 0.0007, topstitch: 0.0062, stitch: 0.0036 };

/** What a seam does to the cloth, `away` metres from it. `raised` is 1 where thick cloth is topstitched, and next to 0 where a thin one is sewn from the inside. */
export function sewing({ seam, rib, flat }: Cut, raised = 1) {
  // Signed distance crosses zero cleanly on a seam; where the nearest seam changes it jumps, faster than distance can.
  const [stepX, stepY] = [dFdx(seam), dFdy(seam)];
  const pixel = pixelOf(flat);
  const jump = smoothstep(1.2, 1.5, length(vec2(stepX, stepY)).div(max(pixel, 1e-6)));
  const from = abs(seam).add(jump);
  // Further off than a stitch is long, single stitches would only flicker.
  const near = smoothstep(0.0018, 0.0007, pixel).mul(rib.oneMinus());

  const bump = (at: number, width: number) => {
    const off = from.sub(at).div(width);
    const height = off.mul(off).negate().exp();
    return { height, slope: height.mul(off).mul(-2 / width) };
  };
  const [groove, plump, held] = [bump(0, SEAM.width), bump(0.0036, 0.0018), bump(SEAM.topstitch, 0.0011)];
  const along = flat.x.add(flat.y).add(flat.z.mul(0.7)).div(SEAM.stitch);
  const thread = smoothstep(0.62, 0.5, abs(along.fract().sub(0.5)).mul(2)).mul(near);
  const yarn = bump(SEAM.topstitch, 0.0005);
  const steepness = groove.slope.mul(-SEAM.depth).add(plump.slope.mul(SEAM.plump)).add(held.slope.mul(-0.0006)).add(yarn.slope.mul(thread).mul(0.00045)).mul(raised);
  return {
    away: from,
    groove: groove.height.mul(raised),
    stitching: yarn.height.mul(thread).mul(raised),
    hole: held.height.mul(thread.oneMinus()).mul(near).mul(raised),
    relief: { screen: vec2(stepX, stepY).mul(sign(seam)).mul(steepness), steepness: abs(steepness) },
  };
}
