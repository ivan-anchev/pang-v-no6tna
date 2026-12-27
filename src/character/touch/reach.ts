import { Vector3 } from 'three';
import type { Corner, Pair } from '../../fight/presence';
import type { BodyBone } from '../rig/skeleton';
import { unitsFor, type Spot, type TouchedBody, type Trunk } from './body';
import { broughtBy, type Landing } from './landing';

/** How readily he who is hit comes to what has hit him, next to that coming to him. It is a fist that goes along with a head, and ribs that go along with a shoulder: one gives easily, and the other doesn't. */
const COMES_ALONG = 0.2;

/** What his trunk does for a limb of his that goes somewhere: he leans into it a little, but it is the limb that gets there or doesn't. An arm that stops a blow goes by itself. */
const LEANS: Trunk = { gives: 0.5, goes: 0.2 };
const STAYS: Trunk = { gives: 0, goes: 0 };

/** The two as a picture has them, and as the fight does. */
export interface Both {
  bodies: Pair<TouchedBody>;
  meant: Pair<TouchedBody>;
}

/** Has a blow on its way make up more and more of what it would miss by, and the arm that stops it too. */
export function bring(both: Both, { hit: { by, on }, left, with: spot, short, arm }: Landing): void {
  if (arm) bringArm(both, on, arm.spot, arm.short.clone().multiplyScalar(broughtBy(left, 'guard')));
  const { at, off } = offBy(both, by, spot, short.clone().multiplyScalar(broughtBy(left, 'blow')));
  push(off, [{ body: both.bodies[by], bone: spot.bone, at, trunk: LEANS, comes: 1 }]);
}

/** How far what lands is off where the fight has it, and the arm that stops it, in metres on the stage. */
export interface Off {
  blow: Vector3;
  arm: Vector3;
}

/** Has one that has landed stay where it did, wherever that goes, and says how far off the fight's own pose that has it. `trunks` says what the trunk of each does for it. */
export function keepOn(both: Both, { hit: { by, on }, with: spot, thick, on: struck, out: inBind, arm }: Landing, trunks: Pair<Trunk>): Off {
  const his = both.bodies[on];
  const out = his.wayOf(struck.bone, inBind);
  const off: Off = { blow: new Vector3(), arm: new Vector3() };
  if (arm) {
    off.arm = missing(both, on, arm.spot, his.whereIs(struck).addScaledVector(out, arm.thick));
    bringArm(both, on, arm.spot, off.arm);
  }
  const stops = arm ? { bone: arm.spot.bone, at: his.whereIs(arm.spot).addScaledVector(out, arm.thick) } : { bone: struck.bone, at: his.whereIs(struck) };
  off.blow = missing(both, by, spot, stops.at.clone().addScaledVector(out, thick));
  const { at, off: way } = offBy(both, by, spot, off.blow);
  push(way, [{ body: both.bodies[by], bone: spot.bone, at, trunk: { ...LEANS, gives: LEANS.gives * trunks[by].gives }, comes: 1 }, { body: his, ...stops, trunk: trunks[on], comes: COMES_ALONG }]);
  return off;
}

/** Has one that doesn't hold them any more go with the fight again, still as far off its pose as when it let go, times `share`, which goes from 1 to 0. */
export function letGo(both: Both, { hit: { by, on }, with: spot, arm }: Landing, off: Off, share: number): void {
  if (arm) bringArm(both, on, arm.spot, off.arm.clone().multiplyScalar(share));
  const { at, off: way } = offBy(both, by, spot, off.blow.clone().multiplyScalar(share));
  push(way, [{ body: both.bodies[by], bone: spot.bone, at, trunk: LEANS, comes: 1 }]);
}

/** The arm alone goes there: the rest of him stays as he guards. */
function bringArm(both: Both, corner: Corner, spot: Spot, wanted: Vector3): void {
  const { at, off } = offBy(both, corner, spot, wanted);
  push(off, [{ body: both.bodies[corner], bone: spot.bone, at, trunk: STAYS, comes: 1 }]);
}

/** How far the fight has a place on him from somewhere. */
const missing = ({ meant }: Both, corner: Corner, spot: Spot, from: Vector3): Vector3 => from.clone().sub(meant[corner].whereIs(spot));

/** Where a place on him is, and how far that is from being so far off where the fight has it. */
function offBy({ bodies, meant }: Both, corner: Corner, spot: Spot, wanted: Vector3): { at: Vector3; off: Vector3 } {
  const at = bodies[corner].whereIs(spot);
  return { at, off: meant[corner].whereIs(spot).add(wanted).sub(at) };
}

/** A place on one of them that is pushed, what his trunk does for that, and how readily he does, next to the other man. */
interface Pushed {
  body: TouchedBody;
  bone: BodyBone;
  at: Vector3;
  trunk: Trunk;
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
