import type { SkinnedPart } from '../../../character/skinned-part';
import { layOverSkin } from '../../../character/outfit/skin-layer';
import { BIND_JOINTS } from '../../../character/rig/skeleton';
import { noise3 } from '../../../geometry/noise';
import { clamp, lerp, smoothstep, type Vec3 } from '../../../geometry/sdf';
import { standingBody } from '../body/standing';

/** The right sleeve, rolled up over the shoulder: folds of jersey wound round the top of his arm. The shirt's own cloth ends inside. */

/** Where it starts and ends, in metres down his arm from the shoulder joint, and how far from the middle of the arm it reaches. */
const [FROM, TO, REACH] = [0.004, 0.058, 0.082];
const THICK = 0.0125;
/** Turns of the roll that show, side by side. */
const TURNS = 2.4;
/** How deep the fold between two turns is. */
const FOLD = 0.0042;

const [SHOULDER, ELBOW] = [BIND_JOINTS.upperArmL, BIND_JOINTS.forearmL];
const LONG = Math.hypot(ELBOW[0] - SHOULDER[0], ELBOW[1] - SHOULDER[1]);
/** Down his arm, seen from the front. Both joints are as far forward. */
const DOWN = [(ELBOW[0] - SHOULDER[0]) / LONG, (ELBOW[1] - SHOULDER[1]) / LONG] as const;

/** A place on his right arm: how far down it, how far from its middle, and how far round it lies towards the outside, from -1 in his armpit to 1. */
function onArm([x, y, z]: Vec3) {
  const [out, up, front] = [-x - SHOULDER[0], y - SHOULDER[1], z - SHOULDER[2]];
  const over = -out * DOWN[1] + up * DOWN[0];
  const away = Math.hypot(over, front);
  return { down: out * DOWN[0] + up * DOWN[1], away, outward: over / away, front: front / away };
}

/** How it is folded at a place: thickness in metres, and from 0 on top of a turn to 1 down between two. */
function folds(at: Vec3): { thick: number; between: number } {
  const { down, away, outward, front } = onArm(at);
  const [x, y, z] = at;
  const wander = 0.55 * noise3(x * 26, y * 26, z * 26) + 0.25 * noise3(x * 70 + 9, y * 70, z * 70);
  const share = clamp((down - FROM) / (TO - FROM), 0, 1);
  // The turns are wound at a slant, so that they come and go round the arm.
  const turn = share * TURNS + 0.35 * front + 0.3 * outward + wander;
  const between = (1 - Math.abs(Math.sin(Math.PI * turn))) ** 2;
  const rounded = Math.sqrt(Math.max(0, 1 - (2 * share - 1) ** 4));
  const full = lerp(0.4, 1, smoothstep(-0.9, 0.2, outward)) * smoothstep(REACH, REACH - 0.02, away) * (1 + 0.35 * wander);
  return { thick: 0.0012 + full * rounded * (THICK - FOLD * between), between: Math.max(between, 1 - rounded) };
}

export function buildRolledSleeve(): SkinnedPart {
  const { positions, normals, indices, skin } = layOverSkin(standingBody(), {
    cut: (x, y, z) => {
      const { down, away } = onArm([x, y, z]);
      return x > 0 ? 1 : Math.max(down - TO, FROM - down, away - REACH);
    },
    height: (...at) => folds(at).thick,
    fineness: 2,
  });
  const count = positions.length / 3;
  const each = (size: number, of: (at: Vec3) => readonly number[]) => ({
    size, array: Float32Array.from(Array.from({ length: count }, (_, v) => of([positions[v * 3]!, positions[v * 3 + 1]!, positions[v * 3 + 2]!])).flat()),
  });
  return {
    positions, normals, indices, skinIndices: skin.indices, skinWeights: skin.weights, morphs: [],
    extras: {
      // As in any garment, but with no seam, rib or zip near.
      aCloth: each(4, (at) => [...at, -DOWN[0]]),
      aFinish: each(3, () => [1, 0, 0]),
      aRib: each(2, () => [1, 0]),
      aZip: each(2, () => [1, -1]),
      aFold: each(1, (at) => [0.006 * folds(at).between]),
    },
  };
}
