import {
  BufferAttribute, Group, Matrix4, Mesh, MeshPhysicalMaterial, Object3D, type BufferGeometry, type Material, type SkinnedMesh,
} from 'three';
import { bindNeck } from '../body/neck';
import type { HeadLook } from '../definition';
import { Detail } from '../detail';
import type { Follower } from '../following';
import { coarserTriangles } from '../../geometry/coarser';
import { disposeOf } from '../dispose-of';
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
import type { OwnHead, Remodelling } from './remodel';

/** Teeth as they look in the shade of a mouth that hardly opens. */
const BEHIND_HIS_LIPS = 0x4a3a30;

/** What is changed when he gets another head. */
interface HeadParts {
  /** Tied to his bones. */
  skins: readonly SkinnedMesh[];
  eyes: readonly Object3D[];
  /** Everything else, his eyes too, in head space. */
  fittings: Group;
}

type Wear = (skin: BufferGeometry, material: Material) => SkinnedMesh;

/** Puts a head together, piece by piece so that the page never stands still for long. `wear` ties its skin to his bones. */
export async function createHead(likeness: Likeness, look: HeadLook, wear: Wear): Promise<Head> {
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
  const hair = Object.entries(regions).map(([region, hairLook]) => {
    const strands = likeness.strands[region];
    if (!strands) throw new Error(`hair.pack has no "${region}"; run \`pnpm pack-hair\` again`);
    return createHair(region, strands, hairLook, onFace);
  });
  const carries = Object.fromEntries(Object.entries(regions).map(([region, { carry }]) => [region, carry]));
  const own = { skins: [skin], eyes, fittings: new Group().add(...eyes, insideMouth, ...hair, ...worn) };
  return new Head({ likeness, look, carries }, own, { wear, trailing: [cheeks, onFace, ...followers], fineDetail: { detail, insideMouth } });
}

/** His head, which a look can swap for one of its own. */
export class Head {
  /** Everything on it that isn't skin, in head space, to hang on his head bone. */
  readonly object: Group;
  readonly followers: readonly Follower[];
  private readonly face: Face;
  private readonly body: Object3D;
  private readonly models = new Map<Remodelling, HeadParts>();
  private shown: HeadParts;

  constructor(
    private readonly his: OwnHead,
    private readonly own: HeadParts,
    private readonly made: { wear: Wear; trailing: readonly Follower[]; fineDetail: { detail: Detail; insideMouth: Object3D } },
  ) {
    this.shown = own;
    this.body = own.skins[0]!.parent!;
    this.object = his.look.space.groupOn('head').add(own.fittings);
    this.face = new Face(own);
    this.followers = [this.face, ...made.trailing];
  }

  /** Gives him the head that `remodelling` makes of his own, or his own back. */
  model(remodelling: Remodelling | null): void {
    const next = remodelling ? this.modelled(remodelling) : this.own;
    if (next === this.shown) return;
    for (const part of [...this.shown.skins, this.shown.fittings]) part.removeFromParent();
    this.body.add(...next.skins);
    this.object.add(next.fittings);
    this.face.showOn(next);
    this.shown = next;
  }

  seenClose(close: boolean): void {
    this.made.fineDetail.detail.show(close);
    this.made.fineDetail.insideMouth.visible = close;
  }

  dispose(): void {
    for (const { skins, fittings } of [this.own, ...this.models.values()]) for (const part of [...skins, fittings]) disposeOf(part);
  }

  private modelled(remodelling: Remodelling): HeadParts {
    const known = this.models.get(remodelling);
    if (known) return known;
    const { skins, eyes, fittings } = remodelling(this.his);
    const parts = { skins: skins.map(({ geometry, material }) => this.made.wear(bindSkin(geometry, this.his.look), material)), eyes, fittings: new Group().add(...eyes, ...fittings) };
    this.models.set(remodelling, parts);
    return parts;
  }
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
