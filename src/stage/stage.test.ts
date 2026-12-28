import { Mesh, Texture, Vector3 } from 'three';
import type { WebGPURenderer } from 'three/webgpu';
import { describe, expect, it, vi } from 'vitest';
import type { Place } from './place';
import { createStage } from './stage';

const renderer = {} as WebGPURenderer;
const WHITE = { colour: 0xffffff, intensity: 1 };

/** Somewhere that nothing else in the repository has heard of. */
function createMeadow(): Place & { grass: Mesh } {
  const grass = new Mesh();
  return {
    grass,
    lamps: { key: { ...WHITE, intensity: 4, width: 0.01 }, rims: [WHITE, WHITE], allRound: 0.6, at: () => ({ key: new Vector3(0, 5, 5), rims: [new Vector3(3, 3, -3), new Vector3(-3, 3, -3)] }), shadowReach: 3 },
    clearBeyond: { left: 0, right: 0 },
  build: async () => ({ objects: [grass], surroundings: () => new Texture() }),
  };
}

describe('a place that is new to the game', () => {
  it('is put up and lit without anything else knowing of it', async () => {
    const meadow = createMeadow();
    const stage = createStage(renderer, 5);
    await stage.moveTo(meadow);
    stage.light(['right', 'left']);

    expect(stage.scene.children).toContain(meadow.grass);
    expect(stage.scene.children).toContainEqual(expect.objectContaining({ isDirectionalLight: true, intensity: 4 }));
    expect(stage.scene.environmentIntensity).toBe(0.6);
  });

  it('leaves nothing behind when they move on, and is the same again when they come back', async () => {
    const [meadow, other] = [createMeadow(), createMeadow()];
    const stage = createStage(renderer, 5);
    for (const place of [meadow, other, meadow]) await stage.moveTo(place);

    expect(stage.scene.children).toContain(meadow.grass);
    expect(stage.scene.children).not.toContain(other.grass);
  });

  it('hears of a knock-out only if somebody watches there', async () => {
    const startle = vi.fn();
    const [empty, watched] = [createMeadow(), createMeadow()];
    const stage = createStage(renderer, 5);
    await stage.moveTo(empty);
    stage.startle();
    await stage.moveTo({ ...watched, build: async (...given) => ({ ...(await watched.build(...given)), startle }) });
    stage.startle();

    expect(startle).toHaveBeenCalledOnce();
  });
});
