import { readPack } from '../../pack-file';
import type { Vec3 } from '../../../geometry/sdf';
import type { SkinWeights } from '../../rig/skinning';
import packed from './human.pack?url&inline';
import type { PackedHuman, PackedShape } from './packed-human';

/** How much of each shape in `human.pack` he has. 1 is as far as MakeHuman takes it, and less than 0 the other way. */
export type HumanShape = Readonly<Record<string, number>>;

/** A body as MakeHuman stands it: arms half down and a little bent, hands open. */
export interface Human {
  positions: Float32Array;
  /** Three corners each. */
  indices: Uint32Array;
  bones: readonly string[];
  hold: SkinWeights;
  /** Where each bone starts. */
  joints: Readonly<Record<string, Vec3>>;
}

let unpacked: PackedHuman | undefined;

export function shapeHuman(shape: HumanShape): Human {
  const human = (unpacked ??= unpack());
  const wanted = Object.entries({ average: 1, ...shape }).map(([name, share]) => {
    const found = human.shapes[name];
    if (!found) throw new Error(`human.pack has no shape "${name}"`);
    return [found, share] as const;
  });
  const { min, size } = human.box;
  const positions = Float32Array.from(human.positions, (n, i) => min[i % 3]! + (n / 65535) * size[i % 3]!);
  for (const [offsets, share] of wanted) addShape(positions, offsets, share);
  return {
    positions,
    indices: triangles(human.quads),
    bones: human.bones,
    hold: { indices: Uint16Array.from(human.skinIndices), weights: evened(human.skinWeights) },
    joints: Object.fromEntries(Object.entries(human.joints).map(([name, joint]) => (
      [name, joint.map((at, axis) => wanted.reduce((sum, [{ joints }, share]) => sum + share * joints[name]![axis]!, at)) as unknown as Vec3]
    ))),
  };
}

function unpack(): PackedHuman {
  const text = atob(packed.slice(packed.indexOf(',') + 1));
  return readPack<PackedHuman>(Uint8Array.from(text, (letter) => letter.charCodeAt(0)).buffer);
}

function addShape(positions: Float32Array, { vertices, offsets, reach }: PackedShape, share: number): void {
  vertices.forEach((v, i) => {
    for (let axis = 0; axis < 3; axis++) positions[v * 3 + axis]! += share * reach * (offsets[i * 3 + axis]! / 32767.5 - 1);
  });
}

function triangles(quads: Uint16Array): Uint32Array {
  const out = new Uint32Array((quads.length / 4) * 6);
  for (let q = 0; q < quads.length / 4; q++) {
    const [a, b, c, d] = quads.subarray(q * 4, q * 4 + 4) as unknown as [number, number, number, number];
    out.set([a, b, c, a, c, d], q * 6);
  }
  return out;
}

/** Whole numbers lose a little: makes each vertex's weights add up to 1 again. */
function evened(weights: Uint8Array): Float32Array {
  const out = Float32Array.from(weights);
  for (let at = 0; at < out.length; at += 4) {
    const total = out[at]! + out[at + 1]! + out[at + 2]! + out[at + 3]!;
    for (let slot = at; slot < at + 4; slot++) out[slot]! /= total;
  }
  return out;
}
