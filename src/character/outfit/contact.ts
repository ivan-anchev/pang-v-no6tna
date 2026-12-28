/** 0 for the trunk, then one number for each arm and leg. */
export function limbOf(bone: string): number {
  if (/^(upperArm|forearm|wrist|hand)/.test(bone)) return bone.endsWith('L') ? 1 : 2;
  if (/^(thigh|shin|foot|toes)/.test(bone)) return bone.endsWith('L') ? 3 : 4;
  return 0;
}

/**
 * Whether cloth on `limb` minds this part of him. His belly rests on a raised thigh with the trousers squeezed flat in between, so it never
 * pushes them out. Nor does a forearm push at a shirt: hanging down, it would squeeze the cloth against his hip, which then climbs out of the gap.
 */
export function pushes(bone: string, limb: number): boolean {
  if (limb === 0) return !/^(forearm|wrist|hand)/.test(bone);
  return limb < 3 || !/^(spine|belly|paunch)/.test(bone);
}

export function isUnderTrousers(bone: string): boolean {
  return /^(hips|spine|paunch|thigh)/.test(bone);
}

/** Cloth lies this far off the floor, in metres. */
export const OFF_THE_FLOOR = 0.003;

/** Puts cloth that has gone through the floor back on it. */
export function keepOffFloor(positions: Float32Array): void {
  for (let i = 1; i < positions.length; i += 3) positions[i] = Math.max(positions[i]!, OFF_THE_FLOOR);
}
