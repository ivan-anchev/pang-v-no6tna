
/** Whose voice, steps and smoke are heard. */
export type Man = 'xiao-pang' | 'no6tna';

/** What a blow lands on, as it sounds: a man is hollow from his chest to his belly. */
export type Struck = 'face' | 'body' | 'legs' | 'guard';

/** What somebody could call out over the loudspeakers. Nobody has recorded it yet: until a file of that name is in `calls/`, only the bell and the drum are heard. */
export const CALLS = ['say-round-one', 'say-round-two', 'say-round-three', 'say-fight', 'say-knock-out', 'say-time', 'say-draw'] as const;
export type Call = (typeof CALLS)[number];

/** How hard a blow sounds. */
export type Weight = 'light' | 'heavy';

/** Every sound there is, by the name its takes have in `takes/`. */
export type Sound =
  | `${Struck | 'swing'}-${Weight}` | 'last-blow'
  | 'rush' | 'smoke-burst'
  | `swing-${'leg' | 'knee' | 'shoulder'}` | 'ram' | 'cloth'
  | `${'grab' | 'huff' | 'slam' | 'winded'}-${Man}` | 'shove-off'
  | 'hurl' | 'whirl' | 'belly' | 'scrape'
  | `step-${Man}` | 'push-off' | 'landing' | 'fall-body' | 'fall-limb'
  | `${'effort' | 'pain' | 'out' | 'laugh' | 'breath'}-${Man}`
  | 'grunt-xiao-pang' | 'groan-xiao-pang' | 'yell-no6tna' | 'click-xiao-pang' | `${'draw' | 'smoke'}-${Man}`
  | 'stream' | 'last-drops' | `sigh-${Man}` | 'zip'
  | 'air' | 'town' | 'bird' | 'bell'
  | 'call-round' | 'call-fight' | 'call-knock-out';
