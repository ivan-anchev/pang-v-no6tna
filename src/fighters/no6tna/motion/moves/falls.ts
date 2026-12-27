import type { Vec3 } from '../../../../geometry/sdf';
import { add } from '../../../../geometry/vec';
import { dropping, flungLegs, type FlungLeg } from '../../../../character/motion/fall';
import { HIT_HIGH, ON_HIS_FEET, slidingOn, withHandOnChest, type Down, type Reel, type Reeling } from '../../../../character/motion/reel';
import { courseThrough, createRecoil, type Key } from '../../../../character/motion/track';
import type { PartialPose, Pose } from '../../../../character/rig/pose';
import { GUARD } from '../guard';

/*
 * He is light: a blow turns him over in the air, his feet go higher than his head and he comes down on his shoulders. His weight has all
 * of his back and his seat flat on the floor right after them, his head nods and his heels drop. He lies no longer than he has to: he draws his knees up, rocks back on his shoulders and rolls forward over his back and his seat onto his feet, with a
 * push of his free hand. Nothing lifts him: some of him is on the floor all the way.
 */

/** How far behind the place where he will stand again his hips lie, in metres. */
const LIES_BEHIND = 0.52;
/** How high off the floor his hips are flat on his back, drawn up over his shoulders, and on their way forward again over the small of his back and over his seat, in metres. */
const HIPS = { lying: 0.1, rocking: 0.15, unrolling: 0.122, seated: 0.138 };
/** How far a blow from the side turns him on his way down, in radians. */
const TURNS = 0.45;
/** How long he takes from the floor to his guard, in seconds, and how long before that he is steady on his feet. */
export const RISES_AFTER = 0.97;
const STEADIES = 0.1;
/** How long he lies flat before he starts to get up, in seconds. */
export const LIES_FOR = 0.24;
/** How long his shoulders are on the floor before the rest of his back is, out of the air, in seconds. */
export const SHOULDERS_FIRST = 0.04;
/** When he sits with his knees drawn up, and when he is in a squat with his weight on his feet, in seconds from when his back came down. */
export const GETS_UP = { sits: 0.5, squats: 0.72 };
/** For how long he is down if his back hits the floor by then. */
export const downFrom = (floor: number): Down => ({ liesFrom: floor, downUntil: floor + RISES_AFTER - STEADIES });

/** His free arm straight down to the floor beside him, his weight on the palm. */
const PROPPED: PartialPose = { upperArmR: [0.78, -1.33, 1.34], forearmR: [1.25, 0.78, 0], handR: [1.2, 0, 0], openR: [0.9, 0, 1] };

/** Where his shoulders hang once he has let go of his guard. */
export const HANGING = { shoulderL: [0.04, 0.16, 0], shoulderR: [-0.04, -0.08, 0] } satisfies PartialPose;

/** Where his hips lie, `travel` metres in all from where he was hit, turned to a side by a blow that came from one. */
export const lyingAt = (travel: number, turned: number, height: number, share = 1): Vec3 => [-turned * 0.26 * share, height, (travel - LIES_BEHIND) * share];

/** From when his back is flat on the floor, at `down`, until he is in his guard again. */
export function liesAndRollsUp(down: number, travel: number, turned: number): Key[] {
  const { hips: [, standing, ahead], footL: [lx, ly, lz], footR: [rx, ry, rz], footTurnL, footTurnR } = GUARD;
  const flat = { hips: lyingAt(travel, turned, HIPS.lying), hipsTurn: [-1.5, turned, 0], torsoTurn: [-0.033, 0, 0] } satisfies PartialPose;
  const rocks = { hips: add(lyingAt(travel, turned, HIPS.rocking), [0, 0, -0.07]), hipsTurn: [-1.76, turned, 0] } satisfies PartialPose;
  const unrolls = { hips: add(lyingAt(travel, turned, HIPS.unrolling), [0, 0, 0.01]), hipsTurn: [-1.42, turned * 0.8 - 0.1, 0.02] } satisfies PartialPose;
  const rolls = { hips: add(lyingAt(travel, turned, HIPS.seated), [0, 0, 0.09]), hipsTurn: [-0.7, turned * 0.6 - 0.25, 0.05] } satisfies PartialPose;
  return [
    { time: down, pose: { ...flat, ...HANGING, ...flungLegs(flat, { L: [0.85, 0.5, 0.1], R: [0.6, 0.65, 0.1] }), neckTurn: [0.3, 0, 0], headTurn: [0.22, 0, 0], upperArmR: [0.05, -0.35, 0.2], forearmR: [0.25, 0.4, 0], openR: [1, 0, 0], kick: [1, 1, 1], face: [1.4, 1, 0], mouth: [0, 1, 0.3] } },
    // His head goes after them and nods once, and his legs come down last, on their heels.
    { time: down + 0.07, pose: { neckTurn: [-0.15, 0, 0], headTurn: [-0.2, 0.06, 0], upperArmR: [0.04, -0.4, 0] } },
    { time: down + 0.12, pose: { neckTurn: [-0.05, 0, 0], headTurn: [-0.12, 0.1, 0] } },
    { time: down + 0.19, pose: { ...flat, ...flungLegs(flat, { L: [0.42, 0.8, 0.14], R: [0.3, 0.62, 0.14] }), neckTurn: [-0.15, 0, 0], headTurn: [-0.19, 0.13, 0] } },
    { time: down + LIES_FOR, pose: { ...flat, ...HANGING, ...flungLegs(flat, { L: [0.62, 1.2, 0.14], R: [0.5, 1, 0.14] }), neckTurn: [-0.13, 0, 0], headTurn: [-0.18, 0.15, 0], upperArmR: [0.02, -0.45, 0], forearmR: [0.25, 0.4, 0], face: [0.7, 0.6, 0], mouth: [0, 0.4, 0] } },
    // Knees to his chest, back over his shoulders.
    { time: down + 0.36, pose: { ...rocks, ...flungLegs(rocks, { L: [1.7, 1.5, 0.12], R: [1.6, 1.5, 0.12] }), torsoTurn: [0.5, 0, 0], neckTurn: [0.4, 0, 0], headTurn: [0.3, 0, 0], upperArmR: [0.3, -0.7, 0.2], forearmR: [0.6, 0.3, 0], face: [1.1, 0.3, 0], kick: [1, 1, 1] } },
    { time: down + 0.43, pose: { ...unrolls, ...flungLegs(unrolls, { L: [1.85, 1.75, 0.11], R: [1.75, 1.9, 0.11] }) } },
    { time: down + GETS_UP.sits, pose: { ...rolls, ...flungLegs(rolls, { L: [1.9, 1.85, 0.1], R: [1.85, 2.1, 0.1] }), torsoTurn: [0.7, -0.1, 0.12], neckTurn: [0.1, 0.2, 0], headTurn: [0, 0.15, 0], shoulderR: [0.1, 0.05, 0], ...PROPPED, mouth: [0, 0.2, 0] } },
    // Onto his feet, off the hand he has put down beside him, and the roll carries him on up.
    // His soles come down from above it, or they would slide the last centimetre.
    { time: down + 0.599, pose: { footL: [lx, ly + 0.0004, lz + travel], footR: [rx, ry + 0.0004, rz + travel] } },
    { time: down + 0.6, pose: { footL: [lx, ly, lz + travel], footR: [rx, ry, rz + travel], footTurnL: [0.15, footTurnL[1], 0.1], footTurnR: [0.5, footTurnR[1], -0.1], kick: [0, 0, 0.9] } },
    { time: down + 0.65, pose: { hips: [-turned * 0.1 - 0.04, 0.31 + Math.abs(turned) * 0.24, travel - 0.28], hipsTurn: [-0.05, turned * 0.35 - 0.4, 0.16], torsoTurn: [0.62, -0.2, 0.2], neckTurn: [-0.05, 0.35, -0.05], headTurn: [-0.25, 0.2, -0.04], shoulderR: [0.1, 0.05, 0], ...PROPPED, upperArmR: [0.45, -1.33, 1.4], forearmR: [1.2, 0.78, 0], face: [0.8, 0.1, 0] } },
    { time: down + 0.75, pose: { hips: [-0.03, 0.5, travel - 0.12], hipsTurn: [0.25, -0.48, 0.1], torsoTurn: [0.62, -0.22, 0.12], headTurn: [-0.38, 0.22, -0.02], shoulderR: [-0.04, 0.08, 0], upperArmR: [0.9, -0.6, 1], forearmR: [0.5, 0.7, 0], handR: [0.4, 0, 0], openR: [0.6, 0, 0], kick: [0, 0, 0.4] } },
    { time: down + 0.86, pose: { hips: [0, 0.78, travel + ahead + 0.03], hipsTurn: [0.18, -0.5, 0.02], torsoTurn: [0.4, -0.2, 0], headTurn: [-0.3, 0.24, 0], footTurnL, footTurnR, openR: [0, 0, 0], handR: GUARD.handR, kick: [0, 0, 0.1] } },
    { time: down + RISES_AFTER - 0.02, pose: { hips: [0, standing - 0.03, travel + ahead + 0.01], kick: [0, 0, 0] } },
  ];
}

/** The hand with the joint is flung up, and comes to his chest, where it stays until he stands, but for a moment higher up: his knee swings out below it. */
export const handAsHeFalls = (down: number, rammed: Vec3 | null = null) => courseThrough([[0, [0, 0, 0]], ...(rammed ? [[FOLDS, rammed], [3 * FOLDS, rammed]] as const : [[0.1, [0.12, 0.06, 0.04]]] as const), [down + 0.05, [0.04, 0, 0.02]], [down + 0.36, [0.025, -0.01, 0.025]], [down + 0.6, [0.12, 0.08, 0.04]], [down + RISES_AFTER, [0, 0, 0]]]);

/** When he sits down in a fall off his feet, and when his back is on the floor after that, in seconds. */
export const OFF_HIS_FEET = { seat: 0.34, down: 0.47 };
/** His free arm straight back and down behind him, looking for the floor, and with the palm on it as he sits down. */
const REACHING_BACK = { upperArmR: [-0.45, -0.75, 0.05], forearmR: [0.25, 0.3, 0], handR: [0.7, 0, 0], openR: [0.9, 0, 1] } satisfies PartialPose;
const ON_HIS_PALM = { ...REACHING_BACK, upperArmR: [-0.62, -0.88, 0.05], forearmR: [0.62, 0.3, 0], handR: [1, 0, 0] } satisfies PartialPose;

/**
 * He goes down backwards over his back foot: his hips drop first, his free hand feels for the floor behind him, he sits down, and his back
 * follows. That foot stays where it was, or steps back by `steps` of the way and doesn't hold him there either. `front` is what the leg that
 * is no longer under him does as he tips, as he drops and as he sits.
 */
function overHisBackFoot(travel: number, way: Vec3, steps: number, front: readonly [FlungLeg, FlungLeg, FlungLeg], struck: PartialPose): Reeling {
  const turned = way[0] * TURNS;
  const { seat, down } = OFF_HIS_FEET;
  const { hips: [x, y, z], footR: [rx, , rz], footTurnR: [, heading] } = GUARD;
  const ends = lyingAt(travel, turned, 0)[2];
  const at = (share: number, height: number): Vec3 => [x - turned * 0.26 * share, height, z + (ends - z) * share];
  const tips = { hips: at(0.12, y - 0.045), hipsTurn: [-0.2, -0.42 + turned * 0.3, 0.05] } satisfies PartialPose;
  const drops = { hips: at(0.42, 0.67), hipsTurn: [-0.45, -0.3 + turned * 0.6, 0.06] } satisfies PartialPose;
  const sits = { hips: at(0.86, 0.19), hipsTurn: [-0.78, turned - 0.12, 0.03] } satisfies PartialPose;
  const rollsBack = { hips: at(0.95, 0.134), hipsTurn: [-1.34, turned - 0.06, 0.02] } satisfies PartialPose;
  const legOf = (trunk: Pick<Pose, 'hips' | 'hipsTurn'>, L: FlungLeg) => { const { footL, footTurnL } = flungLegs(trunk, { L, R: L }); return { footL, footTurnL }; };
  const planted = (peels: number, off: number, share = 1) => ({ footR: [rx, off, rz + travel * steps * share], footTurnR: [peels, heading, -0.1] }) satisfies PartialPose;
  return withHandOnChest(GUARD, createRecoil(GUARD, down + RISES_AFTER, [
    { time: 0.05, pose: struck },
    { time: 0.09, pose: { ...tips, ...legOf(tips, front[0]), ...planted(0.1 + steps, 0.14 * steps, 0.45), kick: [0.8, 0, 0.1], openR: [1, 0, 0], upperArmR: [0.8, -0.6, 0.5], forearmR: [1.1, 0.5, 0] } },
    { time: 0.2, pose: { ...drops, ...legOf(drops, front[1]), ...planted(0, 0), ...REACHING_BACK, torsoTurn: [0.3, -0.25, 0.1], neckTurn: [0.3, 0.1, 0], headTurn: [0.15, 0.1, 0], kick: [1, 0, 0.3], face: [1.3, 0.6, 0] } },
    { time: seat, pose: { ...sits, ...legOf(sits, front[2]), ...planted(-0.25, 0.02), ...HANGING, ...ON_HIS_PALM, torsoTurn: [0.3, -0.15, 0.06], neckTurn: [0.35, 0, 0], headTurn: [0.25, 0, 0], kick: [1, 0.5, 0.3] } },
    { time: seat + 0.6 * (down - seat), pose: { ...rollsBack, upperArmR: [-0.35, -0.3, 0.1], forearmR: [0.5, 0.35, 0], handR: [0.3, 0, 0] } },
    ...liesAndRollsUp(down, travel, turned),
  ], travel), handAsHeFalls(down), downFrom(down));
}

/** His front leg is taken away from under him. */
const sweep: Reel = {
  push: 0.35,
  create: (travel, way) => overHisBackFoot(travel, way, 0, [[0.75, 0.25, 0.1 + way[0] * 0.35], [1.25, 0.2, 0.12], [1.35, 0.3, 0.12]], { face: [1.2, 0.2, 0], mouth: [0, 0.6, 0], headTurn: [0.25, 0.2, 0] }),
};

/** What lifts him off his feet: how fast it sends him up, in metres a second, and how much of his way he slides once he is down. */
const RUN_OVER = { up: 1.7, slides: 0.2 };
/** Folded round the shoulder that is in his belly: it has driven his hips back and up from under him, and his head, his arms and his feet are left behind. The pause at the hit shows him like that. */
const RAMMED_TRUNK = { hips: [0, GUARD.hips[1] + 0.2, GUARD.hips[2] + 0.04], hipsTurn: [0.6, -0.25, 0], torsoTurn: [0.98, -0.05, 0] } satisfies PartialPose;
const RAMMED = {
  ...RAMMED_TRUNK, ...flungLegs(RAMMED_TRUNK, { L: [1.2, 0.8, 0.3], R: [1.15, 1.1, 0.14] }, { L: 0.5, R: 0.7 }), kick: [1, 1, 0.6],
  neckTurn: [0.18, 0.05, 0], headTurn: [-0.1, 0.05, 0], face: [1.6, 1, 0], mouth: [0, 1, 0.4], shoulderR: [0.1, 0.1, 0], upperArmR: [1.9, 0.1, 0.25], forearmR: [0.35, 0.3, 0], openR: [1, 0, 0],
} satisfies PartialPose;
/** How long that takes, in seconds. */
const FOLDS = 0.05;
/** On his way from there, his legs coming up past him. */
const STILL_FOLDED = { torsoTurn: [0.6, 0, 0], neckTurn: [0.35, 0.05, 0], headTurn: [0.3, 0.05, 0], upperArmR: [1.5, 0.1, 0.25], forearmR: [0.45, 0.3, 0] } satisfies PartialPose;
/** The hand with the joint goes the same way as the free one. */
export const RAMMED_HAND: Vec3 = [0.1, 0.16, 0.2];

/** From a blow until his back is flat on the floor, at `down`: it turns him right over, his head goes back and his feet come up past it. One that finds him in the air does that to him, or one that lifts him off his feet and `carried` with him. */
export function turnedOver(travel: number, way: Vec3, rise: number, carried = false): { found: Pose; keys: Key[]; down: number; turned: number; heldAt: number | null } {
  const turned = way[0] * TURNS;
  const isRammed = carried && rise <= ON_HIS_FEET;
  const drop = dropping({ standing: GUARD.hips[1], rise, to: HIPS.lying, up: carried ? RUN_OVER.up : 0.7 + 2 * way[1] });
  const down = drop.lands;
  const along = (share: number, pitch: number) => ({
    hips: lyingAt(travel, turned, drop.heightAt(share * down), share), hipsTurn: [pitch, GUARD.hipsTurn[1] * (1 - share) ** 2 + turned * share, 0],
  } satisfies PartialPose);
  const speedAt = (share: number) => ({ hips: [0, drop.speedAt(share * down), (travel - LIES_BEHIND) / down] } satisfies PartialPose);
  const lands = 1 - SHOULDERS_FIRST / down;
  const [found, hit, over, shoulders] = [along(0, 0), along(0.25, -0.5), along(0.62, -1.12), along(lands, -1.7)];
  const aloft = { ...GUARD, ...found, ...flungLegs(found, { L: [0.9, 1.4, 0.08], R: [0.4, 1.4, 0.08] }), kick: [1, 1, 0.3] } satisfies Pose;
  return { down, turned, heldAt: isRammed ? FOLDS : null, found: isRammed ? GUARD : aloft, keys: [
    { time: FOLDS, pose: { neckTurn: [0.1 + 0.4 * way[2], 0.25 + 0.25 * way[0], 0], headTurn: [0.5 * way[2], 0.28 + 0.35 * way[0], 0], face: [1.3, 1, 0], mouth: [0, 0.8, 0], ...(isRammed && RAMMED) } },
    { time: 0.25 * down, speed: speedAt(0.25), pose: { ...hit, ...flungLegs(hit, { L: [0.9, 1, 0.08], R: [0.3, 1.2, 0.08] }), torsoTurn: [-0.23, 0, 0], kick: [1, 1, 0.9], openR: [1, 0, 0], ...(isRammed && STILL_FOLDED) } },
    { time: 0.38 * down, pose: isRammed ? STILL_FOLDED : { upperArmR: [0.65, 0.2, 0.3], forearmR: [0.8, 0.5, 0] } },
    { time: 0.62 * down, speed: speedAt(0.62), pose: { ...over, ...flungLegs(over, { L: [1.1, 0.55, 0.14], R: [0.65, 0.95, 0.14] }), torsoTurn: [0.22, 0, 0], neckTurn: [0.3, 0, 0], headTurn: [0.2, 0, 0], kick: [1, 1, 1], upperArmR: [0.1, 0.05, 0.2], forearmR: [0.4, 0.4, 0] } },
    { time: lands * down, speed: speedAt(lands), pose: { ...shoulders, ...flungLegs(shoulders, { L: [0.8, 0.5, 0.1], R: [0.5, 0.6, 0.1] }), torsoTurn: [0.1, 0, 0], neckTurn: [0.35, 0, 0], headTurn: [0.25, 0, 0] } },
  ] };
}

/** Knocked down by a blow higher up: his head goes first, and his front foot skids away on its heel. */
const knockedDown = (travel: number, way: Vec3) =>
  overHisBackFoot(travel, way, 0.5, [[0.45, 0.35, 0.08], [0.95, 0.35, 0.1], [1.2, 0.45, 0.12]], { neckTurn: [0.1 + 0.4 * way[2], 0.25 + 0.25 * way[0], 0], headTurn: [0.5 * way[2], 0.28 + 0.35 * way[0], 0], torsoTurn: [0.05, -0.18, -0.06], face: [1.3, 1, 0], mouth: [0, 0.8, 0] });

/** The part of the way he goes through the air, and what is left of it for his back. */
export const partedOver = (travel: number, carried: boolean): [flown: number, slid: number] => (carried ? [travel * (1 - RUN_OVER.slides), travel * RUN_OVER.slides] : [travel, 0]);

/** In the air a blow turns him over, and so does one that lifts him off his feet. On them he goes down where they are. */
const aloft: Reel = {
  push: 0.8,
  create: (travel, way, rise, { carried } = HIT_HIGH) => {
    if (rise <= ON_HIS_FEET && !carried) return knockedDown(travel, way);
    const [flown, slid] = partedOver(travel, carried);
    const { found, keys, down, turned, heldAt } = turnedOver(flown, way, rise, carried);
    const falls = withHandOnChest(GUARD, createRecoil(GUARD, down + RISES_AFTER, [...keys, ...liesAndRollsUp(down, flown, turned)], flown, {}, found), handAsHeFalls(down, heldAt === null ? null : RAMMED_HAND), downFrom(down));
    return { ...slidingOn(falls, down, slid), heldAt };
  },
};

export const FALLS = { sweep, aloft };
