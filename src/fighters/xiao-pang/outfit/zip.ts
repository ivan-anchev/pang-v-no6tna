import { Group, Matrix4, Mesh, Quaternion, Vector3, type Material } from 'three';
import { Soft } from '../../../character/body/soft';
import type { Follower, Stance } from '../../../character/following';
import { blendedMatrix } from '../../../character/rig/skinning';
import { toBufferGeometry } from '../../../character/to-buffer-geometry';
import type { ZipSlider } from './zip-slider';

/** From the bridge the puller hangs on to its middle, in metres. */
const LENGTH = 0.014;
/** A light puller on a ring that rubs, which stops at the cloth on either side: it flicks, and is still again soon. */
const SWING = { perSecond: 4.2, damping: 0.24, give: 0.009 };
const DOWN = new Vector3(0, -1, 0);

/** The slider rides on the jacket's front where it is closed up to, and its puller swings from it. */
export class Zip implements Follower {
  readonly object = new Group();
  private readonly puller: Mesh;
  private readonly tip = new Soft(SWING);

  constructor(private readonly made: ZipSlider, metal: Material) {
    const slider = new Mesh(toBufferGeometry(made.slider), metal);
    this.puller = new Mesh(toBufferGeometry(made.puller), metal);
    this.puller.position.set(...made.bridge);
    this.object.add(slider, this.puller);
    this.object.matrixAutoUpdate = false;
    this.object.traverse((each) => (each.castShadow = each.receiveShadow = true));
  }

  settle(stance: Stance): void {
    this.tip.settle(this.ride(stance));
    this.show();
  }

  advance(seconds: number, stance: Stance): void {
    this.tip.advance(seconds, this.ride(stance));
    this.show();
  }

  /** Puts the slider where the jacket is, and says where the puller's middle would hang from it. */
  private ride({ matrices }: Stance): Vector3 {
    this.object.matrix.copy(blendedMatrix(this.made.skin, matrices)).multiply(new Matrix4().makeTranslation(...this.made.at));
    this.object.matrixWorldNeedsUpdate = true;
    return this.hanging().applyQuaternion(this.turned()).add(this.bridge());
  }

  private show(): void {
    const swung = this.hanging().applyQuaternion(this.turned()).add(this.tip.swing).applyQuaternion(this.turned().invert());
    this.puller.quaternion.setFromUnitVectors(DOWN, onTheCloth(swung).normalize());
  }

  /** Straight down, or along the cloth where that is in the way, in the slider's own space. */
  private hanging(): Vector3 {
    return onTheCloth(DOWN.clone().applyQuaternion(this.turned().invert())).setLength(LENGTH);
  }

  private bridge(): Vector3 {
    return new Vector3(...this.made.bridge).applyMatrix4(this.object.matrix);
  }

  private turned(): Quaternion {
    return new Quaternion().setFromRotationMatrix(this.object.matrix);
  }
}

function onTheCloth(direction: Vector3): Vector3 {
  direction.z = Math.max(0, direction.z);
  return direction;
}
