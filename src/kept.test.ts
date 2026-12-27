import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { keepVolume, keptVolume } from './sound/volume';
import { keepPick, keptPick } from './stage/picked';

const LOUD = { sound: 0.4, music: 0.1, isMute: true };

afterEach(() => void vi.unstubAllGlobals());

describe('what is picked', () => {
  it('is there on the next visit', () => {
    const all = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (name: string) => all.get(name) ?? null, setItem: (name: string, value: string) => void all.set(name, value) });
    keepVolume(LOUD);
    keepPick('fast');
    expect([keptVolume(), keptPick()]).toEqual([LOUD, 'fast']);
  });

  describe('where the browser keeps nothing for a page', () => {
    beforeEach(() => {
      const refuse = () => { throw new DOMException('The operation is insecure.', 'SecurityError'); };
      vi.stubGlobal('localStorage', undefined);
      Object.defineProperty(globalThis, 'localStorage', { configurable: true, get: refuse });
    });

    it('is as usual, and picking something else is no trouble', () => {
      expect(keptVolume()).toMatchObject({ isMute: false });
      expect(keptPick()).toBe('automatic');
      expect(() => (keepVolume(LOUD), keepPick('fast'))).not.toThrow();
    });
  });
});
