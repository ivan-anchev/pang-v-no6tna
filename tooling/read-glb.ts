import { readFile } from 'node:fs/promises';
import { Mesh, type Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export async function readGlb(file: string): Promise<Object3D> {
  return (await new GLTFLoader().parseAsync(new Uint8Array(await readFile(file)).buffer, '')).scene;
}

/** Its meshes by name. */
export function meshesIn(scene: Object3D): Record<string, Mesh> {
  return Object.fromEntries(scene.children.filter((child) => child instanceof Mesh).map((mesh) => [mesh.name, mesh]));
}
