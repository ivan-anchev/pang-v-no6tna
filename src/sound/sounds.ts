
/** Whose voice, steps and smoke are heard. */
export type Man = 'xiao-pang' | 'no6tna';

/** What a blow lands on, as it sounds: a man is hollow from his chest to his belly. */
export type Struck = 'face' | 'body' | 'legs' | 'guard';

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
  | 'call-round' | 'call-fight' | 'call-knock-out'
  | 'stamp' | 'tick';
