import { DirectionalLight, Vector3 } from 'three';
import { uniform } from 'three/tsl';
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

export interface Lights {
  /** The one big lamp in front. The set is lit by this one alone. */
  readonly key: DirectionalLight;
  /** Lamps behind him that pick out his edges, kept off the set as a photographer would. */
  readonly rims: readonly DirectionalLight[];
  /** Keeps the shadows sharp around whoever is `x` metres along the stage. */
  follow: (x: number) => void;
  /** Swaps them for a place's. `suns` shine like the key light. */
  swap: (lamps: Lamps, suns: readonly DirectionalLight[]) => void;
  /** Stands them in front of men who face these ways. */
  stand: (lamps: Lamps, facing: readonly Facing[]) => void;
}

export function createLights(): Lights {
  const lampWidth = uniform(0);
  const reach = uniform(1);
  const key = createKeyLight();
  castSoftShadows(key, lampWidth, reach);
  const rims = [new DirectionalLight(), new DirectionalLight()];
  const at = new Vector3();
  return {
    key,
    rims,
    follow: (x) => (key.position.x = at.x + wholeTexels(x, at, reach.value)),
    swap: ({ key: { width, ...sun }, rims: behind, shadowReach }, suns) => {
      lampWidth.value = width;
      reach.value = shadowReach;
      const { camera } = key.shadow;
      [camera.left, camera.right, camera.top, camera.bottom] = [-shadowReach, shadowReach, shadowReach, -shadowReach];
      camera.updateProjectionMatrix();
      for (const light of [key, ...suns]) shine(light, sun);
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
  key.shadow.bias = -0.0003;
  key.shadow.normalBias = 0.004;
  [key.shadow.camera.near, key.shadow.camera.far] = [1, 12];
  // The lamp keeps looking the same way as it goes along with him.
  key.add(key.target);
  return key;
}

/** A step the shadow map can follow without its edges crawling: the light looks aslant, so a texel is this much further along the floor. */
function wholeTexels(x: number, from: Vector3, reach: number): number {
  const texel = (2 * reach) / SHADOW_MAP_SIZE;
  const across = Math.hypot(from.x, from.z) / from.z;
  return Math.round(x / (texel * across)) * texel * across;
}
