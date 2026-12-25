import { LinearMipmapLinearFilter, Mesh, SRGBColorSpace, TextureLoader, type BufferGeometry, type Object3D, type Texture } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { readSmallPack } from '../small-pack';
import type { PackedStrands } from '../hair/packed';

/** Made from private photos, so it stays out of the repository. The README says what belongs here. */
const folderOf = (name: string) => `/local-assets/${name}/`;

/** The reconstructed head, in head space. */
export interface Likeness {
  /**
   * Has `uv` for the maps below and `_surface`: roughness, ambient light, translucency, pore depth.
   * Its morphs are `FACE_MOVES`; the beard, brows and lashes have those that move them.
   */
  skin: BufferGeometry;
  teeth: BufferGeometry;
  gums: BufferGeometry;
  eyes: Object3D[];
  /** The line of tears where his lower lids touch his eyes. */
  tears: BufferGeometry;
  /** His hair, by region. */
  strands: Record<string, PackedStrands>;
  albedo: Texture;
  /** Fine height of the skin, 0.5 where it is level. */
  relief: Texture;
}

/** Resolves to null when this copy of the project doesn't have that fighter's private files. */
export async function loadLikeness(name: string): Promise<Likeness | null> {
  const folder = folderOf(name);
  const head = await fetch(`${folder}head.glb`);
  if (head.status === 404) return null;
  const [{ scene }, strands, albedo, relief] = await Promise.all([
    head.arrayBuffer().then((data) => new GLTFLoader().parseAsync(data, '')),
    loadHair(folder),
    loadMap(`${folder}albedo.jpg`),
    loadMap(`${folder}relief.png`),
  ]);
  albedo.colorSpace = SRGBColorSpace;
  return {
    skin: geometryOf(scene, 'skin'),
    teeth: geometryOf(scene, 'teeth'),
    gums: geometryOf(scene, 'gums'),
    tears: geometryOf(scene, 'tear'),
    eyes: ['eyeL', 'eyeR'].map((name) => nodeOf(scene, name)),
    strands,
    albedo,
    relief,
  };
}

async function loadHair(folder: string): Promise<Record<string, PackedStrands>> {
  const response = await fetch(`${folder}hair.pack`);
  if (!response.ok) throw new Error('The likeness has no hair.pack; make it with `pnpm pack-hair`');
  return readSmallPack<Record<string, PackedStrands>>(new Uint8Array(await response.arrayBuffer()));
}

async function loadMap(url: string): Promise<Texture> {
  const map = await new TextureLoader().loadAsync(url);
  map.flipY = false;
  map.minFilter = LinearMipmapLinearFilter;
  map.anisotropy = 8;
  return map;
}

function nodeOf(scene: Object3D, name: string): Object3D {
  const node = scene.getObjectByName(name);
  if (!node) throw new Error(`The likeness has no "${name}"; export it again`);
  return node;
}

function geometryOf(scene: Object3D, name: string): BufferGeometry {
  const node = nodeOf(scene, name);
  if (!(node instanceof Mesh)) throw new Error(`"${name}" in the likeness is not a mesh; export it again`);
  return node.geometry;
}
