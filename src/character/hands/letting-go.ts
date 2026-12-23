import { Matrix4, Quaternion, Vector3 } from 'three';
import type { FingerTurns } from '../rig/rig';
import { BONE_INDEX, BONE_NAMES, FINGERS, PHALANGES, type Finger, type FingerPoints } from '../rig/skeleton';
import { fingersInCharacter } from './placement';

const FIST = fingersInCharacter('R', 'fist');
const LOOSE = fingersInCharacter('R', 'loose');

/** What the finger joints do when the right fist lets go and hangs. */
export const FIST_LETTING_GO = Object.fromEntries(FINGERS.map((finger) => {
  const [first, second, third] = PHALANGES.map((phalanx) => turnOf(finger, phalanx)) as [Quaternion, Quaternion, Quaternion];
  return [finger, [first, first.clone().invert().multiply(second), second.clone().invert().multiply(third)]];
})) as unknown as FingerTurns;

/** Takes the skin of the fist along to the loose hand, in bone index order, in the bind pose. */
export function lettingGoMatrices(): Matrix4[] {
  const matrices = BONE_NAMES.map(() => new Matrix4());
  for (const finger of FINGERS)
    for (const phalanx of PHALANGES) {
      const matrix = matrices[BONE_INDEX[`${finger}${phalanx}R`]]!;
      matrix.makeRotationFromQuaternion(turnOf(finger, phalanx));
      matrix.setPosition(jointOf(LOOSE, finger, phalanx).sub(jointOf(FIST, finger, phalanx).applyMatrix4(matrix)));
    }
  return matrices;
}

function turnOf(finger: Finger, phalanx: 1 | 2 | 3): Quaternion {
  const pointing = (hand: FingerPoints) => new Vector3(...hand[finger][phalanx]).sub(jointOf(hand, finger, phalanx)).normalize();
  return new Quaternion().setFromUnitVectors(pointing(FIST), pointing(LOOSE));
}

function jointOf(hand: FingerPoints, finger: Finger, phalanx: 1 | 2 | 3): Vector3 {
  return new Vector3(...hand[finger][phalanx - 1]!);
}
