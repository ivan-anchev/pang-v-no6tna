import type { Contender } from '../../fighters';
import type { Corner, Pair } from '../../fight/presence';
import type { MatchView } from '../../match/match';
import { tagsOf, type Setup } from '../setup';
import { element } from './element';
import { tag } from './tag';

/** The name of whoever shows himself before a match, large beside him, and who plays him. */
export class NameCard {
  readonly node = element('div', 'name-card');
  private shows: Corner | null = null;

  constructor(private readonly men: Pair<Contender>, private readonly setup: Setup) {}

  show({ phase }: MatchView): void {
    const who = phase.name === 'entering' ? phase.who : null;
    if (who === this.shows) return;
    this.shows = who;
    // He looks into the picture, and his name is where he looks.
    this.node.className = `name-card ${who === 0 ? 'right' : 'left'}`;
    if (who === null) return this.node.replaceChildren();
    const [played, name] = [tagsOf(this.setup, this.men)[who], this.men[who].title];
    this.node.replaceChildren(...(played.says === name ? [] : [tag(played)]), element('p', '', name));
  }
}
