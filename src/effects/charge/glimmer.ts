import { Vector3 } from 'three';
import { vec3, vec4 } from 'three/tsl';
import { Slivers } from '../slivers';

/** How far its light can be seen round what glows, in metres, and how much nearer to the camera it is, so that what glows doesn't hide it. */
const [REACH, NEARER] = [0.021, 0.014];
/** What light it gives, and how quickly there is less of that away from the middle. */
const LIGHT = [5, 0.8, 0.05] as const;
const FADES = 4;

/** The light round something small that glows, as a lens sees it. From as far off as a fight is filmed the ember itself is smaller than a pixel. */
export class Glimmer {
  readonly object = new Slivers(1, ({ facing, own }) => vec4(vec3(...LIGHT).mul(facing.z.pow(FADES)).mul(own.x), 0));

  clear(): void {
    this.object.show(0);
  }

  /** It glows `at` a place now, so brightly, from 0 to 1. */
  shine(at: Vector3, glow: number): void {
    PLACE.copy(at).z += NEARER;
    this.object.put(0, PLACE, NOWHERE, { radius: REACH, waist: 1, own: [glow, 0, 0, 0] });
    this.object.show(glow > 0 ? 1 : 0);
  }
}

const [PLACE, NOWHERE] = [new Vector3(), new Vector3()];
