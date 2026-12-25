import { BoxGeometry, Color, Mesh, MeshBasicMaterial, Scene, type Texture } from 'three';
import { PMREMGenerator, type WebGPURenderer } from 'three/webgpu';
import { TOWARDS, type Facing } from '../../character';

/** Light from all round: a small room of glowing panels in front of men who face these ways, which their sunglasses mirror. */
export function renderPanels(renderer: WebGPURenderer, facing: readonly Facing[]): Texture {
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
