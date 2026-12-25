import type { Place } from './place';

/** A place that can be picked. It is fetched when it is first wanted. */
export interface PlaceChoice {
  /** What the page's address calls it. */
  name: string;
  load: () => Promise<Place>;
}

const STUDIO: PlaceChoice = { name: 'studio', load: async () => (await import('./studio')).STUDIO };
const KOSTNITSA: PlaceChoice = { name: 'kostnitsa', load: async () => (await import('./kostnitsa')).KOSTNITSA };

export const PLACES: readonly PlaceChoice[] = [STUDIO, KOSTNITSA];

/** Where men are when nobody has said: one alone is looked at in the studio, and two fight outside. */
export const usualPlace = (men: number): PlaceChoice => (men > 1 ? KOSTNITSA : STUDIO);
