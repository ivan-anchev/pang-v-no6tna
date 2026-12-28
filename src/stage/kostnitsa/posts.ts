import { Mesh } from 'three';
import { MeshBasicNodeMaterial } from 'three/webgpu';
import { loadBytes } from './load';
import { cornerColours, readShape } from './shape';
import { POSTS } from './taken';

/** The lamps and flagpoles that stand about on the square, with the light on them in the colours of their corners. */
export async function createPosts(): Promise<Mesh> {
  const material = new MeshBasicNodeMaterial();
  material.colorNode = cornerColours();
  return new Mesh(readShape(await loadBytes(POSTS.name), POSTS, ['colours']), material);
}
