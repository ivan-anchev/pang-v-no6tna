import type { Drapes } from '../cloth/worn-garment';
import { drapeGarment, type DrapedOn } from './garment';
import type { BareSkin } from './bare-skin';
import type { GarmentPattern } from './pattern';

type Builders<Garment extends string, Name extends string> = Record<`${Garment} ${Name | 'atRest'}`, () => Float32Array[]>;

/** Who the garments hang on. His skin is only there once something is draped. */
interface Wearer extends Pick<DrapedOn, 'createRig' | 'base'> {
  skin?: () => BareSkin;
}

/** One builder for `base` and one for each batch of `drapes`, so that they can be simulated side by side. `hangingIn` puts what they make back together. `over` is what he wears on top of it. */
export function drapeBuilders<Garment extends string, Name extends string>(garment: Garment, pattern: GarmentPattern, { createRig, base, skin }: Wearer, drapes: Drapes<Name>, over?: GarmentPattern) {
  return Object.fromEntries(Object.entries<Drapes<Name>[Name]>({ atRest: [], ...drapes }).map(([name, postures]) => (
    [`${garment} ${name}`, () => drapeGarment(pattern, { createRig, base, postures, over, skin: skin?.() })]
  ))) as Builders<Garment, Name>;
}
