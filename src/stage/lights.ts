import { BoxGeometry, Color, DirectionalLight, Mesh, MeshBasicMaterial, Scene, Vector3, type Texture } from 'three';
import { PMREMGenerator, type WebGPURenderer } from 'three/webgpu';
import { castSoftShadows } from './soft-shadow';

const KEY_LIGHT_AT = new Vector3(2.6, 4.2, 3.6);
/** A soft box about 60 cm across. */
const KEY_LAMP = 0.05;
const SHADOW_MAP_SIZE = 4096;
/** Half the width of the picture the key light takes of him and his shadow, in metres. */
const SHADOW_REACH = 2.6;

export interface Lights {
  /** The one big lamp in front. The set is lit by this one alone. */
  readonly key: DirectionalLight;
  /** Lamps behind him that pick out his edges, kept off the set as a photographer would. */
  readonly rims: readonly DirectionalLight[];
  /** Keeps the shadows sharp around whoever is `x` metres along the stage. */
  follow: (x: number) => void;
}

export function createLights(): Lights {
  const key = createKeyLight();
  const rims = [
    createLight({ colour: 0xcfe0ff, intensity: 2.2, from: new Vector3(-3.2, 3.0, -3.0) }),
    createLight({ colour: 0xffe3cc, intensity: 1.2, from: new Vector3(3.4, 2.2, -2.6) }),
  ];
  return { key, rims, follow: (x) => (key.position.x = KEY_LIGHT_AT.x + wholeTexels(x)) };
}

function createLight({ colour, intensity, from }: { colour: number; intensity: number; from: Vector3 }): DirectionalLight {
  const light = new DirectionalLight(colour, intensity);
  light.position.copy(from);
  return light;
}

function createKeyLight(): DirectionalLight {
  const key = createLight({ colour: 0xfff1e2, intensity: 2.5, from: KEY_LIGHT_AT });
  key.castShadow = true;
  key.shadow.mapSize.set(SHADOW_MAP_SIZE, SHADOW_MAP_SIZE);
  key.shadow.bias = -0.0003;
  key.shadow.normalBias = 0.004;
  const { camera } = key.shadow;
  [camera.left, camera.right, camera.top, camera.bottom] = [-SHADOW_REACH, SHADOW_REACH, SHADOW_REACH, -SHADOW_REACH];
  [camera.near, camera.far] = [1, 12];
  castSoftShadows(key, KEY_LAMP);
  // The lamp keeps looking the same way as it goes along with him.
  key.add(key.target);
  key.target.position.set(0, 0.95, 0).sub(key.position);
  return key;
}

/** A step the shadow map can follow without its edges crawling: the light looks aslant, so a texel is this much further along the floor. */
function wholeTexels(x: number): number {
  const texel = (2 * SHADOW_REACH) / SHADOW_MAP_SIZE;
  const across = Math.hypot(KEY_LIGHT_AT.x, KEY_LIGHT_AT.z) / KEY_LIGHT_AT.z;
  return Math.round(x / (texel * across)) * texel * across;
}

/** Light from all round: a small room of glowing panels, which the sunglasses mirror. */
export function renderStudioLight(renderer: WebGPURenderer): Texture {
  const room = new Scene();
  room.background = new Color(0x1c1d20);
  const panel = (size: [number, number, number], at: [number, number, number], colour: number, strength: number) => {
    const material = new MeshBasicMaterial({ color: new Color(colour).multiplyScalar(strength) });
    const mesh = new Mesh(new BoxGeometry(...size), material);
    mesh.position.set(...at);
    mesh.lookAt(0, 0, 0);
    room.add(mesh);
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
