import type { Node } from 'three/webgpu';
import { exp, mix, vec3 } from 'three/tsl';

/** What the sun lights up of the air in between, on a clear day in May, and after how many metres it is two thirds of what one sees. */
const HAZE = { after: 6000, colour: [0.5, 0.53, 0.46] } as const;

/** What is left of a colour after so many metres of air. */
export const hazy = (colour: Node<'vec3'>, away: Node<'float'>): Node<'vec3'> => mix(vec3(...HAZE.colour), colour, exp(away.div(-HAZE.after)));
