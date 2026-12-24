import {
  BufferAttribute, Group, Matrix4, Mesh, MeshPhysicalMaterial, Object3D, type BufferGeometry,
} from 'three';
import type { Node } from 'three/webgpu';
import { float, smoothstep } from 'three/tsl';
import { bindNeck } from '../body/neck';
import { coarserTriangles } from '../../geometry/coarser';
import { createHair } from '../hair/create-hair';
import { HairMotion } from '../materials/hair';
import { createEyeball } from '../props/eyes';
import { CENTIMETRE, HEAD_ORIGIN } from './head-space';
import { cheekShare } from './cheeks';
import type { Likeness } from './load-likeness';

/** Where the bun starts and how far back it goes, along z in head space. */
const [TIED_AT, FURTHEST_BACK] = [-8.6, -14.5];

/** Teeth as they look in the shade of a mouth that hardly opens. */
const BEHIND_HIS_LIPS = 0x4a3a30;

/** Everything on the head that isn't skin, in head space. */
export interface HeadFittings {
  object: Group;
  eyes: Object3D[];
  /** Teeth, gums and tongue, which only show from close by. */
  insideMouth: Object3D;
  /** Swings what hangs loose at the back of his head. */
  hair: HairMotion;
  /** Moves the beard with the mouth and cheeks it grows on. */
  beard: HairMotion;
}

export function createHeadFittings(likeness: Likeness): HeadFittings {
  const object = new Group();
  const [hair, face] = [new HairMotion(), new HairMotion()];
  const { scalp, loose, bun, beard, brows } = likeness.strands;
  const eyes = likeness.eyes.map(placeEyeball);
  const insideMouth = new Group().add(
    new Mesh(likeness.teeth, new MeshPhysicalMaterial({ color: BEHIND_HIS_LIPS, roughness: 0.5, envMapIntensity: 0.2 })),
    new Mesh(likeness.gums, new MeshPhysicalMaterial({ color: 0x5a2522, roughness: 0.4 })),
  );
  object.add(
    ...eyes,
    insideMouth,
    createHair(scalp, { shine: 0.85, cover: 2, body: 'mass', loose: combedDown }, hair),
    createHair(loose, { shine: 0.9, cover: 1, body: 'wisps', loose: flyaway }, hair),
    createHair(bun, { shine: 0.85, cover: 2, body: 'mass', loose: hanging }, hair),
    createHair(beard, { shine: 0.35, cover: 1, body: 'wisps', loose: cheekShare }, face),
    createHair(brows, { shine: 0.35, cover: 1, body: 'wisps', loose: combedDown }, hair),
  );
  return { object, eyes, insideMouth, hair, beard: face };
}

const combedDown = () => float(0);
/** The bun gives more the further it hangs out from where it is tied. */
const hanging = (at: Node<'vec3'>) => smoothstep(FURTHEST_BACK, TIED_AT, at.z).oneMinus();
const flyaway = (_at: Node<'vec3'>, along: Node<'float'>) => along.mul(along).mul(0.8);

function placeEyeball(anchor: Object3D): Mesh {
  const eye = createEyeball(anchor.userData['radius']);
  eye.position.copy(anchor.position);
  return eye;
}

/** Moves the skin into character space and ties it to the bones. */
export function bindSkin(skin: BufferGeometry): BufferGeometry {
  const geometry = skin.clone().scale(CENTIMETRE, CENTIMETRE, CENTIMETRE).translate(...HEAD_ORIGIN);
  const { indices, weights } = bindNeck(geometry.getAttribute('position').array);
  for (const morphs of Object.values(geometry.morphAttributes))
    for (const morph of morphs) (morph as BufferAttribute).applyMatrix4(new Matrix4().makeScale(CENTIMETRE, CENTIMETRE, CENTIMETRE));
  geometry.setAttribute('skinIndex', new BufferAttribute(indices, 4));
  geometry.setAttribute('skinWeight', new BufferAttribute(weights, 4));
  return geometry;
}

/** Size of what is left out of his face from far off, in metres. */
const TOO_SMALL_FROM_AFAR = 0.0035;

/** The triangles of his skin that show from far off. */
export function coarserSkin(skin: BufferGeometry): Uint32Array {
  const [positions, normals, uvs] = ['position', 'normal', 'uv'].map((name) => skin.getAttribute(name).array as Float32Array);
  return coarserTriangles({ positions: positions!, normals: normals!, uvs: uvs!, indices: Uint32Array.from(skin.index!.array) }, TOO_SMALL_FROM_AFAR);
}
