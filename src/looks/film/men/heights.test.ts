import { afterAll, expect, it } from 'vitest';
import { AS_HE_IS } from '../../../character/shape';
import { no6tna, standUp, xiaoPang, type Man } from '../../../fighters/men';
import { NO6TNA } from './no6tna';
import { XIAO_PANG } from './xiao-pang';

/** As high as he can be hit, in metres over the floor. */
const crown = (man: Man) => Math.max(...man.presence.targets.filter(({ zone }) => zone === 'head').flatMap(({ shape: { from, to, fromRadius, toRadius } }) => [from[1] + fromRadius, to[1] + toRadius]));

afterAll(() => {
  for (const man of [xiaoPang, no6tna]) man.rig.resize(AS_HE_IS);
});

it('keeps Xiao Pang the taller by 3 to 5 cm in their guards, with the heads this look gives them', () => {
  xiaoPang.rig.resize(XIAO_PANG.shape);
  no6tna.rig.resize(NO6TNA.shape);
  standUp(xiaoPang, no6tna, 'right', 1.6);
  const taller = crown(xiaoPang) - crown(no6tna);
  expect(taller).toBeGreaterThan(0.03);
  expect(taller).toBeLessThan(0.05);
});
