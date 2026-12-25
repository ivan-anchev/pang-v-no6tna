import { expect, it } from 'vitest';
import { buildBareSkin } from './bare';
import { LEFT_SLEEVE, ROLL_END, UPPER_ARM } from '../outfit/sleeves';
import { standingBody } from './standing';

// Building him takes seconds, so once for both arms, and not on a test's own clock.
const [body, skin] = [standingBody().positions, buildBareSkin().positions];

const key = (points: Float32Array, v: number) => [0, 1, 2].map((axis) => points[v * 3 + axis]!.toFixed(5)).join();

/** Right under the end of a sleeve, in its shadow, he may be set back a little, in metres. */
const IN_SHADOW = 0.015;

it.each([['right', -1, ROLL_END], ['left', 1, LEFT_SLEEVE]] as const)('leaves his bare %s arm and hand their whole shape below the sleeve', (_, side, sleeve) => {
  const places = new Set(Array.from({ length: body.length / 3 }, (_, v) => key(body, v)));
  const bare = Array.from({ length: skin.length / 3 }, (_, v) => v).filter((v) => {
    const [x, y, z] = skin.subarray(v * 3, v * 3 + 3) as unknown as [number, number, number];
    const { down, away } = UPPER_ARM.at(x, y, z);
    return x * side > 0.35 || (x * side > 0.2 && y > 1 && down > sleeve + IN_SHADOW && away < 0.15);
  });
  expect(bare.length).toBeGreaterThan(1000);
  expect(bare.filter((v) => !places.has(key(skin, v)))).toEqual([]);
});
