import { footsteps, type Step } from '../../character/motion/courses';
import { handTowards, backOnChest } from '../../character/motion/on-chest';
import { courseThrough } from '../../character/motion/track';
import { armsAcross } from '../../character/rig/loose-arms';
import type { Pose } from '../../character/rig/pose';
import { lerp, type Vec3 } from '../../geometry/sdf';
import { blend } from '../../geometry/vec';
import { GUARD } from '../no6tna/motion/guard';
import { DRAWING } from '../no6tna/motion/moves/hit';
import { curve, gone } from './course';

/*
 * What becomes of No6tna once he has let go. Nothing stops him: the swing takes him round once more, slower with every step, and flings
 * his arms out. By then he hangs too far back, so he steps back under himself, and too far forward, so he steps there. That one
 * holds. His arms drop by their own weight, his head is a beat behind all of it, and he brings the joint up as he straightens.
 *
 * Times are in seconds from when he let go, and turns in radians from facing the other man, one round behind when he does.
 */

type Foot = 'footL' | 'footR';
/** One step: from when until when, where the ball of that foot comes down, and which way it then points. */
interface Tread { foot: Foot; from: number; to: number; at: readonly [x: number, z: number]; points: number; lift: number }


/** How far round his hips are, and how fast they still go as he lets go. */
const turning = (letsGo: number, speed: number) => curve([-0.05, letsGo - 0.05 * speed], [0, letsGo], [0.06, letsGo + 1.3], [0.16, -4.25], [0.28, -2.4], [0.42, -1.0], [0.58, -0.12], [0.76, 0.12], [1.0, -0.2], [1.24, GUARD.hipsTurn[1]]);

const TREADS: readonly Tread[] = [
  { foot: 'footR', from: 0.07, to: 0.17, at: [0.02, 0.12], points: -3.5, lift: 0.07 },
  { foot: 'footL', from: 0.18, to: 0.29, at: [-0.04, -0.3], points: -1.9, lift: 0.08 },
  // He is over his heels: a long one back,
  { foot: 'footR', from: 0.3, to: 0.43, at: [-0.17, -0.48], points: -0.9, lift: 0.08 },
  // the other comes round after it, and all of him over it,
  { foot: 'footL', from: 0.45, to: 0.61, at: [0.16, 0.22], points: 0, lift: 0.1 },
  // and that is enough. He gathers his feet under him.
  { foot: 'footR', from: 0.71, to: 0.9, at: [GUARD.footR[0], GUARD.footR[2]], points: GUARD.footTurnR[1], lift: 0.05 },
  { foot: 'footL', from: 1.04, to: 1.18, at: [GUARD.footL[0], GUARD.footL[2]], points: GUARD.footTurnL[1], lift: 0.035 },
];

const hips = courseThrough([[0, [0.1, 0.87, -0.05]], [0.12, [0.04, 0.88, -0.08]], [0.28, [-0.02, 0.87, -0.24]], [0.43, [-0.04, 0.84, -0.36]], [0.58, [0.03, 0.85, -0.14]], [0.72, [0.07, 0.84, 0.06]], [0.88, [0.03, 0.85, 0.09]], [1.04, [-0.04, 0.92, 0.01]], [1.2, [-0.02, 0.955, -0.05]], [1.36, GUARD.hips]]);
/** How far all of him leans to his left and forwards as the other man sees it, wherever he faces, in radians, from where his feet are. */
const leans = courseThrough([[0, [0.3, 0, -0.1]], [0.12, [0.1, 0, -0.22]], [0.28, [-0.04, 0, -0.3]], [0.42, [-0.1, 0, -0.34]], [0.56, [0.02, 0, -0.1]], [0.72, [0.14, 0, 0.36]], [0.86, [0.08, 0, 0.26]], [1.02, [-0.07, 0, 0.02]], [1.22, [0, 0, 0]]]);
const torso = courseThrough([[0, [0, 0, 0]], [0.14, [0.1, -0.2, 0]], [0.3, [0.14, -0.15, 0]], [0.46, [-0.02, 0.3, 0.05]], [0.62, [0.2, 0.3, 0.02]], [0.76, [0.34, 0.05, -0.06]], [0.92, [0.26, -0.12, 0.05]], [1.06, [0.13, -0.04, 0.07]], [1.2, [0.05, -0.1, 0]], [1.36, GUARD.torsoTurn]]);
/** His head hangs behind whatever his chest does. */
const neck = courseThrough([[0, [0.2, 0, 0]], [0.14, [0.1, -0.3, 0]], [0.32, [0.15, -0.3, 0.08]], [0.5, [-0.12, 0.05, 0.12]], [0.66, [-0.2, 0.2, 0.05]], [0.82, [0.32, 0.12, -0.14]], [0.98, [0.12, 0.1, 0.12]], [1.12, [0.06, 0.2, 0.06]], [1.22, [-0.06, 0.3, 0]], [1.36, GUARD.neckTurn]]);
const head = courseThrough([[0, [0.16, 0, 0]], [0.16, [0.05, -0.3, 0]], [0.34, [0.05, -0.25, 0.1]], [0.54, [-0.18, 0.05, 0.12]], [0.7, [-0.2, 0.15, 0]], [0.86, [0.28, 0.08, -0.16]], [1.02, [0.04, 0.1, 0.1]], [1.14, [-0.06, 0.16, 0.04]], [1.24, [-0.2, 0.24, 0]], [1.36, GUARD.headTurn]]);

/** How each arm hangs, as the joints of his right: [forwards from straight out, up, how far the elbow is bent]. They are flung out as he goes round, and go on without him as he stops. */
const right = courseThrough([[0, [1.4, -0.4, 0.25]], [0.13, [0.7, -0.2, 0.4]], [0.28, [0.35, -0.22, 0.45]], [0.44, [0.55, -0.5, 0.75]], [0.6, [0.85, -0.72, 0.75]], [0.76, [0.6, -0.9, 0.55]], [0.92, [0.7, -1.12, 0.45]], [1.06, [1.15, -1.0, 0.9]], [1.34, [GUARD.upperArmR[0], GUARD.upperArmR[1], GUARD.forearmR[0]]]]);
const left = courseThrough([[0, [1.4, -0.4, 0.25]], [0.13, [0.5, -0.2, 0.4]], [0.28, [0.1, -0.24, 0.45]], [0.46, [-0.3, -0.7, 0.6]], [0.62, [0.1, -0.88, 0.6]], [0.8, [0.6, -0.95, 0.5]], [0.95, [0.9, -0.95, 0.9]], [1.1, [1.2, -0.9, 1.5]]]);
/** How limp both hang from the elbow and from the wrist as they swing past him, from 0 to 1. */
const limp = curve([0.16, 0], [0.42, 1], [0.7, 1], [0.95, 0]);
/** How far his free arm is on its way from hanging loose to his guard, and the other from that to his lips, and from there to his guard. */
const guards = (time: number) => gone(time, 0.98, 1.34);
const smokes = (time: number) => gone(time, 0.84, 1.08);
const smoked = (time: number) => gone(time, 1.16, 1.36);

/** All of him that turns with the swing, from `letsGo` on at so many radians a second, until he stands in his guard `back` metres behind. What he does with his face and his smoke is in `rest`. */
export function spunOut(letsGo: number, speed: number, first: Record<Foot, { at: Vec3; points: number }>, back: number): (time: number, rest: Pose) => Pose {
  const yaw = turning(letsGo, speed);
  const [footL, footR] = (['footL', 'footR'] as const).map((foot) => treading(foot, first[foot], back)) as [Treading, Treading];
  return (time, rest) => {
    const turned = yaw(time);
    const behind = back * gone(time, 0.7, 1.2);
    const [x, y, z] = hips(time);
    const [toLeft, , ahead] = leans(time);
    const [sin, cos] = [Math.sin(turned), Math.cos(turned)];
    const upright = gone(time, 0.9, 1.3);
    const trunk: Pose = {
      ...rest, hips: [x, y, z - behind], hipsTurn: [toLeft * sin + ahead * cos + GUARD.hipsTurn[0] * upright, turned, ahead * sin - toLeft * cos],
      torsoTurn: torso(time), neckTurn: neck(time), headTurn: head(time), knees: [0, 0, 0],
      ...footL(time), ...footR(time),
    };
    return armed(trunk, time);
  };
}

/** A forearm that hangs goes down from an arm that is up, and stays in front of one that is down already. */
const jointsOf = ([sweep, lift, bend]: Vec3, hangs: number, guard: number) => ({
  shoulderR: blend([0, 0, 0], GUARD.shoulderR, guard), upperArmR: [sweep, lift, lerp(0.15 - 0.7 * hangs * Math.cos(1.6 * lift), GUARD.upperArmR[2], guard)] as Vec3, forearmR: [bend, lerp(0.2, GUARD.forearmR[1], guard), 0] as Vec3, handR: blend([0.1 - 0.4 * hangs, 0, 0], GUARD.handR, guard),
});

function armed(trunk: Pose, time: number): Pose {
  const { shoulderL, wristL, elbowL, knucklesL, backL } = armsAcross({ ...trunk, ...jointsOf(left(time), limp(time), 0) }, 1);
  const loose = backOnChest({ ...trunk, ...jointsOf(right(time), limp(time), guards(time)), shoulderL, wristL, elbowL, knucklesL, backL });
  const [up, down] = [smokes(time), smoked(time)];
  const smoking = up === 0 ? loose : { ...handTowards(loose, DRAWING, up), shoulderL: blend(loose.shoulderL, DRAWING.shoulderL, up) };
  return down === 0 ? smoking : { ...handTowards(smoking, GUARD, down), shoulderL: blend(smoking.shoulderL, GUARD.shoulderL, down) };
}

type Treading = (time: number) => Partial<Pose>;

/** Where one of his feet is, and which way it points: it turns while it is off the floor. */
function treading(foot: Foot, first: { at: Vec3; points: number }, back: number): Treading {
  const treads = TREADS.filter((tread) => tread.foot === foot);
  const steps = treads.map(({ from, to, at: [x, z], lift }, i): Step => ({ from, to, lift, at: [x, 0, z - (i === treads.length - 1 ? back : 0)] }));
  const at = footsteps(first.at, steps);
  const [turn, [lift, , drift]] = foot === 'footL' ? ['footTurnL', GUARD.footTurnL] as const : ['footTurnR', GUARD.footTurnR] as const;
  return (time) => {
    const points = treads.reduce((was, { from, to, points: next }) => lerp(was, next, gone(time, from, to)), first.points);
    const place = at(time);
    return { [foot]: place, [turn]: [lift * gone(time, 1, 1.3) + 3 * place[1], points, drift * gone(time, 1, 1.3)] };
  };
}

