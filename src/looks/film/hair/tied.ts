import { Mesh, MeshStandardMaterial, TorusGeometry, Vector3, BufferAttribute, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRandom, noise3 } from '../../../geometry/noise';
import { clamp, lerp, smoothstep, type Vec3 } from '../../../geometry/sdf';
import type { Carry } from '../../../character/materials/hair';
import type { FinishedMesh } from './design';
import { modelLock } from './lock';
import { hairMaterial, type HairPaint } from './material';
import { hairSheet } from './sheet';

/** A band round hair, square to `way`. */
export function modelBand(at: Vec3, way: Vector3, [radius, thickness]: readonly [number, number], colour: number): FinishedMesh {
  const band = new Mesh(new TorusGeometry(radius, thickness, 12, 40), new MeshStandardMaterial({ color: colour, roughness: 0.8 }));
  band.position.set(...at);
  band.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), way.clone().normalize());
  return band;
}

export interface Bun {
  middle: Vec3;
  /** Which way it stands out from his head. */
  way: Vec3;
  /** How wide it is and how far it stands out, from its middle, in centimetres. */
  size: readonly [wide: number, out: number];
  /** How many locks it is wound from, and how far round they go. */
  locks: number;
  turns: number;
}

const [BUN_ROWS, BUN_COLUMNS] = [48, 97];

/** A knot: a ball of locks wound round into its middle. */
export function modelBun({ middle, way, size: [wide, deep], locks, turns }: Bun, paint: HairPaint, carry: Carry | undefined): FinishedMesh {
  const out = new Vector3(...way).normalize();
  const side = new Vector3(1, 0, 0);
  const up = new Vector3().crossVectors(out, side).normalize();
  const knot = hairSheet(BUN_ROWS, BUN_COLUMNS, true, (row, column) => {
    const along = row / (BUN_ROWS - 1);
    const [turn, down] = [-(column / (BUN_COLUMNS - 1)) * 2 * Math.PI, Math.PI * (1 - along)];
    // They wind tighter the nearer they get to the middle.
    const across = (column / (BUN_COLUMNS - 1)) * locks + locks * turns * along ** 1.6;
    const beside = 2 * (across - Math.floor(across)) - 1;
    const back = 1 - beside ** 2;
    const far = 1 - 0.2 * (1 - back) * smoothstep(0, 0.25, along) + 0.07 * noise3(Math.floor(across) % locks, 3.3, 0.5);
    const inwards = 0.3 * smoothstep(0.86, 1, along);
    const at = new Vector3(...middle)
      .addScaledVector(side, Math.cos(turn) * Math.sin(down) * wide * far).addScaledVector(up, Math.sin(turn) * Math.sin(down) * wide * far)
      .addScaledVector(out, Math.cos(down) * deep * (far - inwards));
    return { at: at.toArray(), across, along: along * wide * 3, raised: back };
  });
  return new Mesh(withShares(knot, () => 1), hairMaterial(paint, carry));
}

export interface Ponytail {
  /** Its middle when he stands still, from the tie to the end. */
  middle: readonly Vec3[];
  locks: number;
  /** How far its locks stand from its middle, that far along from 0 to 1. */
  spread: (along: number) => number;
  /** Half the width of a lock at its widest. */
  width: number;
  /** How far a lock curls off its line, in centimetres, and how often on its way down. */
  curl: { by: number; turns: number };
}

/** Long hair in heavy locks that curl round each other. */
export function modelPonytail({ middle, locks, spread, width, curl }: Ponytail, paint: HairPaint, carry: Carry | undefined): FinishedMesh {
  const random = createRandom(11);
  const points = middle.map((point) => new Vector3(...point));
  const geometries = Array.from({ length: locks }, (_, i) => {
    const inner = i % 3 === 0;
    const [round, phase, wound] = [(i / locks) * 2 * Math.PI * 2.62, random() * 2 * Math.PI, random() < 0.8 ? 1 : -1];
    const [ends, wide] = [lerp(0.7, 1, random()), width * lerp(0.75, 1.15, random())];
    const line = Array.from({ length: 46 }, (_unused, step) => {
      const along = (step / 45) * ends;
      const at = pointAlong(points, along);
      const way = pointAlong(points, Math.min(1, along + 0.03)).sub(pointAlong(points, Math.max(0, along - 0.03))).normalize();
      const side = new Vector3(1, 0, 0).addScaledVector(way, -way.x).normalize();
      const back = new Vector3().crossVectors(way, side);
      const far = spread(along) * (inner ? 0.35 : 1);
      const turn = phase + wound * along * curl.turns * 2 * Math.PI;
      const loose = curl.by * smoothstep(0.04, 0.35, along);
      return at.addScaledVector(side, Math.cos(round) * far + Math.cos(turn) * loose).addScaledVector(back, Math.sin(round) * far + Math.sin(turn) * loose);
    });
    const outwards = (step: number) => line[step]!.clone().sub(pointAlong(points, (step / 45) * ends)).normalize();
    const taper = (along: number) => lerp(0.5, 1, smoothstep(0, 0.25, along)) * Math.sqrt(clamp(1 - along ** 3, 0, 1));
    return modelLock({ line, outwards, number: 60 + i, width: (along) => wide * taper(along) + 0.02, thickness: (along) => wide * 0.62 * taper(along) + 0.02 });
  });
  const whole = withShares(mergeGeometries(geometries), (point) => point);
  return new Mesh(whole, hairMaterial(paint, carry));
}

function pointAlong(points: readonly Vector3[], share: number): Vector3 {
  const place = clamp(share, 0, 1) * (points.length - 1);
  const from = Math.min(Math.floor(place), points.length - 2);
  const [a, b, c, d] = [points[Math.max(from - 1, 0)]!, points[from]!, points[from + 1]!, points[Math.min(from + 2, points.length - 1)]!];
  const t = place - from;
  const eased = (axis: 'x' | 'y' | 'z') => 0.5 * (2 * b[axis] + (c[axis] - a[axis]) * t + (2 * a[axis] - 5 * b[axis] + 4 * c[axis] - d[axis]) * t * t + (3 * b[axis] - a[axis] - 3 * c[axis] + d[axis]) * t ** 3);
  return new Vector3(eased('x'), eased('y'), eased('z'));
}

/** Says how far along its hair each point is, for what carries it. */
function withShares(geometry: BufferGeometry, share: (along: number) => number): BufferGeometry {
  const locks = geometry.getAttribute('aLock');
  let longest = 0;
  for (let i = 0; i < locks.count; i++) longest = Math.max(longest, locks.getY(i));
  return geometry.setAttribute('aShare', new BufferAttribute(Float32Array.from({ length: locks.count }, (_, i) => share(locks.getY(i) / longest)), 1));
}
