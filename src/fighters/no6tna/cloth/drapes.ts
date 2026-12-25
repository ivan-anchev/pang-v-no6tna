import { drapeGarment } from '../../../character/outfit/garment';
import type { GarmentPattern } from '../../../character/outfit/pattern';
import type { Posture } from '../../../character/rig/pose';
import { standingBody } from '../body/standing';
import { SHORTS } from '../outfit/shorts';
import { T_SHIRT } from '../outfit/t-shirt';
import { createCharacterRig } from '../rig';
import { BASE_DRAPE, SHIRT_DRAPES, SHORTS_DRAPES } from './drape-poses';

type Garment = 'shirt' | 'shorts';
type Builders<Of extends Garment, Name extends string> = Record<`${Of} ${Name | 'atRest'}`, () => Float32Array[]>;

const drape = (pattern: GarmentPattern, postures: readonly Posture[]) => () => drapeGarment(pattern, createCharacterRig(standingBody().hands), BASE_DRAPE, postures);

const buildersOf = <Of extends Garment, Name extends string>(garment: Of, pattern: GarmentPattern, postures: Record<Name, Posture>) => Object.fromEntries([
  [`${garment} atRest`, drape(pattern, [])],
  ...Object.entries<Posture>(postures).map(([name, posture]) => [`${garment} ${name}`, drape(pattern, [posture])]),
]) as Builders<Of, Name>;

/** Every way each garment hangs. They are simulated side by side, one builder each. */
export const DRAPE_BUILDERS = { ...buildersOf('shirt', T_SHIRT, SHIRT_DRAPES), ...buildersOf('shorts', SHORTS, SHORTS_DRAPES) };
