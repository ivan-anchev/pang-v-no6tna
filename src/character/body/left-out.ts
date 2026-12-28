import { InstancedBufferGeometry, Mesh, Vector3, type Camera, type Matrix4, type Object3D } from 'three';
import type { Follower, Stance } from '../following';
import { BIND_JOINTS, BONE_INDEX, type BoneName } from '../rig/skeleton';
import { viewOf } from '../view';

/** Where his joints are in the bind pose, but for those of his fingers, and which bone each goes with. */
const JOINTS = Object.entries(BIND_JOINTS).map(([name, at]) => ({ at, bone: BONE_INDEX[name as BoneName] }));
/** The furthest that anything of him or his clothes is from the nearest of his joints, in metres. */
const ROUND_HIS_JOINTS = 0.4;

/**
 * Leaves his body and clothes out of every picture he isn't in. The graphics card puts them where they are, so three.js can't tell, and in a close-up
 * of the other man they would take as long as if he were there. His shadow is another picture, and that one he is in.
 */
export class LeftOut implements Follower {
  private readonly joints: readonly Vector3[] = JOINTS.map(() => new Vector3());

  /** `parts` are drawn in the space of `him`, or on his bones. */
  constructor(private readonly him: Object3D, parts: readonly Object3D[]) {
    for (const part of parts) part.traverse((each) => {
      // Smoke goes its own ways, and so does whatever else comes in great numbers.
      if (!(each instanceof Mesh) || each.frustumCulled || each.geometry instanceof InstancedBufferGeometry) return;
      // Left out only as it is drawn, so that its shaders are built with the rest.
      each.onBeforeRender = (_renderer, _scene, camera) => { each.count = this.isIn(camera) ? 1 : 0; };
    });
  }

  advance(_seconds: number, stance: Stance): void {
    this.settle(stance);
  }

  settle({ matrices }: Stance): void {
    JOINTS.forEach(({ at, bone }, i) => this.joints[i]!.set(...at).applyMatrix4(matrices[bone]!));
  }

  private isIn(camera: Camera): boolean {
    const reach = ROUND_HIS_JOINTS * this.him.scale.x;
    return viewOf(camera).planes.every((plane) => this.joints.some((joint) => plane.distanceToPoint(inWorld(joint, this.him.matrixWorld)) > -reach));
  }
}

const at = new Vector3();
const inWorld = (joint: Vector3, matrix: Matrix4): Vector3 => at.copy(joint).applyMatrix4(matrix);
