/** How loud everything is, from 0 to 1, and whether it is off. */
export interface Volume {
  sound: number;
  isMute: boolean;
}

const KEPT_AS = 'pang-v:volume';
const USUAL: Volume = { sound: 0.8, isMute: false };

/** What was picked the last time somebody played in this browser. */
export function keptVolume(): Volume {
  const kept: unknown = JSON.parse(localStorage.getItem(KEPT_AS) ?? 'null');
  return isVolume(kept) ? kept : USUAL;
}

export const keepVolume = (volume: Volume): void => localStorage.setItem(KEPT_AS, JSON.stringify(volume));

const isVolume = (kept: unknown): kept is Volume =>
  typeof kept === 'object' && kept !== null && 'sound' in kept && typeof kept.sound === 'number' && kept.sound >= 0 && kept.sound <= 1 && 'isMute' in kept && typeof kept.isMute === 'boolean';
