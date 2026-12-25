import loops from './loops.json';
import type { LoopName } from './score';

const FILES = import.meta.glob<string>('./*.ogg', { eager: true, query: '?url', import: 'default' });
/** What browsers play music at. */
const RATE = 48000;

/** One loop, ready to play: its layers, which go together, and the seconds in each file that go round. */
export interface Loop {
  layers: { name: string; sound: AudioBuffer }[];
  from: number;
  to: number;
}
export type Loops = Record<LoopName, Loop>;

/** Whose a recording is, for the screen that says so: its licence asks for that. */
export interface Credit {
  title: string;
  author: string;
  licence: string;
  terms: string;
  source: string;
}

export const CREDITS: readonly Credit[] = Object.values(loops).filter(({ source }, i, all) => all.findIndex((other) => other.source === source) === i);

export async function loadLoops(): Promise<Loops> {
  const decoder = new OfflineAudioContext(2, 1, RATE);
  const soundOf = async (file: string): Promise<AudioBuffer> => decoder.decodeAudioData(await (await fetch(FILES[`./${file}.ogg`]!)).arrayBuffer());
  const ready = await Promise.all(Object.entries(loops).map(async ([name, { layers, from, to }]) => [name, { from, to, layers: await Promise.all(layers.map(async (layer) => ({ name: layer, sound: await soundOf(`${name}-${layer}`) }))) }]));
  return Object.fromEntries(ready) as Loops;
}
