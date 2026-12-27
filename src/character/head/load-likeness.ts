import { SRGBColorSpace, type BufferGeometry, type Texture } from 'three';
import { aside } from '../aside';
import { loadHair, loadPack } from '../build/load-pack';
import type { PackedStrands, SweptStrands } from '../hair/packed';
import { loadTexture } from '../materials/load-texture';
import { learnActing, type Acting, type ActingPart } from './acting';
import { likenessFile } from './likeness-files';
import { geometryOf, type EyePlace, type PackedHead } from './packed-head';

/** The reconstructed head, in head space. */
export interface Likeness {
  /**
   * Has `uv` for the maps below and `_surface`: roughness, ambient light, translucency, pore depth.
   * Its morphs are `FACE_MOVES`, and those of what is behind his lips and lids are `ACTING_MOVES`.
   */
  skin: BufferGeometry;
  /** The triangles of his skin that show from far off. */
  fromAfar: Uint32Array;
  teeth: BufferGeometry;
  gums: BufferGeometry;
  eyes: EyePlace[];
  /** The line of tears where his lower lids touch his eyes. */
  tears: BufferGeometry;
  /** His hair, by region. */
  strands: Record<string, PackedStrands>;
  /** How the hair on his face goes along when he acts, by region. */
  swept: Record<string, SweptStrands>;
  albedo: Texture;
  /** Fine height of the skin, 0.5 where it is level. */
  relief: Texture;
}

/** Resolves to null when this copy of the project doesn't have that fighter's private files. */
export async function loadLikeness(name: string): Promise<Likeness | null> {
  const head = likenessFile(name, 'head.pack');
  if (!head) return null;
  const beside = (file: string): string => {
    const address = likenessFile(name, file);
    if (!address) throw new Error(`The likeness of ${name} has no ${file}`);
    return address;
  };
  const files = { hair: beside('hair.pack'), acting: beside('acting.pack'), albedo: beside('albedo.jpg'), relief: beside('relief.avif') };
  const [{ meshes, eyes }, strands, { parts, hair: swept }, albedo, relief] = await Promise.all([
    loadPack<PackedHead>(head),
    loadHair(files.hair),
    loadPack<Acting>(files.acting),
    loadMap(files.albedo),
    loadMap(files.relief),
  ]);
  albedo.colorSpace = SRGBColorSpace;
  const acts = (part: ActingPart) => {
    const geometry = geometryOf(meshes[part]);
    learnActing(geometry, parts[part]);
    return geometry;
  };
  const skin = acts('skin');
  return {
    skin,
    fromAfar: await coarserSkin(skin),
    teeth: acts('teeth'),
    gums: acts('gums'),
    tears: acts('tear'),
    eyes: [eyes.L, eyes.R],
    strands,
    swept,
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
