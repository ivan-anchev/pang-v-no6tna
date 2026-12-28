import { describe, expect, it } from 'vitest';
import { CORNERS } from '../../fight/presence';
import { Person } from './controls';
import { Pad, type PadState } from './gamepad';
import { Keyboard } from './keyboard';
import { BREATHER_KEYS, KEYS_ALONE, PLAYER_KEYS } from './keys';
import { Players } from './players';

const [ONE, TWO] = PLAYER_KEYS;

describe('two people at one keyboard', () => {
  /** Both listen to every key, as they do on the page. */
  const sitDown = () => {
    const keyboards = [new Keyboard(ONE), new Keyboard(TWO)] as const;
    let clock = 0;
    const wait = (milliseconds: number) => void (clock += milliseconds);
    const hear = (type: 'keydown' | 'keyup', ...codes: string[]) => codes.map((code) => keyboards.map((keyboard) => keyboard.hear(type, code, clock)).includes(true));
    return { hear, wait, people: keyboards.map((keyboard) => new Person([keyboard])) as [Person, Person], keyboards };
  };

  it('each move their own man at the same time', () => {
    const { hear, people } = sitDown();
    hear('keydown', ONE.walk.right, TWO.walk.left, ONE.press.light, TWO.press.heavy);
    expect(people.map((person) => person.next())).toEqual([
      { held: { walk: 'right', crouch: false }, presses: ['light'] },
      { held: { walk: 'left', crouch: false }, presses: ['heavy'] },
    ]);
    hear('keydown', ONE.crouch, TWO.press.jump);
    expect(people.map((person) => person.next())).toEqual([
      { held: { walk: 'right', crouch: true }, presses: [] },
      { held: { walk: 'left', crouch: false }, presses: ['jump'] },
    ]);
  });

  it('share no key, nor one that pauses or chooses', () => {
    const codes = PLAYER_KEYS.flatMap(({ walk, crouch, press }) => [...Object.values(walk), crouch, ...Object.values(press)]);
    expect(new Set(codes).size).toBe(codes.length);
    expect(codes).not.toContain('Escape');
    expect(codes).not.toContain('Enter');
  });

  it('press something once for as long as the key is down', () => {
    const { hear, people: [one] } = sitDown();
    hear('keydown', ONE.press.light, ONE.press.light, ONE.press.light);
    expect(one.next().presses).toEqual(['light']);
    expect(one.next().presses).toEqual([]);
    hear('keyup', ONE.press.light);
    hear('keydown', ONE.press.light);
    expect(one.next().presses).toEqual(['light']);
  });

  it('go for a throw with both keys at once, or with one picture between them', () => {
    const { hear, people: [one, two] } = sitDown();
    hear('keydown', ONE.press.light, ONE.press.heavy, TWO.press.heavy);
    expect(one.next().presses).toEqual(['light', 'heavy']);
    expect(two.next().presses).toEqual(['heavy']);
    hear('keydown', TWO.press.light);
    expect(two.next().presses).toEqual(['light']);
  });

  it('go the way pressed last, and back to the first when that is let go of', () => {
    const { hear, people: [one] } = sitDown();
    hear('keydown', ONE.walk.left, ONE.walk.right);
    expect(one.next().held.walk).toBe('right');
    hear('keyup', ONE.walk.right);
    expect(one.next().held.walk).toBe('left');
  });

  it('lose no tap that is over before anybody asks, and what was held with a press counts for it', () => {
    const { hear, people: [one] } = sitDown();
    hear('keydown', ONE.crouch);
    hear('keydown', ONE.press.heavy);
    hear('keyup', ONE.press.heavy, ONE.crouch);
    expect(one.next()).toEqual({ held: { walk: null, crouch: true }, presses: ['heavy'] });
    expect(one.next()).toEqual({ held: { walk: null, crouch: false }, presses: [] });
    hear('keydown', ONE.press.light);
    hear('keyup', ONE.press.light);
    hear('keydown', ONE.press.light);
    expect(one.next().presses).toEqual(['light', 'light']);
  });

  describe('ask for a breather', () => {
    const FOURS = ['Digit4', 'Numpad4'] as const;
    const orders = (four: string, smoke: string) => [[four, 'KeyP', smoke], [four, smoke, 'KeyP'], ['KeyP', four, smoke], ['KeyP', smoke, four], [smoke, four, 'KeyP'], [smoke, 'KeyP', four]];

    it.each(FOURS)('with %s, P and their own smoke key, whichever goes down first', (four) => {
      for (const who of [0, 1] as const) for (const keys of orders(four, PLAYER_KEYS[who].press.trick)) {
        const { hear, wait, people } = sitDown();
        for (const key of keys) (hear('keydown', key), wait(150));
        expect(people.map((person) => person.next().presses)).toEqual(CORNERS.map((each) => (each === who ? ['trick', 'breather'] : [])));
        // Held down, they ask once.
        hear('keydown', ...keys);
        expect(people[who].next().presses).toEqual([]);
      }
    });

    it('only with all three, and only if they go down together', () => {
      const ask = (gap: number, ...keys: string[]) => {
        const { hear, wait, people } = sitDown();
        for (const key of keys) (hear('keydown', key), wait(gap));
        return people.flatMap((person) => person.next().presses);
      };
      for (const { press: { trick } } of PLAYER_KEYS) for (const four of FOURS) {
        for (const keys of [[four, 'KeyP'], ['KeyP', four], [four, trick], [trick, four], ['KeyP', trick], [trick, 'KeyP'], [...FOURS, trick]]) expect(ask(50, ...keys)).toEqual(keys.includes(trick) ? ['trick'] : []);
        expect(ask(199, four, 'KeyP', trick)).toContain('breather');
        expect(ask(210, four, 'KeyP', trick)).not.toContain('breather');
      }
    });

    it('not with a key that is up again', () => {
      const { hear, people: [one] } = sitDown();
      hear('keydown', 'Digit4', 'KeyP');
      hear('keyup', 'KeyP');
      hear('keydown', ONE.press.trick);
      expect(one.next().presses).toEqual(['trick']);
      hear('keydown', 'KeyP');
      expect(one.next().presses).toEqual(['breather']);
    });

    it('with keys that are nobody else\'s', () => {
      const codes = PLAYER_KEYS.flatMap(({ walk, crouch, press }) => [...Object.values(walk), crouch, ...Object.values(press)]);
      for (const code of BREATHER_KEYS.flat()) expect(codes).not.toContain(code);
    });
  });

  it('dash one way or the other with two quick taps, wherever those fall between two pictures', () => {
    const { hear, wait, people: [one, two] } = sitDown();
    const tap = (code: string) => (hear('keydown', code), wait(40), hear('keyup', code), wait(60));
    tap(ONE.walk.right);
    expect(one.next().presses).toEqual([]);
    tap(ONE.walk.right);
    expect(one.next().presses).toEqual(['dash-right']);
    expect(two.next().presses).toEqual([]);
    for (const code of [TWO.walk.left, TWO.walk.left]) tap(code);
    expect(two.next().presses).toEqual(['dash-left']);
  });

  it('dash with neither two slow taps, nor one each way, nor a key that is held', () => {
    const { hear, wait, people: [one] } = sitDown();
    const tap = (code: string, after: number) => (hear('keydown', code), hear('keyup', code), wait(after));
    tap(ONE.walk.right, 250);
    tap(ONE.walk.right, 100);
    tap(ONE.walk.left, 100);
    hear('keydown', ONE.walk.right, ONE.walk.right, ONE.walk.right);
    expect(one.next().presses).toEqual([]);
  });

  it('dash once with three taps', () => {
    const { hear, wait, people: [one] } = sitDown();
    for (let i = 0; i < 3; i++) (hear('keydown', ONE.walk.right), hear('keyup', ONE.walk.right), wait(90));
    expect(one.next().presses).toEqual(['dash-right']);
  });

  it('leave every other key to the page, and hold nothing once they look away', () => {
    const { hear, people: [one], keyboards } = sitDown();
    expect(hear('keydown', 'KeyZ', 'F5')).toEqual([false, false]);
    hear('keydown', ONE.walk.left, ONE.press.heavy);
    keyboards[0].letGo();
    expect(one.next()).toEqual({ held: { walk: null, crouch: false }, presses: [] });
  });
});

describe('a gamepad', () => {
  /** A pad laid out like most of them, with nothing touched. */
  const plugIn = () => {
    const state = { axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) };
    const pad = new Pad(() => state satisfies PadState);
    const person = new Person([pad]);
    let clock = 0;
    const next = (milliseconds = 16) => {
      clock += milliseconds;
      pad.look(clock);
      return person.next();
    };
    return { state, next };
  };

  it.each([[2, 'light'], [3, 'heavy'], [1, 'trick'], [0, 'jump'], [12, 'jump'], [5, 'special']] as const)('presses once with button %i: %s', (button, press) => {
    const { state, next } = plugIn();
    expect(next().presses).toEqual([]);
    state.buttons[button]!.pressed = true;
    expect(next().presses).toEqual([press]);
    expect(next().presses).toEqual([]);
    state.buttons[button]!.pressed = false;
    next();
    state.buttons[button]!.pressed = true;
    expect(next().presses).toEqual([press]);
  });

  it('goes for a throw with both buttons at once', () => {
    const { state, next } = plugIn();
    next();
    for (const button of [2, 3]) state.buttons[button]!.pressed = true;
    expect(next().presses).toEqual(['light', 'heavy']);
    expect(next().presses).toEqual([]);
  });

  it('walks, crouches and jumps with the stick, and lets a thumb rest on it', () => {
    const { state, next } = plugIn();
    state.axes = [0.9, 0.1, 0, 0];
    expect(next()).toEqual({ held: { walk: 'right', crouch: false }, presses: [] });
    state.axes = [-0.7, 0.8, 0, 0];
    expect(next()).toEqual({ held: { walk: 'left', crouch: true }, presses: [] });
    state.axes = [0.7, -0.8, 0, 0];
    expect(next()).toEqual({ held: { walk: 'right', crouch: false }, presses: ['jump'] });
    state.axes = [0.2, -0.2, 0, 0];
    expect(next()).toEqual({ held: { walk: null, crouch: false }, presses: [] });
  });

  it('dashes with two quick pushes of the stick or the cross', () => {
    const { state, next } = plugIn();
    const push = (x: number) => ((state.axes = [x, 0, 0, 0]), next(50));
    expect([push(0.9), push(0), push(0.9), push(0)].flatMap(({ presses }) => presses)).toEqual(['dash-right']);
    next(300);
    const cross = (pressed: boolean) => ((state.buttons[14]!.pressed = pressed), next(50));
    expect([cross(true), cross(false), cross(true)].flatMap(({ presses }) => presses)).toEqual(['dash-left']);
  });

  it('walks and crouches with the cross', () => {
    const { state, next } = plugIn();
    state.buttons[14]!.pressed = true;
    state.buttons[13]!.pressed = true;
    expect(next().held).toEqual({ walk: 'left', crouch: true });
  });

  it('does nothing while none is plugged in', () => {
    const pad = new Pad(() => null);
    pad.look(0);
    expect(new Person([pad]).next()).toEqual({ held: { walk: null, crouch: false }, presses: [] });
  });
});

it('two at one keyboard each ask for a breather with their own smoke key: the left man with 4, P and H, the right one with 4, P and L', () => {
  for (const [smoke, who] of [['KeyH', 0], ['KeyL', 1]] as const) {
    const players = new Players(() => []);
    const people = players.sitDown({ against: 'here', strength: 'easy', plays: 0 }) as [Person, Person];
    for (const code of ['Digit4', 'KeyP', smoke]) players.hear({ type: 'keydown', code, timeStamp: 0, repeat: false, metaKey: false, ctrlKey: false, altKey: false });
    expect(people.map((person) => person.next().presses)).toEqual(CORNERS.map((each) => (each === who ? ['trick', 'breather'] : [])));
  }
});

describe('somebody alone', () => {
  const sitDown = () => {
    const players = new Players(() => []);
    let clock = 0;
    const hear = (type: 'keydown' | 'keyup', code: string) => {
      clock += 50;
      players.hear({ type, code, timeStamp: clock, repeat: false, metaKey: false, ctrlKey: false, altKey: false });
    };
    return { me: players.anybody, down: (...codes: string[]) => codes.forEach((code) => hear('keydown', code)), tap: (...codes: string[]) => codes.forEach((code) => (hear('keydown', code), hear('keyup', code))) };
  };

  describe.each([['WASD', KEYS_ALONE[0]], ['the arrows', KEYS_ALONE[1]]] as const)('who walks with %s', (_, { walk, crouch, press }) => {
    it.each(['light', 'heavy', 'trick', 'special', 'jump'] as const)('has %s with it, going either way or down', (what) => {
      for (const way of ['left', 'right'] as const) {
        const { me, down } = sitDown();
        down(walk[way], crouch, press[what]);
        expect(me.next()).toEqual({ held: { walk: way, crouch: true }, presses: [what] });
      }
    });

    it('throws with light and heavy', () => {
      const { me, down } = sitDown();
      down(press.light, press.heavy);
      expect(me.next().presses).toEqual(['light', 'heavy']);
    });

    it('strikes out of a dash', () => {
      const { me, tap } = sitDown();
      tap(walk.right, walk.right, press.heavy);
      expect(me.next().presses).toEqual(['dash-right', 'heavy']);
    });
  });

  it('strikes with J, K, L and I, and with player one\'s keys too', () => {
    const { me, tap } = sitDown();
    tap('KeyJ', 'KeyK', 'KeyL', 'KeyI', ONE.press.light, ONE.press.heavy, ONE.press.trick, ONE.press.special);
    expect(me.next().presses).toEqual(['light', 'heavy', 'trick', 'special', 'light', 'heavy', 'trick', 'special']);
  });

  it.each([['KeyD'], ['ArrowRight'], []])('asks for a breather once with 4, P and H, walking with %s', (...walks) => {
    const { me, down } = sitDown();
    down(...walks, 'Digit4', 'KeyP', 'KeyH');
    expect(me.next().presses).toEqual(['trick', 'breather']);
    down('Digit4', 'KeyP', 'KeyH');
    expect(me.next().presses).toEqual([]);
  });

  it.each(['Digit4', 'Numpad4'])('only smokes with %s, P and L', (four) => {
    const { me, down } = sitDown();
    down(four, 'KeyP', 'KeyL');
    expect(me.next().presses).toEqual(['trick']);
  });
});
