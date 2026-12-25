import { DoubleSide, Mesh, MeshStandardMaterial, SphereGeometry, type BufferGeometry, type Material, type Object3D } from 'three';
import type { ModelledHead, OwnHead } from '../../../character';
import { rootsOf } from '../../../character/hair/packed';
import { FACE_MOVES } from '../../../character/head/face-moves';
import { clamp, smoothstep, type Vec3 } from '../../../geometry/sdf';
import { paintOf } from '../../drawing/colours';
import { finish } from '../finished';
import type { FinishedMesh } from '../hair/design';
import { hairMaterial } from '../hair/material';
import { modelSweptBack } from '../hair/swept-back';
import { Clay } from './clay';
import type { HeadDesign } from './design';
import { growFur, toGeometry } from './fur';
import { modelLashes } from './lids';
import { eyeMaterial, faceMaterial, softSkin } from './materials';
import { Nearest } from './nearest';
import { press } from './push';

/** Models a head out of his own: the same face, smoothed until only its forms are left, pressed into shape, with new eyes and hair. */
export function modelHead(his: OwnHead, design: HeadDesign): ModelledHead {
  const { likeness } = his;
  const clay = Clay.of(likeness.skin);
  const nearest = new Nearest(clay.at);
  const roots = Object.fromEntries(Object.entries(likeness.strands).map(([region, strands]) => [region, rootsOf(strands)]));
  const lashes = placesOf(roots['brows']!, nearest).filter((_, i) => isUpperLash(roots['brows']!, i));
  const beard = coverOf(clay, roots['beard']!, nearest);
  const features = featuresOf(likeness.eyes);

  clay.at.set(clay.smooth(clay.at, design.smoothed, (i) => 0.55 * features.plain(clay.place(i))));
  openLids(clay, design.eyes.open);
  press(clay, design.pushes);

  const covers = design.furs.map(({ grows }) => (typeof grows === 'function' ? Float32Array.from({ length: clay.count }, (_, i) => grows(clay.place(i))) : clay.smooth(beard, grows.asHisBeard, () => 0.9)));
  const tone = paintedOn(clay, design, covers, features.lips);
  const face = toGeometry(clay, clay.at, { aTone: [tone, 4] });
  const furs = design.furs.map((fur, i) => ({ geometry: growFur(clay, { ...fur, cover: covers[i]! }), material: hairMaterial(fur.paint) }));
  const lash = new MeshStandardMaterial({ color: design.eyes.lash, roughness: 0.7, side: DoubleSide });
  const skins: { geometry: BufferGeometry; material: Material }[] = [
    { geometry: face, material: faceMaterial(design.skin) },
    ...furs,
    ...likeness.eyes.map(({ position }) => ({ geometry: modelLashes(clay, lashes, position.toArray(), design.eyes.lashes), material: lash })),
  ];
  const { middle, swept, paint, tied } = design.hair;
  const hair = new Mesh(modelSweptBack(swept, { middle, points: clay.at, roots: roots['scalp']! }), hairMaterial(paint));
  const head = { skins, eyes: likeness.eyes.map((eye) => modelEye(eye, design)), fittings: [hair, ...tied(his, paint), ...insideMouth(his)] };
  for (const { material } of skins) finish(material);
  for (const part of [...head.eyes, ...head.fittings]) {
    finish(part.material);
    part.castShadow = part.receiveShadow = true;
    part.frustumCulled = false;
  }
  return head;
}

const placesOf = (points: Float32Array, nearest: Nearest) => (
  Array.from({ length: points.length / 3 }, (_, i) => nearest.to([points[i * 3]!, points[i * 3 + 1]!, points[i * 3 + 2]!]) ?? 0)
);

/** Lashes and brows come in one bundle. The roots of the upper lashes lie in a bow above the lower ones. */
function isUpperLash(roots: Float32Array, i: number): boolean {
  const [x, y] = [Math.abs(roots[i * 3]!) - 3.08, roots[i * 3 + 1]!];
  return y < 0.5 && y > -0.2 - 0.06 * x * x;
}

function featuresOf(eyes: readonly Object3D[]) {
  const middles = eyes.map(({ position }) => position);
  const lips = ([x, y, z]: Vec3) => smoothstep(1.12, 0.9, Math.hypot(x / 2.75, (y + 6.65 - 0.03 * x * x) / 0.95)) * smoothstep(7.5, 8.5, z);
  return {
    lips,
    /** Where nothing would be lost if it were level: not round his eyes and lips. */
    plain: (at: Vec3) => {
      const eye = Math.min(...middles.map(({ x, y, z }) => Math.hypot(at[0] - x, (at[1] - y) * 1.3, at[2] - z)));
      const mouth = Math.hypot(at[0] / 3, (at[1] + 6.6) / 1.4, (at[2] - 10) / 3);
      return Math.min(0.12 + 0.88 * smoothstep(1.9, 3, eye), 0.2 + 0.8 * smoothstep(0.8, 1.5, mouth));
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

/** How thickly his own hair grows at every place, from 0 to 1. */
function coverOf(clay: Clay, roots: Float32Array, nearest: Nearest): Float32Array {
  const counts = new Float32Array(clay.count);
  for (const place of placesOf(roots, nearest)) counts[place]!++;
  const even = clay.smooth(counts, 8, () => 0.9);
  const usual = Float32Array.from(even).filter((count) => count > 0.05).sort();
  const thick = usual[Math.floor(usual.length * 0.6)]!;
  return even.map((count) => clamp(count / thick, 0, 1));
}

function paintedOn(clay: Clay, { flush, furs }: HeadDesign, covers: readonly Float32Array[], lips: (at: Vec3) => number): Float32Array {
  const tone = new Float32Array(clay.count * 4);
  for (let i = 0; i < clay.count; i++) {
    const at = clay.place(i);
    const flushed = flush.reduce((most, spot) => {
      const away = at.reduce((sum, value, axis) => sum + (((axis === 0 ? Math.abs(value) : value) - spot.at[axis]!) / spot.reach[axis]!) ** 2, 0);
      return most + (1 - most) * spot.share * Math.exp(-away);
    }, 0);
    const shaded = furs.reduce((most, fur, f) => Math.max(most, fur.shade * smoothstep(fur.edge[0] - 0.1, fur.edge[1], covers[f]![i]!)), 0);
    tone.set([flushed, lips(at), shaded, 1], i * 4);
  }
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
