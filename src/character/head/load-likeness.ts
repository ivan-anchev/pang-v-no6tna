import { Mesh, SRGBColorSpace, type BufferGeometry, type Object3D, type Texture } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { aside } from '../aside';
import { loadPack } from '../build/load-pack';
import type { PackedStrands } from '../hair/packed';
import { loadTexture } from '../materials/load-texture';

/** Made from private photos, so it stays out of the repository. The README says what belongs here. */
const folderOf = (name: string) => `/local-assets/${name}/`;

/** The reconstructed head, in head space. */
export interface Likeness {
  /**
   * Has `uv` for the maps below and `_surface`: roughness, ambient light, translucency, pore depth.
   * Its morphs are `FACE_MOVES`; the beard, brows and lashes have those that move them.
   */
  skin: BufferGeometry;
  /** The triangles of his skin that show from far off. */
  fromAfar: Uint32Array;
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
    loadPack<Record<string, PackedStrands>>(`${folder}hair.pack`),
    loadMap(`${folder}albedo.jpg`),
    loadMap(`${folder}relief.png`),
  ]);
  albedo.colorSpace = SRGBColorSpace;
  const skin = geometryOf(scene, 'skin');
  return {
    skin,
    fromAfar: await coarserSkin(skin),
    teeth: geometryOf(scene, 'teeth'),
    gums: geometryOf(scene, 'gums'),
    tears: geometryOf(scene, 'tear'),
    eyes: ['eyeL', 'eyeR'].map((name) => nodeOf(scene, name)),
    strands,
    albedo,
    relief,
  };
}

async function loadMap(url: string): Promise<Texture> {
  const map = await loadTexture(url);
  map.flipY = false;
  return map;
}

/** Size of what is left out of his face from far off, in centimetres. */
const TOO_SMALL_FROM_AFAR = 0.35;

function coarserSkin(skin: BufferGeometry): Promise<Uint32Array> {
  const [positions, normals, uvs] = ['position', 'normal', 'uv'].map((name) => skin.getAttribute(name).array as Float32Array);
  return aside('coarserTriangles', { positions: positions!, normals: normals!, uvs: uvs!, indices: Uint32Array.from(skin.index!.array) }, TOO_SMALL_FROM_AFAR);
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
