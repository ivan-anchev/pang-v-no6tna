import { Vector3 } from 'three';
import { handsOf } from '../character/body/targets';
import { FACINGS, type Facing } from '../character/facing';
import { BIND_JOINTS, type BodyBone } from '../character/rig/skeleton';
import { Touch } from '../character/touch';
import { CORNERS, across, type Corner } from '../fight/presence';
import type { Match } from '../match/match';
import { ASKED, BLOWS, RANGES, STATES, playedFrom, shownOn, type BlowName, type RangeName, type Script, type StateName } from './landings';
import { isAt, letPass, matchOf, playing, toRound, until } from './matches';
import { FRAME, no6tna, xiaoPang, type Man } from './men';

/** How far the two go from one picture of a match to the next, next to how far their animations alone take them, for tests. */

const MEN = [xiaoPang, no6tna] as const;

/** What the other man is at, besides what `STATES` has. */
const IN_THE_AIR = {
  'jumping up': { presses: { [ASKED - 0.1]: 'jump' } },
  'jumping in': { presses: { [ASKED - 0.1]: 'jump' }, holds: () => ({ walk: 'towards' }) },
} as const satisfies Record<string, Script>;
const AT_SOMETHING: Record<string, Script> = { ...STATES, ...IN_THE_AIR };

/** How much later than the one the other blow of a trade is asked for, in seconds. */
const LATER = [-0.1, -0.05, 0, 0.05, 0.1];
/** How long a man has been down when somebody goes for him, in seconds: he lies there, and then gets up. */
const DOWN_FOR = [0, 0.35, 0.7, 1.05];

export interface Meeting {
  corner: Corner;
  blow: BlowName;
  range: RangeName;
  side: Facing;
  other: { throws: BlowName; later: number } | { isAt: StateName | keyof typeof IN_THE_AIR } | { downFor: number };
}

/** Every blow against every other, and against a man who is at anything else, from any distance, both ways round. */
export const MEETINGS: readonly Meeting[] = (Object.keys(RANGES) as RangeName[]).flatMap((range) => FACINGS.flatMap((side) => (Object.keys(BLOWS) as BlowName[]).flatMap((blow): Meeting[] => {
  const of = (corner: Corner, others: Meeting['other'][]): Meeting[] => others.map((other) => ({ corner, blow, range, side, other }));
  const trades = (Object.keys(BLOWS) as BlowName[]).flatMap((throws) => LATER.map((later) => ({ throws, later })));
  // Bent from the blow before he is in every combination.
  const states = (Object.keys(AT_SOMETHING) as (StateName | keyof typeof IN_THE_AIR)[]).filter((state) => state !== 'bent from the blow before').map((isAt) => ({ isAt }));
  return [...of(0, trades), ...CORNERS.flatMap((corner) => of(corner, [...states, ...DOWN_FOR.map((downFor) => ({ downFor }))]))];
})));

/** The same, `later` seconds on. */
const putOff = ({ presses = {}, holds }: Script, later: number): Script => ({
  presses: Object.fromEntries(Object.entries(presses).map(([at, press]) => [Number(at) + later, press])),
  ...(holds && { holds: (time: number) => holds(time - later) }),
});

const furtherFor = (blow: BlowName): number => (BLOWS[blow] as { further?: number }).further ?? 0;

/** A match just before the blow is asked for. */
function matchFor({ corner, blow, range, side, other }: Meeting): Match {
  if ('downFor' in other) return withHimDown(corner, putOff(BLOWS[blow], other.downFor - ASKED), range);
  const his = 'throws' in other ? putOff(BLOWS[other.throws], other.later) : AT_SOMETHING[other.isAt]!;
  const match = matchOf(corner, playedFrom(BLOWS[blow]), playedFrom(his));
  toRound(match, corner, { apart: RANGES[range] + furtherFor(blow) + ('throws' in other ? furtherFor(other.throws) / 2 : 0), side });
  return match;
}

/** How soon a man who takes hold of the other one has thrown him, in seconds. */
const THROWN_BY = 6;

/** The other man has been thrown and lies there, and he who threw him goes for him from then on. */
function withHimDown(corner: Corner, script: Script, range: RangeName): Match {
  let downSince = Infinity;
  const { presses = {}, holds } = script;
  const match = matchOf(corner, playing((time) => {
    if (downSince === Infinity) return isAt(time, 0.3) ? { presses: ['light', 'heavy'] } : {};
    const since = time - downSince;
    return { ...holds?.(since), presses: Object.entries(presses).filter(([at]) => isAt(since, Number(at))).map(([, press]) => press) };
  }));
  toRound(match, corner, { apart: RANGES.near });
  const [me, him] = [MEN[corner], MEN[across(corner)]];
  until(match, () => him.isDown && me.isFree && !me.isGivenOver && !him.isGivenOver, THROWN_BY);
  const way = him.place > me.place ? 1 : -1;
  me.takePlace(him.place - way * RANGES[range] * LIES_ACROSS, way > 0 ? 'right' : 'left');
  downSince = match.phase.time;
  return match;
}

/** A man on the floor takes up more of it than one on his feet: this near next to that he is as far off. */
const LIES_ACROSS = 0.7;

/** The far ends of all there is of him, his hips, his ankles and the balls of his feet, in the picture of him there is now. */
interface Looks {
  ends: readonly Vector3[];
  hips: Vector3;
  feet: readonly { ankle: Vector3; ball: Vector3 }[];
}

const HARD = MEN.map(({ flesh }) => [...flesh, ...handsOf()]);

function looksOf(corner: Corner): Looks {
  const man = MEN[corner];
  const at = (bone: BodyBone): Vector3 => new Vector3(...man.onStage(bone, BIND_JOINTS[bone]));
  return {
    ends: shownOn(man, HARD[corner]!).flatMap(({ from, to }) => [new Vector3(...from), new Vector3(...to)]),
    hips: at('hips'),
    feet: [{ ankle: at('footL'), ball: at('toesL') }, { ankle: at('footR'), ball: at('toesR') }],
  };
}

const boneOf = (corner: Corner, end: number): BodyBone => HARD[corner]![Math.floor(end / 2)]!.bone;

/** How he looks by his animation alone. */
function animated(corner: Corner): Looks {
  const man: Man = MEN[corner];
  man.forThePicture();
  const looks = looksOf(corner);
  man.backInTheFight();
  return looks;
}

/** So much further than the fastest of its animation nothing of him goes from one picture to the next, his hips go no further than that unless the fight itself takes them there, and a foot that stands slides no further, in metres. */
const JUMPS = { more: 0.05, hips: 0.12, slides: 0.01 };
/** A foot stands while its animation has it move no more than this, and no higher, with him on his feet, and he is seen with it no further up than that, in metres. */
const STANDS = { still: 0.002, ankle: 0.13, hips: 0.45, up: 0.01 };
/** For so many pictures from when the blow is asked for they are watched. */
const WATCHED = 90;

/** Whatever of either man jumps in the pictures of a meeting. */
export function jerksIn(meeting: Meeting): string[] {
  const match = matchFor(meeting);
  const touch = new Touch(MEN);
  const pictures = Array.from({ length: Math.round(('downFor' in meeting.other ? meeting.other.downFor : ASKED) / FRAME) + WATCHED }, () => {
    touch.release();
    letPass(match, FRAME);
    const alone = CORNERS.map(animated);
    touch.follow(FRAME);
    return { alone, seen: CORNERS.map(looksOf) };
  });
  touch.release();
  return CORNERS.flatMap((corner) => jerksOf(corner, pictures.map(({ alone, seen }) => ({ alone: alone[corner]!, seen: seen[corner]! }))));
}

function jerksOf(corner: Corner, pictures: readonly { alone: Looks; seen: Looks }[]): string[] {
  const steps = pictures.slice(1).map((now, i) => ({ now, before: pictures[i]!, picture: i + 1 }));
  const fastest = HARD[corner]!.flatMap((_, part) => [2 * part, 2 * part + 1]).map((end) => Math.max(...steps.map(({ now, before }) => now.alone.ends[end]!.distanceTo(before.alone.ends[end]!))));
  return steps.flatMap(({ now, before, picture }) => {
    const says = (what: string, goes: number) => `${MEN[corner].name}'s ${what} goes ${(100 * goes).toFixed(1)} cm in picture ${picture}`;
    const jumps = now.seen.ends.flatMap((at, end) => {
      const goes = at.distanceTo(before.seen.ends[end]!);
      return goes > fastest[end]! + JUMPS.more ? [says(`${boneOf(corner, end)} (${(100 * fastest[end]!).toFixed(1)} at the most by itself)`, goes)] : [];
    });
    const hips = now.seen.hips.distanceTo(before.seen.hips);
    const hipsJump = hips > Math.max(JUMPS.hips, now.alone.hips.distanceTo(before.alone.hips) + 1e-3);
    const slides = now.seen.feet.flatMap(({ ball }, foot) => {
      const goes = level(ball, before.seen.feet[foot]!.ball);
      return stands(now.alone, before.alone, foot) && isOnTheFloor(now, foot) && isOnTheFloor(before, foot) && goes > JUMPS.slides ? [says(`foot that stands, the ${foot === 0 ? 'left' : 'right'}`, goes)] : [];
    });
    return [...jumps, ...(hipsJump ? [says('hips', hips)] : []), ...slides];
  });
}

const level = (one: Vector3, other: Vector3): number => Math.hypot(one.x - other.x, one.z - other.z);

/** Whether he is seen with that foot down as his animation has it. */
const isOnTheFloor = ({ alone, seen }: { alone: Looks; seen: Looks }, foot: number): boolean => seen.feet[foot]!.ball.y < alone.feet[foot]!.ball.y + STANDS.up;

const isDown = ({ feet, hips }: Looks, foot: number): boolean => hips.y > STANDS.hips && feet[foot]!.ankle.y < STANDS.ankle;

const stands = (now: Looks, before: Looks, foot: number): boolean => {
  const [is, was] = [now.feet[foot]!, before.feet[foot]!];
  return isDown(now, foot) && isDown(before, foot) && Math.max(level(is.ankle, was.ankle), level(is.ball, was.ball)) < STANDS.still;
};
