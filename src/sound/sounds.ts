import type { Force } from '../fight/presence';

/** Whose voice, steps and smoke are heard. */
export type Man = 'xiao-pang' | 'no6tna';

/** What a blow lands on, as it sounds: a man is hollow from his chest to his belly. */
export type Struck = 'face' | 'body' | 'legs' | 'guard';

/** What the announcer has to say. Beyond the fifth, he calls a round without its number. */
export const ROUNDS = ['round-one', 'round-two', 'round-three', 'round-four', 'round-five'] as const;
type Call = (typeof ROUNDS)[number] | 'round' | 'fight' | 'knock-out' | 'time' | 'draw';

/** Every sound there is, by the name its takes have in `takes/`. */
export type Sound =
  | `${Struck}-${Force}` | 'last-blow'
  | 'swing-light' | 'swing-heavy' | 'swing-leg' | 'cloth'
  | `step-${Man}` | 'push-off' | 'landing' | 'fall-body' | 'fall-limb'
  | `${'effort' | 'pain' | 'out' | 'laugh' | 'breath'}-${Man}`
  | 'click-xiao-pang' | `${'draw' | 'smoke'}-${Man}`
  | 'air' | 'town' | 'bird' | 'bell'
  | `say-${Call}`;
