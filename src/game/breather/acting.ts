import { clamp, lerp, smoothstep, type Vec3 } from '../../geometry/sdf';
import type { Acting, Actor } from '../../character';
import { bearingOf, onTheWay, posed, type Bearing } from '../../character/motion/bearing';
import { COMES_BACK, GOES } from '../../character/motion/breather';
import type { Performance } from '../../character/motion/performance';
import { printOf, standingAt, strolling, treadingOver, turnBetween, walkingOver, type Build, type Ground, type Prints, type Spot } from '../../character/motion/stroll';
import type { Arm } from '../../character/rig/loose-arms';
import { addPose, combinePoses, mapPose, type Pose } from '../../character/rig/pose';
import { switchFeet } from '../../character/rig/switched';
import type { AtThePillar } from '../../match/happenings';
import { BREATHER } from '../../match/rules';
import { lieOfTheWay } from '../../stage/kostnitsa/pillar';

/** What a man does, by how many seconds into it all it is. */
export type Act = (time: number) => Acting;

/** How long a man takes to be out of how he stood in the fight, and to be back in it, in seconds. */
const LETS_GO = { out: 0.35, back: 0.4 };
/** What there is of the fight in how he stands, from 0 to 1. */
const fights = (time: number): number => 1 - smoothstep(0, LETS_GO.out, time) + smoothstep(BREATHER.lasts - LETS_GO.back, BREATHER.lasts, time);

/** The other man looks after him, passes the time, and watches him come back. */
export function waits(actor: Actor): Act {
  const { at, moves } = actor;
  const shown = outOfTheFight(actor);
  return (time) => ({ pose: shown(posed(moves.waits(time)), time), easily: 1 - fights(time), at });
}

/** When what he does there can be heard, in seconds. */
export const HEARD: Record<AtThePillar, number> = { begins: 5.65, sighs: 6.1, ends: 7.0, zips: 7.5 };
/** How he starts and ends either way, in seconds. */
const TURNS = {
  leaves: { takes: 1, waits: 0.12, getsGoing: 0.6 }, stops: { takes: 0.8, waits: 0.1, getsGoing: 0.8 },
  turnsBack: { takes: 1.15, waits: 0.35, getsGoing: 0.7 }, isBack: { takes: 0.9, waits: 0.05, getsGoing: 0.8 },
};
/** How long he takes to go from how he stands to how he runs, and back, in seconds. */
const GETS_GOING = 0.6;
/** For how long he still looks at the other man and has his hand up to him, on his way already, in seconds. */
const ASKS = { looks: { from: 0.7, until: 1.05 }, handUp: { from: 0.95, until: 1.45 } };

/** Asks the other man for a moment, goes over to `there`, comes back, nods, and has his guard up again. */
export function goesAndComesBack(actor: Actor, there: Spot): Act {
  const { at, build, moves } = actor;
  const [here, standsThere] = [standing(actor), standingAt(there, moves.stands, build, lieOfTheWay)];
  // The pillar is on the left of his poses, whichever way he faces, so that is the foot to turn with.
  const goes = goingOver(actor, { from: at, to: there, stood: here, stands: standsThere, during: GOES, leaves: TURNS.leaves, arrives: TURNS.stops, leads: 'L' });
  const comes = goingOver(actor, { from: there, to: at, stood: standsThere, stands: here, during: COMES_BACK, leaves: TURNS.turnsBack, arrives: TURNS.isBack, leads: 'R' });
  const goingAt = (time: number) => (time < COMES_BACK.from ? goes : comes)(time);
  const shown = outOfTheFight(actor);
  const stood = sameAtThePillar(actor);
  return (time) => {
    const { ground, walked, share } = goingAt(time);
    const looksAtHim = 1 - smoothstep(ASKS.looks.from, ASKS.looks.until, time);
    const asks = 1 - smoothstep(ASKS.handUp.from, ASKS.handUp.until, time);
    const turned = turnBetween(at.heading, ground.heading);
    const stands = stood(time);
    const asking: Bearing = { ...stands, arms: { ...stands.arms, R: towardsHim(stands.arms.R, asks * outwards(turned, build)) } };
    const held = onTheWay(asking, walked, share, { L: share, R: share * (1 - asks) });
    const ahead = (by: number) => build.side * turnBetween(ground.heading, goingAt(time + by).ground.heading);
    const pose = shown(posed({ ...held, pose: turningAhead(held.pose, { head: lerp(ahead(LEADS.head), -build.side * turned, looksAtHim), chest: ahead(LEADS.chest), hips: ahead(LEADS.hips) }) }), time);
    return { at: ground, easily: 1 - fights(time), pose: onHisFeet(pose, walked.pose, stands.pose, 1 - share) };
  };
}

/** How he stands when he doesn't walk. With his feet switched he is the other way round and his arms aren't, so at the pillar he is turned back: he leans over the arm he leans on. He runs whenever that changes. */
function sameAtThePillar({ build, guard, moves }: Actor): Performance {
  if (!build.switched) return moves.goes;
  const [arrives, leaves] = [(GOES.from + GOES.until) / 2, (COMES_BACK.from + COMES_BACK.until) / 2];
  return (time) => {
    const stands = moves.goes(time);
    return time > arrives && time < leaves ? { ...stands, pose: switchFeet(stands.pose, guard, 1) } : stands;
  };
}

/** Where his feet are is up to his steps alone, but for the heels he has up while he `stands`, as far as he does. */
function onHisFeet(pose: Pose, { footL, footR, footTurnL, footTurnR }: Pose, standing: Pose, stands: number): Pose {
  const onHisToes = ([heel, turn]: Vec3, still: Vec3): Vec3 => [heel + stands * still[0], turn, stands * still[2]];
  return { ...pose, footL, footR, footTurnL: onHisToes(footTurnL, standing.footTurnL), footTurnR: onHisToes(footTurnR, standing.footTurnR) };
}

/** By how many seconds his head, his chest and his hips are ahead of the rest of him as he turns. His feet come last, step by step. */
const LEADS = { head: 0.36, chest: 0.2, hips: 0.08 };
/** How far his head and his chest turn on what is below them at most, in radians. */
const TURNS_ON = { head: 1.2, chest: 0.45 };
/** How much of how far he looks round his neck does. */
const NECK_TAKES = 0.45;

/** All three are how far each part of him is turned from where he is headed. */
function turningAhead(pose: Pose, { head, chest, hips }: { head: number; chest: number; hips: number }): Pose {
  const torso = within(chest - hips, TURNS_ON.chest);
  const looks = within(head - hips - torso, TURNS_ON.head);
  return addPose(pose, { hipsTurn: [0, hips, 0], torsoTurn: [0, torso, 0], neckTurn: [0, NECK_TAKES * looks, 0], headTurn: [0, (1 - NECK_TAKES) * looks, 0] });
}
const within = (turn: number, most: number): number => clamp(turn, -most, most);

/** How far his free arm goes out to its side to stay with the other man, and how far across him, in radians. */
const STAYS_WITH_HIM = { out: 1.2, across: 0.45 };
/** How far to the outside of his free arm the other man is, once he himself has turned so far to his left. His free one is his right, unless all of him is the other way round. */
const outwards = (turned: number, { side, switched }: Build): number => {
  const isLeft = (side === 1) === switched;
  return clamp(isLeft ? -turned : turned, -STAYS_WITH_HIM.across, STAYS_WITH_HIM.out);
};

/** An arm that points at the other man, with him so far round to the outside of it. */
function towardsHim(arm: Arm, by: number): Arm {
  const [sin, cos] = [Math.sin(by), Math.cos(by)];
  const round = ([out, up, ahead]: Vec3): Vec3 => [out * cos + ahead * sin, up, ahead * cos - out * sin];
  return { ...arm, upper: round(arm.upper), lower: round(arm.lower), knuckles: round(arm.knuckles), back: round(arm.back) };
}

/** How long both his feet stand yet, in seconds: a heel comes up before the foot does. */
const STANDS_YET = 0.16;

interface Way extends Pick<Parameters<typeof walkingOver>[2], 'leaves' | 'arrives'> {
  /** From which spot to which, where his feet are at first and in the end, and when, in seconds. */
  from: Spot;
  to: Spot;
  stood: Prints;
  stands: Prints;
  during: { from: number; until: number };
  leads: 'L' | 'R';
}

/** Goes from one spot to another. Returns where he is, how he is posed on his feet, and how much of him goes along with them. */
function goingOver({ build, moves: { gait } }: Actor, { from, to, stood, stands, during, leaves, arrives, leads }: Way) {
  const lasts = during.until - during.from;
  const course = walkingOver(from, to, { leaves, arrives, lasts });
  const metres = Math.hypot(to.along - from.along, to.near - from.near);
  const treading = treadingOver(stood, stands, course, gait.tread, build, { leads, after: STANDS_YET, by: lasts, metres, lie: lieOfTheWay });
  return (time: number) => {
    const now = time - during.from;
    const feet = treading(now);
    // He is as high up as his feet are between them.
    const ground: Ground = { ...course(now), up: (feet.L.print.up + feet.R.print.up) / 2 };
    return { ground, walked: strolling(gait, feet, ground, build), share: smoothstep(0, GETS_GOING, now) * (1 - smoothstep(lasts - GETS_GOING, lasts + 0.1, now)) };
  };
}

/** What he does starts and ends in his guard, and he in however he stood in the fight, which is never quite that. His feet stay where they were. */
function outOfTheFight({ pose, guard }: Actor): (does: Pose, time: number) => Pose {
  const off = combinePoses([pose, posed(bearingOf(guard))], (is, wanted) => is - wanted);
  return (does, time) => mapPose(does, (value, channel) => plus(value, off[channel], channel === 'footL' || channel === 'footR' ? 1 : fights(time)));
}

const plus = (a: Vec3, b: Vec3, share: number): Vec3 => [a[0] + share * b[0], a[1] + share * b[1], a[2] + share * b[2]];

/** Where his feet are in the fight. */
const standing = ({ pose, at, build }: Actor): Prints => ({ L: printOf(pose.footL, pose.footTurnL[1], at, build, lieOfTheWay), R: printOf(pose.footR, pose.footTurnR[1], at, build, lieOfTheWay) });

/** How wet he has the pillar by so many seconds into it all, from 0 to 1. */
export const wetBy = (time: number): number => smoothstep(HEARD.begins - 0.2, HEARD.ends + 0.6, time);
