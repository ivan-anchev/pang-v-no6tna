import { describe, expect, it } from 'vitest';
import { BETWEEN_HIS_LIPS, headToCharacter } from '../../head/head-space';
import { Animator, FLOOR_LIMIT, type Held, type Press } from '../animator';
import { GUARD } from '../guard';
import { WALK_BACK, WALK_FORWARD } from './walk';
import { deviceClearance, kneesToBelly, stickEndTo } from '../testing/clearance';
import { deepestLull, furthestApart, furthestSlide, perform, roughness, speedsOf, type Input, type Sample } from '../testing/performance';

const hold = (at: number, held: Partial<Held>): Input => ({ at, hold: held });
const press = (at: number, move: Press): Input => ({ at, press: move });
const during = (samples: readonly Sample[], action: Sample['action']) => samples.filter((sample) => sample.action === action);
const heightOfHead = ({ joints }: Sample) => joints.head.y;

/** How far clothes stand off the body. */
const SLEEVE_THICKNESS = 0.03;
/** Metres a foot may creep while it touches the floor: less than can be seen from across the ring. */
const PLANTED = 0.005;

describe.each([['forward', 1], ['back', -1]] as const)('walking %s', (walk, way) => {
  const samples = perform([hold(0, { walk })], 2);

  it('goes that way at once, and keeps going while it is held', () => {
    const at = (time: number) => samples.find((sample) => sample.time >= time)!.joints.hips.z * way;
    expect(at(0.2) - at(0)).toBeGreaterThan(0.03);
    expect(at(1) - at(0)).toBeGreaterThan(0.25);
    expect(at(1.9) - at(1)).toBeGreaterThan(0.25);
  });

  it('plants every step: a foot on the floor stays where it is', () => {
    expect(furthestSlide(samples)).toBeLessThan(PLANTED);
  });

  it('never has both feet off the floor, and never crosses them', () => {
    expect(Math.max(...samples.map(({ pose }) => Math.min(pose.footL[1], pose.footR[1])))).toBeLessThan(0.002);
    expect(Math.min(...samples.map(({ joints }) => joints.footL.z - joints.footR.z))).toBeGreaterThan(0.15);
  });

  it('runs from one step into the next without a jolt', () => {
    const { push, twist } = roughness(samples);
    expect(push.value, push.joint).toBeLessThan(50);
    expect(twist.value, twist.joint).toBeLessThan(230);
  });

  it('swings each foot through in one sweep', () => {
    const { duration } = walk === 'forward' ? WALK_FORWARD : WALK_BACK;
    const second = samples.filter(({ time }) => time > duration && time < duration * 2);
    expect(deepestLull(speedsOf(second, 'footL'))).toBeLessThan(0.1);
    // The back foot also rises onto its toes while the other steps, which is a small movement of its own.
    expect(deepestLull(speedsOf(second, 'footR'))).toBeLessThan(0.4);
  });

  it('finishes its step in his guard when let go', () => {
    const let_go = perform([hold(0, { walk }), hold(0.1, {})], 1.5);
    const last = let_go.at(-1)!;
    expect(last.action).toBe('idle');
    expect(last.pose.footL[2] - last.pose.footR[2]).toBeCloseTo(GUARD.footL[2] - GUARD.footR[2], 3);
    expect(furthestSlide(let_go)).toBeLessThan(PLANTED);
  });

  it('stops at the edge of the floor, and a jump that way lands inside it', () => {
    const wandering = perform([hold(0, { walk }), ...[6, 7, 8].map((at) => press(at, 'jump'))], 10);
    expect(Math.max(...wandering.map(({ place }) => place * way))).toBeLessThanOrEqual(FLOOR_LIMIT + 0.01);
    expect(wandering.at(-1)!.place * way).toBeGreaterThan(FLOOR_LIMIT - 0.25);
  });
});

it('walks back differently from forward run in reverse', () => {
  const [forward, back] = (['forward', 'back'] as const).map((walk) => perform([hold(0, { walk })], 1.2));
  const firstUp = (samples: Sample[]) => samples.find(({ pose }) => Math.max(pose.footL[1], pose.footR[1]) > 0.005)!;
  expect(firstUp(forward!).pose.footL[1]).toBeGreaterThan(0);
  expect(firstUp(back!).pose.footR[1]).toBeGreaterThan(0);
  expect(during(back!, 'walk-back').length).toBeGreaterThan(200);
});

describe.each([['on the spot', null, 0], ['forward', 'forward', 0.62], ['back', 'back', -0.5]] as const)('a jump %s', (_, walk, distance) => {
  const samples = perform([hold(0, { walk }), press(0, 'jump'), hold(0.05, {})], 1.6);
  const jumping = during(samples, 'jump');

  it('takes 0.8 to 0.9 s from the press until he has recovered', () => {
    expect(jumping.at(-1)!.time).toBeGreaterThan(0.8);
    expect(jumping.at(-1)!.time).toBeLessThan(0.9);
  });

  it('sinks first, leaves the floor with both feet, and lands into bent knees', () => {
    const top = jumping.reduce((best, sample) => (sample.joints.hips.y > best.joints.hips.y ? sample : best));
    const lowest = (part: Sample[]) => Math.min(...part.map(({ joints }) => joints.hips.y));
    expect(lowest(jumping.filter(({ time }) => time < top.time))).toBeLessThan(GUARD.hips[1] - 0.12);
    expect(Math.min(top.pose.footL[1], top.pose.footR[1])).toBeGreaterThan(0.2);
    expect(lowest(jumping.filter(({ time }) => time > top.time))).toBeLessThan(GUARD.hips[1] - 0.12);
  });

  it('is in the air for as long as gravity allows such a jump', () => {
    const airborne = jumping.filter(({ pose }) => Math.min(pose.footL[1], pose.footR[1]) > 0.002).length / 240;
    expect(airborne).toBeGreaterThan(0.28);
    expect(airborne).toBeLessThan(0.42);
  });

  it('carries him that far and leaves his feet planted where they land', () => {
    expect(samples.at(-1)!.place).toBeCloseTo(distance, 2);
    expect(furthestSlide(samples)).toBeLessThan(PLANTED);
  });

  it('moves every joint without a jolt', () => {
    const { push, twist } = roughness(samples);
    expect(push.value, push.joint).toBeLessThan(230);
    expect(twist.value, twist.joint).toBeLessThan(620);
  });
});

describe('the crouch', () => {
  const samples = perform([hold(0, { crouch: true }), hold(2, {})], 3);
  const down = samples.filter(({ time }) => time > 0.4 && time < 2);

  it('goes down while held, breathes there, and comes back up on release', () => {
    expect(down.every(({ action }) => action === 'crouch')).toBe(true);
    expect(Math.max(...down.map(heightOfHead))).toBeLessThan(heightOfHead(samples[0]!) - 0.3);
    expect(Math.max(...down.map(heightOfHead)) - Math.min(...down.map(heightOfHead))).toBeGreaterThan(0.002);
    expect(furthestApart(samples.at(-1)!.joints, perform([], 3).at(-1)!.joints)).toBeLessThan(0.001);
  });

  it('keeps his weight over his feet and his belly off his thighs', () => {
    for (const { joints, pose } of down) {
      const middle = (joints.hips.z + joints.chest.z) / 2;
      expect(middle).toBeGreaterThan(joints.footR.z);
      expect(middle).toBeLessThan(joints.footL.z);
      expect(kneesToBelly(pose)).toBeGreaterThan(0.05);
    }
  });

  it('leaves his feet where they were', () => {
    expect(furthestSlide(samples)).toBeLessThan(PLANTED);
  });

  it('is smooth down and up', () => {
    const { push, twist } = roughness(samples);
    expect(push.value, push.joint).toBeLessThan(50);
    expect(twist.value, twist.joint).toBeLessThan(180);
  });
});

describe('the smoke', () => {
  const samples = perform([press(0, 'smoke')], 5.2);
  const smoking = during(samples, 'smoke');
  const lips = headToCharacter(BETWEEN_HIS_LIPS);
  const drawing = smoking.filter(({ pose }) => pose.stickToLips[0] > 0.999);

  it('takes 4 to 5 s and ends in his guard', () => {
    expect(smoking.at(-1)!.time).toBeGreaterThan(4);
    expect(smoking.at(-1)!.time).toBeLessThan(5);
    expect(furthestApart(samples.at(-1)!.joints, perform([], 5.2).at(-1)!.joints)).toBeLessThan(0.001);
  });

  it('holds the stick between his closed lips for about a second', () => {
    expect(drawing.length / 240).toBeGreaterThan(0.8);
    expect(drawing.length / 240).toBeLessThan(1.3);
    for (const { pose } of drawing) {
      expect(stickEndTo(lips, pose)).toBeLessThan(0.004);
      expect(pose.mouth[0]).toBeGreaterThan(0.95);
    }
  });

  it('breathes out only once the stick is well away, through pursed lips', () => {
    const exhaling = smoking.filter(({ pose }) => pose.mouth[2] > 0.01);
    expect(exhaling.length / 240).toBeGreaterThan(0.6);
    expect(exhaling[0]!.time).toBeGreaterThan(drawing.at(-1)!.time);
    for (const { pose } of exhaling) expect(stickEndTo(lips, pose)).toBeGreaterThan(0.2);
    expect(exhaling[Math.floor(exhaling.length / 2)]!.pose.mouth[1]).toBeGreaterThan(0.9);
  });

  it('is unhurried, with two planted steps out of his guard and back', () => {
    const { speed, push, twist } = roughness(samples);
    expect(speed.value, speed.joint).toBeLessThan(2.6);
    expect(push.value, push.joint).toBeLessThan(50);
    expect(twist.value, twist.joint).toBeLessThan(160);
    expect(furthestSlide(samples)).toBeLessThan(PLANTED);
  });

  it('brings the hand up in one movement and takes it down in one', () => {
    const between = (from: number, to: number) => speedsOf(samples.filter(({ time }) => time > from && time < to), 'handL');
    expect(deepestLull(between(0.8, 1.5))).toBeLessThan(0.05);
    expect(deepestLull(between(2.3, 3))).toBeLessThan(0.05);
  });

  it.each(['light', 'heavy', 'jump'] as const)('is broken off at once by a %s', (move) => {
    const broken = perform([press(0, 'smoke'), press(2, move)], 2.4);
    expect(broken.find(({ time }) => time >= 2)!.action).toBe(move);
    expect(broken.at(-1)!.pose.mouth.every((share) => Math.abs(share) < 1e-6)).toBe(true);
  });

  it('is broken off by a walk or a crouch, but not by letting go of one', () => {
    const actionAt = (inputs: Input[]) => perform(inputs, 1.2).at(-1)!.action;
    expect(actionAt([press(0, 'smoke'), hold(1, { walk: 'forward' })])).toBe('walk-forward');
    expect(actionAt([press(0, 'smoke'), hold(1, { crouch: true })])).toBe('crouch');
    expect(actionAt([hold(0, { walk: 'back' }), press(0.3, 'smoke'), hold(1, {})])).toBe('smoke');
  });
});

it('keeps the IQOS clear of his body in every new move', () => {
  const clearance = (inputs: Input[], seconds: number, withHead = true) =>
    Math.min(...perform(inputs, seconds).map(({ pose }) => deviceClearance(pose, { withHead })));
  expect(clearance([hold(0, { walk: 'forward' })], 1.1)).toBeGreaterThan(SLEEVE_THICKNESS);
  expect(clearance([hold(0, { walk: 'back' })], 1.2)).toBeGreaterThan(SLEEVE_THICKNESS);
  expect(clearance([hold(0, { walk: 'forward' }), press(0, 'jump')], 1)).toBeGreaterThan(SLEEVE_THICKNESS);
  expect(clearance([hold(0, { crouch: true }), hold(1, {})], 1.5)).toBeGreaterThan(SLEEVE_THICKNESS);
  expect(clearance([press(0, 'smoke')], 4.8, false)).toBeGreaterThan(SLEEVE_THICKNESS);
});

describe('what he takes notice of', () => {
  const after = (first: Input[], second: Press) => {
    const animator = new Animator();
    for (const input of first) 'press' in input ? animator.press(input.press) : animator.steer({ walk: null, crouch: false, ...input.hold });
    animator.advance(0.2);
    return { took: animator.press(second), action: animator.action };
  };

  it.each(['light', 'heavy', 'jump', 'smoke'] as const)('starts a %s straight from a walk', (move) => {
    expect(after([hold(0, { walk: 'forward' })], move)).toEqual({ took: true, action: move });
  });

  it.each(['light', 'heavy', 'jump', 'smoke'] as const)('ignores a %s while he is down, in the air or punching', (move) => {
    expect(after([hold(0, { crouch: true })], move)).toEqual({ took: false, action: 'crouch' });
    expect(after([press(0, 'jump')], move)).toEqual({ took: false, action: 'jump' });
    expect(after([press(0, 'light')], move)).toEqual({ took: false, action: 'light' });
  });

  it('goes on with what is held once a punch is over', () => {
    expect(perform([press(0, 'light'), hold(0.1, { crouch: true })], 0.8).at(-1)!.action).toBe('crouch');
    expect(perform([hold(0, { walk: 'forward' }), press(0.2, 'light')], 0.9).at(-1)!.action).toBe('walk-forward');
  });
});

describe('from anything into anything', () => {
  const STARTS: Record<string, { inputs: Input[]; moments: number[] }> = {
    'walking forward': { inputs: [hold(0, { walk: 'forward' })], moments: [0.05, 0.13, 0.22, 0.3, 0.4, 0.5, 0.7] },
    'walking back': { inputs: [hold(0, { walk: 'back' })], moments: [0.05, 0.15, 0.25, 0.35, 0.45, 0.55, 0.8] },
    smoking: { inputs: [press(0, 'smoke')], moments: [0.1, 0.2, 0.33, 0.44, 0.8, 1.2, 1.35, 2, 2.6, 3.2, 4.13, 4.4, 4.6] },
    crouching: { inputs: [hold(0, { crouch: true })], moments: [0.1, 0.3, 0.8] },
    jumping: { inputs: [press(0, 'jump')], moments: [0.1] },
    punching: { inputs: [press(0, 'heavy')], moments: [0.1] },
  };
  const NEXT: Record<string, (at: number) => Input[]> = {
    'a light punch': (at) => [press(at, 'light')],
    'a heavy punch': (at) => [press(at, 'heavy')],
    'a jump': (at) => [press(at, 'jump')],
    'a jump forward': (at) => [hold(at, { walk: 'forward' }), press(at, 'jump')],
    'a jump back': (at) => [hold(at, { walk: 'back' }), press(at, 'jump')],
    'a smoke': (at) => [press(at, 'smoke')],
    'a crouch': (at) => [hold(at, { crouch: true })],
    'a walk forward': (at) => [hold(at, { walk: 'forward' })],
    'a walk back': (at) => [hold(at, { walk: 'back' })],
    'his guard': (at) => [hold(at, {})],
  };

  describe.each(Object.entries(STARTS))('%s', (_, { inputs, moments }) => {
    it.each(Object.entries(NEXT))('passes into %s without a jump, a jolt or a sliding foot', (next, then) => {
      for (const moment of moments) {
        const samples = perform([...inputs, ...then(moment)], moment + 1.3);
        const { speed, push, turn, twist } = roughness(samples);
        // The heavy punch alone throws the fist at 14 m/s; nothing on the way into it may be wilder than that.
        expect(speed.value, `${speed.joint} at ${speed.time}`).toBeLessThan(15);
        expect(push.value, `${push.joint} at ${push.time}`).toBeLessThan(320);
        expect(turn.value, `${turn.joint} at ${turn.time}`).toBeLessThan(40);
        expect(twist.value, `${twist.joint} at ${twist.time}`).toBeLessThan(1100);
        expect(Math.min(...samples.map(({ pose }) => Math.min(pose.footL[1], pose.footR[1])))).toBeGreaterThan(-0.001);
        // The heavy punch drags its back foot on purpose.
        if (next !== 'a heavy punch' && samples[0]!.action !== 'heavy') expect(furthestSlide(samples)).toBeLessThan(PLANTED);
      }
    });
  });
});
