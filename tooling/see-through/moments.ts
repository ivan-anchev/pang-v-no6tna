import type { Actor } from '../../src/character';
import { FACINGS, builtFor, postureAway, postureFacing, type Facing } from '../../src/character/facing';
import { AT_REST, Animator, type Moment } from '../../src/character/motion/animator';
import { LEGS, type AskedLegs } from '../../src/character/motion/legs';
import type { MoveSet } from '../../src/character/motion/move-set';
import { HIT_HIGH, REELS, STRAIGHT_AT_HIM, type Floored, type Reel } from '../../src/character/motion/reel';
import type { Move } from '../../src/character/motion/track';
import { asSeenGoingIn } from '../../src/character/other-shoulder';
import type { Pose, Posture } from '../../src/character/rig/pose';
import type { Side } from '../../src/character/rig/skeleton';
import { headingAt } from '../../src/character/turning';
import { throwing } from '../../src/fighters/throws/at-grips';
import { THERE } from '../../src/game/breather';
import { goesAndComesBack, waits, type Act } from '../../src/game/breather/acting';
import { BREATHER } from '../../src/match/rules';
import type { Vec3 } from '../../src/geometry/sdf';

/** One moment of what a man does, and the way he faces in it. */
export interface Posed {
  name: string;
  facing: Facing;
  posture: Posture;
}

/** A man as his moves see him. */
export interface Mover {
  moves: MoveSet;
  guards: Side;
  stature: number;
}

type Unfaced = Omit<Posed, 'facing' | 'posture'> & { as: (facing: Facing) => Posture };

/** He is looked at this often in what he does, in seconds, and in what he takes time over or is much like what he does elsewhere. */
const OFTEN = 0.1;
const SELDOM = 0.3;
/** How long he is watched in what never ends, as when he is knocked out, in seconds. */
const LONGEST = 3.5;

/** How long there is something new to see in what his legs do, in seconds. */
const LASTS: Record<AskedLegs, number> = {
  stand: 3, 'walk-forward': 0.8, 'walk-back': 0.8, 'dash-forward': 0.5, 'dash-back': 0.5, crouch: 1.5, shut: 0.1, 'shut-low': 0.1, jump: 0.9, over: 1, leap: 1.1, won: 6, lost: 4, drawn: 4, enters: 4,
};
/** What he throws and draws from: how his legs have him as he starts, and since when. */
const STANCES = [{ legs: 'stand', since: 0 }, { legs: 'walk-forward', since: 0.1 }, { legs: 'walk-back', since: 0.1 }, { legs: 'crouch', since: 0 }, { legs: 'jump', since: 0.15 }] as const;
/** The ways a blow can come at him, as his poses see them: to his left, up, and the way he faces. */
const COMES = { straight: STRAIGHT_AT_HIM, 'from his left': [-0.8, 0, -0.6], 'from his right': [0.8, 0, -0.6], 'from below': [0, 0.8, -0.6], 'from above': [0, -0.8, -0.6] } satisfies Record<string, Vec3>;

/** Everything a man does, moment by moment, either way round. `other` is whom he throws. */
export function momentsOf(man: Mover, other: Mover): Posed[] {
  return [...onHisLegs(man), ...withHisHands(man), ...takingBlows(man), ...atGrips(man, other), ...away(man)]
    .flatMap(({ name, as }) => FACINGS.map((facing) => ({ name, facing, posture: as(facing) })));
}

const times = (until: number, step: number) => Array.from({ length: Math.floor(until / step) + 1 }, (_, i) => i * step);
const at = (what: string, time: number) => `${what} at ${time.toFixed(2)} s`;
const facingIt = ({ moves, guards }: Mover, pose: Pose) => (facing: Facing) => postureFacing(facing, guards, pose, moves.guard);

function during(moves: MoveSet, moment: Partial<Moment>): Pose {
  const animator = new Animator(moves);
  animator.seek({ ...AT_REST, ...moment });
  return animator.pose();
}

function onHisLegs(man: Mover): Unfaced[] {
  const legs = LEGS.filter((each) => each !== 'leap' || man.moves.leap);
  return legs.flatMap((each) => times(LASTS[each], LASTS[each] > 2 ? SELDOM : OFTEN).map((time) => (
    { name: at(each, time), as: facingIt(man, during(man.moves, { legs: each, legsTime: time })) }
  )));
}

function withHisHands(man: Mover): Unfaced[] {
  const { acts, charged, specials } = man.moves;
  const all = [
    ...acts.light.map((act, turn) => ({ what: `light ${turn + 1}`, act, moment: { hands: 'light', turn } as const })),
    { what: 'heavy', act: acts.heavy[0], moment: { hands: 'heavy' } as const },
    { what: 'charged heavy', act: charged, moment: { hands: 'heavy', charged: true } as const },
    { what: 'trick', act: acts.trick[0], moment: { hands: 'trick' } as const },
  ];
  const thrown = all.flatMap(({ what, act, moment }) => STANCES.flatMap(({ legs, since }) => (
    times(act[legs === 'crouch' ? 'low' : legs === 'jump' ? 'airborne' : 'standing'].duration, OFTEN).map((time) => (
      { name: at(`${what} from ${legs}`, time), as: facingIt(man, during(man.moves, { ...moment, handsTime: time, legs, legsTime: since + time })) }
    ))
  )));
  const allOfHim = Object.values(specials).flatMap(({ called, act, strikesWith }) => {
    const { create, reach } = act.footwork!.standing!;
    const moments = along(man, called, create(reach.free));
    return strikesWith === 'shoulder' ? moments.map(({ name, as }) => ({ name, as: (facing: Facing) => asSeenGoingIn(facing, man.guards, as(facing)) })) : moments;
  });
  return [...thrown, ...allOfHim];
}

function along(man: Mover, what: string, { duration, sample }: Move, often = OFTEN): Unfaced[] {
  return times(Math.min(duration, LONGEST), often).map((time) => ({ name: at(what, time), as: facingIt(man, sample(time)) }));
}

/** What floors a man otherwise than a blow to his head. */
const FLOORED: Record<string, Floored> = {
  'run over': { ...HIT_HIGH, carried: true },
  'kicked in the belly': { zone: 'belly', height: 'high', carried: false },
  'kneed from below': { zone: 'chest', height: 'rising', carried: false },
};

function takingBlows(man: Mover): Unfaced[] {
  const { reels } = man.moves;
  const taking = (what: string, { push, create }: Reel, floored = HIT_HIGH) => Object.entries(COMES).flatMap(([from, way]) => (
    along(man, `${what} ${from}`, create(-push / man.stature, way, 0, floored), way === STRAIGHT_AT_HIM ? OFTEN : SELDOM)
  ));
  const each = REELS.flatMap((name) => {
    const reel = reels[name];
    return 'standing' in reel ? [...taking(name, reel.standing), ...taking(`${name} low`, reel.low)] : taking(name, reel);
  });
  const floored = Object.entries(FLOORED).flatMap(([how, blow]) => [...taking(how, reels.aloft, blow), ...taking(`${how} for good`, reels['knockout-aloft'], { ...blow, carried: true })]);
  return [...each, ...floored];
}

function atGrips(man: Mover, other: Mover): Unfaced[] {
  const { throws } = man.moves;
  return [
    ...times(throws.throws(0).duration, OFTEN).map((time) => ({ name: at('throws him', time), as: (facing: Facing) => throwing(man, other, time, facing) })),
    { name: at('goes for a hold', 0), as: facingIt(man, throws.reaches) },
    ...along(man, 'is thrown', other.moves.throws.goesDown(0)),
    ...along(man, 'is thrown for good', other.moves.throws.goesDown(0, true)),
  ];
}

/** While one of the two is away for a moment: he who goes, all the way there and back, and he who waits. */
function away(man: Mover): Unfaced[] {
  const acting = (what: string, act: (actor: Actor) => Act): Unfaced[] => {
    const acts = { left: act(actorOf(man, 'left')), right: act(actorOf(man, 'right')) };
    return times(BREATHER.lasts, SELDOM).map((time) => ({
      name: at(what, time),
      as: (facing) => {
        const { pose, easily } = acts[facing](time);
        return postureAway(facing, man.guards, pose, man.moves.guard, easily);
      },
    }));
  };
  return [...acting('goes to the pillar', (actor) => goesAndComesBack(actor, { ...THERE, heading: Math.sign(actor.at.heading) * Math.PI })), ...acting('waits', waits)];
}

/** A man in the middle of the stage with his guard up, for whoever has him act from there. */
function actorOf({ moves, guards, stature }: Mover, facing: Facing): Actor {
  const spot = { along: 0, near: 0, up: 0, heading: headingAt(facing, 1) };
  return { pose: moves.guard, at: spot, build: builtFor(facing, { guards, stature }), guard: moves.guard, moves: moves.breather };
}
