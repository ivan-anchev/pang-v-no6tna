import { ROSTER, type Contender } from '../../fighters';
import { CORNERS, type Corner } from '../../fight/presence';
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
      ? [keysOf(him.title, him, PLAYER_KEYS)]
      : [keysOf('Player one', him, [PLAYER_KEYS[0]]), keysOf('Player two', ROSTER[others], [PLAYER_KEYS[1]])]),
    element('p', 'note', 'Tap the same way twice to dash, in or away. Hold away from the other man to block, and crouch as well for low blows. Jump at him to go over. Gamepads work too.'));
  }
}

/** What each key does for him, on every set of keys that is his. */
function keysOf(title: string, { trick, specials: { up, ahead }, faces }: Contender, sets: readonly KeyMap[]): HTMLElement {
  const row = (label: string, codes: (set: KeyMap) => readonly string[]) =>
    element('div', 'row', element('dt', '', ...sets.map((set) => element('span', '', ...codes(set).map((code) => element('kbd', '', keyName(code)))))), element('dd', '', label));
  return element('div', 'player', element('h2', '', title),
    element('dl', '', row('Walk', ({ walk }) => [walk.left, walk.right]), row('Dash', ({ walk }) => [walk.right, walk.right]), row('Jump', ({ press }) => [press.jump]), row('Crouch', ({ crouch }) => [crouch]), ...(up ? [row(up, ({ press }) => [press.special])] : []), row(ahead, ({ walk, press }) => [walk[faces], press.special])),
    element('dl', '', row('Light', ({ press }) => [press.light]), row('Heavy', ({ press }) => [press.heavy]), row('Throw, or break his', ({ press }) => [press.light, press.heavy]), row(trick, ({ press }) => [press.trick])));
}
