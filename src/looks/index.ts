import type { Look } from './look';

export type { Look } from './look';

/** A look that can be picked. It is fetched when it is first wanted. */
export interface LookChoice {
  /** What the page's address calls it. */
  name: string;
  title: string;
  load: () => Promise<Look>;
}

/** In the order they come round. The game opens in the first one. */
export const LOOKS: readonly [LookChoice, ...LookChoice[]] = [
  { name: 'film', title: 'Animated film', load: async () => (await import('./film')).FILM },
  { name: 'realistic', title: 'Realistic', load: async () => (await import('./realistic')).REALISTIC },
  { name: 'painted', title: 'Painted', load: async () => (await import('./painted')).PAINTED },
  { name: 'comic', title: 'Comic', load: async () => (await import('./comic')).COMIC },
];

/** The one that comes round next. */
export const lookAfter = (look: LookChoice): LookChoice => LOOKS[(LOOKS.indexOf(look) + 1) % LOOKS.length]!;
