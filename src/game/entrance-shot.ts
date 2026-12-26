import { Vector3 } from 'three';
import type { Corner } from '../fight/presence';
import type { Shot } from './shot';

/** Where it films a man from who shows himself, in metres ahead of him, up, and to the side the match is filmed from, and what it looks at: far enough ahead of him for his name to go beside him. */
const FROM = { ahead: 1.5, up: 1.02, away: 1.9 };
const AT = { ahead: 0.36, up: 1.34 };
const LENS = 28;
const APERTURE = 0.024;
/** How much further off it starts, and how soon it is nearly there, in seconds. */
const COMES_IN = { from: 1.15, within: 0.45 };
const FACE = 1.62;

/** A man who shows himself before a match, `time` seconds after his turn has come: from low down in front of him, and quick at first. */
export function entranceShot(place: number, corner: Corner, time: number): Shot {
  const ahead = corner === 0 ? 1 : -1;
  const off = 1 + (COMES_IN.from - 1) * Math.exp(-time / COMES_IN.within);
  const at = new Vector3(place + ahead * AT.ahead, AT.up, 0);
  const from = new Vector3(place + ahead * FROM.ahead, FROM.up, FROM.away);
  return { from: at.clone().lerp(from, off), at, lens: LENS, aperture: APERTURE, sharpAt: new Vector3(place, FACE, 0) };
}
