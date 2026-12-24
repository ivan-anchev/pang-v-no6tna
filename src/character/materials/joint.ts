import { MeshPhysicalNodeMaterial } from 'three/webgpu';
import { atan, color, float, length, mix, positionGeometry, sin, smoothstep, time, vec2, vec3 } from 'three/tsl';
import { valueNoise } from './surface';

/** Where along it the paper starts, is burnt to, and the ash ends, in centimetres. */
interface Burning {
  lipEnd: number;
  burntTo: number;
  ashEnd: number;
}

/** Thin white paper over what is rolled in it, scorched where it burns, with a soft glow under grey ash. */
export function createJointMaterial({ lipEnd, burntTo }: Burning): MeshPhysicalNodeMaterial {
  const material = new MeshPhysicalNodeMaterial({ metalness: 0, specularIntensity: 0.35 });
  const { x, y, z } = positionGeometry;
  const round = atan(y, x);
  const [grain, coarse] = [valueNoise(positionGeometry.mul(vec3(34, 34, 12))), valueNoise(positionGeometry.mul(9))];

  // The burning edge is ragged, and the paper browns just ahead of it.
  const edge = z.sub(burntTo).add(coarse.sub(0.5).mul(0.22)).add(sin(round.mul(2)).mul(0.04)).toVar();
  // What is inside shows through as faint darker patches, and the paper is laid in fine lines.
  const paper = mix(color(0xe9e4d8), color(0xb9ae93), coarse.mul(0.34).add(grain.mul(0.1))).mul(sin(z.mul(95)).mul(0.02).add(0.98));
  const seam = smoothstep(0.05, 0.0, sin(round.sub(z.mul(0.28))).abs()).mul(smoothstep(-1, 1, x)).mul(0.12);
  const scorched = mix(paper.mul(float(1).sub(seam)), color(0x5a3a1c), smoothstep(-0.42, -0.12, edge).mul(0.75));
  const charred = mix(scorched, color(0x0f0c0a), smoothstep(-0.14, -0.02, edge));
  const ash = mix(color(0x6f6d6a), color(0xb9b7b2), grain.mul(0.6).add(coarse.mul(0.5)));
  // A slip of card is rolled up inside the end he smokes it from.
  const inside = smoothstep(lipEnd + 0.045, lipEnd + 0.02, z);
  const spiral = smoothstep(0.35, 0.65, sin(length(vec2(x, y)).mul(95).add(round)).mul(0.5).add(0.5));
  const card = mix(color(0x6d5c42), color(0xcdbb98), spiral);
  material.colorNode = mix(mix(charred, ash, smoothstep(0.02, 0.09, edge)), card, inside);
  material.roughnessNode = float(0.86);

  // It glows in a ring under the ash and through its cracks, and never quite evenly.
  const breathing = sin(time.mul(1.7)).mul(0.5).add(sin(time.mul(4.1).add(round)).mul(0.25)).mul(0.18).add(0.82);
  const ring = smoothstep(0.1, 0.0, edge.sub(0.03).abs());
  const cracks = smoothstep(0.62, 0.8, coarse).mul(smoothstep(0.5, 0.05, edge)).mul(smoothstep(0, 0.05, edge)).mul(0.5);
  material.emissiveNode = mix(color(0xff3b08), color(0xffa03a), ring.mul(grain)).mul(ring.mul(grain.mul(0.8).add(0.35)).add(cracks)).mul(breathing).mul(2.2);
  return material;
}
