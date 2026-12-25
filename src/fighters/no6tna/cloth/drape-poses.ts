import type { Drapes } from '../../../character/cloth/worn-garment';
import { FACINGS, postureFacing, type Facing } from '../../../character/facing';
import { AT_REST, Animator, type Moment } from '../../../character/motion/animator';
import type { Posture } from '../../../character/rig/pose';
import { MOVES } from '../motion';

/** The pose garments are stored in. Every drape starts from it, so folds stay where they were as he moves. */
export const BASE_DRAPE = MOVES.guard;

/** How he stands partway through something he does. */
function during(moment: Partial<Moment>, facing: Facing): Posture {
  const animator = new Animator(MOVES);
  animator.seek({ ...AT_REST, ...moment });
  return postureFacing(facing, 'R', animator.pose(), MOVES.guard);
}

/** Either way round, one builder each: his trunk and legs are quite another shape with the other foot in front. */
const bothWays = <Name extends string>(moments: Record<Name, Partial<Moment>>) => Object.fromEntries<readonly Posture[]>(
  (Object.entries(moments) as [Name, Partial<Moment>][]).flatMap(([name, moment]) => FACINGS.map((facing) => [`${name} ${facing}`, [during(moment, facing)]])),
) as Drapes<`${Name} ${Facing}`>;

const DOWN: Partial<Moment> = { legs: 'crouch', legsTime: 0 };
const ALOFT: Partial<Moment> = { legs: 'jump', legsTime: 0.28 };
/** From when he is swept off his feet until he rolls up onto them again. */
const ON_HIS_BACK = {
  falling: { reel: { name: 'sweep', time: 0.22 } },
  lying: { reel: { name: 'sweep', time: 0.54 } },
  rockingBack: { reel: { name: 'sweep', time: 0.74 } },
  rollingUp: { reel: { name: 'sweep', time: 0.87 } },
} satisfies Record<string, Partial<Moment>>;

const OVER_HIM: Partial<Moment> = { legs: 'over', legsTime: 0.55 };
/** Knocked out: down on his seat, down on one knee, and lying there on his back or on his side. */
const OUT_COLD = {
  seated: { reel: { name: 'knockout-high', time: 0.57 } },
  outCold: { reel: { name: 'knockout-high', time: 2 } },
  onHisKnee: { reel: { name: 'knockout-body', time: 0.48 } },
  onHisSide: { reel: { name: 'knockout-body', time: 2 } },
} satisfies Record<string, Partial<Moment>>;

/** What each garment is draped in besides `BASE_DRAPE`. In between, cloth blends towards whichever the body is nearest. */
export const SHIRT_DRAPES = {
  ...bothWays({
    punching: { hands: 'light', handsTime: 0.095 },
    punchingHisBody: { hands: 'light', handsTime: 0.095, turn: 1 },
    hooking: { hands: 'light', handsTime: 0.095, turn: 2 },
    chambered: { hands: 'heavy', handsTime: 0.325 },
    kicking: { hands: 'heavy', handsTime: 0.42 },
    down: DOWN,
    punchingLow: { ...DOWN, hands: 'light', handsTime: 0.095 },
    sweeping: { ...DOWN, hands: 'heavy', handsTime: 0.41 },
    aloft: ALOFT,
    punchingAloft: { ...ALOFT, hands: 'light', handsTime: 0.095 },
    kickingAloft: { ...ALOFT, hands: 'heavy', handsTime: 0.19 },
    landing: { legs: 'jump', legsTime: 0.57 },
    drawing: { hands: 'trick', handsTime: 0.4 },
    shut: { legs: 'shut' },
    shutLow: { legs: 'shut-low' },
    curled: OVER_HIM,
    atEase: { legs: 'won', legsTime: 2.2 },
    longHit: { legs: 'won', legsTime: 1.6 },
    forAir: { legs: 'lost', legsTime: 1.2 },
    spent: { legs: 'lost', legsTime: 1.75 },
    thrownBack: { reel: { name: 'head-heavy', time: 0.125 } },
    foldedOver: { reel: { name: 'body-heavy', time: 0.18 } },
    thrownBackLow: { ...DOWN, reel: { name: 'head-heavy', time: 0.24 } },
    foldedOverLow: { ...DOWN, reel: { name: 'body-heavy', time: 0.32 } },
    ...ON_HIS_BACK,
    ...OUT_COLD,
  }),
  turned: [during({}, 'right')],
};

export const SHORTS_DRAPES = {
  ...bothWays({
    trailing: { hands: 'heavy', handsTime: 0.2 },
    chambered: { hands: 'heavy', handsTime: 0.325 },
    snapping: { hands: 'heavy', handsTime: 0.36 },
    kicking: { hands: 'heavy', handsTime: 0.42 },
    folding: { hands: 'heavy', handsTime: 0.505 },
    down: DOWN,
    reachingOut: { ...DOWN, hands: 'heavy', handsTime: 0.29 },
    sweeping: { ...DOWN, hands: 'heavy', handsTime: 0.39 },
    sweptPast: { ...DOWN, hands: 'heavy', handsTime: 0.52 },
    aloft: ALOFT,
    snappingAloft: { ...ALOFT, hands: 'heavy', handsTime: 0.12 },
    kickingAloft: { ...ALOFT, hands: 'heavy', handsTime: 0.19 },
    foldingAloft: { ...ALOFT, hands: 'heavy', handsTime: 0.28 },
    curled: OVER_HIM,
    thrownBack: { reel: { name: 'head-heavy', time: 0.14 } },
    foldedOver: { reel: { name: 'body-heavy', time: 0.18 } },
    thrownBackLow: { ...DOWN, reel: { name: 'head-heavy', time: 0.24 } },
    ...ON_HIS_BACK,
    ...OUT_COLD,
  }),
  turned: [during({}, 'right')],
};
