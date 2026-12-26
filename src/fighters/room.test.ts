import { it } from 'vitest';
import { across as otherOf } from '../fight/presence';
import { LEADING_FOOT } from '../character/facing';
import { nearness } from '../geometry/capsule';
import { FISTS_PASS } from '../match/rules';
import { isAt, matchOf, playing, toRound, letPass, type Plays } from './matches';
import { NEAREST, bareFlesh, type Man } from './men';

const BLOWS: Record<string, { blow: (t: number) => Plays; apart?: number }> = {
  light: { blow: (t) => ({ presses: isAt(t, 0.3) ? ['light'] : [] }) },
  heavy: { blow: (t) => ({ presses: isAt(t, 0.3) ? ['heavy'] : [] }) },
  'low light': { blow: (t) => ({ crouch: true, presses: isAt(t, 0.3) ? ['light'] : [] }) },
  'low heavy': { blow: (t) => ({ crouch: true, presses: isAt(t, 0.3) ? ['heavy'] : [] }) },
  'air light': { blow: (t) => ({ presses: isAt(t, 0.05) ? ['jump'] : isAt(t, 0.45) ? ['light'] : [] }) },
  'air heavy .25': { blow: (t) => ({ presses: isAt(t, 0.05) ? ['jump'] : isAt(t, 0.3) ? ['heavy'] : [] }) },
  'air heavy .4': { blow: (t) => ({ presses: isAt(t, 0.05) ? ['jump'] : isAt(t, 0.45) ? ['heavy'] : [] }) },
  leap: { blow: (t) => ({ presses: isAt(t, 0.3) ? ['leap'] : [] }) },
};
const VICTIMS: Record<string, (t: number) => Plays> = { stands: () => ({}), crouches: () => ({ crouch: true }), guards: (t) => (t > 0.31 ? { walk: 'away' } : {}), 'walks in': () => ({ walk: 'towards' }),
  'punches .1 before': (t) => ({ presses: isAt(t, 0.2) ? ['light'] : [] }), 'punches with it': (t) => ({ presses: isAt(t, 0.3) ? ['light'] : [] }), 'punches .1 after': (t) => ({ presses: isAt(t, 0.4) ? ['light'] : [] }), 'punches .15 after': (t) => ({ presses: isAt(t, 0.45) ? ['light'] : [] }),
  'heavy with it': (t) => ({ presses: isAt(t, 0.3) ? ['heavy'] : [] }), 'heavy before': (t) => ({ presses: isAt(t, 0.2) ? ['heavy'] : [] }), 'low heavy with it': (t) => ({ crouch: true, presses: isAt(t, 0.3) ? ['heavy'] : [] }) };
it('x', { timeout: 200000 }, () => {
  for (const corner of [0, 1] as const) for (const [name, { blow }] of Object.entries(BLOWS)) for (const [how, answer] of Object.entries(VICTIMS)) {
    const line: string[] = []; let all = { deep: -1, say: '' };
    for (const side of ['left', 'right'] as const) for (const extra of [0, 0.1, 0.25, 0.4]) {
      const match = matchOf(corner, playing(blow), playing(answer));
      toRound(match, corner, { apart: NEAREST + FISTS_PASS + extra, side });
      const [man, other] = [match.men[corner] as Man, match.men[otherOf(corner)] as Man];
      const free = man.rig.guards === 'L' ? 'R' : 'L';
      let worst = { deep: -1, at: 0, what: '', id: 0 }; let since = -1; let thigh = -1; let gap = 9;
      letPass(match, 1.6, () => {
        if (match.blows.length === 0) return;
        if (since < 0) since = match.phase.time;
        const t = match.phase.time - since;
        if (t > 0.45 || man.isReeling || match.blows[0]!.by !== corner || (other.isDown && t > match.blows[0]!.held)) return;
        gap = Math.min(gap, Math.abs(man.place - other.place));
        const kick = name === 'leap' || (corner === 1 && name.includes('heavy'));
        const foot = name === 'leap' ? LEADING_FOOT[man.facing] : LEADING_FOOT[man.facing] === 'L' ? 'R' : 'L';
        const limb = kick ? new RegExp(`^(shin|foot|toes)${foot}`) : new RegExp(`(forearm|wristTwist|hand|Twist).*${free}$`);
        const body = bareFlesh(other, (b) => !/^(forearm|wristTwist|hand)/.test(b));
        for (const part of man.flesh.filter(({ bone }) => limb.test(bone))) {
          const mine = { from: man.onStage(part.bone, part.from), to: man.onStage(part.bone, part.to), fromRadius: part.fromRadius, toRadius: part.toRadius };
          for (const [i, b] of body.entries()) { const deep = -nearness(mine, b).apart; if (deep > worst.deep) worst = { deep, at: t, what: `${part.bone}>${other.flesh.filter(({ bone }) => !/^(forearm|wristTwist|hand)/.test(bone))[i]?.bone}`, id: 0 }; }
        }
        for (const mine of bareFlesh(man, (b) => b === `thigh${foot}`)) for (const b of body) thigh = Math.max(thigh, -nearness(mine, b).apart);
      });
      if (since >= 0 && worst.deep > all.deep) all = { deep: worst.deep, say: `${side} +${extra} gap ${gap.toFixed(2)} ${(worst.deep * 100).toFixed(1)}@${worst.at.toFixed(2)} ${worst.what}${thigh > 0.03 ? ` th${(thigh * 100).toFixed(0)}` : ''}` };
      line.push(since < 0 ? '-' : `${(worst.deep * 100).toFixed(1)}@${worst.at.toFixed(2)} ${worst.what}${thigh > 0.03 ? ` th${(thigh * 100).toFixed(0)}` : ''}`);
    }
    console.info(`${corner} ${name} ${how}: ${all.say}`);
  }
});
