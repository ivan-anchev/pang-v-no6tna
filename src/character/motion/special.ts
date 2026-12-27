import type { Height, Limb, SpecialName } from '../../fight/presence';
import { nothingFor, stepsInto, type Act, type Footwork } from './act';
import type { Pose } from '../rig/pose';
import { atTempo, nowAt, stridesAtPace, type Tempo } from './pace';
import type { StrikeWindow } from './strike-window';

/** The two ways to ask for a blow no other fighter has: with the key alone he goes up, and with forward held as well he goes ahead. */
export const SPECIALS = ['special-up', 'special-ahead'] as const;
export type Special = (typeof SPECIALS)[number];

/** A blow no other fighter has. */
export interface SpecialBlow {
  name: SpecialName;
  /** What the controls call it. */
  called: string;
  strikesWith: Limb;
  height: Height;
  /** When that is on its way to the other man, in seconds. */
  strikes: StrikeWindow;
  /** From when until when a blow doesn't stop him, in seconds, if any does not: the first one he takes in it, and no other. */
  shrugsOff?: Pick<StrikeWindow, 'from' | 'until'>;
  /** From when until when a blow that comes like that doesn't land on him, in seconds, if there is one. */
  slips?: Pick<StrikeWindow, 'from' | 'until'> & { height: Height };
  act: Act;
}

/** How a blow of that sort goes, and how far: he goes up to `goes` metres into it, and best has the other man `strikesFrom` metres off as he lands. */
export interface SpecialTempo extends Tempo {
  goes: number;
  strikesFrom: number;
}

/** How he is partway through one that takes him as far as it can, by when that moment was drawn. */
export function atFullReach({ act }: SpecialBlow, { pace }: Tempo, drawn: number): Pose {
  const { create, reach } = act.footwork!.standing!;
  return create(reach.free).sample(nowAt(pace, drawn));
}

/** A blow that all of him throws, on his feet even when he was down in a crouch and never in the air. His legs see it through, and `create` has everything he does, drawn `over` so many seconds. */
export function withAllOfHim({ goes, strikesFrom, ...tempo }: SpecialTempo, over: number, create: Footwork['create']): Act {
  const nothing = atTempo(tempo, nothingFor(over));
  const steps: Footwork = { ...stepsInto(stridesAtPace(tempo.pace, create), goes, strikesFrom), standsUp: true };
  return { standing: nothing, low: nothing, airborne: nothing, airTime: Infinity, footwork: { standing: steps, low: steps } };
}
