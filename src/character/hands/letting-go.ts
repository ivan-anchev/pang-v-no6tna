import { Matrix4, Quaternion, Vector3 } from 'three';
import type { FingerTurns } from '../rig/rig';
import { BONE_INDEX, BONE_NAMES, FINGERS, PHALANGES, type Finger, type FingerPoints } from '../rig/skeleton';
import { fingersInCharacter } from './placement';

const FIST = fingersInCharacter('R', 'fist');
const LOOSE = fingersInCharacter('R', 'loose');

/** What the finger joints do when the right fist lets go and hangs, and when the left hand lets go of the IQOS. */
export const FIST_LETTING_GO = turnsBetween(FIST, LOOSE);
export const GRIP_LETTING_GO = turnsBetween(fingersInCharacter('L', 'grip'), fingersInCharacter('L', 'loose'));

function turnsBetween(from: FingerPoints, to: FingerPoints): FingerTurns {
  return Object.fromEntries(FINGERS.map((finger) => {
    const [first, second, third] = PHALANGES.map((phalanx) => turnOf(from, to, finger, phalanx)) as [Quaternion, Quaternion, Quaternion];
    return [finger, [first, first.clone().invert().multiply(second), second.clone().invert().multiply(third)]];
  })) as unknown as FingerTurns;
}

/** Takes the skin of the fist along to the loose hand, in bone index order, in the bind pose. */
export function lettingGoMatrices(): Matrix4[] {
  const matrices = BONE_NAMES.map(() => new Matrix4());
  for (const finger of FINGERS)
    for (const phalanx of PHALANGES) {
      const matrix = matrices[BONE_INDEX[`${finger}${phalanx}R`]]!;
      matrix.makeRotationFromQuaternion(turnOf(FIST, LOOSE, finger, phalanx));
      matrix.setPosition(jointOf(LOOSE, finger, phalanx).sub(jointOf(FIST, finger, phalanx).applyMatrix4(matrix)));
    }
  return matrices;
}

function turnOf(from: FingerPoints, to: FingerPoints, finger: Finger, phalanx: 1 | 2 | 3): Quaternion {
  const pointing = (hand: FingerPoints) => new Vector3(...hand[finger][phalanx]).sub(jointOf(hand, finger, phalanx)).normalize();
  return new Quaternion().setFromUnitVectors(pointing(from), pointing(to));
}

function jointOf(hand: FingerPoints, finger: Finger, phalanx: 1 | 2 | 3): Vector3 {
  return new Vector3(...hand[finger][phalanx - 1]!);
}
