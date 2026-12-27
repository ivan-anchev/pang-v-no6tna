import type { Vector3 } from 'three';
import type { Corner, Pair } from '../../fight/presence';
import type { BodyBone } from '../rig/skeleton';
import { unitsFor, type Spot, type TouchedBody } from './body';
import { broughtBy, type Landing } from './landing';

/** How readily he who is hit comes to what has hit him, next to that coming to him. It is a fist that goes along with a head, and ribs that go along with a shoulder: one gives easily, and the other doesn't. */
const COMES_ALONG = 0.2;

/** The two as a picture has them, and as the fight does. */
export interface Both {
  bodies: Pair<TouchedBody>;
  meant: Pair<TouchedBody>;
}

/** Has a blow on its way make up more and more of what it would miss by, and the arm that stops it too. */
export function bring(both: Both, { hit: { by, on }, left, with: spot, short, arm }: Landing): void {
  if (arm) bringArm(both, on, arm.spot, arm.short.clone().multiplyScalar(broughtBy(left, 'guard')));
  const { at, off } = offBy(both, by, spot, short.clone().multiplyScalar(broughtBy(left, 'blow')));
  push(off, [{ body: both.bodies[by], bone: spot.bone, at, trunk: 1, comes: 1 }]);
}

/** Has one that has landed stay where it did as far as it still `holds` on, from 1 to 0, wherever that goes. `trunks` says how readily the trunk of each gives. */
export function keepOn(both: Both, { hit: { by, on }, with: spot, thick, on: struck, out: inBind, arm }: Landing, holds: number, trunks: Pair<number>): void {
  const his = both.bodies[on];
  const out = his.wayOf(struck.bone, inBind);
  if (arm) bringArm(both, on, arm.spot, missing(both, on, arm.spot, his.whereIs(struck).addScaledVector(out, arm.thick)).multiplyScalar(holds));
  const stops = arm ? { bone: arm.spot.bone, at: his.whereIs(arm.spot).addScaledVector(out, arm.thick) } : { bone: struck.bone, at: his.whereIs(struck) };
  const { at, off } = offBy(both, by, spot, missing(both, by, spot, stops.at.clone().addScaledVector(out, thick)).multiplyScalar(holds));
  push(off, [{ body: both.bodies[by], bone: spot.bone, at, trunk: trunks[by], comes: 1 }, { body: his, ...stops, trunk: trunks[on], comes: COMES_ALONG }]);
}

/** The arm alone goes there: the rest of him stays as he guards. */
function bringArm(both: Both, corner: Corner, spot: Spot, wanted: Vector3): void {
  const { at, off } = offBy(both, corner, spot, wanted);
  push(off, [{ body: both.bodies[corner], bone: spot.bone, at, trunk: 0, comes: 1 }]);
}

/** How far the fight has a place on him from somewhere. */
const missing = ({ meant }: Both, corner: Corner, spot: Spot, from: Vector3): Vector3 => from.clone().sub(meant[corner].whereIs(spot));

/** Where a place on him is, and how far that is from being so far off where the fight has it. */
function offBy({ bodies, meant }: Both, corner: Corner, spot: Spot, wanted: Vector3): { at: Vector3; off: Vector3 } {
  const at = bodies[corner].whereIs(spot);
  return { at, off: meant[corner].whereIs(spot).add(wanted).sub(at) };
}

/** A place on one of them that is pushed, how readily his trunk gives to that, and how readily he does, next to the other man. */
interface Pushed {
  body: TouchedBody;
  bone: BodyBone;
  at: Vector3;
  trunk: number;
  comes: number;
}

/** Makes up for how far the first is off a place, by pushing him there and any other man towards him, each as readily as he gives. */
function push(off: Vector3, pushed: readonly Pushed[]): void {
  const far = off.length();
  if (far < 1e-4) return;
  const way = off.clone().divideScalar(far);
  const gives = pushed.map(({ body, bone, at, trunk, comes }, i) => comes * body.yieldsTo(bone, at, i === 0 ? way : way.clone().negate(), trunk));
  const units = unitsFor(far, gives.reduce((sum, by) => sum + by, 0));
  for (const { body, comes } of pushed) body.push(units * comes);
}
