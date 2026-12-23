import {
  ACESFilmicToneMapping, BackSide, BoxGeometry, Color, DirectionalLight, LatheGeometry, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, PCFShadowMap, PMREMGenerator, Scene, Vector2, WebGLRenderer, type Texture,
} from 'three';

export function createRenderer(): WebGLRenderer {
  const renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  return renderer;
}

/** A neutral photo studio: a seamless grey sweep, one big key light, two rims, and soft boxes to reflect. */
export function createStage(renderer: WebGLRenderer): Scene {
  const scene = new Scene();
  scene.environment = renderStudioLight(renderer);
  scene.environmentIntensity = 0.55;
  scene.add(createSweep(), createKeyLight(), ...createRimLights());
  return scene;
}

function createSweep(): Mesh {
  const floorRadius = 6;
  const bend = 2.2;
  const profile = [new Vector2(0, 0), new Vector2(floorRadius - bend, 0)];
  for (let i = 1; i <= 24; i++) {
    const angle = (i / 24) * (Math.PI / 2);
    profile.push(new Vector2(floorRadius - bend + Math.sin(angle) * bend, bend - Math.cos(angle) * bend));
  }
  profile.push(new Vector2(floorRadius, 9));
  const sweep = new Mesh(new LatheGeometry(profile, 1024), new MeshStandardMaterial({
    color: 0x74767a, roughness: 0.95, side: BackSide, dithering: true,
    // Even ambient light: the coarse environment map would leave bands across a plain wall.
    envMapIntensity: 0, emissive: 0x74767a, emissiveIntensity: 0.4,
  }));
  sweep.receiveShadow = true;
  return sweep;
}

function createKeyLight(): DirectionalLight {
  const key = new DirectionalLight(0xfff1e2, 3.1);
  key.position.set(2.6, 4.2, 3.6);
  key.target.position.set(0, 0.95, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(4096, 4096);
  key.shadow.radius = 6;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.006;
  const { camera } = key.shadow;
  // Takes in the whole stretch of floor he moves on.
  [camera.left, camera.right, camera.top, camera.bottom] = [-2.6, 2.6, 2, -2];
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
