import { describe, expect, it } from 'vitest';
import { FACINGS } from '../character/facing';
import type { MoveSet } from '../character/motion/move-set';
import { expectToBeClean } from '../character/testing/clean';
import { Performer, hold, press, type Input, type Sample } from '../character/testing/performance';
import { rangeOf, type Opponent } from '../character/testing/range';
import { NEAREST } from './men';
import { MOVES as NO6TNAS } from './no6tna/motion';
import { jointClearance } from './no6tna/motion/testing/clearance';
import { NO6TNA, XIAO_PANG } from './opponents';
import { MOVES as XIAO_PANGS } from './xiao-pang/motion';
import { deviceClearance } from './xiao-pang/motion/testing/clearance';

/** How much further or less far a charged one may reach than the other, in metres. */
const SAME = 0.02;
/** When he strikes, in seconds. */
const AT = 0.4;
/** For how long after that there is any weight behind it, in seconds. */
const WEIGHTY_FOR = 0.31;
const STANCES = { standing: hold(0, {}), 'on a walk': hold(0, { walk: 'forward' }), low: hold(0, { crouch: true }), airborne: press(0.15, 'jump') } satisfies Record<string, Input>;

const withSmokeBehindIt = (man: Opponent, moves: MoveSet): Opponent => ({ ...man, performer: new Performer({ ...moves, acts: { ...moves.acts, heavy: [moves.charged] } }, man.performer.rig) });

/** `clearance` is how far what he smokes is from him, in metres, and `clear` how far it has to be: the one in a sleeve needs room for that. */
const MEN = [
  { name: 'Xiao Pang', plain: XIAO_PANG, charged: withSmokeBehindIt(XIAO_PANG, XIAO_PANGS), other: NO6TNA, clearance: ({ pose }: Sample) => deviceClearance(pose), clear: 0.03 },
  {
    name: 'No6tna', plain: NO6TNA, charged: withSmokeBehindIt(NO6TNA, NO6TNAS), other: XIAO_PANG,
    clearance: ({ posture }: Sample) => { NO6TNA.performer.rig.apply(posture); return jointClearance(NO6TNA.performer.rig, { withHead: true }).joint; }, clear: 0.02,
  },
];

describe.each(MEN)('with a drag of smoke behind it a heavy of $name', ({ plain, charged, other, clearance, clear }) => {
  describe.each(FACINGS)('facing %s', (facing) => {
    describe.each(Object.keys(STANCES) as (keyof typeof STANCES)[])('%s', (stance) => {
      const [before, after] = [plain, charged].map(({ performer }) => performer.perform([STANCES[stance], press(AT, 'heavy')], 1.6, facing)) as [Sample[], Sample[]];

      it('keeps him busy for just as long, in one clean movement', () => {
        const busy = (samples: readonly Sample[]) => samples.filter(({ doing }) => doing.hands === 'heavy').length;
        expect(busy(after)).toBe(busy(before));
        expectToBeClean(after);
        expect(Math.min(...after.filter((_, i) => i % 6 === 0).map(clearance))).toBeGreaterThan(clear);
      });
    });

    it.each(['standing', 'low'] as const)('reaches as far as any other, and has more of him in it: %s', (stance) => {
      const reach = (man: Opponent) => rangeOf('heavy', [STANCES[stance], press(AT, 'heavy')], AT + WEIGHTY_FOR, facing, man, other, NEAREST);
      expect(Math.abs(reach(charged) - reach(plain))).toBeLessThan(SAME);
      const turns = ({ performer }: Opponent) => {
        const yaws = performer.perform([STANCES[stance], press(AT, 'heavy')], 1.2, facing).map(({ pose }) => pose.hipsTurn[1] + pose.torsoTurn[1]);
        return Math.max(...yaws) - Math.min(...yaws);
      };
      expect(turns(charged)).toBeGreaterThan(turns(plain) * 1.08);
    });
  });
});
