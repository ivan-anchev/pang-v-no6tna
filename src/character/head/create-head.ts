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
import { HairOnFace, type HairRegion } from '../materials/hair';
import { createSkinMaterial, type Sagging } from '../materials/skin';
import { skinRelief } from '../materials/textures';
import { createEyeball, type EyeLook } from '../props/eyes';
import { cheekShare } from './cheeks';
import { Face } from './face';
import { CENTIMETRE } from './head-space';
import type { Likeness } from './load-likeness';
import { Swing } from './swing';
import type { OwnHead, Remodelling } from './remodel';

/** A tooth where most light falls on it. Every point of them keeps how much darker it is. */
const TOOTH = 0xc9c0b0;

/** What is changed when he gets another head. */
interface HeadParts {
  /** Tied to his bones. */
  skins: readonly SkinnedMesh[];
  eyes: readonly Object3D[];
  /** Everything else, his eyes too, in head space. */
  fittings: Group;
  /** Shows what is too fine to be seen from far off, or leaves it out. */
  seenClose?: (close: boolean) => void;
}

/** Adds a skin to his body and ties it to his bones. */
type Wear = (skin: BufferGeometry, material: Material) => SkinnedMesh;

/** `wear` ties the skin of his head to his bones. */
export function createHead(likeness: Likeness, look: HeadLook, wear: Wear): Head {
  const cheeks = new Swing(look.space, look.cheeks);
  const { regions, worn, followers } = look.createHair(cheeks);
  const onFace = new HairOnFace();
  const sagging: Sagging = { cheeks: cheeks.offset, gives: (at) => cheekShare(look.space.fromCharacter(at)) };
  const makeHair = (faintest?: number) => (Object.keys(regions) as HairRegion[]).map((region) => {
    const strands = likeness.strands[region];
    if (!strands) throw new Error(`hair.pack has no "${region}"; run \`pnpm pack-hair\` again`);
    return createHair(region, strands, { faintest, ...regions[region]! }, onFace);
  });
  const makeOwn = (): HeadParts => {
    const skin = wear(bindSkin(likeness.skin, look), createSkinMaterial(skinRelief('face'), {
      face: { ...likeness, ...sagging },
    }));
    const detail = new Detail(skin.geometry, coarserSkin(skin.geometry));
    const eyes = likeness.eyes.map((anchor) => placeEyeball(anchor, look.eyes));
    const insideMouth = new Group().add(
      new Mesh(likeness.teeth, new MeshPhysicalMaterial({ color: TOOTH, vertexColors: true, roughness: 0.42, envMapIntensity: 0.25 })),
      new Mesh(likeness.gums, new MeshPhysicalMaterial({ color: 0x5a2522, roughness: 0.4 })),
    );
    const seenClose = (close: boolean) => {
      detail.show(close);
      insideMouth.visible = close;
    };
    return { skins: [skin], eyes, fittings: new Group().add(...eyes, insideMouth, ...makeHair(), ...worn), seenClose };
  };
  const carries = Object.fromEntries(Object.entries(regions).map(([region, { carry }]) => [region, carry]));
  return new Head({ likeness, look, carries, cheeks: sagging, makeHair }, makeOwn, wear, [cheeks, onFace, ...followers]);
}

/** His head, which a look can swap for one of its own. Neither is there until `model` first asks for it, as each takes a while to make. */
export class Head {
  /** Everything on it that isn't skin, in head space, to hang on his head bone. */
  readonly object: Group;
  readonly followers: readonly Follower[];
  private readonly face = new Face({ skins: [], eyes: [] });
  /** Every head he has had, his own under `null`. */
  private readonly made = new Map<Remodelling | null, HeadParts>();
  private shown: HeadParts | null = null;
  private close = true;

  constructor(private readonly his: OwnHead, private readonly makeOwn: () => HeadParts, private readonly wear: Wear, trailing: readonly Follower[]) {
    this.object = his.look.space.groupOn('head');
    this.followers = [this.face, ...trailing];
  }

  /** Gives him the head that `remodelling` makes of his own, or his own. */
  model(remodelling: Remodelling | null): void {
    const next = this.made.get(remodelling) ?? this.make(remodelling);
    if (next === this.shown) return;
    if (this.shown) {
      this.shown.skins[0]!.parent!.add(...next.skins);
      for (const part of [...this.shown.skins, this.shown.fittings]) part.removeFromParent();
    }
    this.object.add(next.fittings);
    this.face.showOn(next);
    this.shown = next;
    this.seenClose(this.close);
  }

  seenClose(close: boolean): void {
    this.close = close;
    this.shown?.seenClose?.(close);
  }

  dispose(): void {
    for (const { skins, fittings } of this.made.values()) for (const part of [...skins, fittings]) disposeOf(part);
  }

  private make(remodelling: Remodelling | null): HeadParts {
    const parts = remodelling ? this.remodelled(remodelling) : this.makeOwn();
    this.made.set(remodelling, parts);
    return parts;
  }

  private remodelled(remodelling: Remodelling): HeadParts {
    const { skins, eyes, fittings } = remodelling(this.his);
    const worn = skins.map(({ geometry, material }) => this.wear(bindSkin(geometry, this.his.look), material));
    const detail = new Detail(worn[0]!.geometry, coarserSkin(worn[0]!.geometry));
    return { skins: worn, eyes, fittings: new Group().add(...eyes, ...fittings), seenClose: (close) => detail.show(close) };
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
  const [positions, normals] = ['position', 'normal'].map((name) => skin.getAttribute(name).array as Float32Array);
  // A skin that is painted point by point has no picture.
  const uvs = skin.hasAttribute('uv') ? (skin.getAttribute('uv').array as Float32Array) : undefined;
  return coarserTriangles({ positions: positions!, normals: normals!, indices: Uint32Array.from(skin.index!.array), ...(uvs && { uvs }) }, TOO_SMALL_FROM_AFAR);
}
