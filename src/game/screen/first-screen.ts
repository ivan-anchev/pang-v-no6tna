import { ROSTER, type Contender } from '../../fighters';
import { CORNERS, type Corner, type Pair } from '../../fight/presence';
import { STRENGTHS, type Strength } from '../../match/skills';
import type { MenuMove } from '../menu-keys';
import { PLAYER_KEYS, keyName, type KeyMap } from '../players/keys';
import type { Setup } from '../setup';
import { Menu, action, pickOne } from './choices';
import { element } from './element';

const LABELS: Record<Strength, string> = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };

/** Which line has the men to pick from, and which starts the match. */
const [MEN, FIGHT] = [2, 3];

/** Where a match is picked: against whom, how strong, and who plays whom. It shows the keys as well. */
export class FirstScreen {
  readonly node: HTMLElement;
  private readonly menu: Menu;
  private readonly keys = element('div', 'keys');

  /** `lookAt` hears who is just being thought about, if anybody is. */
  constructor(private readonly setup: Setup, start: () => void, private readonly lookAt: (corner: Corner | null) => void) {
    const alone = () => this.setup.players === 'one';
    const men = CORNERS.map((corner) => ({ value: String(corner) as '0' | '1', label: ROSTER[corner].title }));
    this.menu = new Menu([
      pickOne('Players', [{ value: 'one', label: 'One' }, { value: 'two', label: 'Two' }], setup.players, (players) => this.change({ players })),
      pickOne('Computer', STRENGTHS.map((value) => ({ value, label: LABELS[value] })), setup.strength, (strength) => this.change({ strength }), alone),
      pickOne('Player one', men, String(setup.plays) as '0' | '1', (corner) => this.change({ plays: Number(corner) as Corner })),
      action('Fight', start, 'action main'),
    ], FIGHT, { wentTo: () => this.showWho() });
    this.node = element('section', 'first', element('h1', '', element('span', '', 'Pang'), element('small', '', 'v'), element('span', '', 'No6tna')), this.menu.node, this.keys);
    this.showKeys();
  }

  move(how: MenuMove): void {
    this.menu.move(how);
  }

  /** Ready to go, whatever was looked at before. */
  goToStart(): void {
    this.menu.goTo(FIGHT);
  }

  private change(to: Partial<Setup>): void {
    Object.assign(this.setup, to);
    this.showKeys();
    // Its lines are all picked once before there is a menu.
    if (!this.menu) return;
    this.menu.refresh();
    this.showWho();
  }

  private showWho(): void {
    this.lookAt(this.menu.at === MEN ? this.setup.plays : null);
  }

  private showKeys(): void {
    const { players, plays } = this.setup;
    const others: Corner = plays === 0 ? 1 : 0;
    const him = ROSTER[plays];
    this.keys.replaceChildren(...(players === 'one'
      ? [keysOf(him.title, [him, him])]
      : [keysOf('Player one and player two', [him, ROSTER[others]])]),
    element('p', 'note', 'Tap the same way twice to dash, in or away. Hold away from the other man to block, and crouch as well for low blows. Jump at him to go over. Gamepads work too.'));
  }
}

/** What each key does, on both halves of the keyboard: the first is the first man's, and the second the second's. */
function keysOf(title: string, men: Pair<Contender>): HTMLElement {
  const row = (label: string, codes: (set: KeyMap, man: Contender) => readonly string[]) =>
    element('div', 'row', element('dt', '', ...PLAYER_KEYS.map((set, i) => element('span', '', ...codes(set, men[i]!).map((code) => element('kbd', '', keyName(code)))))), element('dd', '', label));
  return element('div', 'player', element('h2', '', title),
    element('dl', '', row('Walk', ({ walk }) => [walk.left, walk.right]), row('Dash', ({ walk }) => [walk.right, walk.right]), row('Jump', ({ press }) => [press.jump]), row('Crouch', ({ crouch }) => [crouch])),
    element('dl', '', row('Light', ({ press }) => [press.light]), row('Heavy', ({ press }) => [press.heavy]), row('Throw, or break his', ({ press }) => [press.light, press.heavy]),
      row(calledBy(men, ({ specials }) => specials.up), ({ press }) => [press.special]), row(calledBy(men, ({ specials }) => specials.ahead), ({ walk, press }, { faces }) => [walk[faces], press.special]),
      row(calledBy(men, ({ trick }) => trick), ({ press }) => [press.trick])));
}

/** What each of them calls it, once if that is the same. */
const calledBy = (men: Pair<Contender>, name: (man: Contender) => string): string => [...new Set(men.map(name))].join(', ');
