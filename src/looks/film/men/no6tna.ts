import type { Node } from 'three/webgpu';
import { float, min, smoothstep as fade, vec2, vec3 } from 'three/tsl';
import { BIND_JOINTS } from '../../../character/rig/skeleton';
import { aboveCollar } from '../../../fighters/no6tna/outfit/collar';
import { LEFT_SLEEVE } from '../../../fighters/no6tna/outfit/sleeves';
import { SLEEVE_LEAN } from '../../../fighters/no6tna/outfit/t-shirt';
import { lerp, smoothstep, type Vec3 } from '../../../geometry/sdf';
import type { Growth } from '../hair/growth';
import type { HeadDesign } from '../head/design';
import type { HairPaint } from '../hair/material';
import { browCover, upperLashCover } from '../head/places';
import type { Part } from '../part';

const BLACK: HairPaint = { lighter: 0.5, richer: 0.6, deep: 0.8, sheen: 0x8f8a94, shine: 0.015, strands: 6, cut: 0.012, shade: 0.8 };
const STUBBLE: HairPaint = { ...BLACK, lighter: 0.9, deep: 1, shine: 0, strands: 1.5, cut: 0, shade: 1 };
const LASH: HairPaint = { ...STUBBLE, lighter: 0.2 };

/** Where his own hairs part, to one side and the other: how far to his left, from his crown to his forehead. */
const partingAt = (z: number): number => lerp(-1.5, 0.4, smoothstep(-1.5, 6, z)) + 0.1 * Math.sin(z * 2.6);
const besideParting = ([x, y, z]: Vec3): number => (y > 7 && z > -1 ? smoothstep(0.15, 0.4, Math.abs(x - partingAt(z))) : 1);
/** Loose over his ears before it is drawn back. */
const overEars = ([x, y, z]: Vec3): number => 0.45 * smoothstep(5, 7, Math.abs(x)) * smoothstep(-2, 1.5, y) * smoothstep(8, 4, y) * smoothstep(-8, -3, z);
const isSideburn = ([x, y, z]: Vec3): boolean => Math.abs(x) > 5 && y < 3 && z > -1;

/** Denser than the rest: from the middle under his nose out and down to beyond the corners of his mouth. */
const MOUSTACHE: Growth = {
  hairs: 9000, long: 0.27, colour: 0x2b211d,
  cover: ([x, y, z]) => {
    const [aside, middle] = [Math.abs(x), -5.15 - 0.1 * x * x];
    return z < 5 ? 0 : smoothstep(0.62, 0.3, Math.abs(y - middle)) * smoothstep(3.7, 2.9, aside) * lerp(0.55, 1, smoothstep(0.1, 0.8, aside));
  },
  way: ([x]) => [Math.sign(x) * smoothstep(0, 1.2, Math.abs(x)) * 1.1, -1, 0],
};

/** Broad cheeks and a grin, dark narrow eyes under strong straight brows, stubble, and black hair swept back from a parting. */
const HEAD: HeadDesign = {
  skin: { skin: 0x926153, richer: 0.85, lips: 0x84504c, shade: 0.7, bare: (at) => 0.65 * (1 - besideParting(at)) },
  smoothed: 6,
  pushes: [
    // A grin that lifts his cheeks.
    { at: [2.4, -6.5, 9.8], reach: [1.3, 0.8, 2], by: [0.55, 0.6, -0.22] },
    { at: [4, -3.5, 8.9], reach: [1.7, 1.4, 2.2], by: [0.14, 0.4, 0.42] },
    { at: [3.1, -0.9, 9], reach: [1.6, 0.5, 1.4], by: [0, 0.1, 0.1] },
    // Lips that are drawn wide are thin.
    { at: [0, -7.5, 10.8], reach: [2, 0.5, 1.6], by: [0, 0.2, -0.18] },
  ],
  eyes: { size: 1.04, open: 0, iris: 0x4a2f20, rim: 0x180e0a, irisSize: 0.42, pupilSize: 0.17 },
  hair: [
    { from: 'scalp', on: 'skull', cover: besideParting, fuller: overEars, sway: 0.12, astray: 0.9, rows: 22, even: 0.6, soft: 0.75, fade: 0.85, paint: BLACK, sizes: [
      { apart: 0.36, width: 0.8, thickness: 0.07, lift: 0.01, long: 1 },
      { apart: 0.32, width: 0.3, thickness: 0.05, lift: 0.08, long: 1 },
      { apart: 0.32, width: 0.07, thickness: 0.03, lift: 0.16, long: 1 },
    ] },
    // His hairline, his sideburns, and wisps at his temples.
    { from: 'loose', on: 'skull', cover: (root) => besideParting(root) * (isSideburn(root) ? 0 : 1), sway: 0.1, astray: 0.6, rows: 10, even: 0.6, soft: 0.8, fade: 0.8, paint: BLACK, sizes: [{ apart: 0.15, width: 0.05, thickness: 0.02, lift: 0.01, long: 1 }] },
    { from: 'loose', on: 'skull', cover: (root) => (isSideburn(root) ? smoothstep(4.4, 1.5, root[2]) : 0), longest: 2.5, rows: 5, even: 0.6, soft: 0.9, fade: 0.8, paint: STUBBLE, sizes: [{ apart: 0.07, width: 0.035, thickness: 0.01, lift: 0, long: 0.55 }] },
    { from: 'loose', on: 'skull', cover: ([x, y, z]) => (Math.abs(x) > 5.5 && y > 1 && z > -3 && z < 3 ? 1 : 0), sway: 0.35, longest: 6, rows: 16, even: 0.6, soft: 0.6, paint: BLACK, sizes: [{ apart: 1.5, width: 0.04, thickness: 0.02, lift: 0.3, long: 1 }] },
    { from: 'tail', on: 'nothing', rows: 30, even: 0.6, soft: 0.6, paint: BLACK, sizes: [
      { apart: 0.1, width: 1.1, thickness: 0.12, lift: 0, long: 1 },
      { apart: 0.09, width: 0.45, thickness: 0.07, lift: 0.08, long: 1 },
      { apart: 0.07, width: 0.09, thickness: 0.03, lift: 0.12, long: 1 },
    ] },
    { from: 'beard', on: 'face', rows: 4, even: 0.6, soft: 0.9, fade: 0.7, paint: STUBBLE, sizes: [{ apart: 0.1, width: 0.038, thickness: 0.01, lift: 0, long: 0.85 }] },
    { from: MOUSTACHE, on: 'face', rows: 4, even: 0, soft: 0.9, fade: 0.6, paint: STUBBLE, sizes: [{ apart: 0.06, width: 0.04, thickness: 0.01, lift: 0, long: 1 }] },
    { from: 'brows', on: 'face', cover: browCover, rows: 5, even: 0.7, soft: 0.85, fade: 0.6, paint: STUBBLE, sizes: [{ apart: 0.07, width: 0.045, thickness: 0.015, lift: 0, long: 0.9 }] },
    { from: 'brows', on: 'face', cover: upperLashCover, rows: 4, even: 1, soft: 0.5, paint: LASH, sizes: [{ apart: 0.05, width: 0.05, thickness: 0.03, lift: 0, long: 0.5 }] },
  ],
  tie: { at: [0, -4, -9.26], way: [0.04, -1.27, -2.31], radius: 1.0, thickness: 0.32, colour: 0x141414 },
};

/** How far a place on his T-shirt as it was cut out is from the end of his left sleeve, in metres. */
const toSleeveEnd = (flat: Node<'vec3'>): Node<'float'> => {
  const [x, y] = BIND_JOINTS.upperArmL;
  return float(LEFT_SLEEVE).sub(flat.xy.sub(vec2(x, y)).dot(vec2(SLEEVE_LEAN, -Math.sqrt(1 - SLEEVE_LEAN ** 2))));
};

/** The same from the top of its neckband. */
const toCollar = (flat: Node<'vec3'>): Node<'float'> => {
  const middle = aboveCollar(0, 0, 0);
  const rises = vec3(aboveCollar(1, 0, 0) - middle, aboveCollar(0, 1, 0) - middle, aboveCollar(0, 0, 1) - middle);
  return vec3(flat.x.abs(), flat.yz).dot(rises).add(middle).negate();
};

/** Long and light on his feet, in a loose T-shirt. */
export const NO6TNA: Part = {
  shape: { tall: 1.03, head: 1.27, hands: 1.18, calmFolds: 1 },
  head: HEAD,
  skin: HEAD.skin.skin,
  // The thin edges of his sleeve and his neckband would show every unevenness.
  roomy: (flat) => fade(0.002, 0.03, min(toSleeveEnd(flat), toCollar(flat))).mul(0.005),
};
