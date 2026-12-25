import { Mesh, MeshStandardMaterial, SphereGeometry, TorusGeometry, Vector3, type Object3D } from 'three';
import type { ModelledHead, OwnHead } from '../../../character';
import { Strands } from '../../../character/hair/unpacked';
import { FACE_MOVES } from '../../../character/head/face-moves';
import { clamp, lerp, smoothstep, type Vec3 } from '../../../geometry/sdf';
import { dot, scale } from '../../../geometry/vec';
import { linearOf, paintOf } from '../../drawing/colours';
import { finish } from '../finished';
import type { FinishedMesh, HairDesign, Tie } from '../hair/design';
import { grow } from '../hair/growth';
import { modelLocks, type Hairs } from '../hair/locks';
import { hairMaterial } from '../hair/material';
import { Clay, toGeometry } from './clay';
import { coloursOf, middleOf } from './colours';
import type { HeadDesign } from './design';
import { flattenOnto, onto } from './face-hair';
import { eyeMaterial, faceMaterial, softSkin } from './materials';
import { press } from './push';

/** Models his own head as a film would: the same face without its pores, in soft paint, and his own hair in locks. */
export function modelHead(his: OwnHead, design: HeadDesign): ModelledHead {
  const { likeness } = his;
  const clay = Clay.of(likeness.skin);
  const before = clay.at.slice();
  // Several parts of his hair may come from one region.
  const growing = new Map([...new Set(design.hair.map(({ from }) => from))].map((from) => [from, hairsOf(his, from, clay)]));
  const features = featuresOf(likeness.eyes);
  clay.at.set(clay.smooth(clay.at, design.smoothed, (i) => 0.5 * features.plain(clay.place(i))));
  openLids(clay, design.eyes.open);
  press(clay, design.pushes);

  const paint = paintedOn(clay, his, design, features);
  const skins = [{ geometry: toGeometry(clay, { aPaint: [paint, 3], aTone: [toneOf(clay, his, features.lips), 3] }), material: faceMaterial(design.skin) }];
  const hair: FinishedMesh[] = [];
  const [putOn, flatten] = [onto({ before, clay, paint }), flattenOnto(clay)];
  for (const each of design.hair) {
    const { on, from, flat, paint: hairPaint } = each;
    const grown = growing.get(from)!;
    if (on === 'face') skins.push({ geometry: modelLocks(putOn(grown), each), material: hairMaterial(hairPaint) });
    // His skull keeps still, whatever his face does.
    else hair.push(new Mesh(modelLocks(on === 'skull' ? { ...putOn(grown), moves: undefined, ...(flat && { flattened: flatten(flat) }) } : grown, each), hairMaterial(hairPaint, typeof from === 'string' ? his.carries[from] : undefined)));
  }
  const head = { skins, eyes: likeness.eyes.map((eye) => modelEye(eye, design)), fittings: [...hair, ...insideMouth(his), ...(design.tie ? [modelTie(design.tie)] : [])] };
  for (const { material } of skins) finish(material);
  for (const part of [...head.eyes, ...head.fittings]) {
    finish(part.material);
    part.castShadow = part.receiveShadow = true;
    part.frustumCulled = false;
  }
  return head;
}

function hairsOf({ likeness }: OwnHead, from: HairDesign['from'], clay: Clay): Hairs {
  if (typeof from !== 'string') return grow(clay, from);
  const strands = likeness.strands[from];
  if (!strands) throw new Error(`hair.pack has no "${from}"`);
  return new Strands(strands);
}

function featuresOf(eyes: readonly Object3D[]) {
  const middles = eyes.map(({ position }) => position);
  return {
    lips: ([x, y, z]: Vec3) => smoothstep(1.12, 0.9, Math.hypot(x / 2.75, (y + 6.65 - 0.03 * x * x) / 0.95)) * smoothstep(7.5, 8.5, z),
    /** Under and beside his eyes, clear of his brows. */
    sockets: ([x, y, z]: Vec3) => smoothstep(1, 0.6, Math.min(...middles.map((middle) => Math.hypot((x - middle.x) / 3.4, (y - middle.y + 0.9) / 2.2)))) * smoothstep(5, 7, z) * smoothstep(0.7, 0.3, y),
    /** Where nothing would be lost if it were level: not round his eyes, nose, lips and ears. */
    plain: ([x, y, z]: Vec3) => {
      const eye = Math.min(...middles.map((middle) => Math.hypot(x - middle.x, (y - middle.y) * 1.3, z - middle.z)));
      const nose = Math.hypot(x / 2.4, (y + 1.5) / 3.6, (z - 11) / 3.4);
      const mouth = Math.hypot(x / 3.2, (y + 6.6) / 1.6, (z - 10) / 3);
      const ear = smoothstep(7.4, 6.8, Math.abs(x));
      return ear * Math.min(0.1 + 0.9 * smoothstep(1.9, 3, eye), 0.12 + 0.88 * smoothstep(0.8, 1.4, nose), 0.2 + 0.8 * smoothstep(0.8, 1.5, mouth));
    },
  };
}

/** Lifts his lids the way a blink would close them, and gives the blink that much further to go. */
function openLids(clay: Clay, share: number): void {
  const blink = clay.moves[FACE_MOVES.indexOf('blink')]!;
  for (let i = 0; i < blink.length; i++) {
    clay.at[i]! -= blink[i]! * share;
    blink[i]! *= 1 + share;
  }
}

const isForehead = ([x, y, z]: Vec3) => Math.abs(x) < 3 && y > 4 && y < 6 && z > 6;

/** His own colours, brought to what his skin is to be on the whole. */
function paintedOn(clay: Clay, { likeness }: OwnHead, { skin: { skin, shade, lips: mouthHue, bare = () => 0 } }: HeadDesign, { sockets, lips }: ReturnType<typeof featuresOf>): Float32Array {
  const own = coloursOf(clay, likeness.skin, likeness.albedo, 3);
  const [usual, wanted] = [middleOf(own, clay, isForehead), linearOf(skin)];
  const paint = own.map((value, i) => (value * wanted[i % 3]!) / usual[i % 3]!);
  const [usualLight, mouth] = [luminance(wanted), linearOf(mouthHue)];
  for (let place = 0; place < clay.count; place++) {
    const at = clay.place(place);
    const lit = luminance([paint[place * 3]!, paint[place * 3 + 1]!, paint[place * 3 + 2]!]);
    const lifted = Math.max(1, usualLight / lit) ** ((1 - shade) * sockets(at) + bare(at));
    // As light as they are, so that they keep their edge.
    const [lip, hue] = [0.7 * lips(at), scale(mouth, lit / luminance(mouth))];
    for (let axis = 0; axis < 3; axis++) paint[place * 3 + axis] = lerp(paint[place * 3 + axis]! * lifted, hue[axis]!, lip);
  }
  return paint;
}

const luminance = (colour: Vec3) => dot(colour, [0.2126, 0.7152, 0.0722]);

/** Under his nose and round his mouth, only skin in his nostrils and between his lips faces back or up. */
function isInside([x, y, z]: Vec3, up: number, forwards: number): boolean {
  if (z < 7) return false;
  const [nostrils, mouth] = [Math.abs(x) < 1.6 && y > -4.6 && y < -3.4, Math.abs(x) < 3.6 && y > -8.2 && y < -5.4];
  return (nostrils && (forwards < 0.05 || (up > 0.3 && y > -4.2))) || (mouth && (forwards < 0.05 || up > 0.75));
}

/** What `faceMaterial` reads besides the paint. */
function toneOf(clay: Clay, { likeness }: OwnHead, lips: (at: Vec3) => number): Float32Array {
  const surface = likeness.skin.getAttribute('_surface');
  const [tone, normals] = [new Float32Array(clay.count * 3), clay.normals(clay.at)];
  const outside = Float32Array.from({ length: clay.count }, (_, i) => (isInside(clay.place(i), normals[i * 3 + 1]!, normals[i * 3 + 2]!) ? 0 : 1));
  const open = clay.smooth(outside, 2, () => 0.5);
  clay.placeOf.forEach((place, vertex) => tone.set([lips(clay.place(place)), surface.getY(vertex) * open[place]!, clamp(surface.getZ(vertex) * 5, 0, 1)], place * 3));
  return tone;
}

function modelEye({ position, userData }: Object3D, { eyes }: HeadDesign): FinishedMesh {
  const radius = userData['radius'] as number;
  const eye = new Mesh(new SphereGeometry(radius, 48, 36).rotateX(Math.PI / 2), eyeMaterial(radius, eyes));
  eye.position.copy(position);
  eye.scale.setScalar(eyes.size);
  return eye;
}

function insideMouth({ likeness }: OwnHead): FinishedMesh[] {
  const gums = softSkin(paintOf(0x7a2f2c), paintOf(0).x);
  return [new Mesh(likeness.teeth.clone(), new MeshStandardMaterial({ color: 0xcfc4b4, roughness: 0.4 })), new Mesh(likeness.gums.clone(), gums)];
}

function modelTie({ at, way, radius, thickness, colour }: Tie): FinishedMesh {
  const tie = new Mesh(new TorusGeometry(radius, thickness, 12, 40), new MeshStandardMaterial({ color: colour, roughness: 0.8 }));
  tie.position.set(...at);
  tie.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), new Vector3(...way).normalize());
  return tie;
}
