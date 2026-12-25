import { afterAll, beforeAll, expect, it } from 'vitest';
import { AT_REST } from '../../../character/motion/animator';
import { AS_HE_IS } from '../../../character/shape';
import { no6tna, standUp, xiaoPang, type Man } from '../../../fighters/men';
import { NO6TNA } from './no6tna';
import { XIAO_PANG } from './xiao-pang';

const headOf = (man: Man) => man.presence.targets.filter(({ zone }) => zone === 'head').flatMap(({ shape: { from, to, fromRadius, toRadius } }) => [[from[1], fromRadius], [to[1], toRadius]] as const);
/** The highest and the lowest places on his head, in metres over the floor. */
const crown = (man: Man) => Math.max(...headOf(man).map(([height, radius]) => height + radius));
const nape = (man: Man) => Math.min(...headOf(man).map(([height, radius]) => height - radius));

beforeAll(() => {
  xiaoPang.rig.resize(XIAO_PANG.shape);
  no6tna.rig.resize(NO6TNA.shape);
});

afterAll(() => {
  for (const man of [xiaoPang, no6tna]) man.rig.resize(AS_HE_IS);
});

it('keeps Xiao Pang the taller by 3 to 5 cm in their guards, with the heads this look gives them', () => {
  standUp(xiaoPang, no6tna, 'right', 1.6);
  const taller = crown(xiaoPang) - crown(no6tna);
  expect(taller).toBeGreaterThan(0.03);
  expect(taller).toBeLessThan(0.05);
});

it.each([xiaoPang, no6tna])('lays $name down with his head on the floor and not in it', (man) => {
  const heights = Array.from({ length: 96 }, (_, i) => {
    man.seek({ ...AT_REST, reel: { name: 'sweep', time: i / 60 } });
    return nape(man);
  });
  expect(Math.min(...heights)).toBeGreaterThan(-0.005);
  expect(Math.min(...heights)).toBeLessThan(0.02);
});
