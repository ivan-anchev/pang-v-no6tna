import { across, bothSides, part, type BodyPart } from '../../../character/body/body-part';
import { BIND_JOINTS } from '../../../character/rig/skeleton';

const J = BIND_JOINTS;

/** Lean and athletic: a flat stomach under a chest that is broader than his waist, square shoulders and defined arms, with nothing on them that isn't used. */
export const BODY: readonly BodyPart[] = [
  across('hips', 0.985, -0.008, 0.072, 0.098),
  across('hips', 0.92, -0.035, 0.074, 0.096),
  across('spine', 1.075, 0.002, 0.066, 0.09),
  across('belly', 1.17, 0.002, 0.07, 0.09),
  across('belly', 1.25, -0.002, 0.08, 0.096),
  across('chest', 1.335, 0.004, 0.086, 0.106),
  across('chest', 1.395, -0.012, 0.094, 0.1),
  ...bothSides((s) => [
    part(`clavicle${s.name}`, s.at(0.05, 1.5, -0.026), s.at(0.172, 1.456, -0.014), 0.044, 0.056),
    part(`upperArm${s.name}`, J[`upperArm${s.name}`], J[`forearm${s.name}`], 0.056, 0.041),
    part(`forearm${s.name}`, J[`forearm${s.name}`], J[`wristTwist${s.name}`], 0.043, 0.036),
    part(`wristTwist${s.name}`, J[`wristTwist${s.name}`], J[`hand${s.name}`], 0.036, 0.0275),
    part(`thigh${s.name}`, J[`thigh${s.name}`], J[`shin${s.name}`], 0.086, 0.055),
    part(`shin${s.name}`, J[`shin${s.name}`], J[`foot${s.name}`], 0.052, 0.036),
    part(`foot${s.name}`, J[`foot${s.name}`], J[`toes${s.name}`], 0.046, 0.042),
  ]),
  // Where his neck spreads into his shoulders.
  across('chest', 1.505, -0.004, 0.02, 0.085),
  across('chest', 1.51, -0.03, 0.025, 0.087),
  { bone: 'neck', from: J.neck, to: J.head, fromRadius: 0.062, toRadius: 0.06 },
];
