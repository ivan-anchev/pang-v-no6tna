import { keep, kept } from '../kept';

/** How loud what happens is and how loud the music, from 0 to 1, and whether both are off. */
export interface Volume {
  sound: number;
  music: number;
  isMute: boolean;
}

const KEPT_AS = 'pang-v:volume';
const USUAL: Volume = { sound: 0.8, music: 0.7, isMute: false };

/** What was picked the last time somebody played in this browser. */
export function keptVolume(): Volume {
  const was: unknown = JSON.parse(kept(KEPT_AS) ?? 'null');
  // Whoever was here before there was music has none kept.
  const all = typeof was === 'object' ? { ...USUAL, ...was } : was;
  return isVolume(all) ? all : USUAL;
}

export const keepVolume = (volume: Volume): void => keep(KEPT_AS, JSON.stringify(volume));

const isShare = (kept: unknown): kept is number => typeof kept === 'number' && kept >= 0 && kept <= 1;
const isVolume = (kept: unknown): kept is Volume =>
  typeof kept === 'object' && kept !== null && 'sound' in kept && isShare(kept.sound) && 'music' in kept && isShare(kept.music) && 'isMute' in kept && typeof kept.isMute === 'boolean';
