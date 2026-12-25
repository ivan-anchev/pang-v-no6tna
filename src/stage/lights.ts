import { Color, DirectionalLight, Vector3 } from 'three';
import { uniform } from 'three/tsl';
import type { Facing } from '../character';
import type { PlacedLamps } from './place';
import { castSoftShadows } from './soft-shadow';

const SHADOW_MAP_SIZE = 4096;
/** Half the width of what the key light can throw shadows on, in metres, before a place says otherwise. */
const SHADOW_REACH = 2.6;
/** What the key light is aimed at, above the floor. */
const CHEST = 0.95;

export interface Lamp {
  colour: number;
  intensity: number;
}

/** What the lamps are like. */
export interface Lighting {
  /** `width` is half the lamp's width over its distance: the wider, the softer its shadows. */
  key: Lamp & { width: number };
  /** One behind him, and one behind whatever he looks at. */
  rims: readonly [Lamp, Lamp];
  /** How strong the light from all round is. */
  allRound: number;
}

/** A soft box about 60 cm across, with a cool lamp and a warm one behind. */
export const STUDIO: Lighting = {
  key: { colour: 0xfff1e2, intensity: 2.3, width: 0.05 },
  rims: [{ colour: 0xcfe0ff, intensity: 2.2 }, { colour: 0xffe3cc, intensity: 1.2 }],
  allRound: 0.85,
};

export interface Lights {
  /** The one big lamp in front. The set is lit by this one alone. */
  readonly key: DirectionalLight;
  /** Lamps behind him that pick out his edges, kept off the set as a photographer would. */
  readonly rims: readonly DirectionalLight[];
  /** Keeps the shadows sharp around whoever is `x` metres along the stage. */
  follow: (x: number) => void;
  /** Stands them where a place has them for men who face these ways. */
  stand: (placed: PlacedLamps, facing: readonly Facing[]) => void;
  /** Changes the lamps for others, as they shine in that place. `suns` shine like the key light. */
  setTo: (lighting: Lighting, tint: PlacedLamps['tint'], suns: readonly DirectionalLight[]) => void;
}

export function createLights(): Lights {
  const lampWidth = uniform(0);
  const reach = uniform(SHADOW_REACH);
  const key = createKeyLight();
  castSoftShadows(key, lampWidth, reach);
  const rims = [new DirectionalLight(), new DirectionalLight()];
  const at = new Vector3();
  return {
    key,
    rims,
    follow: (x) => (key.position.x = at.x + wholeTexels(x, at, reach.value)),
    stand: ({ at: places, shadowReach }, facing) => {
      const { key: keyAt, rims: rimsAt } = places(facing);
      reach.value = shadowReach;
      at.copy(keyAt);
      key.position.copy(at);
      key.target.position.set(0, CHEST, 0).sub(at);
      const { camera } = key.shadow;
      [camera.left, camera.right, camera.top, camera.bottom] = [-shadowReach, shadowReach, shadowReach, -shadowReach];
      camera.updateProjectionMatrix();
      for (const [i, rim] of rims.entries()) rim.position.copy(rimsAt[i]!);
    },
    setTo: (lighting, tint, suns) => {
      lampWidth.value = lighting.key.width;
      for (const light of [key, ...suns]) shine(light, lighting.key, tint.key);
      for (const [i, rim] of rims.entries()) shine(rim, lighting.rims[i]!, tint.rims[i]!);
    },
  };
}

function shine(light: DirectionalLight, { colour, intensity }: Lamp, tint: Lamp): void {
  light.color.set(colour).multiply(new Color(tint.colour));
  light.intensity = intensity * tint.intensity;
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
