import { Vector3 } from 'three';
import { CORNERS, isFromBelow, type Height, type Pair, type Presence } from '../../fight/presence';
import { Referee, type Hit } from '../../fight/referee';
import type { Capsule } from '../../geometry/capsule';
import type { Vec3 } from '../../geometry/sdf';
import { blend } from '../../geometry/vec';
import type { BodyPart } from '../body/body-part';
import type { BodyBone } from '../rig/skeleton';
import { meetingOf, type Meeting } from './apart';
import type { Spot, TouchedBody } from './body';
import { solidNow, type Touchable } from './touchable';

/** How long before a blow lands he starts to bring it to where the other man will be, and the other man the arm that stops it, in seconds. */
const FORESEES = 0.15;
/** How often to look on the way there, in seconds. */
const LOOKS = 1 / 60;

/** A fist or a shoe that lands on a head lands on his face: at least so much ahead of his ears, as a share of how far his nose is, or from the air on the front half of his skull, unless it comes down on the top of his head, at least so high up. */
const ON_HIS_FACE = { ahead: 0.42, fromTheAir: 0.1, unlessAbove: 0.8 };
/** An arm he has shut that a blow gets this near to by itself, in metres, is where it has to be. */
const IS_THERE = 0.06;
/** One that gets him on the arm is stopped by that. */
const ON_AN_ARM = /^(upperArm|forearm)/;
/** What an arm of his hangs on goes where that goes. */
const HANGS_AN_ARM = /^(upperArm|forearm|clavicle)/;
/** A loose arm of his that is no further off what is behind it than this doesn't stop a blow, in metres. */
const TAKES_AN_ARM_ALONG = 0.12;
/** A blow lands on his head if it gets this near to it, in metres, or any of the arm behind a fist: behind it and under it there is only his neck. */
const AT_HIS_HEAD = 0.06;
/** A man is bent if his head is further ahead of his hips than this, as a share of how far it is above them. A fist thrown high at him that comes by his head no further off, and no further under the middle of it, was meant for that, unless an arm of his stops it: he is too low for it to be where the fight has it. */
const BENT = { ahead: 0.3, within: 0.3, under: 0.3 };
/** Where one that comes up from down there gets him: under his chin, from the middle of his skull, in the bind pose. */
const UNDER_HIS_CHIN = new Vector3(0, -0.8, 0.6);
/** The middle of his skull, further off than its surface, in metres. */
const OUT_OF_HIS_HEAD = 0.13;

/** A blow that lands in so many seconds: 0 once it has. */
export interface Coming {
  hit: Hit;
  /** Whether it is stopped by the arms he has shut in front of him. */
  onGuard: boolean;
  left: number;
}

/** What touches what as it does. */
export interface Landing extends Coming {
  /** What of the one gets there, how thick he is round that, and where on the other that is, fixed to his bones, and which way is out of him there. */
  with: Spot;
  thick: number;
  on: Spot;
  out: Vec3;
  /** How far off that place what gets there would be by itself, in metres on the stage. */
  short: Vector3;
  /** The middle of the arm that stops it, if one does, how thick that is, and how far off it would be by itself. */
  arm: { spot: Spot; thick: number; short: Vector3 } | null;
}

/** What each of them is about to land on the other, with both as they are posed now. */
export function foresee(men: Pair<Touchable>): [Coming | null, Coming | null] {
  const coming: [Coming | null, Coming | null] = [null, null];
  const onTheirWay = CORNERS.filter((corner) => men[corner].thrown?.coming && !men[corner].thrown!.landed);
  if (onTheirWay.length === 0) return coming;
  const referee = new Referee();
  const presences = (ahead: number): Pair<Presence> => [men[0].foreseen(ahead, () => men[0].presence), men[1].foreseen(ahead, () => men[1].presence)];
  let were: Pair<Presence> | null = null;
  for (let ahead = LOOKS; ahead < FORESEES + LOOKS && onTheirWay.some((corner) => !coming[corner]); ahead += LOOKS) {
    // Nothing lands while nothing hurts, and to look at the two as they will be takes long.
    if (!men.some((man) => man.hurtsIn(ahead))) {
      were = null;
      continue;
    }
    were ??= presences(ahead - LOOKS);
    const are = presences(ahead);
    const landing = referee.watch(were, are);
    for (const hit of landing?.hits ?? []) {
      if (onTheirWay.includes(hit.by)) coming[hit.by] ??= { hit, left: ahead - LOOKS * (1 - landing!.share), onGuard: men[hit.on].shutArms.length > 0 && !isFromBelow(hit.height) };
    }
    were = are;
  }
  return coming;
}

/** How far a blow that lands in so many seconds has been brought to where it lands, from 0 to 1. */
export const broughtBy = (left: number): number => {
  const share = Math.max(0, 1 - left / FORESEES);
  return share * share * (3 - 2 * share);
};

/** Where on the two that blow meets, as they are posed now. */
export function placeOf({ hit, left, onGuard }: Coming, men: Pair<Touchable>, bodies: Pair<TouchedBody>): Landing | null {
  const { by, on, zone, height } = hit;
  const parts = men[by].strikesWith;
  if (!parts) return null;
  const [mine, his] = [bodies[by], bodies[on]];
  const isFist = parts[0]!.bone.startsWith('hand');
  const isKneeForAKick = height === 'high' && parts.some(({ bone }) => bone.startsWith('thigh'));
  // Only his knuckles are meant to get there, whatever of his arm did.
  const landingAt = ({ part, other, at, out, met: { on: from, way } }: { part: BodyPart; other: BodyPart; at: Vector3; out: Vector3; met: Meeting }, arm: Landing['arm']): Landing => {
    const middle = from.clone().addScaledVector(way, part.fromRadius);
    const short = at.clone().addScaledVector(out, part.fromRadius + (arm ? 2 * arm.thick : 0)).sub(middle);
    return { hit, onGuard, left, with: mine.spotAt(carrierInHim(part.bone), middle), thick: part.fromRadius, on: his.spotAt(other.bone, at), out: his.inBind(other.bone, out), short, arm };
  };
  const lands = isFist ? parts.slice(0, 1) : parts;
  const { shutArms } = men[on];
  // No arm goes down to his shins, and after a slow picture he may have opened his guard again by now.
  const stops = onGuard && zone !== 'legs' && shutArms.length > 0;
  const stopped = stops ? nearestOf(lands, shutArms, mine, his) : null;
  if (stopped && stopped.apart < IS_THERE) {
    const met = meetingOf(mine.placed(stopped.part), his.placed(stopped.other));
    return landingAt({ ...stopped, at: met.onOther, out: met.way, met }, null);
  }
  const head = men[on].partsIn('head').filter(({ bone }) => bone === 'head');
  const comesUp = isFist && height === 'rising' && zone !== 'legs' && !onGuard;
  // Whatever of him the foot of a kick would have got to, the knee of one gets him in the belly, or as near to it as he has it down there.
  const onZone = pastHisArms(lands, isKneeForAKick ? [...men[on].partsIn('belly'), ...men[on].partsIn('chest')] : men[on].partsIn(zone), mine, his);
  // Bent low he can have his head where the fight has his chest.
  const offHisHead = nearestOf(parts, head, mine, his).apart;
  const isMeantForHisHead = (): boolean => height === 'high' && offHisHead < BENT.within && !ON_AN_ARM.test(onZone.other.bone) && isBent(men[on], his) && middleOf(his.placed(head[0]!))[1] - middleOf(mine.placed(parts[0]!))[1] < BENT.under;
  const isAtHisHead = !isKneeForAKick && zone !== 'legs' && (isFist
    ? offHisHead < AT_HIS_HEAD || isMeantForHisHead() || nearestOf(forearmBehind(parts[0]!, men[by].solid), head, mine, his).apart < AT_HIS_HEAD
    : offHisHead < Math.max(AT_HIS_HEAD, onZone.apart));
  const isOnHisHead = (zone === 'head' && !isKneeForAKick) || comesUp || isAtHisHead;
  const { part, other } = isOnHisHead ? nearestOf(lands, head, mine, his) : onZone;
  const met = meetingOf(mine.placed(part), his.placed(other));
  const [at, out] = isOnHisHead ? onHisHead(comesUp ? UNDER_HIS_CHIN.clone() : onHisFace(met.onOther, height, his, head), his, head) : [met.onOther, met.way];
  return landingAt({ part, other, at, out, met }, stops && !ON_AN_ARM.test(other.bone) ? stoppingArm(shutArms, his, at, out) : null);
}

/** How far what lands is off the place it is to be at. */
export function gapOf({ hit: { by, on }, with: spot, thick, on: struck, out, arm }: Landing, bodies: Pair<TouchedBody>): Vector3 {
  const [mine, his] = [bodies[by], bodies[on]];
  return mine.whereIs(spot).sub(his.whereIs(struck)).addScaledVector(his.wayOf(struck.bone, out), -thick - (arm ? 2 * arm.thick : 0));
}

/** What he lands that with, of all he strikes with now. */
const landsWith = ({ hit: { by }, with: { bone } }: Landing, men: Pair<Touchable>): BodyPart[] => (men[by].strikesWith ?? []).filter((part) => carrierInHim(part.bone) === bone);

/** Whether that may still be the blow he is on: he can have thrown another by the time a slow picture is there. */
export const isOnIt = (landing: Landing, men: Pair<Touchable>): boolean => landsWith(landing, men).length > 0;

/** The same blow where it has got to on the other man, if something of the two kept it from where it was going. */
export function asFarAsItGot(landing: Landing, men: Pair<Touchable>, bodies: Pair<TouchedBody>): Landing {
  const { hit: { by, on }, with: spot } = landing;
  const [mine, his] = [bodies[by], bodies[on]];
  const { part, other } = nearestOf(landsWith(landing, men), solidNow(men[on]), mine, his);
  const { on: from, onOther, way } = meetingOf(mine.placed(part), his.placed(other));
  return { ...landing, with: mine.spotAt(spot.bone, from.addScaledVector(way, part.fromRadius)), thick: part.fromRadius, on: his.spotAt(other.bone, onOther), out: his.inBind(other.bone, way), arm: null };
}

/** A shoulder goes in with his trunk behind it: it isn't his arm that he strikes with. */
const carrierInHim = (bone: BodyBone): BodyBone => (bone === 'upperArmL' ? 'clavicleL' : bone === 'upperArmR' ? 'clavicleR' : bone);

const forearmBehind = ({ bone }: BodyPart, body: readonly BodyPart[]): BodyPart[] => body.filter((part) => /^(forearm|wristTwist)/.test(part.bone) && part.bone.at(-1) === bone.at(-1));

/** Of the arms he has shut, the one that has the lower half of its forearm nearest to there. */
function stoppingArm(arms: readonly BodyPart[], his: TouchedBody, at: Vector3, out: Vector3): NonNullable<Landing['arm']> {
  const halves = arms.filter(({ bone }) => bone.startsWith('wristTwist')).map(({ bone, from, to, fromRadius: thick }) => {
    const spot: Spot = { bone, at: blend(from, to, 0.5) };
    return { spot, thick, short: at.clone().addScaledVector(out, thick).sub(his.whereIs(spot)) };
  });
  return halves.reduce((one, next) => (next.short.length() < one.short.length() ? next : one));
}

/** A single place, as the smallest of shapes. */
const pointAt = (at: Vector3): Capsule => ({ from: at.toArray(), to: [at.x, at.y + 1e-4, at.z], fromRadius: 0, toRadius: 0 });

function nearestOf(parts: readonly BodyPart[], struck: readonly BodyPart[], mine: TouchedBody, his: TouchedBody): { part: BodyPart; other: BodyPart; apart: number } {
  const pairs = parts.flatMap((part) => struck.map((other) => ({ part, other, apart: meetingOf(mine.placed(part), his.placed(other)).apart })));
  return pairs.reduce((one, next) => (next.apart < one.apart ? next : one));
}

function isBent(man: Touchable, body: TouchedBody): boolean {
  const [head, hips] = (['head', 'hips'] as const).map((bone) => middleOf(body.placed(man.solid.find((part) => part.bone === bone)!))) as [Vec3, Vec3];
  return Math.hypot(head[0] - hips[0], head[2] - hips[2]) > BENT.ahead * (head[1] - hips[1]);
}

/** The nearest of what he can be hit on: his arms hang loose in front of the rest of him, and a blow takes them along to that. */
function pastHisArms(parts: readonly BodyPart[], struck: readonly BodyPart[], mine: TouchedBody, his: TouchedBody): ReturnType<typeof nearestOf> {
  const nearest = nearestOf(parts, struck, mine, his);
  const behind = struck.filter(({ bone }) => !HANGS_AN_ARM.test(bone));
  if (!ON_AN_ARM.test(nearest.other.bone) || behind.length === 0) return nearest;
  const past = nearestOf(parts, behind, mine, his);
  return past.apart - nearest.apart < TAKES_AN_ARM_ALONG ? past : nearest;
}

const middleOf = ({ from, to }: Capsule): Vec3 => blend(from, to, 0.5);

/** Which way from the middle of his skull his face is that is nearest to there, in the bind pose. */
function onHisFace(at: Vector3, height: Height, his: TouchedBody, [skull]: readonly BodyPart[]): Vector3 {
  const way = new Vector3(...his.spotAt('head', at).at).sub(new Vector3(...middleOf(skull!))).normalize();
  const ahead = height === 'flying' ? ON_HIS_FACE.fromTheAir : ON_HIS_FACE.ahead;
  if (way.z >= ahead || way.y >= ON_HIS_FACE.unlessAbove) return way;
  const rest = Math.sqrt((1 - ahead ** 2) / Math.max(1e-6, way.x ** 2 + way.y ** 2));
  return way.set(way.x * rest, way.y * rest, ahead);
}

/** The place on his head that way from the middle of his skull, and which way is out of it. */
function onHisHead(way: Vector3, his: TouchedBody, [skull]: readonly BodyPart[]): [Vector3, Vector3] {
  const outside = his.whereIs({ bone: 'head', at: way.multiplyScalar(OUT_OF_HIS_HEAD).add(new Vector3(...middleOf(skull!))).toArray() });
  const { onOther, way: out } = meetingOf(pointAt(outside), his.placed(skull!));
  return [onOther, out];
}
