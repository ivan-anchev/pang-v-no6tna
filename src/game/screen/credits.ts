import { CREDITS } from '../../sound/music/loops';
import { element } from './element';

const BY = 'https://creativecommons.org/licenses/by/4.0/';
const CLOTHES = 'https://static.makehumancommunity.org/assets/assetpacks.html';
/** In `public/`. */
const LICENCES = '/licences.txt';

/** Whose all of this is that wasn't made for it. The licences of the music and of the clothes of the passers-by ask for that to be said wherever they are played and shown. */
export function credits(): readonly HTMLElement[] {
  const pieces = CREDITS.flatMap(({ title, author, licence, source, terms }, i) => [i ? ', ' : '', link(title, source), ` by ${author}, `, link(licence, terms)]);
  return [
    element('p', 'note credits', 'Music: ', ...pieces, ', cut to loops.'),
    element('p', 'note credits', link('Clothes of the people on the square', CLOTHES), ' by Elvaerwyn and Mindfront, ', link('CC BY', BY), ', recut and recoloured.'),
    element('p', 'note credits', 'Also in it: three.js, Sofia Sans and ICT-FaceKit, and scans, bodies and recordings from Poly Haven, ambientCG, MakeHuman and Freesound. ', link('Their licences', LICENCES), '.'),
  ];
}

function link(text: string, to: string): HTMLElement {
  const node = element('a', '', text);
  Object.assign(node, { href: to, target: '_blank', rel: 'noreferrer' });
  return node;
}
