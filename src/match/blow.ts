import type { Verdict } from '../fight/exchange';
import { isFromBelow, type Force, type SpecialName, type Weight } from '../fight/presence';
import type { Hit } from '../fight/referee';
import { BEHIND, CHARGED, CHIPPED, COUNTER, DAMAGE, FREEZE, GUARD_STUN, HEAVY_TO_THE_HEAD, IN_A_ROW, KNOCKS_BACK, LOW_LIGHT_DAMAGE, RUN_OVER, STRING, STUN } from './rules';

/** How a blow finds the two of them, which decides what it does. */
export interface Finds {
  hit: Hit;
  /** Which of the blows only one of them has it is, if it is one. */
  special: SpecialName | null;
  /** How many he has taken in a row with it, without getting to do anything in between. */
  inARow: number;
  /** Whether it is the last of a string of quick ones. */
  endsString: boolean;
  /** Whether it catches him on his way into one of his own. */
  counters: boolean;
  /** Whether he who throws it has smoked for it. */
  charged: boolean;
}

/** Smoke makes a blow land like the next harder one. */
export const HARDER: Record<Force, Force> = { light: 'medium', medium: 'heavy', heavy: 'heavy' };

/** The last of a string of quick ones sends him out of reach, whether he got there by one string or by another. A charged one is no quick one any more. */
const isLast = ({ hit: { force }, inARow, endsString, charged }: Finds): boolean => force === 'light' && !charged && (inARow >= STRING || endsString);

const landsAs = (finds: Finds): Force | 'last' => (isLast(finds) ? 'last' : finds.charged ? HARDER[finds.hit.force] : finds.hit.force);

/** What a clean one takes off him. */
export function damageOf({ hit: { force, height, zone }, inARow, counters, charged }: Finds, thrower: Weight, taker: Weight): number {
  const fromAbove = force === 'heavy' && zone === 'head' && !isFromBelow(height);
  const full = force === 'light' && height === 'low' ? LOW_LIGHT_DAMAGE : DAMAGE[force] * (fromAbove ? HEAVY_TO_THE_HEAD : 1);
  const weighs = (force === 'heavy' ? thrower.heavies : 1) * taker.takes;
  return full * weighs * gainOf(counters, charged) * (IN_A_ROW[inARow - 1] ?? IN_A_ROW[IN_A_ROW.length - 1]!);
}

/** A counter and a charge don't multiply. */
const gainOf = (counters: boolean, charged: boolean): number => (
  counters && charged ? Math.max(COUNTER.damage, CHARGED.damage) + CHARGED.onACounter : counters ? COUNTER.damage : charged ? CHARGED.damage : 1
);

/** What one costs him who takes it on his guard. */
export const chippedBy = ({ hit: { force }, charged }: Finds): number => (charged ? CHARGED.chips : CHIPPED[force]);

const runsHimOver = ({ special }: Finds): boolean => special === 'shoulder-charge';

/** What the one does that finishes him, with so many metres clear `beyond` the end of the stage. */
export const finishing = (finds: Finds, beyond: number): Verdict => ({ kind: 'beaten', ...(runsHimOver(finds) && { sends: RUN_OVER.sends }), knocksOver: finds.special !== null, beyond, held: FREEZE.knockout });

/** What a clean one does to him, short of finishing him. */
export function landing(finds: Finds): Verdict {
  const { hit: { force }, special, inARow, counters, charged } = finds;
  if (runsHimOver(finds)) return { kind: 'falls', sends: RUN_OVER.sends, held: Math.max(RUN_OVER.freeze, counters ? COUNTER.freeze : 0) };
  const as = landsAs(finds);
  const held = force === 'heavy' && (counters || charged) ? Math.max(counters ? COUNTER.freeze : 0, charged ? CHARGED.freeze : 0) : FREEZE[as === 'last' ? force : as];
  if ((inARow >= STRING && as !== 'last') || (charged && force === 'heavy') || special) return { kind: 'falls', held };
  return { kind: 'reels', shoves: as === 'last' || charged, stun: STUN[as] + (counters ? COUNTER.stun : 0), back: KNOCKS_BACK.hit[as], held };
}

/** What one does to a man who has shut his guard. Smoke or none, that leaves him as free to answer. */
export function stopped(finds: Finds): Verdict & { kind: 'guards' } {
  const { hit: { force, height }, special, charged } = finds;
  const as = isLast(finds) ? 'last' : force === 'heavy' && isFromBelow(height) ? 'fromBelow' : force;
  const back = Math.max(charged ? CHARGED.pushes[force] : KNOCKS_BACK.guarded[as], runsHimOver(finds) ? RUN_OVER.pushes : 0);
  return { kind: 'guards', stun: GUARD_STUN[as], ...(special && BEHIND[special] !== undefined && { behind: BEHIND[special] }), back, held: FREEZE[charged ? HARDER[force] : force] };
}

/** How far a clean one parts them, in metres, whether he keeps his feet or not. */
export const partsBy = (finds: Finds): number => KNOCKS_BACK.hit[landsAs(finds)];
