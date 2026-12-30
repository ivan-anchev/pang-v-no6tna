// @module-tag slow
import { describe, expect, it } from 'vitest';
import { FACINGS } from '../character/facing';
import { across } from '../fight/presence';
import { nearness } from '../geometry/capsule';
import type { Press } from '../match/contestant';
import { MEN, isAt, letPass, matchOf, playing, toRound, type Plays } from './matches';
import { bareFlesh, type Man } from './men';

/** How it looks as a blow lands, or doesn't: nobody drops into a split from it, and what seems to touch does. */

const BOTH = Object.keys(MEN) as (keyof typeof MEN)[];
/** What he may be doing as it gets to him. */
const HIS_WAYS = [undefined, 'towards', 'away'] as const;

/** Presses one after another, in seconds of the round. */
type Pressed = readonly (readonly [press: Press, at: number])[];
const STRING: Pressed = [['light', 0.2], ['light', 0.45], ['light', 0.75]];

/** From when on a light is all but out, in seconds, and how much air a miss has to leave, in metres. */
const [OUT, CLEAR] = [0.1, 0.04];

const hipsOf = (man: Man) => man.onStage('hips', [0, 1, 0])[1];

/** From the fist he punches with to the nearest of the other man, in metres. */
function airBetween(me: Man, him: Man): number {
  const fist = bareFlesh(me, (bone) => bone === (me.rig.guards === 'L' ? 'handR' : 'handL'));
  return Math.min(...fist.flatMap((part) => him.presence.targets.map(({ shape }) => nearness(part, shape).apart)));
}

const pressing = (pressed: Pressed, time: number): Press[] => pressed.filter(([, at]) => isAt(time, at)).map(([press]) => press);

describe.each(BOTH)('a blow of %s', (name) => {
  const [mine, his] = [MEN[name], across(MEN[name])];
  const set = (plays: (time: number) => Plays, walk: Plays['walk'], apart: number, side: (typeof FACINGS)[number]) => {
    const match = matchOf(mine, playing(plays), playing(() => ({ walk })));
    toRound(match, mine, { apart, side });
    return { match, me: match.men[mine] as Man, him: match.men[his] as Man };
  };

  /** How far both sink at the most from the first blow on, in metres, while they are on their feet. */
  const sinking = (pressed: Pressed, crouch = false) => {
    const most = { me: 0, him: 0 };
    for (const side of FACINGS) for (const walk of HIS_WAYS) for (const apart of [1.07, 1.25, 1.5]) for (const goes of [undefined, 'towards'] as const) {
      const { match, me, him } = set((time) => ({ crouch, walk: goes, presses: pressing(pressed, time) }), walk, apart, side);
      const stood = { me: hipsOf(me), him: hipsOf(him) };
      letPass(match, 1.6, () => {
        if (match.blows.length === 0) return;
        if (!him.isDown && !him.doing.legs.startsWith('shut')) most.him = Math.max(most.him, stood.him - hipsOf(him));
        most.me = Math.max(most.me, stood.me - hipsOf(me));
      });
    }
    return most;
  };

  it('has the other man give way to a light, the last of a string as well, with his legs under him, and himself follow it in on a step', { timeout: 90_000 }, () => {
    const { me, him } = sinking(STRING);
    expect(him).toBeLessThan(0.13);
    expect(me).toBeLessThan(0.2);
  });

  it('has him sink into his knees from a heavy, and no further', { timeout: 90_000 }, () => {
    const { me, him } = sinking([['heavy', 0.2]]);
    expect(him).toBeLessThan(0.21);
    expect(me).toBeLessThan(0.15);
  });

  it('has him sink no further from a low one', { timeout: 90_000 }, () => {
    expect(sinking([['light', 0.2]], true).him).toBeLessThan(0.13);
  });

  it.each(HIS_WAYS.map((walk) => [walk ?? 'nowhere', walk] as const))('that is a light, on the move or not, lands whenever it seems to touch him, who walks %s', { timeout: 90_000 }, (_, walk) => {
    for (const goes of [undefined, 'towards'] as const) for (const side of FACINGS) for (let apart = 1.12; apart < 2.2; apart += 0.12) {
      const { match, me, him } = set((time) => ({ walk: goes, presses: pressing([['light', 0.15], ['light', 0.45], ['light', 0.75]], time) }), walk, apart, side);
      const nearest = new Map<number, { air: number; landed: boolean }>();
      letPass(match, 1.2, () => {
        const { thrown } = me;
        if (!thrown || thrown.time < OUT || !(thrown.flies || thrown.landed)) return;
        const { air } = nearest.get(thrown.id) ?? { air: Infinity };
        nearest.set(thrown.id, { air: thrown.landed ? air : Math.min(air, airBetween(me, him)), landed: thrown.landed });
      });
      for (const { air, landed } of nearest.values()) if (!landed) expect(air, `${goes ?? 'standing'}, he ${walk ?? 'stands'}, ${apart.toFixed(2)} m apart`).toBeGreaterThan(CLEAR);
    }
  });
});
