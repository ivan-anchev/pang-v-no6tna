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
  /** How much nearer than the furthest it reaches he wants the other man when he throws it, so that it lands well. */
  sure: number;
}

/** The same for everyone: each man's blows are fitted to these, so that nobody outreaches anybody. Two men who stand up to each other get about as near as 1.05 m. */
export const RANGE: Record<Blow, Record<Stance, Range>> = {
  light: {
    standing: { onTheSpot: 1.255, steps: 0, sure: 0.05 },
    low: { onTheSpot: 1.205, steps: 0, sure: 0.05 },
    airborne: { onTheSpot: 1.265, steps: 0, sure: 0.05 },
  },
  heavy: {
    // Enough to land on a man who leans back into a kick of his own.
    standing: { onTheSpot: 1.335, steps: 0.42, sure: 0.1 },
    low: { onTheSpot: 1.28, steps: 0.34, sure: 0.05 },
    airborne: { onTheSpot: 1.315, steps: 0, sure: 0.05 },
  },
};

/** How far off the other man has to be in the air, where he comes down at him from above, in metres. */
const ROOM_IN_THE_AIR = 1.15;

/** How far off the other man has to be for a blow to have room to go out, in metres: a quick one on the floor always has. */
export const roomFor = (blow: Blow, stance: Stance): number => (stance === 'airborne' ? ROOM_IN_THE_AIR : blow === 'heavy' ? strikesFrom(blow, stance) : 0);

/** How far off the other man has to be for a blow thrown on the spot to land well. */
export const strikesFrom = (blow: Blow, stance: Stance): number => RANGE[blow][stance].onTheSpot - RANGE[blow][stance].sure;
