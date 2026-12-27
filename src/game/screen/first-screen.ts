import { ROSTER } from '../../fighters';
import { CORNERS, type Corner } from '../../fight/presence';
import { STRENGTHS, type Strength } from '../../match/skills';
import type { MenuMove } from '../menu-keys';
import type { Setup } from '../setup';
import { Menu, action, pickOne } from './choices';
import { element } from './element';
import { movesOf } from './moves';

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
    this.keys.replaceChildren(...movesOf(this.setup));
  }
}
