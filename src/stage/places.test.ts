import { afterEach, describe, expect, it, vi } from 'vitest';
import { readAddress } from '../address';
import { PLACES, usualPlace } from './places';

const placeAt = (hash: string) => {
  vi.stubGlobal('location', { hash });
  return readAddress().place?.name;
};

describe('PLACES', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('has two men fight outside, and shows one alone in the studio', () => {
    expect(usualPlace(2).name).toBe('kostnitsa');
    expect(usualPlace(1).name).toBe('studio');
  });

  it('can each be asked for by the address, whoever is there', () => {
    for (const { name } of PLACES) for (const fighter of ['both', 'no6tna']) expect(placeAt(`#fighter=${fighter}&stage=${name}`)).toBe(name);
  });

  it('are left to the usual one when the address names none, or one there is not', () => {
    expect(placeAt('#fighter=both')).toBeUndefined();
    expect(placeAt('#fighter=both&stage=moon')).toBeUndefined();
  });
});
