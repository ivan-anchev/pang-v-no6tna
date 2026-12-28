import { BufferGeometry, Group, InstancedBufferGeometry, Matrix4, Mesh, OrthographicCamera, PerspectiveCamera, Scene, type Camera } from 'three';
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../../geometry/sdf';
import type { Stance } from '../following';
import { BONE_NAMES } from '../rig/skeleton';
import { LeftOut } from './left-out';

/** Clothes and smoke on a man who stands in the bind pose, `along` the stage. */
function standing(along: number, lies = new Matrix4()) {
  const him = new Group();
  const [clothes, smoke] = [new Mesh(new BufferGeometry()), new Mesh(new InstancedBufferGeometry())];
  clothes.frustumCulled = smoke.frustumCulled = false;
  him.add(clothes, smoke);
  him.position.x = along;
  him.updateMatrixWorld(true);
  new LeftOut(him, [him]).settle({ matrices: BONE_NAMES.map(() => lies) } as unknown as Stance);
  return { clothes, smoke };
}

function looking<C extends Camera>(camera: C, from: Vec3, at: Vec3): C {
  camera.position.set(...from);
  camera.lookAt(...at);
  camera.updateMatrixWorld();
  return camera;
}

/** The floor behind a man a metre to the left, where his shadow is. */
const behindHim = () => looking(new PerspectiveCamera(24, 16 / 9, 0.1, 100), [-3.4, 0.5, 0.4], [-2.6, 0, -1.2]);
/** A close-up of whoever stands a metre to the right of the middle. */
const closeUp = () => looking(new PerspectiveCamera(24, 16 / 9, 0.1, 100), [0, 1.6, 1.6], [0.7, 1.57, 0]);

/** The sun, high up on the right in front of them. */
const sun = () => looking(new OrthographicCamera(-5, 5, 5, -5, 0.1, 50), [4, 12, 6], [0, 0, 0]);

function isDrawn(mesh: Mesh, camera: Camera): boolean {
  mesh.onBeforeRender(null as never, new Scene(), camera, mesh.geometry, mesh.material as never, null as never);
  return mesh.count !== 0;
}

/** As the sun has its turn in the middle of a picture. */
function isShadowDrawn(mesh: Mesh): boolean {
  const tell = (when: 'onBeforeShadow' | 'onAfterShadow') => mesh[when](null as never, null as never, sun(), sun(), mesh.geometry, mesh.material as never, null as never);
  tell('onBeforeShadow');
  const has = isDrawn(mesh, sun());
  tell('onAfterShadow');
  return has;
}

describe('LeftOut', () => {
  it('leaves a man out of a close-up of the other, and not the one it is of', () => {
    expect(isDrawn(standing(-1).clothes, closeUp())).toBe(false);
    expect(isDrawn(standing(1).clothes, closeUp())).toBe(true);
  });

  it('has him in as soon as any of him is, wherever his body lies', () => {
    expect(isDrawn(standing(-1, new Matrix4().makeTranslation(1.6, 0, 0)).clothes, closeUp())).toBe(true);
  });

  it('keeps his shadow in a picture of the floor behind him, and leaves it out of a close-up that it falls nowhere near', () => {
    const { clothes } = standing(-1);
    expect([isDrawn(clothes, behindHim()), isShadowDrawn(clothes)]).toEqual([false, true]);
    expect([isDrawn(clothes, closeUp()), isShadowDrawn(clothes)]).toEqual([false, false]);
  });

  it('still leaves him out of the rest of a picture that his shadow was drawn in the middle of', () => {
    const { clothes } = standing(-1);
    isDrawn(clothes, behindHim());
    isShadowDrawn(clothes);
    expect(clothes.count).toBe(0);
  });

  it('leaves alone what drifts off him', () => {
    expect(isDrawn(standing(-1).smoke, closeUp())).toBe(true);
  });
});
