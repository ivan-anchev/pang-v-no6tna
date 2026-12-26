import type { Drapes } from '../cloth/worn-garment';
import type { Pose } from '../rig/pose';
import type { Rig } from '../rig/rig';
import { drapeGarment } from './garment';
import type { GarmentPattern } from './pattern';

type Builders<Garment extends string, Name extends string> = Record<`${Garment} ${Name | 'atRest'}`, () => Float32Array[]>;

/** One builder for `base` and one for each batch of `drapes`, so that they can be simulated side by side. `hangingIn` puts what they make back together. `over` is what he wears on top of it. */
export function drapeBuilders<Garment extends string, Name extends string>(garment: Garment, pattern: GarmentPattern, createRig: () => Rig, base: Pose, drapes: Drapes<Name>, over?: GarmentPattern) {
  return Object.fromEntries(Object.entries<Drapes<Name>[Name]>({ atRest: [], ...drapes }).map(([name, postures]) => (
    [`${garment} ${name}`, () => drapeGarment(pattern, { createRig, base, postures, over })]
  ))) as Builders<Garment, Name>;
}
