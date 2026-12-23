import { createRandom, noise3 } from '../../geometry/noise';
import { clamp, lerp, smoothstep, type Vec3 } from '../../geometry/sdf';
import { add, blend, normalize, scale, subtract } from '../../geometry/vec';
import type { PartGeometry } from '../skinned-part';
import { ribbons, type Strand } from './strands';

/** Where the swept-back hair is gathered, and the middle of the bun behind it, in head space. */
export const TIE: Vec3 = [0, 0.6, -10.6];
export const BUN: Vec3 = [0, 0.2, -12.4];

const BUN_COUNT = 2600;
const TAIL_LOCKS = 26;

/** A short loose bun: hair coiled round itself, with a few ends sticking out. */
export function bunHair(): PartGeometry {
  const random = createRandom(23);
  const strands = Array.from({ length: BUN_COUNT }, (_, i): Strand => {
    const escaped = i % 22 === 0;
    const start = random() * Math.PI * 2;
    const around = random() * Math.PI * 2;
    const depth = Math.sqrt(random());
    const turns = 0.75 + 0.6 * random();
    const lockPhase = noise3(around * 1.4, 1, 1) * 0.5;
    const points = Array.from({ length: 16 }, (_, k): Vec3 => {
      const t = k / 15;
      const angle = start + t * turns * Math.PI * 2;
      const twist = around + t * 1.9 + lockPhase;
      const tube = (0.45 + 0.75 * depth) * (1 + 0.12 * noise3(angle * 1.5, around, 4));
      const ring = 1.12 + tube * Math.cos(twist);
      const out = escaped ? 1.5 * smoothstep(0.55, 1, t) : 0;
      return [
        BUN[0] + Math.cos(angle) * (ring + out) * 1.02,
        BUN[1] + Math.sin(angle) * (ring + out) * 1.05 - out * 0.8,
        BUN[2] + tube * Math.sin(twist) * 1.15 - out * 0.3,
      ];
    });
    return {
      points,
      normal: normalize(subtract(points[8]!, BUN)),
      width: 0.022 + 0.012 * random(),
      shade: clamp(0.45 + 0.5 * (random() - 0.5) + lockPhase * 0.4, 0, 1),
      exposure: 0.2 + 0.8 * depth * depth,
    };
  });
  return ribbons([...strands, ...tieToBun(random), ...tail(random)]);
}

/** The gathered hair between the head and the bun. */
function tieToBun(random: () => number): Strand[] {
  return Array.from({ length: 900 }, (): Strand => {
    const angle = random() * Math.PI * 2;
    const from: Vec3 = [Math.cos(angle) * 0.95, TIE[1] + Math.sin(angle) * 1.1, TIE[2] + 1.5];
    const to: Vec3 = [Math.cos(angle) * 0.9, BUN[1] + Math.sin(angle) * 0.9, BUN[2] + 0.2];
    const points = [0, 0.2, 0.4, 0.6, 0.8, 1].map((t): Vec3 => {
      const pinch = 1 - 0.35 * Math.sin(t * Math.PI);
      const p = blend(from, to, t);
      return [p[0] * pinch, lerp(TIE[1], BUN[1], t) + (p[1] - lerp(TIE[1], BUN[1], t)) * pinch, p[2]];
    });
    return { points, normal: [Math.cos(angle), Math.sin(angle), 0], width: 0.024, shade: random(), exposure: 0.6 };
  });
}

/** Ends that never made it into the bun: uneven locks hanging behind it, almost to the collar. */
function tail(random: () => number): Strand[] {
  return Array.from({ length: TAIL_LOCKS }).flatMap((): Strand[] => {
    const angle = Math.PI * (1.05 + 0.9 * random());
    const root: Vec3 = [Math.cos(angle) * 1.1, BUN[1] + Math.sin(angle) * 0.9, BUN[2] + (random() - 0.4) * 1.4];
    const drop = 2.2 + 2.8 * random();
    const sweep: Vec3 = [Math.cos(angle) * 1.1 + (random() - 0.5) * 0.9, -drop, 0.3 - 1.5 * random()];
    const shade = 0.25 + 0.5 * random();
    return Array.from({ length: 34 }, (): Strand => {
      const fan: Vec3 = [(random() - 0.5) * 0.7, (random() - 0.5) * 1.2, (random() - 0.5) * 0.7];
      const start: Vec3 = [(random() - 0.5) * 0.35, (random() - 0.5) * 0.35, (random() - 0.5) * 0.35];
      const points = Array.from({ length: 9 }, (_, k): Vec3 => {
        const t = k / 8;
        const along: Vec3 = [sweep[0] * Math.sin(t * 2.2), sweep[1] * t ** 1.35, sweep[2] * Math.sin(t * 2.4)];
        return add(add(add(root, start), along), scale(fan, t * t));
      });
      return {
        points, normal: normalize([Math.cos(angle), 0.1, -0.8]), width: 0.013 + 0.008 * random(),
        shade: clamp(shade + 0.3 * (random() - 0.5), 0, 1), exposure: 0.4 + 0.6 * random(),
      };
    });
  });
}
