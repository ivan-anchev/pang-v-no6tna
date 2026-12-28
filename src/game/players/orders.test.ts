import { describe, expect, it } from 'vitest';
import { FLOOR, until } from '../../fighters/matches';
import { no6tna, xiaoPang } from '../../fighters/men';
import { Match } from '../../match/match';
import { READY, STEP } from '../../match/rules';
import type { PadState } from './gamepad';
import { KEYS_ALONE, PLAYER_KEYS } from './keys';
import { Players, type KeyNews } from './players';

const [{ walk, press }] = PLAYER_KEYS;
/** Steps of the fight for every picture, at 60 pictures a second. */
const STEPS = Math.round(1 / 60 / STEP);
const NO_PAD: PadState = { axes: [0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) };

/** Two people in front of a real match, or one `against` the computer, picture by picture, as the page has it. The first plays Xiao Pang. */
function sitDown(pads: (PadState | null)[] = [], against: 'here' | 'computer' = 'here') {
  const players = new Players(() => pads);
  const match = new Match([xiaoPang, no6tna], players.sitDown({ against, strength: 'easy', plays: 0 }), FLOOR);
  let clock = 0;
  const hear = (type: 'keydown' | 'keyup', code: string, how: Partial<KeyNews> = {}) => players.hear({ type, code, timeStamp: clock, repeat: false, metaKey: false, ctrlKey: false, altKey: false, ...how });
  /** Lets pictures go by, for a match that goes on or stands still. */
  const pass = (seconds: number, { isPaused = false } = {}) => {
    for (let picture = 0; picture < Math.round(seconds * 60); picture++) {
      clock += 1000 / 60;
      players.look(clock);
      if (isPaused || !match.takesOrders) players.waitForOrders(clock);
      if (!isPaused) for (let i = 0; i < STEPS; i++) match.step();
    }
  };
  /** Up to so many seconds before the first bell. */
  const passTo = (left: number) => {
    pass(READY.lasts - left);
  };
  const tap = (codes: readonly string[], how?: { isPaused: boolean }) => {
    for (const code of codes) (hear('keydown', code), pass(1 / 60, how), hear('keyup', code), pass(1 / 60, how));
  };
  const did = () => ({ thrown: match.happenings.some(({ what }) => what === 'thrown' || what === 'reached'), hands: match.men[0].doing.hands, legs: match.men[0].doing.legs });
  return { match, players, hear, pass, passTo, tap, did };
}

const NOTHING_DONE = { thrown: false, hands: 'guard', legs: 'stand' };

describe('what is pressed while nobody takes orders', () => {
  it.each([['a blow', [press.light]], ['a throw', [press.light, press.heavy]], ['a dash', [walk.right, walk.right]], ['a jump', [press.jump]]] as const)('before the bell never goes off at it: %s', (_, codes) => {
    const { match, pass, tap, did } = sitDown();
    pass(0.3);
    tap(codes);
    while (!match.takesOrders) pass(1 / 60);
    pass(0.1);
    expect(did()).toEqual(NOTHING_DONE);
  });

  it('just before the bell is meant for it, and counts', () => {
    const { match, hear, pass, passTo, did } = sitDown();
    passTo(0.07);
    expect(match.takesOrders).toBe(false);
    hear('keydown', press.light);
    pass(0.2);
    expect(match.takesOrders).toBe(true);
    expect(did().thrown).toBe(true);
  });

  it('between two rounds isn\'t kept for the next one', () => {
    const { match, pass, tap, did } = sitDown();
    until(match, () => match.phase.name === 'fighting', 5);
    match.health = [100, 0];
    pass(1);
    expect(match.phase.name).toBe('over');
    tap([press.heavy, press.light]);
    while (match.round === 1 || !match.takesOrders) pass(1 / 60);
    pass(0.1);
    expect(did()).toEqual(NOTHING_DONE);
  });

  it('in the pause, to go through its menu, never gets to the fight', () => {
    const { match, pass, tap, did } = sitDown();
    until(match, () => match.takesOrders, 5);
    pass(0.2);
    pass(0.3, { isPaused: true });
    tap([press.jump, walk.left, walk.left, press.light], { isPaused: true });
    pass(0.4, { isPaused: true });
    pass(0.2);
    expect(did()).toEqual(NOTHING_DONE);
  });

  it('is still held if it still is: he walks from the bell on', () => {
    const { match, hear, pass } = sitDown();
    pass(0.5);
    hear('keydown', walk.right);
    while (!match.takesOrders) pass(1 / 60);
    const from = match.men[0].place;
    pass(0.4);
    expect(match.men[0].place).toBeGreaterThan(from + 0.1);
  });

  it('on a gamepad doesn\'t go off later either', () => {
    const buttons = NO_PAD.buttons.map((button) => ({ ...button }));
    const { match, pass, did } = sitDown([{ ...NO_PAD, buttons }]);
    pass(0.3);
    buttons[2]!.pressed = true;
    pass(0.1);
    buttons[2]!.pressed = false;
    while (!match.takesOrders) pass(1 / 60);
    pass(0.1);
    expect(did()).toEqual(NOTHING_DONE);
  });
});

describe.each([['WASD', KEYS_ALONE[0]], ['the arrows', KEYS_ALONE[1]]] as const)('somebody alone who walks with %s', (_, { walk: goes, press: does }) => {
  /** What he is seen to do within a third of a second. */
  const doing = (play: (sat: ReturnType<typeof sitDown>) => void) => {
    const sat = sitDown([], 'computer');
    until(sat.match, () => sat.match.takesOrders, 5);
    play(sat);
    const seen = new Set<string>();
    for (let i = 0; i < 20; i++) (sat.pass(1 / 60), seen.add(sat.did().legs), seen.add(sat.did().hands));
    return [...seen];
  };

  it('has his other special with forward held', () => {
    expect(doing(({ hear }) => (hear('keydown', goes.right), hear('keydown', does.special)))).toContain('special-ahead');
    expect(doing(({ hear }) => hear('keydown', does.special))).toContain('leap');
  });

  it('strikes out of a dash', () => {
    const seen = doing(({ hear, tap }) => (tap([goes.right, goes.right]), hear('keydown', does.heavy)));
    expect(seen).toContain('dash-forward');
    expect(seen).toContain('heavy');
  });

  it('goes for a throw', () => {
    expect(doing(({ hear }) => (hear('keydown', does.light), hear('keydown', does.heavy)))).toContain('grab');
  });
});

describe('a key that comes up', () => {
  it.each([['Ctrl', { ctrlKey: true }], ['Alt', { altKey: true }], ['Cmd', { metaKey: true }]] as const)('together with %s is up', (_, how) => {
    const { match, hear, pass } = sitDown();
    until(match, () => match.takesOrders, 5);
    hear('keydown', walk.left);
    pass(0.2);
    hear('keyup', walk.left, how);
    pass(0.3);
    const at = match.men[0].place;
    pass(0.3);
    expect(match.men[0].place).toBeCloseTo(at);
  });

  it('unheard, as on a Mac while Cmd is down, is up once Cmd is', () => {
    const { match, hear, pass } = sitDown();
    until(match, () => match.takesOrders, 5);
    hear('keydown', walk.left);
    pass(0.2);
    hear('keydown', 'MetaLeft', { metaKey: true });
    hear('keyup', 'MetaLeft');
    pass(0.3);
    const at = match.men[0].place;
    pass(0.3);
    expect(match.men[0].place).toBeCloseTo(at);
  });

  it('and one that only repeats is no new press, but walks on', () => {
    const { match, players, hear, pass, did } = sitDown();
    until(match, () => match.takesOrders, 5);
    hear('keydown', press.light);
    players.letGo();
    hear('keydown', press.light, { repeat: true });
    hear('keydown', walk.right, { repeat: true });
    const from = match.men[0].place;
    pass(0.3);
    expect(did().thrown).toBe(false);
    expect(match.men[0].place).toBeGreaterThan(from);
  });
});

it('a shortcut of the browser is nobody\'s order', () => {
  const { match, hear, pass, did } = sitDown();
  until(match, () => match.takesOrders, 5);
  expect(hear('keydown', press.light, { ctrlKey: true })).toBe(false);
  pass(0.1);
  expect(did().thrown).toBe(false);
});

it('a gamepad is noticed once somebody presses something on it', () => {
  const buttons = NO_PAD.buttons.map((button) => ({ ...button }));
  const { players, pass } = sitDown([null, { ...NO_PAD, buttons }]);
  pass(0.1);
  expect(players.useAPad).toBe(false);
  buttons[9]!.pressed = true;
  pass(0.1);
  buttons[9]!.pressed = false;
  pass(0.1);
  expect(players.useAPad).toBe(true);
});
