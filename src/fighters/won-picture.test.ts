// @module-tag slow
import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { TOWARDS, type Facing } from '../character/facing';
import { across, type Corner } from '../fight/presence';
import { freeSide } from '../game/free-side';
import { MatchCamera } from '../game/match-camera';
import type { Match } from '../match/match';
import { AFTERMATH, FULL_HEALTH, STEP } from '../match/rules';
import { usualPlace } from '../stage/places';
import { BIND_JOINTS, type BodyBone } from '../character/rig/skeleton';
import { MEN, isAt, letPass, matchOf, nobody, playing, skipTo, toRound, until, type Plays } from './matches';
import { xiaoPang, type Man } from './men';
import { jointClearance } from './no6tna/motion/testing/clearance';
import { deviceClearance } from './xiao-pang/motion/testing/clearance';

const PICTURES = 60;
/** How the place they fight in is filmed. */
const { filming: FILMING } = await usualPlace(2).load();
/** Where the health bars end, up from the middle of the picture as a share of half its height: `screen.css` has them from 38 to 68 of 1080. */
const BARS = 1 - (2 * 68) / 1080;
/** And the marks for the rounds below those, for the heads of both to stay clear of as well. */
const ROUNDS = 1 - (2 * 107) / 1080;
/** The top of his head with the hair on it, in the bind pose. */
const CROWN = [0, 1.9, 0] as const;
/** How far his hair stands off his head and his clothes off him, in metres. */
const DRESSED = 0.04;
/** Where the words over a man on the floor go, across from the middle and up the picture: a name and "wins" are so wide, and end above his chest. */
const WORDS = { from: -0.16, above: -0.29 };
/** By when it has leant in on the last blow, which it does in no time, in seconds. */
const HAS_LEANT_IN = 0.4;
/** And by when he is out of his guard. */
const HAS_TURNED = 0.9;
/** How high the words above two who stand may begin. */
const ABOVE_HEADS = 1 - (2 * 262) / 1080;

/** From where to where someone is in the picture: -1 is its left and lower edge, 1 its right and upper one. */
interface Seen { left: number; right: number; bottom: number; top: number }

/** Films all that comes after a round has ended, and tells how both men are in the last picture of it, and how far the camera went from one picture to the next once it had leant in on the last blow. */
function film(match: Match, calm = false) {
  const camera = new MatchCamera(FILMING, calm);
  camera.resize(1920, 1080);
  const men = match.men as readonly [Man, Man];
  camera.settle(men);
  const seen = (man: Man): Seen => {
    camera.camera.updateMatrixWorld();
    const points = man.flesh.flatMap(({ bone, from, to, fromRadius, toRadius }) => ([[from, fromRadius], [to, toRadius]] as const).flatMap(([at, radius]) => {
      const [x, y, z] = man.onStage(bone, at);
      const r = radius + DRESSED;
      return ([[r, 0], [-r, 0], [0, r], [0, -Math.min(r, y)]] as const).map(([dx, dy]) => new Vector3(x + dx, y + dy, z).project(camera.camera));
    }));
    const [xs, ys] = [points.map(({ x }) => x), points.map(({ y }) => y)];
    return { left: Math.min(...xs), right: Math.max(...xs), bottom: Math.min(...ys), top: Math.max(...ys) };
  };
  let [was, jumps, turns] = [camera.camera.position.clone(), 0, 0];
  /** How far up the picture the head of each has ever been since it leant in. */
  const heads: [number, number] = [-1, -1];
  const headOf = (man: Man) => new Vector3(...man.onStage('head', CROWN)).project(camera.camera).y;
  for (let time = 0; time < AFTERMATH - 0.5; time += 1 / PICTURES) {
    for (let step = 0; step < 1 / PICTURES / STEP; step++) match.step();
    camera.follow(men, match, 1 / PICTURES);
    camera.camera.updateMatrixWorld();
    if (time > HAS_LEANT_IN) men.forEach((man, i) => (heads[i as Corner] = Math.max(heads[i as Corner], headOf(man))));
    if (time > HAS_LEANT_IN) jumps = Math.max(jumps, camera.camera.position.distanceTo(was));
    turns = Math.max(turns, Math.abs(camera.camera.getWorldDirection(new Vector3()).x));
    was = camera.camera.position.clone();
  }
  return { men: [seen(men[0]), seen(men[1])] as const, heads, jumps, turns };
}

/** Has `corner` win on that side of the other man, so far apart, there along the stage. */
function win(corner: Corner, how: 'knockout' | 'time', { apart, side, middle, blow }: { apart: number; side: Facing; middle: number; blow?: Plays['presses'] }): Match {
  const match = matchOf(corner, how === 'time' ? nobody : playing((time) => ({ presses: isAt(time, 0.2) ? blow : [] })));
  toRound(match, corner, { apart, side, middle });
  match.health = [FULL_HEALTH, FULL_HEALTH];
  match.health[across(corner)] = how === 'time' ? FULL_HEALTH / 2 : 1;
  if (how === 'time') skipTo(match, 0.05);
  until(match, () => match.phase.name === 'over', 2);
  expect(match.phase).toMatchObject({ how, winner: corner });
  return match;
}

/** How far some of him is turned to who watches, in degrees: 0 is square to the other man, 90 straight at the picture. */
function turnedToUs(man: Man, bone: BodyBone, front: readonly [number, number, number] = [0, 0, 1]): number {
  const from = BIND_JOINTS[bone];
  const [here, there] = [man.onStage(bone, from), man.onStage(bone, [from[0] + front[0], from[1] + front[1], from[2] + front[2]])];
  return (Math.atan2(there[2] - here[2], TOWARDS[man.facing] * (there[0] - here[0])) * 180) / Math.PI;
}

const share = ({ top, bottom }: Seen) => (top - bottom) / 2;

describe.each(Object.entries(MEN))('%s has won', (_, corner) => {
  describe.each(['left', 'right'] as const satisfies readonly Facing[])('from the %s', (side) => {
    describe.each([-3.4, 0, 3.4])('%d m along the stage', (middle) => {
      it.each(['heavy', 'light'] as const)('by a knock-out with a %s one: he fills two thirds of the picture, the other man lies in it whole, and there is room for words over that one', (blow) => {
        const match = win(corner, 'knockout', { apart: 1.02, side, middle, blow: [blow] });
        const { men, heads, jumps, turns } = film(match);
        expect(Math.max(...heads)).toBeLessThan(ROUNDS);
        const [winner, loser] = [men[corner], men[across(corner)]];
        expect(share(winner)).toBeGreaterThan(0.62);
        expect(share(winner)).toBeLessThan(0.77);
        expect(winner.top).toBeLessThan(BARS);
        for (const { left, right, bottom } of men) {
          expect(left).toBeGreaterThan(-1);
          expect(right).toBeLessThan(1);
          expect(bottom).toBeGreaterThan(-1);
        }
        // As if they were to the right of him.
        const towards = freeSide(match, corner) === 'right' ? 1 : -1;
        expect(Math.max(winner.left * towards, winner.right * towards)).toBeLessThan(WORDS.from);
        expect(loser.top).toBeLessThan(WORDS.above);
        expect(jumps).toBeLessThan(0.09);
        expect(turns).toBeLessThan(0.01);
      });

      // As far apart as they get, there has to be more of the square in the picture for both.
      it.each([1, 2.2, 3.5])('on the clock, %f m apart: both stand there whole, below the words', (apart) => {
        const { men, jumps, turns } = film(win(corner, 'time', { apart, side, middle: middle * (1 - apart / 8) }));
        expect(share(men[corner])).toBeGreaterThan(apart > 3 ? 0.61 : 0.64);
        for (const { left, right, bottom, top } of men) {
          expect(left).toBeGreaterThan(-1);
          expect(right).toBeLessThan(1);
          expect(bottom).toBeGreaterThan(-1);
          expect(top).toBeLessThan(ABOVE_HEADS);
        }
        expect(jumps).toBeLessThan(0.05);
        expect(turns).toBeLessThan(0.01);
      });
    });
  });

  it.each([['light', [0.1, 0.15]], ['heavy', [0.2, 0.3]]] as const)('by a knock-out with a %s one from the air: his head stays below the bars and the rounds, however high he is', (blow, afterHeJumps) => {
    for (const side of ['left', 'right'] as const) for (const after of afterHeJumps) {
      const match = matchOf(corner, playing((time) => ({ presses: isAt(time, 0.2) ? ['jump'] : isAt(time, 0.2 + after) ? [blow] : [] })));
      toRound(match, corner, { apart: 0.95, side });
      match.health = [FULL_HEALTH, FULL_HEALTH];
      match.health[across(corner)] = 1;
      until(match, () => match.phase.name === 'over', 2);
      expect(Math.max(...film(match).heads), `${side}, ${after} s after he jumps`).toBeLessThan(ROUNDS);
    }
  });

  it.each(['won', 'lost', 'drawn'] as const)('or whatever else has come of it: %s. He stays side-on to who watches, whichever way he faces, and what he smokes clear of himself', (ending) => {
    for (const side of ['left', 'right'] as const) {
      const match = matchOf(ending === 'lost' ? across(corner) : corner, nobody);
      toRound(match, corner, { apart: 1.8, side });
      match.health = [50, 50];
      if (ending !== 'drawn') match.health[ending === 'won' ? across(corner) : corner] = 20;
      skipTo(match, 0.05);
      const man = match.men[corner] as Man;
      until(match, () => man.doing.legs === ending, 3);
      letPass(match, HAS_TURNED);
      letPass(match, 4, () => {
        for (const bone of ['hips', 'chest'] as const) {
          expect(turnedToUs(man, bone), bone).toBeGreaterThan(5);
          expect(turnedToUs(man, bone), bone).toBeLessThan(26);
        }
        expect(Math.abs(turnedToUs(man, 'head'))).toBeLessThan(22);
        const withHead = man.pose.stickToLips[0] === 0;
        expect(man === xiaoPang ? deviceClearance(man.pose, { withHead }) : jointClearance(man.rig, { withHead }).joint).toBeGreaterThan(0.01);
      });
    }
  });

  it('is not gone up to for whoever wants less motion', () => {
    const far = share(film(win(corner, 'time', { apart: 2, side: 'left', middle: 0 }), true).men[corner]);
    const near = share(film(win(corner, 'time', { apart: 2, side: 'left', middle: 0 })).men[corner]);
    expect(far).toBeLessThan(near);
  });
});
