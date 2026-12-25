import { Mesh, type Object3D } from 'three';

/** Gives back what everything under `root` takes up on the graphics card. Whatever else hangs on to memory there goes with it, once nothing refers to it any more. */
export function disposeOf(root: Object3D): void {
  root.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    part.geometry.dispose();
    for (const material of [part.material].flat()) material.dispose();
  });
}
