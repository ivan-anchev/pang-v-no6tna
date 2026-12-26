import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { BodyBone } from '../../../character/rig/skeleton';
import { AT_REST, Animator, type Moment } from '../../../character/motion/animator';
import { RANGE, type Blow } from '../../../character/motion/range';
import { MOVES } from '.';
import { deviceClearance } from './testing/clearance';
import { SAMPLE_RATE, deepestLull, elbowBend, furthestApart, press, speedsOf, type Joints } from '../../../character/testing/performance';
import { jointsOf, perform, rig } from './testing/performance';

const FRAME = 1 / 60;
/** How far clothes stand off the body. */
const SLEEVE_THICKNESS = 0.03;

function jointsAt(moment: Partial<Moment>): Joints {
  const animator = new Animator(MOVES);
  animator.seek({ ...AT_REST, ...moment });
  return jointsOf(animator);
}

/** Plays an attack to its end at 60 fps, returning every frame. */
function play(attack: Blow): Joints[] {
  const animator = new Animator(MOVES);
  animator.press(attack);
  const frames: Joints[] = [];
  while (animator.doing.hands !== 'guard') {
    frames.push(jointsOf(animator));
    animator.advance(FRAME);
  }
  return [...frames, jointsOf(animator)];
}

const reachOf = (frames: Joints[]) => Math.max(...frames.map(({ handR }) => handR.z));
const pathOf = (frames: Joints[]) => frames.slice(1).reduce((sum, { handR }, i) => sum + handR.distanceTo(frames[i]!.handR), 0);

describe('idle', () => {
  const frames = Array.from({ length: Math.ceil(15 / FRAME) }, (_, i) => jointsAt({ legsTime: i * FRAME }));

  it('keeps moving without ever jumping', () => {
    const steps = frames.slice(1).map((joints, i) => furthestApart(frames[i]!, joints));
    expect(Math.max(...steps)).toBeLessThan(0.01);
    expect(Math.min(...steps)).toBeGreaterThan(0.0001);
  });

  it('never has him the same way twice', () => {
    const later = Math.ceil(0.5 / FRAME);
    let closest = Infinity;
    frames.forEach((joints, i) => frames.slice(i + later).forEach((again) => (closest = Math.min(closest, furthestApart(joints, again)))));
    expect(closest).toBeGreaterThan(0.002);
  });
});

describe.each(['light', 'heavy'] as const)('%s attack', (attack) => {
  it('hands back to the idle without a jump', () => {
    const frames = play(attack);
    expect(furthestApart(frames.at(-2)!, frames.at(-1)!)).toBeLessThan(0.03);
    const animator = new Animator(MOVES);
    animator.press(attack);
    while (animator.doing.hands !== 'guard') animator.advance(FRAME);
    // His weight still sways a little after his hands are home.
    animator.advance(0.4);
    const landed = jointsOf(animator);
    animator.advance(FRAME);
    expect(furthestApart(landed, jointsOf(animator))).toBeLessThan(0.004);
  });

  it('punches with the right hand while the left stays on his side of the fist', () => {
    const frames = play(attack);
    const furthest = frames.reduce((best, frame) => (frame.handR.z > best.handR.z ? frame : best));
    expect(furthest.handR.z - frames[0]!.handR.z).toBeGreaterThan(0.45);
    expect(furthest.handL.z).toBeLessThan(furthest.handR.z - 0.2);
  });

  it('keeps the IQOS clear of the punching arm, his body and his head', () => {
    const clearances = Array.from({ length: 160 }, (_, i) => {
      const animator = new Animator(MOVES);
      animator.seek({ ...AT_REST, hands: attack, handsTime: i / 200 });
      return deviceClearance(animator.pose());
    });
    expect(Math.min(...clearances)).toBeGreaterThan(SLEEVE_THICKNESS);
  });
});

describe.each(['light', 'heavy'] as const)('a still of a %s', (attack) => {
  it('has his feet where they are as he plays it', () => {
    for (const [i, { footL, footR }] of play(attack).entries()) {
      const still = jointsAt({ hands: attack, handsTime: i * FRAME });
      expect(still.footL.distanceTo(footL)).toBeLessThan(0.02);
      expect(still.footR.distanceTo(footR)).toBeLessThan(0.02);
    }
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
    const ahead = ({ handR, hips }: Joints) => handR.z - hips.z;
    const woundUp = heavy.reduce((back, frame) => (ahead(frame) < ahead(back) ? frame : back));
    expect(ahead(woundUp)).toBeLessThan(-0.18);
    expect(Math.abs(woundUp.forearmR.y - woundUp.upperArmR.y)).toBeLessThan(0.08);
  });

  it('takes his weight further forward and leaves it there, where the light one brings it back, without folding at the waist', () => {
    const gone = (frames: Joints[]) => frames.map(({ head }) => head.z - frames[0]!.head.z);
    expect(Math.max(...gone(heavy))).toBeGreaterThan(Math.max(...gone(light)) * 1.7);
    expect(gone(heavy).at(-1)!).toBeCloseTo(RANGE.heavy.standing.steps, 1);
    expect(gone(light).at(-1)!).toBeCloseTo(0, 1);
    const tilt = ({ hips, chest }: Joints) => chest.clone().sub(hips).angleTo(new Vector3(0, 1, 0));
    expect(Math.max(...heavy.map(tilt))).toBeLessThan(0.5);
  });
});

describe('the punching arm in the light attack', () => {
  const frames = play('light');
  const straightest = frames.reduce((best, frame, i) => (elbowBend(frame) < elbowBend(frames[best]!) ? i : best), 0);

  it('keeps the shoulder well above the chest joint all the way', () => {
    expect(Math.min(...frames.map(({ upperArmR, chest }) => upperArmR.y - chest.y))).toBeGreaterThan(0.067);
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
    expect(Math.max(...steps)).toBeLessThan(0.4);
    expect(Math.max(...jerks)).toBeLessThan(0.17);
  });

  it('reaches out from the shoulder, up at his face', () => {
    const { upperArmR: shoulder, forearmR: elbow, handR: fist } = frames[straightest]!;
    expect(fist.y - shoulder.y).toBeGreaterThan(0.1);
    expect(fist.y - shoulder.y).toBeLessThan(0.25);
    // The elbow stays in line between the two.
    expect(Math.abs(elbow.y - (shoulder.y + fist.y) / 2)).toBeLessThan(0.08);
  });
});

/** The most he may slow down and speed up again on the way back, in radians and in metres a second, and how suddenly a joint may be turned. A light throws his weight out and back in a third of a second, so his guarding arm is shaken a little, and his fist comes back round the other man's guard, at up to 6 m a second. */
const MOST = { turning: 0.75, jolt: 180, moving: 0.45 };

describe('the way back from the light attack', () => {
  const { joints, points } = speedsAfterReach('light');

  it.each(joints)('turns the $bone in one movement, never stopping and starting again', ({ speeds }) => {
    // His weight still settles once he is home and he starts to sway again, at up to half a radian a second.
    expect(deepestLull(speeds)).toBeLessThan(MOST.turning);
  });

  it.each(joints)('turns the $bone without a jolt', ({ speeds }) => {
    const accelerations = speeds.slice(1).map((speed, i) => (speed - speeds[i]!) * SAMPLE_RATE);
    const jolts = accelerations.slice(1).map((acceleration, i) => Math.abs(acceleration - accelerations[i]!));
    expect(Math.max(...jolts)).toBeLessThan(MOST.jolt);
  });

  it.each(points)('brings the $bone home in one movement', ({ speeds }) => {
    expect(deepestLull(speeds)).toBeLessThan(MOST.moving);
  });
});

describe('the overhand', () => {
  const samples = perform([press(0, 'heavy')], 1.2);
  const fist = samples.map(({ joints }) => joints.handR);
  const speeds = speedsOf(samples, 'handR');
  const at = (time: number) => Math.round(time * SAMPLE_RATE);
  const highest = fist.reduce((top, { y }, i) => (y > fist[top]!.y ? i : top), 0);
  /** From when it is as far out as it gets it is on its way through. */
  const furthest = fist.reduce((out, { z }, i) => (z > fist[out]!.z ? i : out), 0);
  const home = at(0.57);

  it('goes up over his own head and comes down from there', () => {
    expect(fist[highest]!.y).toBeGreaterThan(samples[highest]!.joints.head.y + 0.15);
    expect(highest).toBeLessThan(furthest);
    expect(fist[furthest]!.y).toBeLessThan(fist[highest]!.y - 0.1);
    expect(fist[at(0.48)]!.y).toBeLessThan(samples[at(0.48)]!.joints.upperArmR.y - 0.15);
  });

  it('turns his hips into it before his chest, and that before his arm', () => {
    const swing = Array.from({ length: 240 }, (_, i) => {
      const joints = jointsAt({ hands: 'heavy', handsTime: 0.18 + i / 1500 });
      return [heading(facing('hips')), heading(facing('chest')), heading(joints.forearmR.clone().sub(joints.upperArmR))];
    });
    const begins = swing[0]!.map((_, link) => {
      const turned = swing.map((links) => links[link]!);
      const [least, most] = [Math.min(...turned), Math.max(...turned)];
      return turned.findIndex((turn) => turn > least + (most - least) / 10);
    });
    expect(begins).toEqual([...begins].sort((a, b) => a - b));
  });

  it('never stops between the top and the end of it, and has all his speed as it lands', () => {
    expect(Math.min(...speeds.slice(at(0.22), home))).toBeGreaterThan(1.5);
    expect(Math.max(...speeds)).toBe(Math.max(...speeds.slice(highest, furthest + 1)));
    // Once it is past him it only slows down.
    expect(deepestLull(speeds.slice(furthest, home))).toBeLessThan(0.7);
  });

  it('brings the fist home without a stop', () => {
    expect(deepestLull(speeds.slice(home))).toBeLessThan(1.6);
  });

  it('has his shoulder up over his chest all the way', () => {
    expect(Math.min(...samples.map(({ joints: { upperArmR, chest } }) => upperArmR.y - chest.y))).toBeGreaterThan(0.045);
  });

  it('keeps the fist shut until his guard is up again', () => {
    for (const { pose } of samples) expect(pose.openR[0]).toBeLessThan(0.01);
  });
});

function facing(bone: BodyBone): Vector3 {
  return new Vector3(0, 0, 1).transformDirection(rig.placement(bone));
}

/** Turn to his left, zero at his left shoulder blade: nothing in a right-hand swing turns through there. */
function heading({ x, z }: Vector3): number {
  const seam = 0.75 * Math.PI;
  return (Math.atan2(x, z) - seam + 2 * Math.PI) % (2 * Math.PI);
}

const TURNING: readonly BodyBone[] = [
  'hips', 'spine', 'belly', 'chest', 'neck', 'head', 'clavicleR', 'upperArmR', 'forearmR', 'wristTwistR', 'handR', 'upperArmL', 'forearmL',
];
const TRAVELLING = ['handR', 'handL', 'footL', 'hips', 'head'] as const;

/** How fast each joint turns (rad/s) from the furthest reach until well into the idle, and moves (m/s) from when it is furthest out itself. */
function speedsAfterReach(attack: Blow) {
  const animator = new Animator(MOVES);
  animator.press(attack);
  const samples = Array.from({ length: 1.2 * SAMPLE_RATE }, () => {
    const joints = jointsOf(animator);
    const turns = TURNING.map((bone) => rig.bones[bone].quaternion.clone());
    animator.advance(1 / SAMPLE_RATE);
    return { joints, turns };
  });
  const pairsAfterReachOf = (point: keyof Joints) => {
    const furthest = samples.reduce((best, { joints }, i) => (joints[point].z > samples[best]!.joints[point].z ? i : best), 0);
    const after = samples.slice(furthest);
    return after.slice(1).map((now, i) => [after[i]!, now] as const);
  };
  const pairs = pairsAfterReachOf('handR');
  return {
    joints: TURNING.map((bone, i) => ({ bone, speeds: pairs.map(([a, b]) => a.turns[i]!.angleTo(b.turns[i]!) * SAMPLE_RATE) })),
    points: TRAVELLING.map((bone) => ({ bone, speeds: pairsAfterReachOf(bone).map(([a, b]) => a.joints[bone].distanceTo(b.joints[bone]) * SAMPLE_RATE) })),
  };
}
