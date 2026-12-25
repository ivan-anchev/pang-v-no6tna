import { guardReach, nearestApart } from '../../character/standing-apart';
import { Performer } from '../../character/testing/performance';
import { withoutArms, type Opponent } from '../../character/testing/range';
import { BODY as NO6TNAS_BODY } from '../no6tna/body/build';
import { MOVES as NO6TNAS } from '../no6tna/motion';
import { HEAD as NO6TNAS_HEAD } from '../no6tna/motion/testing/clearance';
import { performer as no6tna } from '../no6tna/motion/testing/performer';
import { BODY as XIAO_PANGS_BODY } from '../xiao-pang/body/build';
import { MOVES as XIAO_PANGS } from '../xiao-pang/motion';
import { HEAD as XIAO_PANGS_HEAD } from '../xiao-pang/motion/testing/clearance';
import { createCharacterRig as createXiaoPangsRig } from '../xiao-pang/rig';

/** The two of them, to be measured against each other. */
export const XIAO_PANG: Opponent = {
  performer: new Performer(XIAO_PANGS, createXiaoPangsRig()),
  target: withoutArms([...XIAO_PANGS_BODY, XIAO_PANGS_HEAD]),
  strikesWith: { light: 'fist', heavy: 'fist' },
};
export const NO6TNA: Opponent = {
  performer: no6tna,
  target: withoutArms([...NO6TNAS_BODY, NO6TNAS_HEAD]),
  strikesWith: { light: 'fist', heavy: 'foot' },
};

/** How near they get to each other, in metres. */
export const NEAREST = nearestApart(guardReach(NO6TNA.performer.rig, NO6TNAS), guardReach(XIAO_PANG.performer.rig, XIAO_PANGS));
