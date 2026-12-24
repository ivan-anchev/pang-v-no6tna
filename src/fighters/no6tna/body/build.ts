import { across, bothSides, part, type BodyPart } from '../../../character/body/body-part';
import { BIND_JOINTS } from '../../../character/rig/skeleton';

const J = BIND_JOINTS;

/** His body in round shapes, for cloth and hair to lie on. Fitted to `standingBody`, within a centimetre nearly everywhere, and rather too thick than too thin. */
export const BODY: readonly BodyPart[] = [
  across('hips', 0.93, 0.002, 0.068, 0.088),
  across('hips', 1.0, 0.012, 0.04, 0.108),
  across('spine', 1.08, 0.028, 0.051, 0.096),
  // A slight beer belly: 3 cm further out than a flat stomach, fullest just below his navel.
  across('paunch', 1.072, 0.046, 0.05, 0.09),
  // Close together here, or his shirt would hang over each of them behind like over the rungs of a ladder.
  across('spine', 1.125, 0.028, 0.048, 0.098),
  across('belly', 1.17, 0.026, 0.046, 0.1),
  across('belly', 1.215, 0.017, 0.042, 0.105),
  across('belly', 1.26, 0.007, 0.037, 0.109),
  across('chest', 1.3, 0.003, 0.049, 0.113),
  across('chest', 1.34, 0.001, 0.061, 0.116),
  across('chest', 1.41, -0.017, 0.117, 0.1),
  ...bothSides((s) => [
    part(`clavicle${s.name}`, s.at(0.042, 1.502, -0.034), s.at(0.172, 1.456, -0.014), 0.048, 0.063),
    part(`upperArm${s.name}`, s.at(0.198, 1.455, -0.031), s.at(0.391, 1.225, 0.002), 0.06, 0.044),
    part(`forearm${s.name}`, J[`forearm${s.name}`], J[`wristTwist${s.name}`], 0.049, 0.044),
    part(`wristTwist${s.name}`, J[`wristTwist${s.name}`], J[`hand${s.name}`], 0.038, 0.028),
    part(`thigh${s.name}`, s.at(0.092, 0.96, 0.022), J[`shin${s.name}`], 0.092, 0.063),
    part(`shin${s.name}`, s.at(0.142, 0.52, -0.02), J[`foot${s.name}`], 0.063, 0.04),
    part(`foot${s.name}`, J[`foot${s.name}`], J[`toes${s.name}`], 0.046, 0.042),
  ]),
  // Where his neck spreads into his shoulders.
  across('chest', 1.492, -0.017, 0.03, 0.062),
  { bone: 'neck', from: J.neck, to: J.head, fromRadius: 0.0525, toRadius: 0.0525 },
];
