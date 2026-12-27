import { Vector3 } from 'three';
import { isFromBelow, type Pair, type Presence } from '../../fight/presence';
import { Referee, type Hit } from '../../fight/referee';
import type { Capsule } from '../../geometry/capsule';
import type { Vec3 } from '../../geometry/sdf';
import { blend } from '../../geometry/vec';
import type { BodyPart } from '../body/body-part';
import type { BodyBone } from '../rig/skeleton';
import { meetingOf, type Meeting } from './apart';
import type { Spot, TouchedBody } from './body';
import type { Touchable } from './touchable';

/** How long before a blow lands he starts to bring it to where the other man will be, and how long before the other man brings an arm there if his guard is shut, in seconds. */
const FORESEES = { blow: 0.1, guard: 0.15 };
/** How often to look on the way there, in seconds. */
const LOOKS = 1 / 60;

/** A fist or a shoe that lands on a head lands on his face: at least so much ahead of his ears, as a share of how far his nose is, unless it comes down on the top of his head, at least so high up. */
const ON_HIS_FACE = { ahead: 0.42, unlessAbove: 0.8 };
/** An arm he has shut that a blow gets this near to by itself, in metres, is where it has to be. */
const IS_THERE = 0.06;
/** A fist lands on his head if any of that arm gets this near to it, in metres: behind it and under it there is only his neck. */
const AT_HIS_HEAD = 0.06;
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

/** The blow of either that will land first, if one is about to, with both as they are posed now. */
export function foresee(men: Pair<Touchable>): Coming | null {
  if (!men.some(({ thrown }) => thrown?.coming && !thrown.landed)) return null;
  const referee = new Referee();
  const longest = men.some(({ shutArms }) => shutArms.length > 0) ? FORESEES.guard : FORESEES.blow;
  const presences = (ahead: number): Pair<Presence> => [men[0].foreseen(ahead, () => men[0].presence), men[1].foreseen(ahead, () => men[1].presence)];
  let were = presences(0);
  for (let ahead = LOOKS; ahead < longest + LOOKS; ahead += LOOKS) {
    const are = presences(ahead);
    const landing = referee.watch(were, are);
    const hit = landing?.hits.find(({ by }) => !men[by].thrown?.landed);
    if (hit) return { hit, left: ahead - LOOKS * (1 - landing!.share), onGuard: men[hit.on].shutArms.length > 0 && !isFromBelow(hit.height) };
    were = are;
  }
  return null;
}

/** How far a blow that lands in so many seconds has been brought to where it lands, from 0 to 1. */
export const broughtBy = (left: number, how: keyof typeof FORESEES): number => {
  const share = Math.max(0, 1 - left / FORESEES[how]);
  return share * share * (3 - 2 * share);
};

/** Where on the two that blow meets, as they are posed now. */
export function placeOf({ hit, left, onGuard }: Coming, men: Pair<Touchable>, bodies: Pair<TouchedBody>): Landing | null {
  const { by, on, zone, height } = hit;
  const parts = men[by].strikesWith;
  if (!parts) return null;
  const [mine, his] = [bodies[by], bodies[on]];
  const isFist = parts[0]!.bone.startsWith('hand');
  // Only his knuckles are meant to get there, whatever of his arm did.
  const landingAt = ({ part, other, at, out, met: { on: from, way } }: { part: BodyPart; other: BodyPart; at: Vector3; out: Vector3; met: Meeting }, arm: Landing['arm']): Landing => {
    const middle = from.clone().addScaledVector(way, part.fromRadius);
    const short = at.clone().addScaledVector(out, part.fromRadius + (arm ? 2 * arm.thick : 0)).sub(middle);
    return { hit, onGuard, left, with: mine.spotAt(carrierInHim(part.bone), middle), thick: part.fromRadius, on: his.spotAt(other.bone, at), out: his.inBind(other.bone, out), short, arm };
  };
  const lands = isFist ? parts.slice(0, 1) : parts;
  const { shutArms } = men[on];
  // No arm goes down to his shins.
  const stops = onGuard && zone !== 'legs';
  const stopped = stops ? nearestOf(lands, shutArms, mine, his) : null;
  if (stopped && stopped.apart < IS_THERE) {
    const met = meetingOf(mine.placed(stopped.part), his.placed(stopped.other));
    return landingAt({ ...stopped, at: met.onOther, out: met.way, met }, null);
  }
  const head = men[on].partsIn('head').filter(({ bone }) => bone === 'head');
  const comesUp = isFist && height === 'rising' && zone !== 'legs' && !onGuard;
  const isOnHisHead = zone === 'head' || comesUp || (isFist && zone !== 'legs' && nearestOf([...parts, ...forearmBehind(parts[0]!, men[by].solid)], head, mine, his).apart < AT_HIS_HEAD);
  const { part, other } = nearestOf(lands, isOnHisHead ? head : men[on].partsIn(zone), mine, his);
  const met = meetingOf(mine.placed(part), his.placed(other));
  const [at, out] = isOnHisHead ? onHisHead(comesUp ? UNDER_HIS_CHIN.clone() : onHisFace(met.onOther, his, head), his, head) : [met.onOther, met.way];
  return landingAt({ part, other, at, out, met }, stops ? stoppingArm(shutArms, his, at, out) : null);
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

const middleOf = ({ from, to }: BodyPart): Vec3 => blend(from, to, 0.5);

/** Which way from the middle of his skull his face is that is nearest to there, in the bind pose. */
function onHisFace(at: Vector3, his: TouchedBody, [skull]: readonly BodyPart[]): Vector3 {
  const way = new Vector3(...his.spotAt('head', at).at).sub(new Vector3(...middleOf(skull!))).normalize();
  if (way.z >= ON_HIS_FACE.ahead || way.y >= ON_HIS_FACE.unlessAbove) return way;
  const rest = Math.sqrt((1 - ON_HIS_FACE.ahead ** 2) / Math.max(1e-6, way.x ** 2 + way.y ** 2));
  return way.set(way.x * rest, way.y * rest, ON_HIS_FACE.ahead);
}

/** The place on his head that way from the middle of his skull, and which way is out of it. */
function onHisHead(way: Vector3, his: TouchedBody, [skull]: readonly BodyPart[]): [Vector3, Vector3] {
  const outside = his.whereIs({ bone: 'head', at: way.multiplyScalar(OUT_OF_HIS_HEAD).add(new Vector3(...middleOf(skull!))).toArray() });
  const { onOther, way: out } = meetingOf(pointAt(outside), his.placed(skull!));
  return [onOther, out];
}
