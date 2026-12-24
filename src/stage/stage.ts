import {
  ACESFilmicToneMapping, BackSide, BoxGeometry, Color, DirectionalLight, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, PCFShadowMap, PMREMGenerator, PlaneGeometry, Scene, Vector2, Vector3, WebGLRenderer, type Texture,
} from 'three';

const SWEEP_SEGMENTS = 1024;

export function createRenderer(): WebGLRenderer {
  const renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  return renderer;
}

export interface Stage {
  readonly scene: Scene;
  /** Keeps the shadows sharp around whoever is `x` metres along the stage. */
  follow: (x: number) => void;
}

/** A neutral photo studio: a seamless grey sweep, one big key light, two rims, and soft boxes to reflect. Fighters use `reach` metres either way from its middle. */
export function createStage(renderer: WebGLRenderer, reach: number): Stage {
  const scene = new Scene();
  scene.environment = renderStudioLight(renderer);
  scene.environmentIntensity = 0.55;
  const key = createKeyLight();
  scene.add(createSweep(reach), createFloorMarks(reach), key, ...createRimLights());
  return { scene, follow: (x) => (key.position.x = KEY_LIGHT_AT.x + wholeTexels(x)) };
}

/** Half a round studio at either end, and a straight stretch of floor between them. */
function createSweep(reach: number): Mesh {
  const floorRadius = 6;
  const bend = 2.2;
  const profile = [new Vector2(0, 0), new Vector2(floorRadius - bend, 0)];
  for (let i = 1; i <= 24; i++) {
    const angle = (i / 24) * (Math.PI / 2);
    profile.push(new Vector2(floorRadius - bend + Math.sin(angle) * bend, bend - Math.cos(angle) * bend));
  }
  profile.push(new Vector2(floorRadius, 9));
  const geometry = new LatheGeometry(profile, SWEEP_SEGMENTS);
  const position = geometry.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const turn = (Math.floor(i / profile.length) / SWEEP_SEGMENTS) * 2 * Math.PI;
    // Half a segment on, so that no edge of the mesh lies in the middle, where the two halves part.
    position.setX(i, position.getX(i) + reach * Math.sign(Math.sin(turn + Math.PI / SWEEP_SEGMENTS)));
  }
  const sweep = new Mesh(geometry, new MeshStandardMaterial({
    color: 0x74767a, roughness: 0.95, side: BackSide, dithering: true,
    // Even ambient light: the coarse environment map would leave bands across a plain wall.
    envMapIntensity: 0, emissive: 0x74767a, emissiveIntensity: 0.4,
  }));
  sweep.receiveShadow = true;
  return sweep;
}

/** Strips of tape across the back of the floor, a metre apart, as a studio marks out distances. They show how fast he goes. */
function createFloorMarks(reach: number): InstancedMesh {
  const metres = Math.floor(reach) + 2;
  const tape = new PlaneGeometry(0.025, 0.3).rotateX(-Math.PI / 2);
  const marks = new InstancedMesh(tape, new MeshStandardMaterial({ color: 0x5b5d61, roughness: 0.9, envMapIntensity: 0, emissive: 0x5b5d61, emissiveIntensity: 0.3 }), 2 * metres + 1);
  for (let i = -metres; i <= metres; i++) marks.setMatrixAt(i + metres, new Matrix4().makeTranslation(i, 0.001, -0.75));
  marks.receiveShadow = true;
  return marks;
}

const KEY_LIGHT_AT = new Vector3(2.6, 4.2, 3.6);
const SHADOW_MAP_SIZE = 4096;
/** Half the width of the picture the key light takes of him and his shadow, in metres. */
const SHADOW_REACH = 2.6;

/** A step the shadow map can follow without its edges crawling: the light looks aslant, so a texel is this much further along the floor. */
function wholeTexels(x: number): number {
  const texel = (2 * SHADOW_REACH) / SHADOW_MAP_SIZE;
  const across = Math.hypot(KEY_LIGHT_AT.x, KEY_LIGHT_AT.z) / KEY_LIGHT_AT.z;
  return Math.round(x / (texel * across)) * texel * across;
}

function createKeyLight(): DirectionalLight {
  const key = new DirectionalLight(0xfff1e2, 3.1);
  key.position.copy(KEY_LIGHT_AT);
  key.target.position.set(0, 0.95, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(SHADOW_MAP_SIZE, SHADOW_MAP_SIZE);
  key.shadow.radius = 6;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.006;
  const { camera } = key.shadow;
  [camera.left, camera.right, camera.top, camera.bottom] = [-SHADOW_REACH, SHADOW_REACH, 2, -2];
  [camera.near, camera.far] = [1, 12];
  key.add(key.target);
  key.target.position.sub(key.position);
  return key;
}

function createRimLights(): DirectionalLight[] {
  return [
    { colour: 0xcfe0ff, intensity: 2.4, from: [-3.2, 3.0, -3.0] },
    { colour: 0xffe3cc, intensity: 1.3, from: [3.4, 2.2, -2.6] },
  ].map(({ colour, intensity, from }) => {
    const rim = new DirectionalLight(colour, intensity);
    rim.position.set(from[0]!, from[1]!, from[2]!);
    return rim;
  });
}

/** Image-based light from a small room of glowing panels; the sunglasses mirror these. */
function renderStudioLight(renderer: WebGLRenderer): Texture {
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
