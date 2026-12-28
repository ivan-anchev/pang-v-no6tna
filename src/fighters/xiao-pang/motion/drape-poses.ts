import type { Drapes } from '../../../character/cloth/worn-garment';
import type { Vec3 } from '../../../geometry/sdf';
import { postureAway, postureFacing, type Facing } from '../../../character/facing';
import { asSeenGoingIn } from '../../../character/other-shoulder';
import { addPose, asWritten, type Pose, type Posture } from '../../../character/rig/pose';
import {
  AIRBORNE_HEAVY_RAISED, AIRBORNE_HEAVY_REACH, HEAVY_OVER, HEAVY_REACH, HEAVY_WINDUP, LOW_HEAVY_REACH, LOW_HEAVY_WINDUP,
} from './moves/heavy';
import { BODY_REACH, HOOK_REACH, LIGHT_REACH, LOW_LIGHT_REACH } from './moves/light';
import { AWAY_FROM_IT } from '../cloth/away-from-it';
import { MOVES } from '.';
import { GUARD } from './guard';
import { LEAPING_UP, OPENING_OUT, SPLIT } from './moves/leap';
import { MOVES as NO6TNAS } from '../../no6tna/motion';
import { STATURE as NO6TNAS_STATURE } from '../../no6tna/stature';
import { throwing } from '../../throws/at-grips';
import { ANKLES_THROWN } from '../../throws/round-by-the-ankles';
import { BELLY_THROWS } from '../../throws/up-and-belly';
import { STATURE } from '../stature';
import { DRAWING } from './moves/smoke';
import { CROUCHED, TUCKED } from './moves/stances';
import { CHARGES, SHOULDER_CHARGE } from './moves/shoulder-charge';
import { JUMP, OVER, OVERHAND, SHOULDER_CHARGE as CHARGE_TEMPO } from './timing';
import { AT_REST, Animator, type Moment } from '../../../character/motion/animator';
import { highestAt } from '../../../character/motion/flight';
import { nowAt } from '../../../character/motion/pace';
import { atFullReach } from '../../../character/motion/special';
import { KICKED_IN_THE_BELLY, KNEED_FROM_BELOW, STRAIGHT_AT_HIM, type Floored } from '../../../character/motion/reel';

/** The pose garments are stored in. Every drape starts from it, so folds stay where they were as he moves. */
export const BASE_DRAPE = GUARD;

/** How he stands partway through something he does. */
export function during(moment: Partial<Moment>): Pose {
  const animator = new Animator(MOVES);
  animator.seek({ ...AT_REST, ...moment });
  return animator.pose();
}

/** Partway through his overhand, by when that moment was drawn. */
const overhand = (drawn: number): Pose => during({ hands: 'heavy', handsTime: nowAt(OVERHAND.pace, drawn) });

/** His feet as far apart as they get, as he walks into his overhand: so much further, in metres, than he steps into it from where he stands. */
const WALKS_FURTHER = 0.35;
function walkingIntoIt(): Pose {
  const [{ standing, footwork }] = MOVES.acts.heavy;
  const { create, reach } = footwork!.standing!;
  const moment = nowAt(OVERHAND.pace, 0.21);
  const carried = create(reach.free + WALKS_FURTHER).sample(moment);
  return addPose(carried, standing.sample(moment, carried, 0));
}

const written = (...poses: Pose[]) => poses.map(asWritten);

const WAYS = { FacingRight: 'right', FacingLeft: 'left' } as const;

/** The same moments with either foot in front, which makes another shape of him: on the floor, and wherever he turns or folds far. */
const eitherWay = <Name extends string>(name: Name, ...moments: Partial<Moment>[]) => posedEitherWay(name, ...moments.map((moment) => turned(during(moment))));

const turned = (pose: Pose) => (facing: Facing): Posture => postureFacing(facing, 'L', pose, GUARD);

function posedEitherWay<Name extends string>(name: Name, ...postures: ((facing: Facing) => Posture)[]) {
  return Object.fromEntries(
    Object.entries(WAYS).map(([suffix, facing]) => [`${name}${suffix}`, postures.map((posture) => posture(facing))]),
  ) as unknown as Drapes<`${Name}${keyof typeof WAYS}`>;
}

/** So many seconds into the throw he does, his hand on the other man, and into the one that is done to him. */
const throwingHim = (time: number) => (facing: Facing): Posture =>
  throwing({ moves: MOVES, guards: 'L', stature: STATURE }, { moves: NO6TNAS, guards: 'R', stature: NO6TNAS_STATURE }, time, facing);
const thrownPose = (time: number): Pose => NO6TNAS.throws.goesDown(NO6TNAS.throws.comesNearer).sample(time);
const thrown = (time: number) => turned(thrownPose(time));
/** Lying where the throw has left him for good. */
const thrownForGood = turned(NO6TNAS.throws.goesDown(NO6TNAS.throws.comesNearer, true).sample(ANKLES_THROWN.liesFlat));

/** So many seconds into how he goes down from a blow that floors him where he stands. */
const flooredBy = (blow: Floored, time: number) => {
  const { push, create } = MOVES.reels.aloft;
  return turned(create(-push / STATURE, STRAIGHT_AT_HIM, 0, blow).sample(time));
};

/** One of the two away for a moment, with nothing of the fight left in him. */
const awayFromIt = (pose: Pose) => (facing: Facing): Posture => postureAway(facing, 'L', pose, GUARD, 1);

/** How far his head hangs down as he is draped for being swung round, in radians. It pulls his clothes towards his head, as swinging does, and his jacket rides up. */
const HANGS_DOWN = 0.7;
/** How high his hips are for that, in metres. */
const HIGH = 1.5;
const swungRound = turned(tippedBack(thrownPose(ANKLES_THROWN.swung), HANGS_DOWN));

/** All of him tipped back about his hips, head down and feet up, high enough off the floor for that. */
function tippedBack({ hips: [x, y, z], hipsTurn, footL, footR, footTurnL, footTurnR, ...rest }: Pose, by: number): Pose {
  const about = ([fx, fy, fz]: Vec3): Vec3 => [fx, HIGH + (fy - y) * Math.cos(by) + (fz - z) * Math.sin(by), z + (fz - z) * Math.cos(by) - (fy - y) * Math.sin(by)];
  const back = ([pitch, yaw, roll]: Vec3): Vec3 => [pitch - by, yaw, roll];
  return { ...rest, hips: [x, HIGH, z], hipsTurn: back(hipsTurn), footL: about(footL), footR: about(footR), footTurnL: back(footTurnL), footTurnR: back(footTurnR) };
}

/** Partway through his shoulder charge, with the shoulder a picture has him go in with. */
const charging = (drawn: number) => (facing: Facing): Posture => asSeenGoingIn(facing, 'L', turned(atFullReach(SHOULDER_CHARGE, CHARGE_TEMPO, drawn))(facing));

/** Partway through a heavy with a drag of smoke behind it. */
const charged = (handsTime: number, legs: Moment['legs'] = AT_REST.legs): Partial<Moment> => ({ legs, hands: 'heavy', handsTime, charged: true });
const FOLDED_OVER_HIS_BLOW = charged(0.385);
const COILED_LOW = charged(0.1, 'crouch');
/** Up on his toes at the top of his uppercut, his fist over his brow. */
const RISEN = charged(0.36, 'crouch');

const TO_THE_FLOOR = {
  /** From when he is swept off his feet until he is back over them. */
  ...eitherWay('swept', ...[0.2, 0.63, 0.9, 1.04].map((time) => ({ reel: { name: 'sweep', time } } as const))),
  /** On his way down on his back, one arm flung out. */
  ...eitherWay('knockedFlat', { reel: { name: 'aloft', time: 0.27 } }, { reel: { name: 'aloft', time: 0.4 } }),
  /** As low as he goes when he is hit in a crouch: on his seat, and on one knee. */
  ...eitherWay('knockedLow', { legs: 'crouch', reel: { name: 'head-heavy', time: 0.28 } }, { legs: 'crouch', reel: { name: 'body-heavy', time: 0.28 } }),
};

/** Knocked out: down on his seat, doubled up `clutching` seconds after he is hit in the belly, and lying there, by what put him there. */
const outCold = (clutching: number) => eitherWay(
  'outCold',
  { reel: { name: 'knockout-high', time: 0.5 } }, { reel: { name: 'knockout-high', time: 2 } }, { reel: { name: 'knockout-body', time: clutching } },
  { reel: { name: 'knockout-body', time: 2 } }, { reel: { name: 'knockout-low', time: 2 } }, { reel: { name: 'knockout-aloft', time: 2 } },
);

/**
 * The further poses each garment is draped in, in batches that are simulated side by side. In between,
 * cloth blends towards whichever the body is nearest.
 */
export const JACKET_DRAPES = {
  /** On guard the other way round. Without it he would stand there in what he wears curled up in the air. */
  standingFacingLeft: [turned(GUARD)('left')],
  reaching: written(LIGHT_REACH, HEAVY_REACH),
  followingUp: written(BODY_REACH, HOOK_REACH),
  /** His fist on its way back and then up. Without these it would borrow the way it hangs when he is curled up in the air. */
  windingUp: written(overhand(0.08), overhand(0.235)),
  swinging: written(HEAVY_WINDUP, HEAVY_OVER),
  foldedAfterIt: written(overhand(0.46)),
  low: written(CROUCHED),
  walking: written(during({ legs: 'walk-forward', legsTime: 0.14 })),
  jumping: written(during({ legs: 'jump', legsTime: highestAt(JUMP) })),
  landing: written(during({ legs: 'jump', legsTime: JUMP.touches + 0.06 })),
  drawing: written(DRAWING),
  /** His chest and belly full of smoke, both shoulders up. */
  ...eitherWay('full', { hands: 'trick', handsTime: 0.62 }),
  raising: written(during({ hands: 'trick', handsTime: 0.1 })),
  lowering: written(during({ hands: 'trick', handsTime: 0.77 })),
  recoiling: written(during({ hands: 'light', handsTime: 0.19 })),
  recovering: written(overhand(0.62)),
  lowCoil: written(LOW_HEAVY_WINDUP),
  lowPunches: written(LOW_LIGHT_REACH, LOW_HEAVY_REACH),
  ...eitherWay('chargedUp', charged(0.11), COILED_LOW),
  ...eitherWay('foldedAfterMore', FOLDED_OVER_HIS_BLOW, charged(0.48)),
  ...eitherWay('risen', RISEN),
  fromAbove: written(AIRBORNE_HEAVY_RAISED, AIRBORNE_HEAVY_REACH),
  openArms: written(SPLIT),
  shut: written(during({ legs: 'shut' }), during({ legs: 'shut-low' })),
  ...eitherWay('curled', { legs: 'over', legsTime: highestAt(OVER) }),
  /** Last with the stick held up in front of him. Borrowed from when he draws on it, his sleeve would gape in the crook of an arm that is half open. */
  ...eitherWay('atEase', { legs: 'won', legsTime: 0.6 }, { legs: 'won', legsTime: 1.6 }, { legs: 'won', legsTime: 4.2 }),
  ...eitherWay('shrugging', { legs: 'drawn', legsTime: 2.5 }),
  ...eitherWay('outOfBreath', { legs: 'lost', legsTime: 1.1 }),
  thrownBack: written(during({ reel: { name: 'head-heavy', time: 0.13 } })),
  foldedOver: written(during({ reel: { name: 'body-heavy', time: 0.2 } })),
  /** His hand on its way to the other man, who isn't there. */
  ...posedEitherWay('reachingForHim', turned(MOVES.throws.reaches)),
  /** Each by itself: his arms go so far from one to the next that a sleeve crushed in one would stay so in all that follow. */
  /** The other way round the cloth tears on top of the arm he holds on with, and hangs whole when it is left to blend. */
  takingHoldFacingLeft: [throwingHim(0)('left')],
  ...posedEitherWay('sinking', throwingHim(BELLY_THROWS.sinks)),
  ...posedEitherWay('hurlingHim', throwingHim(BELLY_THROWS.hurls)),
  ...posedEitherWay('lookingUp', throwingHim(BELLY_THROWS.looksUp)),
  ...posedEitherWay('windingUpBelly', throwingHim(BELLY_THROWS.windsUp)),
  ...posedEitherWay('bellyOut', throwingHim(BELLY_THROWS.meets)),
  ...posedEitherWay('tuggingIt', throwingHim(BELLY_THROWS.tugs)),
  ...posedEitherWay('thrown', ...[ANKLES_THROWN.topples, ANKLES_THROWN.held].map(thrown)),
  ...posedEitherWay('swung', swungRound),
  ...posedEitherWay('letGo', ...[ANKLES_THROWN.flies, ANKLES_THROWN.lands].map(thrown)),
  ...posedEitherWay('flat', thrownForGood),
  ...posedEitherWay('rollingOver', thrown(ANKLES_THROWN.rollsOver)),
  ...posedEitherWay('onHisHand', thrown(ANKLES_THROWN.onHisHand)),
  ...posedEitherWay('kneeling', thrown(ANKLES_THROWN.kneels)),
  /** Folded deep in the air, on his way down on his seat. In what it would borrow for that, the hem of his jacket is gone. */
  ...posedEitherWay('foldedInTheAir', flooredBy(KICKED_IN_THE_BELLY, 0.31)),
  ...posedEitherWay('liftedOff', flooredBy(KNEED_FROM_BELOW, 0.32)),
  ...posedEitherWay('handUp', awayFromIt(AWAY_FROM_IT.handUp)),
  ...posedEitherWay('turning', awayFromIt(AWAY_FROM_IT.turning)),
  ...posedEitherWay('running', awayFromIt(AWAY_FROM_IT.running)),
  ...posedEitherWay('runningOn', awayFromIt(AWAY_FROM_IT.runningOn)),
  ...posedEitherWay('atThePillar', awayFromIt(AWAY_FROM_IT.atThePillar)),
  ...posedEitherWay('headBack', awayFromIt(AWAY_FROM_IT.headBack)),
  ...posedEitherWay('afterHim', awayFromIt(AWAY_FROM_IT.afterHim)),
  ...posedEitherWay('looksDown', awayFromIt(AWAY_FROM_IT.looksDown)),
  ...posedEitherWay('sideways', awayFromIt(AWAY_FROM_IT.sideways)),
  ...posedEitherWay('handOnHip', awayFromIt(AWAY_FROM_IT.handOnHip)),
  ...posedEitherWay('charging', ...[CHARGES.drives, CHARGES.hits].map(charging)),
  ...TO_THE_FLOOR,
  // As his hands get to his belly: once they are in under the hem, it would stay up on his fist.
  ...outCold(0.3),
} satisfies Drapes;

/** After the belly has met him he straightens up. Halfway there, the seat that was crushed up as he leant back would stand out behind him like a tail. */
const STRAIGHTENS = BELLY_THROWS.meets + 0.18;
/** A little after he has knelt down. Draped with his knee bent any further, the cloth behind it would open out into a flap as he gets up. */
const GETS_UP = ANKLES_THROWN.kneels + 0.08;

/** The ones that crush his trousers into folds so narrow that they stand out as knobs, with pits between them. */
export const CRUSHED_TROUSER_DRAPES = {
  ...posedEitherWay('bellyOut', throwingHim(BELLY_THROWS.meets)),
  ...posedEitherWay('straightening', throwingHim(STRAIGHTENS)),
  ...posedEitherWay('onHisHand', thrown(ANKLES_THROWN.onHisHand)),
  ...posedEitherWay('gettingUp', thrown(GETS_UP)),
} satisfies Drapes;

export const LOOSE_TROUSER_DRAPES = {
  lunging: written(HEAVY_WINDUP, HEAVY_REACH),
  ...eitherWay('steppingUp', { legs: 'crouch', hands: 'heavy', handsTime: 0.217 }, RISEN),
  ...eitherWay('bentForMore', COILED_LOW, FOLDED_OVER_HIS_BLOW),
  walkingIntoIt: written(walkingIntoIt()),
  walking: written(during({ legs: 'walk-forward', legsTime: 0.135 }), during({ legs: 'walk-back', legsTime: 0.13 })),
  low: written(CROUCHED, TUCKED),
  ...eitherWay('curled', { legs: 'over', legsTime: highestAt(OVER) }),
  leaping: written(LEAPING_UP, OPENING_OUT, SPLIT),
  ...posedEitherWay('throwing', ...[BELLY_THROWS.sinks, BELLY_THROWS.windsUp].map(throwingHim)),
  ...posedEitherWay('thrown', ...[ANKLES_THROWN.topples, ANKLES_THROWN.held].map(thrown)),
  ...posedEitherWay('swung', swungRound),
  ...posedEitherWay('flat', thrownForGood),
  ...posedEitherWay('turning', awayFromIt(AWAY_FROM_IT.turning)),
  ...posedEitherWay('running', awayFromIt(AWAY_FROM_IT.running)),
  ...posedEitherWay('runningOn', awayFromIt(AWAY_FROM_IT.runningOn)),
  ...posedEitherWay('afterHim', awayFromIt(AWAY_FROM_IT.afterHim)),
  ...posedEitherWay('charging', ...[CHARGES.drives, CHARGES.hits].map(charging)),
  staggering: written(during({ reel: { name: 'head-heavy', time: 0.2 } }), during({ reel: { name: 'body-heavy', time: 0.2 } })),
  ...TO_THE_FLOOR,
  // Down on one knee.
  ...outCold(0.55),
} satisfies Drapes;

export const TROUSER_DRAPES = { ...LOOSE_TROUSER_DRAPES, ...CRUSHED_TROUSER_DRAPES } satisfies Drapes;
