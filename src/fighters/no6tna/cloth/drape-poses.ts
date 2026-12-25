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

/** What each garment is draped in besides `BASE_DRAPE`. In between, cloth blends towards whichever the body is nearest. */
export const SHIRT_DRAPES = {
  ...bothWays({
    punching: { hands: 'light', handsTime: 0.095 },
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
    thrownBack: { reel: { name: 'head-heavy', time: 0.125 } },
    foldedOver: { reel: { name: 'body-heavy', time: 0.18 } },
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
    thrownBack: { reel: { name: 'head-heavy', time: 0.14 } },
    foldedOver: { reel: { name: 'body-heavy', time: 0.18 } },
  }),
  turned: [during({}, 'right')],
};
