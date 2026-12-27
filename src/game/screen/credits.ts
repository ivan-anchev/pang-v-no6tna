import { CREDITS } from '../../sound/music/loops';
import { element } from './element';

const BY = 'https://creativecommons.org/licenses/by/4.0/';
const CLOTHES = 'https://static.makehumancommunity.org/assets/assetpacks.html';

/** Whose the music and the clothes of the passers-by are. Their licences ask for that to be said wherever they are played and shown. */
export function credits(): readonly HTMLElement[] {
  const pieces = CREDITS.flatMap(({ title, author, licence, source, terms }, i) => [i ? ', ' : '', link(title, source), ` by ${author}, `, link(licence, terms)]);
  return [
    element('p', 'note credits', 'Music: ', ...pieces, ', cut to loops.'),
    element('p', 'note credits', link('Clothes of the people on the square', CLOTHES), ' by Elvaerwyn and Mindfront, ', link('CC BY', BY), ', recut and recoloured.'),
  ];
}

function link(text: string, to: string): HTMLElement {
  const node = element('a', '', text);
  Object.assign(node, { href: to, target: '_blank', rel: 'noreferrer' });
  return node;
}
