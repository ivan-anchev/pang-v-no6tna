import { Vector3 } from 'three';
import type { BodyPart } from '../body/body-part';
import { meetingOf } from './apart';
import { unitsFor, type TouchedBody, type Trunk } from './body';

/** Where the side camera is from anybody on the stage, and how far that way nothing is to be in front of a head, in metres. */
const TO_THE_CAMERA = new Vector3(0, 0, 1);
const KEPT_CLEAR = 0.45;
/** How thick his head is there, hair and all, in metres. */
const HEAD = 0.115;
/** What his trunk does for an arm that is in the way: next to nothing. */
const LEANS: Trunk = { gives: 0.5, goes: 0.3 };
/** What is in the way goes so much of the way out of it at a time. */
const AT_A_TIME = 0.6;

/** Takes whatever of the other man is between his head and the camera out of there, `share` of the way from 0 to 1. */
export function keepInSight(head: TouchedBody, [skull]: readonly BodyPart[], other: TouchedBody, parts: readonly BodyPart[], share: number): void {
  for (const part of parts) {
    const { from, to } = head.placed(skull!);
    const middle = new Vector3(...from).lerp(new Vector3(...to), 0.5);
    const view = { from: middle.toArray(), to: middle.addScaledVector(TO_THE_CAMERA, KEPT_CLEAR).toArray(), fromRadius: HEAD, toRadius: HEAD };
    const { apart, on, way } = meetingOf(other.placed(part), view);
    if (apart < 0) other.push(unitsFor(-apart * AT_A_TIME * share, other.yieldsTo(part.bone, on, way, LEANS)));
  }
}
