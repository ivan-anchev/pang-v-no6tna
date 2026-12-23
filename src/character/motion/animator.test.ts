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
const TRACKED: readonly BodyBone[] = ['head', 'handL', 'handR', 'footL', 'footR', 'hips', 'forearmL', 'forearmR'];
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

  it('winds up behind him with a raised elbow, then comes over the top', () => {
    const start = heavy[0]!;
    const woundUp = heavy.reduce((back, frame) => (frame.handR!.z < back.handR!.z ? frame : back));
    expect(woundUp.handR!.z).toBeLessThan(-0.25);
    expect(woundUp.forearmR!.y).toBeGreaterThan(start.forearmR!.y + 0.2);
    expect(Math.max(...heavy.map(({ handR }) => handR!.y))).toBeGreaterThan(start.handR!.y + 0.15);
  });

  it('throws his weight forward, which the light one does not', () => {
    const lean = (frames: Joints[]) => Math.max(...frames.map(({ head }) => head!.z)) - frames[0]!.head!.z;
    expect(lean(heavy)).toBeGreaterThan(0.4);
    expect(lean(light)).toBeLessThan(lean(heavy) / 2);
  });
});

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
