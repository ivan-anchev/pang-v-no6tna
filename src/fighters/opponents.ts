import { guardReach, nearestApart } from '../character/standing-apart';
import { Performer } from '../character/testing/performance';
import { withoutArms, type Opponent } from '../character/testing/range';
import { BODY as NO6TNAS_BODY } from './no6tna/body/build';
import { SKULL as NO6TNAS_SKULL } from './no6tna/head-seat';
import { MOVES as NO6TNAS } from './no6tna/motion';
import { performer as no6tna } from './no6tna/motion/testing/performer';
import { BODY as XIAO_PANGS_BODY } from './xiao-pang/body/build';
import { SKULL as XIAO_PANGS_SKULL } from './xiao-pang/head-seat';
import { MOVES as XIAO_PANGS } from './xiao-pang/motion';
import { createCharacterRig as createXiaoPangsRig } from './xiao-pang/rig';

/** The two of them, to be measured against each other, for tests. */
export const XIAO_PANG: Opponent = {
  performer: new Performer(XIAO_PANGS, createXiaoPangsRig()),
  target: withoutArms([...XIAO_PANGS_BODY, XIAO_PANGS_SKULL]),
  strikesWith: { light: 'fist', heavy: 'fist' },
};
export const NO6TNA: Opponent = {
  performer: no6tna,
  target: withoutArms([...NO6TNAS_BODY, NO6TNAS_SKULL]),
  strikesWith: { light: 'fist', heavy: 'foot' },
};

/** How near they get to each other, in metres. */
export const NEAREST = nearestApart(guardReach(NO6TNA.performer.rig, NO6TNAS), guardReach(XIAO_PANG.performer.rig, XIAO_PANGS));
