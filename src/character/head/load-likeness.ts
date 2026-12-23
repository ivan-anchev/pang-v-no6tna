import { LinearMipmapLinearFilter, Mesh, SRGBColorSpace, TextureLoader, type BufferGeometry, type Object3D, type Texture } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/** Made from private photos, so it stays out of the repository. The README says what belongs here. */
const LIKENESS_FOLDER = '/local-assets/xiao-pang/';

/** The reconstructed head, in head space. */
export interface Likeness {
  /**
   * Has `uv` for the maps below and `_surface`: roughness, ambient light, translucency, pore depth.
   * Its two morphs are his mouth closed round a stick, and pursed to blow; the beard has the same two.
   */
  skin: BufferGeometry;
  teeth: BufferGeometry;
  gums: BufferGeometry;
  eyes: Object3D[];
  /** Hairs as polylines, by where they grow. */
  strands: Record<HairRegion, BufferGeometry>;
  albedo: Texture;
  /** Fine height of the skin, 0.5 where it is level. */
  relief: Texture;
}

/** `loose` hairs escape the comb or thin out along the hairline, `bun` is the length wound up at the back, and `brows` include the lashes. */
export type HairRegion = 'scalp' | 'loose' | 'bun' | 'beard' | 'brows';

/** Resolves to null when this copy of the project doesn't have the private files. */
export async function loadLikeness(): Promise<Likeness | null> {
  const head = await fetch(`${LIKENESS_FOLDER}head.glb`);
  if (head.status === 404) return null;
  const [{ scene }, hair, albedo, relief] = await Promise.all([
    head.arrayBuffer().then((data) => new GLTFLoader().parseAsync(data, '')),
    new GLTFLoader().loadAsync(`${LIKENESS_FOLDER}hair.glb`),
    loadMap('albedo.jpg'),
    loadMap('relief.png'),
  ]);
  albedo.colorSpace = SRGBColorSpace;
  return {
    skin: geometryOf(scene, 'skin'),
    teeth: geometryOf(scene, 'teeth'),
    gums: geometryOf(scene, 'gums'),
    eyes: ['eyeL', 'eyeR'].map((name) => nodeOf(scene, name)),
    strands: {
      scalp: geometryOf(hair.scene, 'scalp'),
      loose: geometryOf(hair.scene, 'loose'),
      bun: geometryOf(hair.scene, 'bun'),
      beard: geometryOf(hair.scene, 'beard'),
      brows: geometryOf(hair.scene, 'brows'),
    },
    albedo,
    relief,
  };
}

async function loadMap(file: string): Promise<Texture> {
  const map = await new TextureLoader().loadAsync(LIKENESS_FOLDER + file);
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
