import { Matrix4, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { BODY } from '../body/build';
import { taperedCapsule, type Vec3 } from '../../geometry/sdf';
import { characterFingerJoints, handToCharacter } from '../hands/build-hand';
import { GRIPPED_BOX } from '../hands/sculpt';
import { Rig } from '../rig/rig';
import { BIND_JOINTS, type BodyBone } from '../rig/skeleton';
import { Animator, type Action } from './animator';
import type { Attack } from './attacks';
import { IDLE_LOOP } from './idle';

const FRAME = 1 / 60;
/** How far clothes stand off the body. */
const SLEEVE_THICKNESS = 0.03;
const TRACKED: readonly BodyBone[] = ['head', 'chest', 'handL', 'handR', 'footL', 'footR', 'hips', 'forearmL', 'forearmR', 'upperArmL', 'upperArmR'];
type Joints = Record<string, Vector3>;

const rig = new Rig(characterFingerJoints());

function jointsAt(action: Action, time: number): Joints {
  const animator = new Animator();
  animator.seek(action, time);
  return jointsOf(animator);
}

function jointsOf(animator: Animator): Joints {
  rig.apply(animator.pose());
  return Object.fromEntries(TRACKED.map((bone) => [bone, new Vector3().setFromMatrixPosition(rig.placement(bone))]));
}

function furthestApart(a: Joints, b: Joints): number {
  return Math.max(...TRACKED.map((bone) => a[bone]!.distanceTo(b[bone]!)));
}

/** Plays an attack to its end at 60 fps, returning every frame. */
function play(attack: Attack): Joints[] {
  const animator = new Animator();
  animator.attack(attack);
  const frames: Joints[] = [];
  while (animator.action !== 'idle') {
    frames.push(jointsOf(animator));
    animator.advance(FRAME);
  }
  return [...frames, jointsOf(animator)];
}

const reachOf = (frames: Joints[]) => Math.max(...frames.map(({ handR }) => handR!.z));
const pathOf = (frames: Joints[]) => frames.slice(1).reduce((sum, { handR }, i) => sum + handR!.distanceTo(frames[i]!.handR!), 0);

describe('idle', () => {
  it('ends its loop exactly where it began', () => {
    expect(furthestApart(jointsAt('idle', 0), jointsAt('idle', IDLE_LOOP))).toBeLessThan(1e-6);
  });

  it('keeps moving without ever jumping, across the loop point too', () => {
    const steps = Array.from({ length: Math.ceil((IDLE_LOOP * 2) / FRAME) }, (_, i) =>
      furthestApart(jointsAt('idle', i * FRAME), jointsAt('idle', (i + 1) * FRAME)));
    expect(Math.max(...steps)).toBeLessThan(0.004);
    expect(furthestApart(jointsAt('idle', 0), jointsAt('idle', IDLE_LOOP / 4))).toBeGreaterThan(0.01);
  });
});

describe.each(['light', 'heavy'] as const)('%s attack', (attack) => {
  it('hands back to the idle without a jump', () => {
    const frames = play(attack);
    expect(furthestApart(frames.at(-2)!, frames.at(-1)!)).toBeLessThan(0.03);
    const animator = new Animator();
    animator.attack(attack);
    while (animator.action !== 'idle') animator.advance(FRAME);
    const landed = jointsOf(animator);
    animator.advance(FRAME);
    expect(furthestApart(landed, jointsOf(animator))).toBeLessThan(0.004);
  });

  it('ignores another attack until it is over', () => {
    const animator = new Animator();
    expect(animator.attack(attack)).toBe(true);
    animator.advance(FRAME);
    expect(animator.attack('light')).toBe(false);
    expect(animator.action).toBe(attack);
    animator.advance(3);
    expect(animator.attack('light')).toBe(true);
  });

  it('punches with the right hand while the left stays on his side of the fist', () => {
    const frames = play(attack);
    const furthest = frames.reduce((best, frame) => (frame.handR!.z > best.handR!.z ? frame : best));
    expect(furthest.handR!.z - frames[0]!.handR!.z).toBeGreaterThan(0.45);
    expect(furthest.handL!.z).toBeLessThan(furthest.handR!.z - 0.2);
  });

  it('keeps the IQOS clear of the punching arm, his body and his head', () => {
    const clearances = Array.from({ length: 160 }, (_, i) => deviceClearance(attack, i / 100));
    expect(Math.min(...clearances)).toBeGreaterThan(SLEEVE_THICKNESS);
  });
});

describe('heavy compared with light', () => {
  const light = play('light');
  const heavy = play('heavy');

  it('takes at least twice as long, travels further and reaches further', () => {
    expect(heavy.length).toBeGreaterThan(light.length * 2);
    expect(pathOf(heavy)).toBeGreaterThan(pathOf(light) * 1.8);
    expect(reachOf(heavy)).toBeGreaterThan(reachOf(light) + 0.15);
  });

  it('winds up behind him with the elbow out at shoulder height', () => {
    const woundUp = heavy.reduce((back, frame) => (frame.handR!.z < back.handR!.z ? frame : back));
    expect(woundUp.handR!.z).toBeLessThan(-0.25);
    expect(Math.abs(woundUp.forearmR!.y - woundUp.upperArmR!.y)).toBeLessThan(0.08);
  });

  it('throws his weight forward, which the light one does not, without folding at the waist', () => {
    const lean = (frames: Joints[]) => Math.max(...frames.map(({ head }) => head!.z)) - frames[0]!.head!.z;
    expect(lean(heavy)).toBeGreaterThan(0.28);
    expect(lean(light)).toBeLessThan(lean(heavy) / 2);
    const tilt = ({ hips, chest }: Joints) => chest!.clone().sub(hips!).angleTo(new Vector3(0, 1, 0));
    expect(Math.max(...heavy.map(tilt))).toBeLessThan(0.5);
  });
});

describe.each(['light', 'heavy'] as const)('the punching arm in the %s attack', (attack) => {
  const frames = play(attack);
  const straightest = frames.reduce((best, frame, i) => (elbowBend(frame) < elbowBend(frames[best]!) ? i : best), 0);

  it('keeps the shoulder well above the chest joint all the way', () => {
    expect(Math.min(...frames.map(({ upperArmR, chest }) => upperArmR!.y - chest!.y))).toBeGreaterThan(0.1);
  });

  it('opens the elbow steadily up to the reach and closes it steadily after', () => {
    const bends = frames.map(elbowBend);
    const changes = bends.slice(1).map((bend, i) => bend - bends[i]!);
    const wobble = 0.03;
    expect(Math.max(...changes.slice(0, straightest))).toBeLessThan(wobble);
    expect(Math.min(...changes.slice(straightest))).toBeGreaterThan(-wobble);
    expect(bends[straightest]).toBeLessThan(0.45);
  });

  it('moves every joint without a jump', () => {
    const steps = frames.slice(1).map((frame, i) => furthestApart(frame, frames[i]!));
    const jerks = steps.slice(1).map((step, i) => Math.abs(step - steps[i]!));
    expect(Math.max(...steps)).toBeLessThan(0.24);
    expect(Math.max(...jerks)).toBeLessThan(0.07);
  });

  it('reaches out level from the shoulder, the fist no higher than it', () => {
    const { upperArmR: shoulder, forearmR: elbow, handR: fist } = frames[straightest]!;
    expect(Math.abs(elbow!.y - shoulder!.y)).toBeLessThan(0.08);
    expect(fist!.y).toBeLessThan(shoulder!.y);
    expect(fist!.y).toBeGreaterThan(shoulder!.y - 0.15);
  });
});

describe.each(['light', 'heavy'] as const)('the way back from the %s attack', (attack) => {
  const { joints, points } = speedsAfterReach(attack);

  it.each(joints)('turns the $bone in one movement, never stopping and starting again', ({ speeds }) => {
    expect(deepestLull(speeds)).toBeLessThan(0.2);
  });

  it.each(joints)('turns the $bone without a jolt', ({ speeds }) => {
    const accelerations = speeds.slice(1).map((speed, i) => (speed - speeds[i]!) * SAMPLE_RATE);
    const jolts = accelerations.slice(1).map((acceleration, i) => Math.abs(acceleration - accelerations[i]!));
    expect(Math.max(...jolts)).toBeLessThan(60);
  });

  it.each(points)('brings the $bone home in one movement', ({ speeds }) => {
    expect(deepestLull(speeds)).toBeLessThan(0.2);
  });
});

it('starts the heavy swing in the hips, then chest, upper arm and elbow, each a little ahead of the next', () => {
  const swing = Array.from({ length: 300 }, (_, i) => {
    const joints = jointsAt('heavy', 0.2 + i / 1000);
    const upperArm = joints.forearmR!.clone().sub(joints.upperArmR!);
    return [heading(facing('hips')), heading(facing('chest')), heading(upperArm), -elbowBend(joints)];
  });
  const begins = swing[0]!.map((_, link) => {
    const turned = swing.map((links) => links[link]!);
    const [least, most] = [Math.min(...turned), Math.max(...turned)];
    return turned.findIndex((turn) => turn > least + (most - least) / 10);
  });
  expect(begins).toEqual([...new Set(begins)].sort((a, b) => a - b));
});

function facing(bone: BodyBone): Vector3 {
  return new Vector3(0, 0, 1).transformDirection(rig.placement(bone));
}

/** Turn to his left, zero at his left shoulder blade: nothing in a right-hand swing turns through there. */
function heading({ x, z }: Vector3): number {
  const seam = 0.75 * Math.PI;
  return (Math.atan2(x, z) - seam + 2 * Math.PI) % (2 * Math.PI);
}

const SAMPLE_RATE = 240;
const TURNING: readonly BodyBone[] = [
  'hips', 'spine', 'belly', 'chest', 'neck', 'head', 'clavicleR', 'upperArmR', 'forearmR', 'wristTwistR', 'handR', 'upperArmL', 'forearmL',
];
const TRAVELLING: readonly BodyBone[] = ['handR', 'handL', 'footL', 'hips', 'head'];

/** How fast each joint turns (rad/s) and moves (m/s) from the straightest arm until well into the idle. */
function speedsAfterReach(attack: Attack) {
  const animator = new Animator();
  animator.attack(attack);
  const samples = Array.from({ length: 1.6 * SAMPLE_RATE }, () => {
    const joints = jointsOf(animator);
    const turns = TURNING.map((bone) => rig.bones[bone].quaternion.clone());
    animator.advance(1 / SAMPLE_RATE);
    return { joints, turns, bend: elbowBend(joints) };
  });
  const straightest = samples.reduce((best, { bend }, i) => (bend < samples[best]!.bend ? i : best), 0);
  const after = samples.slice(straightest);
  const pairs = after.slice(1).map((now, i) => [after[i]!, now] as const);
  return {
    joints: TURNING.map((bone, i) => ({ bone, speeds: pairs.map(([a, b]) => a.turns[i]!.angleTo(b.turns[i]!) * SAMPLE_RATE) })),
    points: TRAVELLING.map((bone) => ({ bone, speeds: pairs.map(([a, b]) => a.joints[bone]!.distanceTo(b.joints[bone]!) * SAMPLE_RATE) })),
  };
}

/** The most a speed drops before it picks up again by as much: near 0 when it only rises and then falls. */
function deepestLull(speeds: readonly number[]): number {
  let peak = 0, low = 0, deepest = 0;
  for (const speed of speeds) {
    if (speed >= peak) peak = low = speed;
    low = Math.min(low, speed);
    deepest = Math.max(deepest, Math.min(peak, speed) - low);
  }
  return deepest;
}

/** 0 for a straight arm. */
function elbowBend({ upperArmR, forearmR, handR }: Joints): number {
  return forearmR!.clone().sub(upperArmR!).angleTo(handR!.clone().sub(forearmR!));
}

/** Least distance between the device with its stick and the clothed right arm, trunk and head. */
function deviceClearance(attack: Attack, time: number): number {
  const animator = new Animator();
  animator.seek(attack, time);
  rig.apply(animator.pose());
  const alongDevice = [-6, -3, 0, 3, 6, 8.5].map((c) => {
    const [a, b, centre] = GRIPPED_BOX.centre;
    const held = new Vector3(...handToCharacter('L', [a + c * Math.sin(GRIPPED_BOX.tilt), b, centre + c * Math.cos(GRIPPED_BOX.tilt)]));
    return held.applyMatrix4(fromBind('handL'));
  });
  const obstacles = [
    ...BODY.filter(({ bone }) => /^(spine|belly|chest|upperArmR|forearmR|wristTwistR)/.test(bone)),
    { bone: 'head' as const, from: [0, 1.7, 0.03] as Vec3, to: [0, 1.79, 0.01] as Vec3, fromRadius: 0.09, toRadius: 0.095 },
  ];
  return Math.min(...obstacles.map(({ bone, from, to, fromRadius, toRadius }) => {
    const toBind = fromBind(bone).invert();
    return Math.min(...alongDevice.map((point) => {
      const { x, y, z } = point.clone().applyMatrix4(toBind);
      return taperedCapsule(x, y, z, ...from, ...to, fromRadius, toRadius);
    }));
  }));
}

/** Moves a point fixed to a bone from where it was in the bind pose to where the bone is now. */
function fromBind(bone: BodyBone): Matrix4 {
  return rig.placement(bone).multiply(new Matrix4().makeTranslation(new Vector3(...BIND_JOINTS[bone]).negate()));
}
