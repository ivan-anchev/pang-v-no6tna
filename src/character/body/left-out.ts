import { InstancedBufferGeometry, Mesh, OrthographicCamera, Vector3, type Camera, type Object3D } from 'three';
import type { Follower, Stance } from '../following';
import { BIND_JOINTS, BONE_INDEX, type BoneName } from '../rig/skeleton';
import { viewOf } from '../view';

/** Where his joints are in the bind pose, but for those of his fingers, and which bone each goes with. */
const JOINTS = Object.entries(BIND_JOINTS).map(([name, at]) => ({ at, bone: BONE_INDEX[name as BoneName] }));
/** The furthest that anything of him or his clothes is from the nearest of his joints, in metres. */
const ROUND_HIS_JOINTS = 0.4;
/** The height of the lowest that his shadow falls on, in metres: the men stand at 0, and there may be a step down from there. */
const LOWEST = -1;

/**
 * Leaves his body and clothes out of every picture he isn't in, and his shadow out of every one that it doesn't fall into. The graphics card puts them where
 * they are, so three.js can't tell, and in a close-up of the other man they would take as long as if he were there.
 */
export class LeftOut implements Follower {
  private readonly joints: readonly Vector3[] = JOINTS.map(() => new Vector3());
  /** Who takes the picture that shadows are now drawn for. */
  private filming?: Camera;

  /** `parts` are drawn in the space of `him`, or on his bones. */
  constructor(private readonly him: Object3D, parts: readonly Object3D[]) {
    for (const part of parts) part.traverse((each) => {
      // Smoke goes its own ways, and so does whatever else comes in great numbers.
      if (!(each instanceof Mesh) || each.frustumCulled || each.geometry instanceof InstancedBufferGeometry) return;
      // Left out only as it is drawn, so that its shaders are built with the rest.
      each.onBeforeRender = (_renderer, _scene, camera) => { each.count = this.isDrawnBy(camera) ? 1 : 0; };
      // Shadows are drawn once the first thing they fall on is about to be, and that may be this.
      let inPicture = 1;
      each.onBeforeShadow = () => { inPicture = each.count; };
      each.onAfterShadow = () => { each.count = inPicture; };
    });
  }

  advance(_seconds: number, stance: Stance): void {
    this.settle(stance);
  }

  settle({ matrices }: Stance): void {
    JOINTS.forEach(({ at, bone }, i) => this.joints[i]!.set(...at).applyMatrix4(matrices[bone]!));
  }

  /** Only the sun, which has everything it shines on in its picture, looks at things without any getting smaller further off. */
  private isDrawnBy(camera: Camera): boolean {
    if (camera instanceof OrthographicCamera) return !this.filming || this.isIn(this.filming, camera.getWorldDirection(shining));
    this.filming = camera;
    return this.isIn(camera);
  }

  /** Whether a camera sees any of him, or if the light is `shining` that way, any of what his shadow falls through. */
  private isIn(camera: Camera, shining?: Vector3): boolean {
    const reach = ROUND_HIS_JOINTS * this.him.scale.x;
    return viewOf(camera).planes.every((plane) => this.joints.some((joint) => {
      const at = place.copy(joint).applyMatrix4(this.him.matrixWorld);
      return plane.distanceToPoint(at) > -reach || (shining && plane.distanceToPoint(fallen(at, shining)) > -reach);
    }));
  }
}

const place = new Vector3();
const shining = new Vector3();
/** Moves a point along the light to the lowest that a shadow falls on. */
const fallen = (at: Vector3, light: Vector3): Vector3 => at.addScaledVector(light, (LOWEST - at.y) / light.y);
