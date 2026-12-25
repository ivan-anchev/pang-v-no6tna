import type { Call, Sound } from './sounds';

const FILES = import.meta.glob<string>(['./takes/*.flac', './calls/*.{flac,wav,mp3,m4a}'], { eager: true, query: '?url', import: 'default' });
/** What the takes were cut at. */
const RATE = 44100;

/** Where the takes of a sound are. */
export const filesOf = (sound: Sound | Call): string[] => Object.keys(FILES).filter((path) => soundOf(path) === sound).map((path) => FILES[path]!);

const soundOf = (path: string): string => path.replace(/^.*\/|(-\d+)?\.\w+$/g, '');

/** Every take, ready to play: one that was got only when it is needed would come late and hold up the picture. */
export class Takes {
  private readonly last = new Map<Sound | Call, AudioBuffer>();

  private constructor(private readonly takes: ReadonlyMap<string, readonly AudioBuffer[]>) {}

  static async load(): Promise<Takes> {
    const decoder = new OfflineAudioContext(1, 1, RATE);
    const takes = new Map<string, AudioBuffer[]>();
    await Promise.all(Object.entries(FILES).map(async ([path, url]) => {
      const file = await fetch(url);
      const take = await decoder.decodeAudioData(await file.arrayBuffer());
      takes.set(soundOf(path), [...(takes.get(soundOf(path)) ?? []), take]);
    }));
    return new Takes(takes);
  }

  /** One take of a sound, never the same one twice in a row. There is none of a call that nobody has recorded. */
  pick(sound: Sound): AudioBuffer;
  pick(sound: Sound | Call): AudioBuffer | null;
  pick(sound: Sound | Call): AudioBuffer | null {
    const all = this.takes.get(sound);
    if (!all) return null;
    const others = all.length > 1 ? all.filter((take) => take !== this.last.get(sound)) : all;
    const take = others[Math.floor(Math.random() * others.length)]!;
    this.last.set(sound, take);
    return take;
  }
}
