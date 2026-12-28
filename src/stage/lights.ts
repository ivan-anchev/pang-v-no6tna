import { DirectionalLight, Vector3 } from 'three';
import { uniform } from 'three/tsl';
import { AIR } from './air';
import type { Facing } from '../character';
import { castSoftShadows } from './soft-shadow';

const SHADOW_MAP_SIZE = 4096;
/** What the key light is aimed at, above the floor. */
const CHEST = 0.95;

export interface Lamp {
  colour: number;
  intensity: number;
}

/** What lights the men in a place. */
export interface Lamps {
  /** The one big lamp in front of them. `width` is half its width over its distance: the wider, the softer its shadows. */
  key: Lamp & { width: number };
  /** One behind him, and one behind whatever he looks at. */
  rims: readonly [Lamp, Lamp];
  /** How strong the light from all round is. */
  allRound: number;
  /** Where they stand, seen from one man or from the middle between two, who face these ways. */
  at: (facing: readonly Facing[]) => { key: Vector3; rims: readonly [Vector3, Vector3] };
  /** Half the width of what the key light throws shadows on, in metres. */
  shadowReach: number;
}

/** What the key light is on, in metres along the stage and near the camera. It throws shadows as far round that as the place has it, unless more has to be seen at once: `reach` metres. */
export interface Lit {
  along: number;
  near?: number;
  reach?: number;
}

export interface Lights {
  /** The one big lamp in front. The set is lit by this one alone. */
  readonly key: DirectionalLight;
  /** Lamps behind him that pick out his edges, kept off the set as a photographer would. */
  readonly rims: readonly DirectionalLight[];
  /** Has the key light throw shadows on that part of the stage. */
  follow: (lit: Lit) => void;
  /** Swaps them for a place's. */
  swap: (lamps: Lamps) => void;
  /** Stands them in front of men who face these ways. */
  stand: (lamps: Lamps, facing: readonly Facing[]) => void;
}

export function createLights(): Lights {
  const lampWidth = uniform(0);
  const reach = uniform(1);
  const key = createKeyLight();
  castSoftShadows(key, lampWidth, reach);
  const rims = [new DirectionalLight(), new DirectionalLight()];
  for (const light of [key, ...rims]) light.layers.enable(AIR);
  const at = new Vector3();
  /** Half the width of what it throws shadows on in this place, in metres. */
  let usual = 1;
  const spread = (metres: number) => {
    reach.value = metres;
    const { camera } = key.shadow;
    [camera.left, camera.right, camera.top, camera.bottom] = [-metres, metres, metres, -metres];
    camera.updateProjectionMatrix();
  };
  return {
    key,
    rims,
    follow: ({ along, near = 0, reach: metres = usual }) => {
      if (metres !== reach.value) spread(metres);
      key.position.x = at.x + wholeTexels(along, at, (2 * reach.value) / key.shadow.mapSize.x);
      key.position.z = at.z + near;
    },
    swap: ({ key: { width, ...sun }, rims: behind, shadowReach }) => {
      lampWidth.value = width;
      usual = shadowReach;
      spread(shadowReach);
      shine(key, sun);
      for (const [i, rim] of rims.entries()) shine(rim, behind[i]!);
    },
    stand: ({ at: places }, facing) => {
      const { key: keyAt, rims: rimsAt } = places(facing);
      at.copy(keyAt);
      key.position.copy(at);
      key.target.position.set(0, CHEST, 0).sub(at);
      for (const [i, rim] of rims.entries()) rim.position.copy(rimsAt[i]!);
    },
  };
}

function shine(light: DirectionalLight, { colour, intensity }: Lamp): void {
  light.color.set(colour);
  light.intensity = intensity;
}

function createKeyLight(): DirectionalLight {
  const key = new DirectionalLight();
  key.castShadow = true;
  key.shadow.mapSize.set(SHADOW_MAP_SIZE, SHADOW_MAP_SIZE);
  key.shadow.bias = -0.00005;
  key.shadow.normalBias = 0.002;
  [key.shadow.camera.near, key.shadow.camera.far] = [1, 12];
  // The lamp keeps looking the same way as it goes along with him.
  key.add(key.target);
  return key;
}

/** A step the shadow map can follow without its edges crawling: the light looks aslant, so a `texel`, which is so many metres wide, is longer along the floor. */
function wholeTexels(x: number, from: Vector3, texel: number): number {
  const across = Math.hypot(from.x, from.z) / from.z;
  return Math.round(x / (texel * across)) * texel * across;
}
