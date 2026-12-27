import { PointLight } from 'three';
import type { Vec3 } from '../../geometry/sdf';

/** The light of embers that burst: its colour, how strong it is at its brightest, in candela, and how far it reaches, in metres. */
const LIGHT = { colour: 0xffb066, candela: 1.15, reach: 1.7 };
/** How soon it is down to a third, in seconds. */
const FADES = 0.055;
/** Where it is, against where the blow lands: a little back from there, and nearer to the camera, so that it falls on the face that is hit, in metres. */
const STANDS = { back: 0.16, near: 0.24 };

/** The warm light that a powered-up blow throws on both men as it lands. */
export class Flash {
  readonly object = new PointLight(LIGHT.colour, 0, LIGHT.reach);

  clear(): void {
    this.object.intensity = 0;
  }

  /** A blow has landed `at` a place on its `way`. */
  burst([x, y, z]: Vec3, [on, up, near]: Vec3): void {
    this.object.position.set(x - on * STANDS.back, y - up * STANDS.back, z - near * STANDS.back + STANDS.near);
    this.object.intensity = LIGHT.candela;
  }

  advance(seconds: number): void {
    this.object.intensity *= Math.exp(-seconds / FADES);
  }
}
