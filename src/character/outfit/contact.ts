/** 0 for the trunk, then one number for each arm and leg. */
export function limbOf(bone: string): number {
  if (/^(upperArm|forearm|wrist|hand)/.test(bone)) return bone.endsWith('L') ? 1 : 2;
  if (/^(thigh|shin|foot|toes)/.test(bone)) return bone.endsWith('L') ? 3 : 4;
  return 0;
}

/** Whether cloth on `limb` minds this part of him. His belly rests on a raised thigh with the trousers squeezed flat in between, so it never pushes them out. */
export function pushes(bone: string, limb: number): boolean {
  return limb < 3 || !/^(spine|belly|paunch)/.test(bone);
}

export function isUnderTrousers(bone: string): boolean {
  return /^(hips|spine|paunch|thigh)/.test(bone);
}
