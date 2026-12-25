import { BoxGeometry, Color, DirectionalLight, Mesh, MeshBasicMaterial, Scene, Vector3, type Texture } from 'three';
import { PMREMGenerator, type Node, type WebGPURenderer } from 'three/webgpu';
import { uniform } from 'three/tsl';
import { TOWARDS, type Facing } from '../character';
import { castSoftShadows } from './soft-shadow';

const KEY_LIGHT_AT = new Vector3(2.6, 4.2, 3.6);
const SHADOW_MAP_SIZE = 4096;
/** Half the width of the picture the key light takes of him and his shadow, in metres. */
const SHADOW_REACH = 2.6;

interface Lamp {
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
const RIMS_AT = [new Vector3(-3.2, 3.0, -3.0), new Vector3(3.4, 2.2, -2.6)] as const;

export interface Lights {
  /** The one big lamp in front. The set is lit by this one alone. */
  readonly key: DirectionalLight;
  /** Lamps behind him that pick out his edges, kept off the set as a photographer would. */
  readonly rims: readonly DirectionalLight[];
  /** Keeps the shadows sharp around whoever is `x` metres along the stage. */
  follow: (x: number) => void;
  /** Puts them in front of men who face these ways. Two who face each other get the big one from halfway between. */
  light: (facing: readonly Facing[]) => void;
  /** Changes the lamps for others. */
  setTo: (lighting: Lighting) => void;
}

export function createLights(): Lights {
  const lampWidth = uniform(0);
  const key = createKeyLight(lampWidth);
  const rims = RIMS_AT.map(createLight);
  const at = new Vector3();
  return {
    key,
    rims,
    follow: (x) => (key.position.x = at.x + wholeTexels(x, at)),
    light: (facing) => {
      const way = facing.reduce((sum, each) => sum + TOWARDS[each], 0);
      at.copy(KEY_LIGHT_AT).setX(KEY_LIGHT_AT.x * way);
      key.position.copy(at);
      key.target.position.set(0, 0.95, 0).sub(at);
      for (const [i, rim] of rims.entries()) rim.position.copy(RIMS_AT[i]!).multiply(new Vector3(way || 1, 1, 1));
    },
    setTo: (lighting) => {
      lampWidth.value = lighting.key.width;
      for (const [light, { colour, intensity }] of [[key, lighting.key], ...rims.map((rim, i) => [rim, lighting.rims[i]!] as const)] as const) {
        light.color.set(colour);
        light.intensity = intensity;
      }
    },
  };
}

function createLight(from: Vector3): DirectionalLight {
  const light = new DirectionalLight();
  light.position.copy(from);
  return light;
}

function createKeyLight(width: Node<'float'>): DirectionalLight {
  const key = createLight(KEY_LIGHT_AT);
  key.castShadow = true;
  key.shadow.mapSize.set(SHADOW_MAP_SIZE, SHADOW_MAP_SIZE);
  key.shadow.bias = -0.0003;
  key.shadow.normalBias = 0.004;
  const { camera } = key.shadow;
  [camera.left, camera.right, camera.top, camera.bottom] = [-SHADOW_REACH, SHADOW_REACH, SHADOW_REACH, -SHADOW_REACH];
  [camera.near, camera.far] = [1, 12];
  castSoftShadows(key, width);
  // The lamp keeps looking the same way as it goes along with him.
  key.add(key.target);
  return key;
}

/** A step the shadow map can follow without its edges crawling: the light looks aslant, so a texel is this much further along the floor. */
function wholeTexels(x: number, from: Vector3): number {
  const texel = (2 * SHADOW_REACH) / SHADOW_MAP_SIZE;
  const across = Math.hypot(from.x, from.z) / from.z;
  return Math.round(x / (texel * across)) * texel * across;
}

/** Light from all round: a small room of glowing panels in front of men who face these ways, which their sunglasses mirror. */
export function renderStudioLight(renderer: WebGPURenderer, facing: readonly Facing[]): Texture {
  const room = new Scene();
  room.background = new Color(0x1c1d20);
  const panel = (size: [number, number, number], [x, y, z]: [number, number, number], colour: number, strength: number) => {
    // Two men share the light, so that each part of the room stays as bright as it is for one.
    const material = new MeshBasicMaterial({ color: new Color(colour).multiplyScalar(strength / (x === 0 ? 1 : facing.length)) });
    for (const way of x === 0 ? [1] : facing.map((each) => TOWARDS[each])) {
      const mesh = new Mesh(new BoxGeometry(...size), material);
      mesh.position.set(x * way, y, z);
      mesh.lookAt(0, 0, 0);
      room.add(mesh);
    }
  };
  panel([4.5, 3, 0.1], [4.5, 4.2, 5], 0xfff4e6, 7);
  // A wide window at eye height: the sunglasses always have something to mirror.
  for (const [row, strength] of [0.45, 0.8, 1.9, 3].entries())
    for (let angle = -1.3; angle < 1.3; angle += 0.25)
      panel([1.45, 1.75, 0.1], [7 * Math.cos(angle), -3.6 + row * 2, 7 * Math.sin(angle)], 0xf1f5ff, strength);
  panel([1.1, 5, 0.1], [-6, 1.8, 2.8], 0xdfe9ff, 5);
  panel([1.1, 5, 0.1], [6.5, 1.5, -3.5], 0xffffff, 4);
  panel([5, 1.2, 0.1], [0, 6, -4], 0xe8f0ff, 4);
  panel([14, 14, 0.1], [0, -5, 0], 0x8a8782, 0.42);
  panel([14, 14, 0.1], [0, 8, 0], 0x9aa0a8, 0.55);
  const generator = new PMREMGenerator(renderer);
  const { texture } = generator.fromScene(room, 0.015);
  generator.dispose();
  return texture;
}
