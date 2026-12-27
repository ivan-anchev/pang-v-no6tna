import type { Breather } from '../../match/breather';
import { SPELLING, writingOf } from '../breather/spelling';
import { element } from './element';

/** How much larger than it stays a letter and a dot come down. */
const COMES_DOWN = { letter: 1.7, dot: 1.25 };

/** Spells the secret out, one character after the other. All of them have their places from the start, so nothing shifts as they land. */
export class SpelledOut {
  private readonly characters = SPELLING.map(({ says }) => ({ node: element('span', '', says), from: says === '.' ? COMES_DOWN.dot : COMES_DOWN.letter }));
  readonly node = element('p', 'spelled', ...this.characters.map(({ node }) => node));

  constructor() {
    this.node.hidden = true;
    // In any other language this lettering has a п that looks like a Latin n.
    this.node.lang = 'ru';
  }

  /** It goes by the time of the breather and has none of its own, so it stands still and ends with that. */
  show(breather: Breather | null): void {
    const writing = writingOf(breather);
    this.node.hidden = !writing;
    if (!writing) return;
    this.node.style.opacity = String(writing.shows);
    this.characters.forEach(({ node, from }, i) => {
      const left = (1 - writing.landed[i]!) ** 3;
      node.style.opacity = String(1 - left);
      node.style.transform = `scale(${1 + (from - 1) * left})`;
    });
  }
}

/** Has the letters of it there before anybody needs them: no other word on the page has any that are Cyrillic. */
export const loadSpelling = async (): Promise<void> => {
  await document.fonts.load("italic 900 1em 'Sofia Sans Extra Condensed Cyrillic'", SPELLING.map(({ says }) => says).join(''));
};
