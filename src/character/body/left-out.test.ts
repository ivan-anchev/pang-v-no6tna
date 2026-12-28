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

/** A close-up of whoever stands a metre to the right of the middle. */
const closeUp = () => looking(new PerspectiveCamera(24, 16 / 9, 0.1, 100), [0, 1.6, 1.6], [0.7, 1.57, 0]);

function isDrawn(mesh: Mesh, camera: Camera): boolean {
  mesh.onBeforeRender(null as never, new Scene(), camera, mesh.geometry, mesh.material as never, null as never);
  return mesh.count !== 0;
}

describe('LeftOut', () => {
  it('leaves a man out of a close-up of the other, and not the one it is of', () => {
    expect(isDrawn(standing(-1).clothes, closeUp())).toBe(false);
    expect(isDrawn(standing(1).clothes, closeUp())).toBe(true);
  });

  it('has him in as soon as any of him is, wherever his body lies', () => {
    expect(isDrawn(standing(-1, new Matrix4().makeTranslation(1.6, 0, 0)).clothes, closeUp())).toBe(true);
  });

  it('keeps his shadow, and has him back in the next picture he is in', () => {
    const { clothes } = standing(-1);
    const sun = new OrthographicCamera(-5, 5, 5, -5, 0.1, 50);
    looking(sun, [4, 12, 6], [0, 0, 0]);
    expect([closeUp(), sun, closeUp()].map((camera) => isDrawn(clothes, camera))).toEqual([false, true, false]);
  });

  it('leaves alone what drifts off him', () => {
    expect(isDrawn(standing(-1).smoke, closeUp())).toBe(true);
  });
});
