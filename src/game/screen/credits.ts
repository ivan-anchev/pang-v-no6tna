import { CREDITS } from '../../sound/music/loops';
import { element } from './element';

/** Whose the music is. Its licence asks for that to be said wherever it is played. */
export function musicCredits(): HTMLElement {
  const pieces = CREDITS.flatMap(({ title, author, licence, source, terms }, i) => [i ? ', ' : '', link(title, source), ` by ${author}, `, link(licence, terms)]);
  return element('p', 'note credits', 'Music: ', ...pieces, '.');
}

function link(text: string, to: string): HTMLElement {
  const node = element('a', '', text);
  Object.assign(node, { href: to, target: '_blank', rel: 'noreferrer' });
  return node;
}
