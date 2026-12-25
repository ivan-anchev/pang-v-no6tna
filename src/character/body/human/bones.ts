import type { BoneName, Side } from '../../rig/skeleton';

const FINGER_NAMES = ['thumb', 'index', 'middle', 'ring', 'little'] as const;
const LIMBS: readonly (readonly [RegExp, (side: Side) => BoneName])[] = [
  [/^(clavicle|shoulder01)$/, (side) => `clavicle${side}`],
  [/^upperarm/, (side) => `upperArm${side}`],
  [/^lowerarm01$/, (side) => `forearm${side}`],
  [/^lowerarm02$/, (side) => `wristTwist${side}`],
  [/^(wrist|metacarpal\d)$/, (side) => `hand${side}`],
  [/^upperleg/, (side) => `thigh${side}`],
  [/^lowerleg/, (side) => `shin${side}`],
  [/^foot$/, (side) => `foot${side}`],
  [/^toe/, (side) => `toes${side}`],
];
const TRUNK: Readonly<Record<string, BoneName>> = {
  root: 'hips', pelvis: 'hips', spine05: 'hips', spine04: 'spine', spine03: 'belly', spine02: 'chest', spine01: 'chest', breast: 'chest',
  neck01: 'neck', neck02: 'neck', head: 'neck', jaw: 'neck',
};

/** Which of a fighter's bones does the work of one of MakeHuman's. */
export function fighterBone(bone: string): BoneName {
  const [name, side] = bone.split('.') as [string, Side | undefined];
  const trunk = TRUNK[name];
  if (trunk) return trunk;
  if (!side) throw new Error(`No fighter has a bone like "${bone}"`);
  const [, finger, phalanx] = /^finger(\d)-(\d)$/.exec(name) ?? [];
  if (finger) return `${FINGER_NAMES[Number(finger) - 1]!}${phalanx as '1' | '2' | '3'}${side}`;
  const limb = LIMBS.find(([pattern]) => pattern.test(name));
  if (!limb) throw new Error(`No fighter has a bone like "${bone}"`);
  return limb[1](side);
}
