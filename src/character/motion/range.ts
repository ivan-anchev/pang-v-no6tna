import type { Stance } from './act';
import type { ActName } from './move-set';

/** What lands on the other man. */
export type Blow = Extract<ActName, 'light' | 'heavy'>;

/** How far off another man in his guard may stand for a blow to touch him, from place to place as it starts, in metres. */
export interface Range {
  /** From where he stands, as when he is held back. */
  onTheSpot: number;
  /** How much further the steps he takes into it carry him. He stays that much further forward. */
  steps: number;
}

/** The same for everyone: each man's blows are fitted to these, so that nobody outreaches anybody. Two men who stand up to each other get about as near as 1.05 m. */
export const RANGE: Record<Blow, Record<Stance, Range>> = {
  light: {
    standing: { onTheSpot: 1.255, steps: 0 },
    low: { onTheSpot: 1.205, steps: 0 },
    airborne: { onTheSpot: 1.19, steps: 0 },
  },
  heavy: {
    standing: { onTheSpot: 1.335, steps: 0.42 },
    low: { onTheSpot: 1.28, steps: 0.34 },
    airborne: { onTheSpot: 1.28, steps: 0 },
  },
};

/** How much nearer than the furthest a blow reaches he wants the other man when he throws it, in metres, so that it lands well. */
const SURE: Record<Blow, number> = { light: 0.05, heavy: 0.1 };

/** How far off the other man has to be for a blow thrown on the spot to land well. */
export const strikesFrom = (blow: Blow, stance: Stance): number => RANGE[blow][stance].onTheSpot - SURE[blow];
