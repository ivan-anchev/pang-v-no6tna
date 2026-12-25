import { Group, Mesh, MeshBasicMaterial } from 'three';
import type { WebGPURenderer } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { Wardrobe } from './wardrobe';

describe('Wardrobe', () => {
  it('gives back what it drew a man with, also on a head he has taken off again', () => {
    const wardrobe = new Wardrobe({} as WebGPURenderer);
    const [skin, paint] = [new MeshBasicMaterial(), new MeshBasicMaterial()];
    const head = new Mesh(undefined, skin);
    const man = new Group().add(head);
    let given = false;
    paint.addEventListener('dispose', () => (given = true));

    wardrobe.dress(man, () => paint);
    head.removeFromParent();
    wardrobe.undress(man);

    expect(given).toBe(true);
    expect(head.material).toBe(skin);
  });
});
