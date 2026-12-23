import { clamp, smoothstep } from '../../geometry/sdf';
import { noise3 } from '../../geometry/noise';
import { mouthLineY } from './sculpt';

/** Where each kind of hair grows on the head, as densities from 0 to 1 in head space (centimetres). */

const HAIRLINE = [[0, 7.6], [1.6, 7.45], [3.1, 6.3], [4.4, 4.9], [5.8, 4.0], [6.8, 3.3], [7.4, 2.6]] as const;

/** How far forward the hairline reaches at this distance from the middle: receding at the temples. */
function hairlineZ(ax: number): number {
  const next = HAIRLINE.findIndex(([x]) => x > ax);
  if (next === -1) return HAIRLINE.at(-1)![1];
  const [x1, z1] = HAIRLINE[next]!;
  const [x0, z0] = HAIRLINE[Math.max(next - 1, 0)]!;
  return x1 === x0 ? z0 : z0 + ((z1 - z0) * (ax - x0)) / (x1 - x0);
}

export function scalpHair(x: number, y: number, z: number): number {
  const ax = Math.abs(x);
  const ragged = 0.25 * noise3(x * 2.2, y * 2.2, z * 2.2);
  const behindHairline = hairlineZ(ax) - z + ragged;
  const sideburn = Math.min(y + 3.2, z - 0.35);
  const napeY = -4.2 - 3.6 * smoothstep(-2.5, -7, z);
  const behindEar = Math.min(y - napeY + ragged * 2, -2.6 - z);
  const aboveEar = y - 1.5;
  return onEar(ax, y, z) ? 0 : smoothstep(-0.2, 1.1, Math.min(behindHairline, Math.max(aboveEar, sideburn, behindEar)));
}

/** Behind the outer ear, where hair has to lie flat against the skull. */
export function onEar(ax: number, y: number, z: number): boolean {
  return ax > 6.75 && z < 0.55 && z > -3.4 && y < 1.1 && y > -5.2;
}

export function beard(x: number, y: number, z: number): number {
  const ax = Math.abs(x);
  if (onEar(ax, y, z)) return 0;
  const ragged = 0.3 * noise3(x * 1.8, y * 1.8, z * 1.8 + 7);
  const cheekLine = -1.2 - 4.1 * smoothstep(0.8, 6.4, z) - 0.55 * smoothstep(6.4, 8.6, z);
  const neckLine = -13.4 + 2.2 * smoothstep(5.5, 0.5, z);
  const cheekAndJaw = Math.min(cheekLine - y, y - neckLine, (z - 0.7) * 0.8 + 0.6 * smoothstep(-5, -2, y)) + ragged;
  const underNose = Math.min(-5.35 - y, 3.5 - ax) + ragged * 0.3;
  const lipsBare = smoothstep(-0.02, 0.16, lipDistance(ax, y));
  const besideSoulPatch = 1 - 0.55 * Math.exp(-((ax - 1.35) ** 2) * 2.5 - (y + 8.25) ** 2 * 5);
  const grown = Math.max(smoothstep(-0.35, 1.7, cheekAndJaw), z > 7 ? smoothstep(0, 0.45, underNose) : 0);
  return grown * lipsBare * besideSoulPatch * smoothstep(0.2, 1.2, z);
}

/** Distance outside the red of the lips, in centimetres. */
export function lipDistance(ax: number, y: number): number {
  const line = mouthLineY(ax);
  const taper = Math.sqrt(clamp(1 - (ax / 2.5) ** 2, 0, 1));
  const above = y - line - 0.44 * taper + 0.08 * Math.exp(-ax * ax * 12);
  const below = line - 0.7 * taper - y;
  return Math.max(above, below, ax - 2.45);
}

export function eyebrow(x: number, y: number, z: number): number {
  const ax = Math.abs(x);
  if (z < 4 || ax < 1 || ax > 5.7) return 0;
  const t = (ax - 1.15) / 4.4;
  const centre = 1.45 + 0.75 * Math.sin(clamp(t, 0, 1) * 2.4) - 0.35 * t;
  const halfHeight = 0.5 * (1 - 0.6 * t) * smoothstep(-0.02, 0.12, t);
  return smoothstep(halfHeight + 0.1, halfHeight - 0.15, Math.abs(y - centre)) * smoothstep(1.02, 0.9, t);
}
