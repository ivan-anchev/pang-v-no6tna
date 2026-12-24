import { Quaternion, Vector3 } from 'three';
import { createCharacterRig } from '../../rig';
import { MOVES } from '..';
import type { Pose } from '../../../../character/rig/pose';
import type { BodyBone } from '../../../../character/rig/skeleton';
import { Animator, type Doing, type Press } from '../../../../character/motion/animator';
import type { Held } from '../../../../character/motion/legs';

/** Measurements of him in motion, for tests. */
export const SAMPLE_RATE = 240;

const PLACES = ['head', 'chest', 'hips', 'handL', 'handR', 'forearmL', 'forearmR', 'upperArmL', 'upperArmR', 'shinL', 'shinR', 'footL', 'footR'] as const;
export type Joints = Record<(typeof PLACES)[number], Vector3>;
export const TURNING = [
  'hips', 'spine', 'belly', 'chest', 'neck', 'head', 'clavicleL', 'clavicleR', 'upperArmR', 'forearmR', 'wristTwistR', 'handR',
  'upperArmL', 'forearmL', 'handL', 'thighL', 'thighR', 'shinL', 'shinR', 'footL', 'footR',
] as const satisfies readonly BodyBone[];

/** Left as `jointsOf` last posed it. */
export const rig = createCharacterRig();

/** Where his joints are over the floor, wherever he stands on it. */
export function jointsOf(animator: Animator): Joints {
  rig.apply(animator.pose());
  return Object.fromEntries(PLACES.map((bone) => {
    const joint = new Vector3().setFromMatrixPosition(rig.placement(bone));
    joint.z += animator.place;
    return [bone, joint];
  })) as Joints;
}

export function furthestApart(a: Joints, b: Joints): number {
  return Math.max(...PLACES.map((bone) => a[bone].distanceTo(b[bone])));
}

/** 0 for a straight arm. */
export function elbowBend({ upperArmR, forearmR, handR }: Joints): number {
  return forearmR.clone().sub(upperArmR).angleTo(handR.clone().sub(forearmR));
}

/** Something done at the controls, seconds after the start. */
export type Input = { at: number } & ({ press: Press } | { hold: Partial<Held> });

export const press = (at: number, what: Press): Input => ({ at, press: what });
/** From then on exactly this is held. */
export const hold = (at: number, held: Partial<Held>): Input => ({ at, hold: held });

export interface Sample {
  time: number;
  doing: Doing;
  place: number;
  pose: Pose;
  joints: Joints;
  turns: Quaternion[];
}

/** Plays inputs from the idle, with samples close enough together to see any jolt. */
export function perform(inputs: readonly Input[], seconds: number): Sample[] {
  const animator = new Animator(MOVES);
  const waiting = [...inputs];
  return Array.from({ length: Math.round(seconds * SAMPLE_RATE) }, (_, i) => {
    const time = i / SAMPLE_RATE;
    while (waiting[0] && waiting[0].at <= time + 1e-9) {
      const input = waiting.shift()!;
      if ('press' in input) animator.press(input.press);
      else animator.steer({ walk: null, crouch: false, ...input.hold });
    }
    const joints = jointsOf(animator);
    const sample = { time, doing: animator.doing, place: animator.place, pose: animator.pose(), joints, turns: TURNING.map((bone) => rig.bones[bone].quaternion.clone()) };
    animator.advance(1 / SAMPLE_RATE);
    return sample;
  });
}

const changes = (values: readonly number[]) => values.slice(1).map((value, i) => (value - values[i]!) * SAMPLE_RATE);

/** The worst any joint is thrown about: how fast it moves and turns, and how suddenly that changes from one sample to the next. */
export function roughness(samples: readonly Sample[]) {
  const pairs = samples.slice(1).map((now, i) => [samples[i]!, now] as const);
  const worst = <Name extends string>(names: readonly Name[], speedsOf: (name: Name, i: number) => number[], order: number) => {
    let found = { joint: '', value: 0, time: 0 };
    names.forEach((name, i) => {
      let values = speedsOf(name, i);
      for (let n = 0; n < order; n++) values = changes(values);
      values.forEach((value, at) => {
        if (Math.abs(value) > found.value) found = { joint: name, value: Math.abs(value), time: samples[at]!.time };
      });
    });
    return found;
  };
  const moving = (bone: keyof Joints) => pairs.map(([a, b]) => a.joints[bone].distanceTo(b.joints[bone]) * SAMPLE_RATE);
  const turning = (_: string, i: number) => pairs.map(([a, b]) => a.turns[i]!.angleTo(b.turns[i]!) * SAMPLE_RATE);
  return {
    speed: worst(PLACES, moving, 0),
    push: worst(PLACES, moving, 1),
    turn: worst(TURNING, turning, 0),
    twist: worst(TURNING, turning, 1),
  };
}

/**
 * The furthest any joint is, in one sample, from the smooth path its neighbours in time draw through it: metres it is
 * out of place and radians it is turned away. A jump of 5 mm shows as 2.5, and speed alone, however high, as next to nothing.
 */
export function worstPop(samples: readonly Sample[]) {
  const found = { moved: { joint: '', value: 0, time: 0 }, turned: { joint: '', value: 0, time: 0 } };
  const note = (kind: keyof typeof found, joint: string, value: number, time: number) => {
    if (value > found[kind].value) found[kind] = { joint, value, time };
  };
  for (let i = 2; i < samples.length - 2; i++) {
    const [a, b, now, d, e] = samples.slice(i - 2, i + 3) as [Sample, Sample, Sample, Sample, Sample];
    for (const bone of PLACES) {
      const expected = b.joints[bone].clone().add(d.joints[bone]).multiplyScalar(4).sub(a.joints[bone]).sub(e.joints[bone]).divideScalar(6);
      note('moved', bone, expected.distanceTo(now.joints[bone]), now.time);
    }
    TURNING.forEach((bone, n) => {
      const [before, after] = [b.turns[n]!.clone().slerp(d.turns[n]!, 0.5), a.turns[n]!.clone().slerp(e.turns[n]!, 0.5)];
      note('turned', bone, before.slerp(after, -1 / 3).normalize().angleTo(now.turns[n]!), now.time);
    });
  }
  return found;
}

/** Below this a foot is on the floor, in metres. */
const TOUCHING = 0.0015;

/** The furthest either foot slides along the floor while it is down, between touching it and leaving it. */
export function furthestSlide(samples: readonly Sample[]): number {
  let furthest = 0;
  for (const foot of ['footL', 'footR'] as const) {
    let planted: readonly [number, number] | null = null;
    for (const { pose, place } of samples) {
      const [x, y, z] = pose[foot];
      if (y > TOUCHING) planted = null;
      else {
        planted ??= [x, z + place];
        furthest = Math.max(furthest, Math.hypot(x - planted[0], z + place - planted[1]));
      }
    }
  }
  return furthest;
}

/** The most a speed drops before it picks up again by as much: near 0 when it only rises and then falls. */
export function deepestLull(speeds: readonly number[]): number {
  let peak = 0, low = 0, deepest = 0;
  for (const speed of speeds) {
    if (speed >= peak) peak = low = speed;
    low = Math.min(low, speed);
    deepest = Math.max(deepest, Math.min(peak, speed) - low);
  }
  return deepest;
}

/** How fast a joint moves over the floor, in metres a second. */
export function speedsOf(samples: readonly Sample[], joint: keyof Joints): number[] {
  return samples.slice(1).map((now, i) => now.joints[joint].distanceTo(samples[i]!.joints[joint]) * SAMPLE_RATE);
}
