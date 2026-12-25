import { Mesh, MeshBasicMaterial, PlaneGeometry, Texture, Vector3 } from 'three';
import { vec3 } from 'three/tsl';
import type { WebGPURenderer } from 'three/webgpu';
import { describe as group, expect, it } from 'vitest';
import { LOOKS } from '../looks';
import { Wardrobe } from '../looks/wardrobe';
import { describe } from '../substance';
import type { Place } from './place';
import { createStage } from './stage';

const renderer = {} as WebGPURenderer;
const WHITE = { colour: 0xffffff, intensity: 1 };

/** Somewhere that nothing else in the repository has heard of. */
function createMeadow(): Place & { grass: Mesh; sky: Mesh } {
  const grass = new Mesh(new PlaneGeometry(), describe(new MeshBasicMaterial(), { kind: 'scenery', colour: vec3(0, 1, 0) }));
  const sky = new Mesh(new PlaneGeometry(), describe(new MeshBasicMaterial(), { kind: 'sky', colour: vec3(0, 0, 1) }));
  return {
    grass,
    sky,
    lamps: { at: () => ({ key: new Vector3(0, 5, 5), rims: [new Vector3(3, 3, -3), new Vector3(-3, 3, -3)] }), shadowReach: 3, tint: { key: { colour: 0xffffff, intensity: 0.5 }, rims: [WHITE, WHITE], allRound: 0.5 } },
    build: () => ({ objects: [grass, sky], suns: [], haze: null }),
    surroundings: () => new Texture(),
  };
}

group('a place that is new to the game', () => {
  it.each(LOOKS.map((choice) => [choice.name, choice] as const))('is drawn and lit in the %s look, which has never heard of it', async (_, choice) => {
    const look = await choice.load();
    const meadow = createMeadow();
    const stage = createStage(renderer, 5);
    stage.moveTo(meadow);
    stage.light(['right', 'left']);
    for (const thing of stage.scene.children) new Wardrobe(renderer).dress(thing, look.draw);
    stage.relight(look.lighting);

    expect([meadow.grass.visible, meadow.sky.visible]).toEqual([true, true]);
    expect(stage.scene.environmentIntensity).toBeCloseTo(look.lighting.allRound * 0.5);
  });

  it('leaves nothing behind when they move on, and is the same again when they come back', () => {
    const [meadow, other] = [createMeadow(), createMeadow()];
    const stage = createStage(renderer, 5);
    for (const place of [meadow, other, meadow]) stage.moveTo(place);

    expect(stage.scene.children).toContain(meadow.grass);
    expect(stage.scene.children).not.toContain(other.grass);
  });
});
