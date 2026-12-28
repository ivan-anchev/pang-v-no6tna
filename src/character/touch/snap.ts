import { Vector3 } from 'three';
import type { Force } from '../../fight/presence';
import { smoothstep } from '../../geometry/sdf';
import type { BodyBone } from '../rig/skeleton';
import type { Spot, TouchedBody } from './body';
import type { Landing } from './landing';

/** How far a fist turns his head at once, in radians, how soon that sets in, and how long it takes to be all in how he reels from it once that goes on, in seconds. */
export const SNAPS: { by: Record<Force, number>; in: number; out: number } = { by: { light: 0.3, medium: 0.4, heavy: 0.5 }, in: 0.012, out: 0.16 };
/** What of that is in which joint. */
const SNAPS_AT = [['neck', 0.6], ['head', 0.4]] as const satisfies readonly (readonly [BodyBone, number])[];
/** One from down there under his chin takes his heels off the floor, so far, in radians. */
const UP_ON_HIS_TOES = 0.55;
/** What his head turns about. */
const NECK: Spot = { bone: 'neck', at: [0, 1.545, -0.012] };

/** A fist on his head turns it at once, before the rest of him has got going. A sole lies across his face, and that stays under it. The blow has been on him for `since` seconds, and hasn't held him any more for `letGoFor`. */
export function snap(body: TouchedBody, { hit, onGuard, with: { bone: struckWith }, on, out }: Landing, since: number, letGoFor: number): void {
  if (on.bone !== 'head' || onGuard || !struckWith.startsWith('hand')) return;
  const comesUp = hit.height === 'rising';
  const way = comesUp ? body.wayOf('head', out).negate() : new Vector3(...hit.way);
  const turns = body.whereIs(on).sub(body.whereIs(NECK)).cross(way).normalize();
  // A blow is halfway in already in the picture it lands in.
  const share = (1 - Math.exp(-(since + 1 / 120) / SNAPS.in)) * (1 - smoothstep(0, SNAPS.out, letGoFor));
  for (const [bone, part] of SNAPS_AT) body.lean(bone, turns.clone().multiplyScalar(SNAPS.by[hit.force] * share * part), 0.6);
  if (comesUp) body.onHisToes = UP_ON_HIS_TOES * share;
}
