import type { Matrix4 } from 'three';
import type { Sdf } from '../../geometry/sdf';
import { nearestAmong } from '../../geometry/nearest';
import { compact, vertexNormals } from '../../geometry/topology';
import { posed } from '../body/posed';
import type { FleshPart } from '../body/body-part';
import { bendPoints, toRigids } from '../rig/dual-quaternion';
import { pickWeights, type SkinWeights } from '../rig/skinning';

/** His skin, for thin cloth to lie on where round shapes don't follow it well enough: over a joint that opens as far as his shoulder does. */
export interface BareSkin {
  positions: Float32Array;
  indices: Uint32Array;
  skin: SkinWeights;
  /** More than 0 for the skin that cloth minds, by where it is in the bind pose. */
  minded: Sdf;
}

/** Cloth is looked for this far from his skin, in metres. */
const REACH = 0.03;
/** Skin this deep inside his round shapes is folded in, as in his armpit, and there is no room for cloth on it. */
const FOLDED_IN = 0.006;

/** Skin as a pose puts it. */
export interface PosedSkin {
  points: Float32Array;
  normals: Float32Array;
  nearest: (x: number, y: number, z: number) => number | undefined;
}

/** How far beyond the skin that cloth minds the shapes begin that could have it folded into them, in metres. */
const NEARBY = 0.15;

/** Bends `bare` skin into a pose. `body` is the same man in round shapes. */
export function poseSkin(bare: BareSkin, body: readonly FleshPart[]): (matrices: readonly Matrix4[]) => PosedSkin {
  const { positions, indices, skin } = mindedOnly(bare);
  const shapes = body.filter(({ from, to }) => Math.max(bare.minded(...from), bare.minded(...to)) > -NEARBY);
  return (matrices) => {
    const bent = bendPoints(positions, skin, toRigids(matrices));
    const facing = vertexNormals(bent, indices);
    const inside = posed(shapes, matrices);
    const showing = Array.from({ length: bent.length / 3 }, (_, v) => v)
      .filter((v) => inside.every(({ distance }) => distance(bent[v * 3]!, bent[v * 3 + 1]!, bent[v * 3 + 2]!) > -FOLDED_IN));
    const pick = (from: Float32Array) => Float32Array.from(showing.flatMap((v) => [...from.subarray(v * 3, v * 3 + 3)]));
    const points = pick(bent);
    return { points, normals: pick(facing), nearest: nearestAmong(points, REACH) };
  };
}

function mindedOnly({ positions, indices, skin, minded }: BareSkin) {
  const minds = (v: number) => minded(positions[v * 3]!, positions[v * 3 + 1]!, positions[v * 3 + 2]!) > 0;
  const part = compact({ positions, indices }, (a, b, c) => minds(a) && minds(b) && minds(c));
  return { ...part, skin: pickWeights(skin, part.source) };
}
