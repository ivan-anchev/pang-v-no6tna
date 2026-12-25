import {
  BufferAttribute, Group, Matrix4, Mesh, MeshPhysicalMaterial, Object3D, type BufferGeometry, type Material, type SkinnedMesh,
} from 'three';
import { bindNeck } from '../body/neck';
import type { HeadLook } from '../definition';
import { Detail } from '../detail';
import type { Follower } from '../following';
import { coarserTriangles } from '../../geometry/coarser';
import { createHair } from '../hair/create-hair';
import { letPageDraw } from '../let-page-draw';
import { HairOnFace } from '../materials/hair';
import { createSkinMaterial } from '../materials/skin';
import { skinRelief } from '../materials/textures';
import { createEyeball, type EyeLook } from '../props/eyes';
import { cheekShare } from './cheeks';
import { Face } from './face';
import { CENTIMETRE } from './head-space';
import type { Likeness } from './load-likeness';
import { Swing } from './swing';
import { WideEyes } from './wide-eyes';

/** Teeth as they look in the shade of a mouth that hardly opens. */
const BEHIND_HIS_LIPS = 0x4a3a30;

export interface Head {
  /** Everything on the head that isn't skin, in head space. */
  fittings: Group;
  /** Teeth, gums and tongue, which only show from close by. */
  insideMouth: Object3D;
  detail: Detail;
  eyes: WideEyes;
  followers: readonly Follower[];
}

/** Puts a head together, piece by piece so that the page never stands still for long. `wear` ties its skin to his bones. */
export async function createHead(likeness: Likeness, look: HeadLook, wear: (skin: BufferGeometry, material: Material) => SkinnedMesh): Promise<Head> {
  const cheeks = new Swing(look.space, look.cheeks);
  const skin = wear(bindSkin(likeness.skin, look), createSkinMaterial(skinRelief('face'), {
    face: { ...likeness, cheeks: cheeks.offset, gives: (at) => cheekShare(look.space.fromCharacter(at)) },
  }));
  const detail = new Detail(skin.geometry, coarserSkin(skin.geometry));
  const eyes: Mesh[] = [];
  for (const anchor of likeness.eyes) {
    await letPageDraw();
    eyes.push(placeEyeball(anchor, look.eyes));
  }
  await letPageDraw();
  const insideMouth = new Group().add(
    new Mesh(likeness.teeth, new MeshPhysicalMaterial({ color: BEHIND_HIS_LIPS, roughness: 0.5, envMapIntensity: 0.2 })),
    new Mesh(likeness.gums, new MeshPhysicalMaterial({ color: 0x5a2522, roughness: 0.4 })),
  );
  const { regions, worn, followers } = look.createHair(cheeks);
  const onFace = new HairOnFace();
  const wideEyes = new WideEyes(skin.geometry, eyes, look.space);
  const hair = Object.entries(regions).map(([region, hairLook]) => {
    const strands = likeness.strands[region];
    if (!strands) throw new Error(`hair.pack has no "${region}"; run \`pnpm pack-hair\` again`);
    // Whatever moves when he blinks is round his eyes, unless something else already carries it.
    const carry = hairLook.carry ?? (strands.moves.blink && wideEyes.carry);
    return createHair(region, strands, carry ? { ...hairLook, carry } : hairLook, onFace);
  });
  return {
    fittings: new Group().add(...eyes, insideMouth, ...hair, ...worn),
    insideMouth,
    detail,
    eyes: wideEyes,
    followers: [new Face({ skin, eyes }), cheeks, onFace, ...followers],
  };
}

function placeEyeball(anchor: Object3D, look: EyeLook): Mesh {
  const eye = createEyeball(anchor.userData['radius'], look);
  eye.position.copy(anchor.position);
  return eye;
}

/** Moves the skin into character space and ties it to the bones. */
function bindSkin(skin: BufferGeometry, { space, neck }: HeadLook): BufferGeometry {
  const geometry = skin.clone().scale(CENTIMETRE, CENTIMETRE, CENTIMETRE).translate(...space.origin);
  const { indices, weights } = bindNeck(geometry.getAttribute('position').array, neck);
  for (const morphs of Object.values(geometry.morphAttributes))
    for (const morph of morphs) (morph as BufferAttribute).applyMatrix4(new Matrix4().makeScale(CENTIMETRE, CENTIMETRE, CENTIMETRE));
  geometry.setAttribute('skinIndex', new BufferAttribute(indices, 4));
  geometry.setAttribute('skinWeight', new BufferAttribute(weights, 4));
  return geometry;
}

/** Size of what is left out of his face from far off, in metres. */
const TOO_SMALL_FROM_AFAR = 0.0035;

/** The triangles of his skin that show from far off. */
function coarserSkin(skin: BufferGeometry): Uint32Array {
  const [positions, normals, uvs] = ['position', 'normal', 'uv'].map((name) => skin.getAttribute(name).array as Float32Array);
  return coarserTriangles({ positions: positions!, normals: normals!, uvs: uvs!, indices: Uint32Array.from(skin.index!.array) }, TOO_SMALL_FROM_AFAR);
}
