import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Facing } from '../character/facing';
import { across } from '../fight/presence';
import { MatchCamera } from '../game/match-camera';
import type { Match } from '../match/match';
import { AFTERMATH, FULL_HEALTH, KNOCKED_OUT, STEP } from '../match/rules';
import { usualPlace } from '../stage/places';
import { MEN, every, isAt, matchOf, playing, toRound, until, type Plays } from './matches';
import type { Man } from './men';

/** Every way a round can end with a man on the floor. */
const LAST_BLOWS: Record<string, { apart: number; blow: (time: number) => Plays; answer?: (time: number) => Plays; aloft?: true }> = {
  'a high one': { apart: 1.02, blow: (time) => ({ presses: isAt(time, 0.2) ? ['heavy'] : [] }) },
  'a quick one': { apart: 1.02, blow: (time) => ({ presses: isAt(time, 0.2) ? ['light'] : [] }) },
  'a low one': { apart: 1.02, blow: (time) => ({ crouch: true, presses: isAt(time, 0.3) ? ['heavy'] : [] }) },
  'one from the air': { apart: 1.58, blow: (time) => ({ walk: 'towards', presses: isAt(time, 0.05) ? ['jump'] : isAt(time, 0.35) ? ['heavy'] : [] }) },
  'one that finds him in the air': { apart: 1.1, blow: (time) => ({ presses: time > 0.1 && every(time, 0.15) ? ['light'] : [] }), answer: (time) => ({ presses: isAt(time, 0.05) ? ['jump'] : [] }), aloft: true },
};
/** Where along the stage they are, in metres from its middle. */
const PLACES = [-3.2, 0, 3.2];
const PICTURES = 60;
/** How the place they fight in is filmed. */
const { filming: FILMING } = await usualPlace(2).load();
/** How far his clothes and hair stand off him, in metres. */
const DRESSED = 0.05;
/** While time goes slow the camera is close up, and by so long after that it has stepped back again, in seconds. */
const STEPS_BACK = 0.05;

/** Films what comes after the last blow, from where a camera that had followed the fight stood, for as long as `watch` wants to see more. */
function film(match: Match, watch: (seen: (man: Man) => { x: number; y: number }, time: number) => boolean) {
  const camera = new MatchCamera(FILMING);
  camera.resize(1920, 1080);
  camera.settle(match.men as readonly [Man, Man]);
  /** How far out from the middle of the picture the furthest of him is, 1 being its edge. */
  const seen = (man: Man) => {
    camera.camera.updateMatrixWorld();
    const ends = man.flesh.flatMap(({ bone, from, to, fromRadius, toRadius }) => ([[from, fromRadius], [to, toRadius]] as const).map(([at, radius]) => ({ at: man.onStage(bone, at), radius: radius + DRESSED })));
    const corners = ends.flatMap(({ at: [x, y, z], radius }) => ([[radius, 0], [-radius, 0], [0, radius], [0, -Math.min(radius, y)]] as const).map(([dx, dy]) => new Vector3(x + dx, y + dy, z).project(camera.camera)));
    return { x: Math.max(...corners.map(({ x }) => Math.abs(x))), y: Math.max(...corners.map(({ y }) => Math.abs(y))) };
  };
  for (let time = 0; match.phase.name === 'over' && time < AFTERMATH - 0.1; time += 1 / PICTURES) {
    for (let step = 0; step < 1 / PICTURES / STEP; step++) match.step();
    camera.follow(match.men as readonly [Man, Man], match, 1 / PICTURES);
    if (!watch(seen, time)) return;
  }
}

describe.each(Object.entries(MEN))('%s knocks the other man out', (_, corner) => {
  describe.each(['left', 'right'] as const satisfies readonly Facing[])('from the %s', (side) => {
    describe.each(Object.keys(LAST_BLOWS))('with %s', (name) => {
      it.each(PLACES)('%d m along the stage: neither is cut off at the side, and both are there from head to foot from when time picks up until he lies there', (middle) => {
        const { apart, blow, answer, aloft = false } = LAST_BLOWS[name]!;
        const match = matchOf(corner, playing(blow), answer && playing(answer));
        toRound(match, corner, { apart, side, middle });
        match.health = [FULL_HEALTH, FULL_HEALTH];
        match.health[across(corner)] = 1;
        let wasAloft = false;
        until(match, () => {
          if (match.phase.name === 'over') return true;
          wasAloft = match.men[across(corner)].isAloft;
          return false;
        }, 2);
        expect(wasAloft).toBe(aloft);
        expect(match.phase).toMatchObject({ how: 'knockout', winner: corner });
        const isDown = () => ['chest', 'head', 'belly'].every((zone) => match.happenings.some((news) => news.what === 'hit-the-floor' && news.zone === zone));
        let [furthest, high, lies] = [0, 0, Infinity];
        film(match, (seen, time) => {
          const all = match.men.map((man) => seen(man as Man));
          furthest = Math.max(furthest, ...all.map(({ x }) => x));
          if (time > KNOCKED_OUT.lasts + STEPS_BACK) high = Math.max(high, ...all.map(({ y }) => y));
          if (isDown()) lies = time;
          return lies === Infinity;
        });
        expect(lies).toBeLessThan(3);
        expect(furthest).toBeLessThan(1);
        expect(high).toBeLessThan(1);
      });
    });
  });
});
