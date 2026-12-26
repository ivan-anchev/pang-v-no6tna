import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../../geometry/sdf';
import { foldOpenings } from './openings';

const AROUND = 48;
const ROWS = 8;
const ROW_HEIGHT = 0.006;

/** Radius of a cuff that flares sharply towards its edge at the bottom, as over the heel of a shoe. */
const radiusAt = (height: number) => 0.05 + 0.03 * Math.exp(-height / 0.012);

/** A tube with its lower edge open, facing outwards; its upper edge is open too. */
function flaredCuff() {
  const positions: number[] = [];
  const normals: number[] = [];
  for (let row = 0; row < ROWS; row++)
    for (let i = 0; i < AROUND; i++) {
      const angle = (i / AROUND) * Math.PI * 2;
      const height = row * ROW_HEIGHT;
      const slope = (radiusAt(height + 1e-4) - radiusAt(height - 1e-4)) / 2e-4;
      const outward: Vec3 = [Math.cos(angle), -slope, Math.sin(angle)];
      positions.push(outward[0] * radiusAt(height), height, outward[2] * radiusAt(height));
      normals.push(...outward.map((value) => value / Math.hypot(1, slope)));
    }
  const indices: number[] = [];
  for (let row = 0; row < ROWS - 1; row++)
    for (let i = 0; i < AROUND; i++) {
      const [a, b] = [row * AROUND + i, row * AROUND + ((i + 1) % AROUND)];
      indices.push(a, a + AROUND, b, b, a + AROUND, b + AROUND);
    }
  return { positions: Float32Array.from(positions), normals: Float32Array.from(normals), indices: Uint32Array.from(indices) };
}

describe('a turned-in edge', () => {
  const cuff = flaredCuff();
  const lip = foldOpenings(cuff, { hem: () => 1, hemThickness: 1 });
  const [positions, normals] = [cuff.positions, cuff.normals];
  const turnedIn = lip.turned
    .map(({ behind, nearest, inward }) => [0, 1, 2].map((axis) => (
      behind.reduce((sum, [from, weight]) => sum + positions[from * 3 + axis]! * weight, 0) - normals[nearest * 3 + axis]! * inward
    )) as unknown as Vec3)
    .map(([x, y, z]) => ({ height: y, radius: Math.hypot(x, z) }))
    .filter(({ height }) => height < (ROWS * ROW_HEIGHT) / 2);

  it('stays inside the cloth however sharply that flares', () => {
    expect(turnedIn.length).toBeGreaterThan(AROUND);
    for (const { height, radius } of turnedIn) expect(radius).toBeLessThan(radiusAt(height));
  });

  it('reaches about a centimetre in from the edge', () => {
    const reach = Math.max(...turnedIn.map(({ height, radius }) => Math.hypot(height, radius - radiusAt(0))));
    expect(reach).toBeGreaterThan(0.01);
    expect(reach).toBeLessThan(0.02);
  });

  it('faces straight out of the opening all the way round', () => {
    const rim = lip.turned.filter(({ rimBelow, nearest }) => rimBelow !== null && nearest < AROUND);
    expect(rim).toHaveLength(AROUND);
    for (const { nearest, rimBelow } of rim) {
      const [edge, above] = [nearest, rimBelow!].map((v) => Math.atan2(positions[v * 3 + 2]!, positions[v * 3]!)) as [number, number];
      const turned = Math.abs(Math.atan2(Math.sin(edge - above), Math.cos(edge - above)));
      expect(turned).toBeLessThan(Math.PI / AROUND);
    }
  });
});
