import { Quaternion, Vector3 } from 'three';
import { REELS_FROM_IT } from '../../fight/exchange';
import { LEADING_FOOT, postureFacing, type Facing } from '../facing';
import { Animator, type Doing, type Press } from '../motion/animator';
import { FLOOR_LIMIT, type Held, type Room } from '../motion/legs';
import type { MoveSet } from '../motion/move-set';
import type { Blow } from '../motion/reel';
import type { Pose, Posture } from '../rig/pose';
import type { Rig } from '../rig/rig';
import type { BodyBone, Side } from '../rig/skeleton';

/** Measurements of a man in motion, for tests. */
export const SAMPLE_RATE = 240;

const PLACES = ['head', 'chest', 'hips', 'handL', 'handR', 'forearmL', 'forearmR', 'upperArmL', 'upperArmR', 'shinL', 'shinR', 'footL', 'footR'] as const;
export type Joints = Record<(typeof PLACES)[number], Vector3>;
export const TURNING = [
  'hips', 'spine', 'belly', 'chest', 'neck', 'head', 'clavicleL', 'clavicleR', 'upperArmR', 'forearmR', 'wristTwistR', 'handR',
  'upperArmL', 'forearmL', 'handL', 'thighL', 'thighR', 'shinL', 'shinR', 'footL', 'footR',
] as const satisfies readonly BodyBone[];

export function furthestApart(a: Joints, b: Joints): number {
  return Math.max(...PLACES.map((bone) => a[bone].distanceTo(b[bone])));
}

/** 0 for a straight arm. */
export function elbowBend({ upperArmR, forearmR, handR }: Joints): number {
  return forearmR.clone().sub(upperArmR).angleTo(handR.clone().sub(forearmR));
}

/** Something done at the controls or to him, seconds after the start. A blow goes over him while he is down. */
export type Input = { at: number } & ({ press: Press } | { hold: Partial<Held> } | { blow: Blow });

export const press = (at: number, what: Press): Input => ({ at, press: what });
export const struck = (at: number, blow: Blow): Input => ({ at, blow });
/** From then on exactly this is held. */
export const hold = (at: number, held: Partial<Held>): Input => ({ at, hold: held });

export interface Sample {
  time: number;
  doing: Doing;
  place: number;
  pose: Pose;
  posture: Posture;
  joints: Joints;
  turns: Quaternion[];
}

/** What decides how a performance goes. */
interface Take {
  inputs: readonly Input[];
  facing: Facing;
  room: Room;
  other: number;
}

/** A man to measure. */
export class Performer {
  /** His last performance. One that starts out like it isn't measured again up to where the two part. */
  private last: (Take & { samples: readonly Sample[] }) | null = null;

  constructor(private readonly moves: MoveSet, readonly rig: Rig) {}

  /** Where his joints are over the floor, wherever he stands on it, with the foot in front that his poses put there or the other one. The rig is left like that. */
  jointsOf(animator: Animator, facing = this.waysRound.straight): Joints {
    return this.jointsIn(this.postureIn(animator.pose(), facing), animator.place);
  }

  private jointsIn(posture: Posture, place: number): Joints {
    this.rig.apply(posture);
    return Object.fromEntries(PLACES.map((bone) => {
      const joint = new Vector3().setFromMatrixPosition(this.rig.placement(bone));
      joint.z += place;
      return [bone, joint];
    })) as Joints;
  }

  /** Plays inputs from the idle, with samples close enough together to see any jolt. He goes no further than `room` lets him, and the other man stands `other` metres in front of him. */
  perform(inputs: readonly Input[], seconds: number, facing = this.waysRound.straight, room: Room = [-FLOOR_LIMIT, FLOOR_LIMIT], other = Infinity): Sample[] {
    const animator = new Animator(this.moves);
    animator.keepWithin(room, { place: other, headsFor: other });
    const waiting = [...inputs];
    const take = { inputs, facing, room, other };
    const length = Math.round(seconds * SAMPLE_RATE);
    // The last one is always measured, as it leaves the rig like that.
    const known = this.last ? this.last.samples.slice(0, length - 1) : [];
    const parting = this.last ? partingOf(this.last, take) : 0;
    const samples = Array.from({ length }, (_, i) => {
      const time = i / SAMPLE_RATE;
      while (waiting[0] && waiting[0].at <= time + 1e-9) {
        const input = waiting.shift()!;
        if ('press' in input) animator.press(input.press);
        else if ('blow' in input) {
          if (!animator.isDown) animator.take(input.blow, REELS_FROM_IT);
        }
        else animator.steer({ walk: null, crouch: false, ...input.hold });
      }
      const sample = (time < parting - 1e-9 && known[i]) || this.sampleOf(animator, facing, time);
      animator.advance(1 / SAMPLE_RATE);
      return sample;
    });
    this.last = { ...take, samples };
    return samples;
  }

  private sampleOf(animator: Animator, facing: Facing, time: number): Sample {
    const [pose, place] = [animator.pose(), animator.place];
    const posture = this.postureIn(pose, facing);
    const joints = this.jointsIn(posture, place);
    return { time, doing: animator.doing, place, pose, posture, joints, turns: TURNING.map((bone) => this.rig.bones[bone].quaternion.clone()) };
  }

  private postureIn(pose: Pose, facing: Facing): Posture {
    return postureFacing(facing, this.rig.guards, pose, this.moves.guard);
  }

  /** The way he faces with his poses as they are written, and the way he faces with his feet switched. */
  get waysRound(): Record<'straight' | 'switched', Facing> {
    return waysRound(this.rig.guards);
  }
}

/** When two performances start to differ, in seconds: at the first input that only one of them has. */
function partingOf(one: Take, next: Take): number {
  if (one.facing !== next.facing || one.other !== next.other || one.room.some((end, i) => end !== next.room[i])) return 0;
  const alike = (i: number) => JSON.stringify(one.inputs[i]) === JSON.stringify(next.inputs[i]);
  const longest = Math.max(one.inputs.length, next.inputs.length);
  for (let i = 0; i < longest; i++) if (!alike(i)) return Math.min(one.inputs[i]?.at ?? Infinity, next.inputs[i]?.at ?? Infinity);
  return Infinity;
}

const waysRound = (guards: Side): Record<'straight' | 'switched', Facing> => (LEADING_FOOT.left === guards ? { straight: 'left', switched: 'right' } : { straight: 'right', switched: 'left' });

const changes = (values: readonly number[]) => values.slice(1).map((value, i) => (value - values[i]!) * SAMPLE_RATE);

/** The joint for which something is worst, how bad, and when. */
interface Worst {
  joint: string;
  value: number;
  time: number;
}

/** The highest of what `valuesOf` gives for each joint, sample by sample, or of how suddenly that changes after `order` times. */
function worst<Name extends string>(samples: readonly Sample[], names: readonly Name[], valuesOf: (name: Name, i: number) => number[], order = 0): Worst {
  let found: Worst = { joint: '', value: 0, time: 0 };
  names.forEach((name, i) => {
    let values = valuesOf(name, i);
    for (let n = 0; n < order; n++) values = changes(values);
    values.forEach((value, at) => {
      if (Math.abs(value) > found.value) found = { joint: name, value: Math.abs(value), time: samples[at]!.time };
    });
  });
  return found;
}

const moving = (samples: readonly Sample[]) => (bone: keyof Joints) => speedsOf(samples, bone);
const turning = (samples: readonly Sample[]) => (_: string, i: number) => samples.slice(1).map((now, n) => samples[n]!.turns[i]!.angleTo(now.turns[i]!) * SAMPLE_RATE);

/** How fast any joint moves and turns at most. */
export const fastest = (samples: readonly Sample[]) => ({ speed: worst(samples, PLACES, moving(samples)), turn: worst(samples, TURNING, turning(samples)) });

/** How suddenly that changes at most, from one sample to the next. */
export const roughness = (samples: readonly Sample[]) => ({ push: worst(samples, PLACES, moving(samples), 1), twist: worst(samples, TURNING, turning(samples), 1) });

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
    for (const { posture: { pose }, place } of samples) {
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
