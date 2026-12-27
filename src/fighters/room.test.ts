import { describe, expect, it } from 'vitest';
import { FACINGS, LEADING_FOOT, TOWARDS } from '../character/facing';
import type { BodyBone } from '../character/rig/skeleton';
import { across } from '../fight/presence';
import { nearness, type Capsule } from '../geometry/capsule';
import type { Press } from '../match/contestant';
import { FISTS_PASS } from '../match/rules';
import { MEN, isAt, letPass, matchOf, playing, toRound, type Plays } from './matches';
import { NEAREST, bareFlesh, type Man } from './men';

/** Whether there is room for a blow between two men who stand as close as they get: what he struck with stops at the other man. */

/** How far into him it may press, and how far past the middle of his head or chest it may get beside him, in metres. */
const [PRESSES_IN, GETS_PAST] = [0.05, 0.15];
/** From contact until what he struck with is back, in seconds. */
const LASTS = 0.45;

/** Steps of a match in one picture of a screen. */
const PICTURE = 4;

const PRESSED = 0.3;
const jumpsInWith = (press: Press, after: number) => (time: number): Plays => ({ presses: isAt(time, 0.05) ? ['jump'] : isAt(time, 0.05 + after) ? [press] : [] });
const throws = (press: Press, crouch = false) => (time: number): Plays => ({ crouch, presses: isAt(time, PRESSED) ? [press] : [] });

const BLOWS = {
  'a light': throws('light'),
  'a heavy': throws('heavy'),
  'a low light': throws('light', true),
  'a low heavy': throws('heavy', true),
  'a light on his way down': jumpsInWith('light', 0.4),
  'a heavy as he goes up': jumpsInWith('heavy', 0.25),
  'a heavy on his way down': jumpsInWith('heavy', 0.4),
  'a leap': throws('special'),
};
const OTHERS = { stands: {}, crouches: { crouch: true }, 'walks in': { walk: 'towards' } } as const satisfies Record<string, Plays>;

const isArm = (bone: BodyBone) => /^(forearm|wristTwist|hand)/.test(bone);

/** What he struck with, from his elbow or his knee on: a leg when he leaps or kicks. */
function limbOf(man: Man, blow: keyof typeof BLOWS): (bone: BodyBone) => boolean {
  const front = LEADING_FOOT[man.facing];
  if (blow === 'a leap') return (bone) => [`shin${front}`, `foot${front}`, `toes${front}`].includes(bone);
  if (man.name === 'No6tna' && blow.includes('heavy')) return (bone) => /^(shin|foot|toes)/.test(bone) && !bone.endsWith(front);
  return (bone) => isArm(bone) && !bone.endsWith(man.rig.guards);
}

const deepest = (limb: readonly Capsule[], body: readonly Capsule[]) => Math.max(...limb.flatMap((mine) => body.map((his) => -nearness(mine, his).apart)));

describe.each(Object.keys(MEN) as (keyof typeof MEN)[])('%s up against the other man', (name) => {
  const corner = MEN[name];
  const his = (Object.keys(BLOWS) as (keyof typeof BLOWS)[]).filter((blow) => blow !== 'a leap' || name === 'Xiao Pang');

  it.each(his.flatMap((blow) => (Object.keys(OTHERS) as (keyof typeof OTHERS)[]).map((how) => [blow, how] as const)))('stops %s at one who %s, and never goes through him', { timeout: 30_000 }, (blow, how) => {
    for (const side of FACINGS) {
      const match = matchOf(corner, playing(BLOWS[blow]), playing(() => OTHERS[how]));
      toRound(match, corner, { apart: NEAREST + FISTS_PASS, side });
      const [man, other] = [match.men[corner] as Man, match.men[across(corner)] as Man];
      const struckWith = limbOf(man, blow);
      let [since, steps]: [number | null, number] = [null, 0];
      letPass(match, 1.6, () => {
        if (match.blows.length === 0) return;
        since ??= match.phase.time;
        // As often as a screen shows them.
        if (++steps % PICTURE !== 1) return;
        const ago = match.phase.time - since;
        if (ago > LASTS || (other.isDown && ago > match.blows[0]!.held)) return;
        const [limb, body] = [bareFlesh(man, struckWith), bareFlesh(other, (bone) => !isArm(bone))];
        expect(deepest(limb, body), `${ago.toFixed(3)} s after it landed`).toBeLessThan(PRESSES_IN);
        const furthest = Math.max(...limb.map(({ to }) => TOWARDS[man.facing] * to[0]));
        const [head, chest] = [other.onStage('head', [0, 1.7, 0.03]), other.onStage('chest', [0, 1.35, 0])].map(([x]) => TOWARDS[man.facing] * x);
        expect(furthest, `${ago.toFixed(3)} s after it landed`).toBeLessThan(Math.max(head!, chest!) + GETS_PAST);
      });
    }
  });

  it('never steps back for the room he needs: the other man does', () => {
    const match = matchOf(corner, playing(throws('heavy')));
    toRound(match, corner, { apart: NEAREST + FISTS_PASS });
    const man = match.men[corner] as Man;
    letPass(match, PRESSED);
    const [stood, away] = [man.place, Math.abs(match.men[0].place - match.men[1].place)];
    let least = 0;
    letPass(match, 0.2, () => { least = Math.min(least, TOWARDS[man.facing] * (man.headsFor - stood)); });
    expect(least).toBeGreaterThan(-0.01);
    expect(Math.abs(match.men[across(corner)].place - stood) - away).toBeGreaterThan(0.1);
  });
});
