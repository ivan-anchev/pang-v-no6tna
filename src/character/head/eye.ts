import { Matrix3, Matrix4, Mesh, SphereGeometry, type Quaternion } from 'three';
import { uniform } from 'three/tsl';
import { createEyeMaterial, type Lids } from '../materials/eye';
import type { EyePaint } from '../materials/eye-paint';
import type { EyePlace } from './packed-head';

/** One of his eyes, in head space. The ball stays put: turning it moves what is painted on it. */
export class Eye {
  readonly object: Mesh;
  private readonly straight = uniform(new Matrix3());

  constructor({ at, radius }: EyePlace, lids: Lids, paint: EyePaint) {
    this.object = new Mesh(new SphereGeometry(radius, 64, 48), createEyeMaterial(radius, lids, paint, this.straight));
    this.object.position.set(...at);
    this.object.receiveShadow = true;
  }

  /** Turns it from looking straight ahead. */
  look(turned: Quaternion): void {
    this.straight.value.setFromMatrix4(new Matrix4().makeRotationFromQuaternion(turned)).transpose();
  }
}
