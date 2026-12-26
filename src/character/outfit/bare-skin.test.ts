import { Matrix4 } from 'three';
import { describe, expect, it } from 'vitest';
import { part } from '../body/body-part';
import { BONE_INDEX, BONE_NAMES } from '../rig/skeleton';
import { poseSkin, type BareSkin } from './bare-skin';
import { linkCloth } from './cloth-links';
import { ClothSim } from './cloth-sim';

const SIDE = 12;
const APART = 0.01;
const SHOULDER = 1.4;

/** A square of 11 by 11 cm that lies flat at a height, facing up. */
function square(height: number) {
  const places = Array.from({ length: SIDE * SIDE }, (_, v) => [(v % SIDE) * APART, height, Math.floor(v / SIDE) * APART]);
  const indices = places.flatMap((_, v) => (v % SIDE < SIDE - 1 && v < SIDE * (SIDE - 1) ? [v, v + SIDE, v + 1, v + 1, v + SIDE, v + SIDE + 1] : []));
  return { positions: Float32Array.from(places.flat()), indices: Uint32Array.from(indices) };
}

const STANDING = BONE_NAMES.map(() => new Matrix4());

/** Skin on his chest, some of which cloth minds. */
function chest(minded: BareSkin['minded'] = () => 1): BareSkin {
  const count = SIDE * SIDE;
  return {
    ...square(SHOULDER), minded,
    skin: { indices: new Uint16Array(count * 4).fill(BONE_INDEX.chest), weights: Float32Array.from({ length: count * 4 }, (_, slot) => (slot % 4 === 0 ? 1 : 0)) },
  };
}

describe('thin cloth over bare skin', () => {
  it('comes to lie on it where no round shape is', () => {
    const cloth = square(SHOULDER + 0.02);
    const vertices = SIDE * SIDE;
    const sim = new ClothSim({ ...cloth, links: linkCloth(cloth, { slack: () => 1, firmness: () => 0.3 }), hold: new Float32Array(vertices), limb: new Uint8Array(vertices), strays: 1 });
    const skin = poseSkin(chest(), [])(STANDING);
    for (let i = 0; i < 60; i++) sim.step(cloth.positions, [], skin);
    const heights = sim.positions.filter((_, i) => i % 3 === 1);
    expect(Math.min(...heights)).toBeGreaterThan(SHOULDER);
    expect(Math.max(...heights)).toBeLessThan(SHOULDER + 0.01);
  });

  it('minds neither skin that is folded into him nor what it is told to leave', () => {
    const arm = part('upperArmL', [0, SHOULDER, 0.05], [0.02, SHOULDER, 0.05], 0.04, 0.04);
    const { nearest } = poseSkin(chest((x) => 0.085 - x), [arm])(STANDING);
    expect(nearest(0.01, SHOULDER, 0.05)).toBeUndefined();
    expect(nearest(0.07, SHOULDER, 0.05)).toBeDefined();
    expect(nearest(0.09, SHOULDER, 0.02)).toBeDefined();
    expect(nearest(0.115, SHOULDER, 0.05)).toBeUndefined();
  });
});
