import { BackSide, BoxGeometry, Color, Mesh, MeshBasicMaterial, Scene, SphereGeometry, type Texture } from 'three';
import { MeshBasicNodeMaterial, PMREMGenerator, type WebGPURenderer } from 'three/webgpu';
import { luminance, positionLocal, smoothstep, mix, vec3, vec4 } from 'three/tsl';
import { skyAt } from './nature/sky';
import { SUN } from './layout';

type Three = readonly [number, number, number];

/** The square as it lights the men and shows in their sunglasses: sky, sunlit stone, trees behind the camera, the monument and the town hall. */
export function renderSquare(renderer: WebGPURenderer): Texture {
  const square = new Scene();
  const up = positionLocal.normalize().y;
  const sky = new MeshBasicNodeMaterial({ side: BackSide });
  const glow = smoothstep(0.75, 1, positionLocal.normalize().dot(vec3(SUN.x, SUN.y, SUN.z)));
  const above = skyAt(up).mul(1.15).add(vec3(1, 0.93, 0.8).mul(glow).mul(1.3)).add(vec3(0.2, 0.19, 0.17));
  // As blue as it is, it would turn skin violet in the shade.
  const softened = mix(above, vec3(luminance(above)).mul(vec3(1.06, 1, 0.92)), 0.6);
  sky.colorNode = vec4(mix(vec3(0.42, 0.4, 0.37), softened, smoothstep(-0.02, 0.02, up)), 1);
  square.add(new Mesh(new SphereGeometry(90, 32, 24), sky));
  const block = (size: Three, at: Three, colour: number, strength = 1) => {
    const mesh = new Mesh(new BoxGeometry(...size), new MeshBasicMaterial({ color: new Color(colour).multiplyScalar(strength) }));
    mesh.position.set(...at);
    square.add(mesh);
  };
  block([2, 7.6, 2], [2, 3.8, -11], 0x8d8a83);
  block([8, 34, 10], [-28, 15, -90], 0xddd5c6);
  block([40, 12, 8], [0, 3, -84], 0xd0c7b6);
  // Trees with houses between them behind the camera.
  for (const [x, high, colour] of [[-30, 11, 0x3f5a2a], [-17, 13, 0x55702f], [-6, 9, 0xd2cabb], [8, 12, 0x46622c], [20, 14, 0x55702f], [33, 10, 0xd2cabb]] as const) block([12, high, 6], [x, high / 2 - 1.5, 34], colour, 0.9);
  const generator = new PMREMGenerator(renderer);
  const { texture } = generator.fromScene(square, 0.01, 0.1, 200);
  generator.dispose();
  return texture;
}
