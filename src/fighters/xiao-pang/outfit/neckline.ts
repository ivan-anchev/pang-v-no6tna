import { clamp, lerp, smoothstep, type Vec3 } from '../../../geometry/sdf';
import { bindToBody, type BodyPart } from '../../../character/body/body-part';
import { BODY } from '../body/build';
import { NECK } from '../head-seat';
import { bindNeck } from '../../../character/body/neck';
import { mixWeights, type SkinWeights } from '../../../character/rig/skinning';

/** Where the jacket's collar is sewn on: a ring round the neck, lowest at the throat and riding up over the shoulders. */
const SEAM = { throat: 1.525, throatZ: 0.075, slope: 0.27, overShoulders: 2.4 };

export const COLLAR_HEIGHT = 0.05;
/** The zip is closed up to here, just below the collarbones. Above it the two halves part. */
export const ZIP_TOP = 1.486;

/** Height above the collar seam, in metres. */
export function aboveSeam(x: number, y: number, z: number): number {
  return y - SEAM.throat - SEAM.slope * (SEAM.throatZ - z) - SEAM.overShoulders * x * x;
}

/** Distance from the sleeve of cloth round the neck, which narrows from the seam to the top of the collar. */
export function neckColumn(x: number, y: number, z: number): number {
  const up = clamp(aboveSeam(x, y, z) / COLLAR_HEIGHT, -0.6, 1.2);
  const halfWidth = lerp(0.1, 0.079, up);
  const front = lerp(0.09, 0.087, up);
  const back = lerp(-0.107, -0.088, up);
  const [px, pz] = [x / halfWidth, (z - (front + back) / 2) / ((front - back) / 2)];
  // Round at the throat, squarer behind, where the muscles run down from his neck into his shoulders.
  const power = pz > 0 ? 2 : 3.1;
  const [ax, az] = [Math.abs(px), Math.abs(pz)];
  const reach = (ax ** power + az ** power) ** (1 / power);
  const slope = Math.hypot(ax ** (power - 1) / halfWidth, az ** (power - 1) / ((front - back) / 2));
  return slope === 0 ? -halfWidth : (reach ** (power - 1) * (reach - 1)) / slope;
}

/** Positive inside the V between the open halves of the zip, negative outside it, in metres across. */
export function insideOpening(x: number, y: number, z: number): number {
  return z < 0 ? -1 : (y - ZIP_TOP) * 0.3 - Math.abs(x);
}

/** 1 where cloth is sewn into the neckline, fading to 0 on the chest and shoulders. */
export function atNeckline(x: number, y: number, z: number): number {
  return smoothstep(0.05, 0.02, neckColumn(x, y, z)) * smoothstep(-0.08, -0.045, aboveSeam(x, y, z));
}

/** Clothes hang on the body, except round the neckline, where they keep their distance from his neck. */
export function bindOuterwear(positions: Float32Array, body: readonly BodyPart[] = BODY): SkinWeights {
  const share = (v: number) => atNeckline(...(positions.subarray(v * 3, v * 3 + 3) as unknown as Vec3));
  return mixWeights(bindToBody(positions, body), bindNeck(positions, NECK), share);
}
