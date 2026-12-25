import { Quaternion, Vector3 } from 'three';
import { FINGERS, type Finger, type HandFrame } from '../../rig/skeleton';

/** How far each joint of a finger is bent, from the knuckle out, in radians, and how far the whole finger leans towards the thumb. */
interface Curl {
  bends: readonly [number, number, number];
  leans: number;
}

type Curls = Readonly<Record<Exclude<Finger, 'thumb'>, Curl>>;
/** Which way each part of the thumb points, as shares of the hand's own directions: towards the knuckles, the back of the hand and the thumb's side. */
type ThumbWays = readonly (readonly [number, number, number])[];

/** What a hand does with its fingers. */
export interface Grip {
  curls: Curls;
  thumb: ThumbWays;
}

const FIST: Curls = {
  index: { bends: [1.42, 1.62, 0.7], leans: -0.06 },
  middle: { bends: [1.46, 1.66, 0.72], leans: 0 },
  ring: { bends: [1.5, 1.66, 0.72], leans: 0.07 },
  little: { bends: [1.52, 1.6, 0.7], leans: 0.16 },
};
/** Something thin held between the tips of the index finger and the thumb, the others curled loosely behind them. */
const PINCH: Curls = {
  index: { bends: [0.59, 0.76, 0.45], leans: 0 },
  middle: { bends: [1.12, 1.12, 0.5], leans: 0 },
  ring: { bends: [1.24, 1.22, 0.55], leans: 0.04 },
  little: { bends: [1.3, 1.16, 0.5], leans: 0.08 },
};

/** Every finger a little bent, the thumb beside them. */
const LOOSE: Curls = {
  index: { bends: [0.38, 0.42, 0.24], leans: -0.02 },
  middle: { bends: [0.48, 0.5, 0.28], leans: 0 },
  ring: { bends: [0.56, 0.54, 0.3], leans: 0.02 },
  little: { bends: [0.6, 0.5, 0.3], leans: 0.05 },
};

export const GRIPS = {
  fist: { curls: FIST, thumb: [[0.86, -0.42, 0.28], [0.72, -0.56, -0.4], [0.12, -0.12, -0.98]] },
  pinch: { curls: PINCH, thumb: [[0.45, -0.86, 0.25], [0.78, -0.61, 0.14], [0.88, -0.47, 0.08]] },
  /** A hand that hangs with nothing in it. */
  hanging: { curls: LOOSE, thumb: [[0.72, -0.5, 0.48], [0.88, -0.42, 0.2], [0.92, -0.4, 0.02]] },
} satisfies Record<string, Grip>;

export type FingerTurn = readonly [Quaternion, Quaternion, Quaternion];

/** Which way the open hand's fingers go, joint by joint. */
type Pointing = (finger: Finger, part: 0 | 1 | 2) => Vector3;

/** How each part of each finger is turned to take a grip, against the open hand. */
export function gripping({ curls, thumb }: Grip, frame: HandFrame, pointing: Pointing): Record<Finger, FingerTurn> {
  const turns = (finger: Finger): FingerTurn => (finger === 'thumb' ? thumbTurns(thumb, frame, pointing) : curled(curls[finger], frame, pointing(finger, 0)));
  return Object.fromEntries(FINGERS.map((finger) => [finger, turns(finger)])) as unknown as Record<Finger, FingerTurn>;
}

function curled({ bends, leans }: Curl, { back }: HandFrame, along: Vector3): FingerTurn {
  const across = new Vector3().crossVectors(along, back).negate().normalize();
  const lean = new Quaternion().setFromAxisAngle(back, leans * Math.sign(new Vector3().crossVectors(along, across).dot(back)));
  let bent = 0;
  return bends.map((bend) => new Quaternion().setFromAxisAngle(across, (bent += bend)).premultiply(lean)) as unknown as FingerTurn;
}

function thumbTurns(ways: ThumbWays, { out, back, thumb }: HandFrame, pointing: Pointing): FingerTurn {
  let before = new Quaternion();
  return ways.map(([a, b, c], part) => {
    const towards = new Vector3().addScaledVector(out, a).addScaledVector(back, b).addScaledVector(thumb, c).normalize();
    const from = pointing('thumb', part as 0 | 1 | 2).applyQuaternion(before);
    before = new Quaternion().setFromUnitVectors(from, towards).multiply(before);
    return before;
  }) as unknown as FingerTurn;
}
