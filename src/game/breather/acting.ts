import { lerp, smoothstep, type Vec3 } from '../../geometry/sdf';
import type { Acting, Actor } from '../../character';
import { printOf, standingAt, strolling, treadingOver, walkingOver, type Ground, type Prints, type Spot } from '../../character/motion/stroll';
import type { Move } from '../../character/motion/track';
import { combinePoses, mapPose } from '../../character/rig/pose';
import type { AtThePillar } from '../../match/happenings';
import { BREATHER } from '../../match/rules';
import { lieOfTheWay } from '../../stage/kostnitsa/pillar';

/** What a man does, by how many seconds into it all it is. */
export type Act = (time: number) => Acting;

/** How long a man takes to be out of how he stood in the fight, and to be back in it, in seconds. */
const LETS_GO = { out: 0.35, back: 0.4 };
/** What there is of the fight in how he stands, from 0 to 1. */
const fights = (time: number): number => 1 - smoothstep(0, LETS_GO.out, time) + smoothstep(BREATHER.lasts - LETS_GO.back, BREATHER.lasts, time);

/** When the other man is through with looking after him and looks at his watch, in seconds. */
const CHECKS_AT = 4.75;

/** The other man looks after him, passes the time, and watches him come back. */
export function waits(actor: Actor): Act {
  const { at, moves: { looksAfter, waits: passesTime, seesHimBack } } = actor;
  const seesHimAt = BREATHER.lasts - seesHimBack.duration;
  const poses = outOfTheFight(actor, (time) => {
    if (time < CHECKS_AT) return looksAfter.sample(time);
    return time < seesHimAt ? passesTime.sample(time - CHECKS_AT) : seesHimBack.sample(time - seesHimAt);
  });
  return (time) => ({ pose: poses(time), easily: 1 - fights(time), at });
}

/** When he who goes has asked and sets off, when he is there and when he leaves again, in seconds. */
const GOES = { from: 0.95, until: 4.65 };
const COMES_BACK = { from: 7.75, until: 11.6 };
/** From when on he does what he is there for and no longer what he did before, and until when, in seconds: he runs by then, and none of either is to be seen. */
const AT_IT = { from: GOES.until - 0.7, until: COMES_BACK.from + 0.9 };
/** When what he does there can be heard, in seconds. */
export const HEARD: Record<AtThePillar, number> = { begins: 5.65, sighs: 6.1, ends: 7.0, zips: 7.5 };
/** How he starts and ends either way, in seconds. */
const TURNS = {
  leaves: { takes: 0.8, waits: 0.1, getsGoing: 0.7 }, stops: { takes: 0.7, waits: 0.05, getsGoing: 0.7 },
  turnsBack: { takes: 0.95, waits: 0.2, getsGoing: 0.7 }, isBack: { takes: 0.8, waits: 0.05, getsGoing: 0.7 },
};
/** How long he takes to go from how he stands to how he runs, and back, in seconds. */
const GETS_GOING = 0.6;

/** Asks the other man for a moment, goes over to `there`, comes back, nods, and has his guard up again. */
export function goesAndComesBack(actor: Actor, there: Spot): Act {
  const { at, build, moves: { asks, atThePillar: { stands, does }, isBack } } = actor;
  const [here, standsThere] = [standing(actor), standingAt(there, stands, build, lieOfTheWay)];
  // The pillar is on the left of his poses, whichever way he faces, so that is the foot to turn with.
  const goes = goingOver(actor, { from: at, to: there, stood: here, stands: standsThere, during: GOES, leaves: TURNS.leaves, arrives: TURNS.stops, leads: 'L' });
  const comes = goingOver(actor, { from: there, to: at, stood: standsThere, stands: here, during: COMES_BACK, leaves: TURNS.turnsBack, arrives: TURNS.isBack, leads: 'R' });
  const nodsAt = BREATHER.lasts - isBack.duration;
  const still = outOfTheFight(actor, (time) => {
    if (time < AT_IT.from) return asks.sample(time);
    return time < AT_IT.until ? does.sample(time - AT_IT.from) : isBack.sample(Math.max(0, time - nodsAt));
  });
  return (time) => {
    const { ground, walked, share } = (time < COMES_BACK.from ? goes : comes)(time);
    const stood = still(time);
    const mixed = combinePoses([stood, walked], (one, other) => lerp(one, other, share));
    // Where his feet are is up to his steps alone, but for the heel he keeps up in his guard.
    const { footL, footR, footTurnL, footTurnR } = walked;
    const onHisToes = ([heel, turn]: Vec3, inGuard: Vec3): Vec3 => [heel + fights(time) * inGuard[0], turn, fights(time) * inGuard[2]];
    return { at: ground, easily: 1 - fights(time), pose: { ...mixed, footL, footR, footTurnL: onHisToes(footTurnL, stood.footTurnL), footTurnR: onHisToes(footTurnR, stood.footTurnR) } };
  };
}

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
  const treading = treadingOver(stood, stands, course, gait.tread, build, { leads, after: 0.05, by: lasts, metres, lie: lieOfTheWay });
  return (time: number) => {
    const now = time - during.from;
    const feet = treading(now);
    // He is as high up as his feet are between them.
    const ground: Ground = { ...course(now), up: (feet.L.print.up + feet.R.print.up) / 2 };
    return { ground, walked: strolling(gait, feet, ground, build), share: smoothstep(0, GETS_GOING, now) * (1 - smoothstep(lasts - GETS_GOING, lasts + 0.1, now)) };
  };
}

/** What he does, by when, starts and ends in his guard, and he in however he stood in the fight, which is never quite that. His feet stay where they were. */
function outOfTheFight({ pose, guard }: Actor, does: Move['sample']): Move['sample'] {
  const off = combinePoses([pose, guard], (is, wanted) => is - wanted);
  return (time) => mapPose(does(time), (value, channel) => plus(value, off[channel], channel === 'footL' || channel === 'footR' ? 1 : fights(time)));
}

const plus = (a: Vec3, b: Vec3, share: number): Vec3 => [a[0] + share * b[0], a[1] + share * b[1], a[2] + share * b[2]];

/** Where his feet are in the fight. */
const standing = ({ pose, at, build }: Actor): Prints => ({ L: printOf(pose.footL, pose.footTurnL[1], at, build, lieOfTheWay), R: printOf(pose.footR, pose.footTurnR[1], at, build, lieOfTheWay) });

/** How wet he has the pillar by so many seconds into it all, from 0 to 1. */
export const wetBy = (time: number): number => smoothstep(HEARD.begins - 0.2, HEARD.ends + 0.6, time);
