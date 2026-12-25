import { Matrix4, Vector3 } from 'three';

/**
 * Where everything stands, as whoever took the reference photo saw it: metres to his right, up from his eyes, and ahead of him.
 * Measured from that photo, a second one from the northeast and the footprints on OpenStreetMap, which agree to a few centimetres
 * at the monument and about a metre at the town hall.
 */
export type Seen = readonly [right: number, ahead: number];

/** Where he stood on the stage. The men fight nearer to us, so that what towers over him fits into the picture behind them. */
const HE_STOOD = { x: 1.8, z: -11.5 };
/** His eyes above the paving, which is the floor of the fight. */
const EYES = 1.52;

export const spot = ([right, ahead]: Seen, up: number): Vector3 => new Vector3(HE_STOOD.x + right, up + EYES, HE_STOOD.z - ahead);

/** How high the paving is, from his eyes. */
export const PAVING = -EYES;

/** Stands something against the line from one spot to another: x runs along it to the right, y up from his eyes, and z out towards us. */
export function along(from: Seen, to: Seen): Matrix4 {
  const origin = spot(from, 0);
  const x = spot(to, 0).sub(origin).normalize();
  const y = new Vector3(0, 1, 0);
  return new Matrix4().makeBasis(x, y, x.clone().cross(y)).setPosition(origin);
}

/** The platform and the monument on it are turned this far from square to where he looked. */
const TURNED = (16.5 * Math.PI) / 180;

/** Stands something square to the platform. */
export const squareTo = (from: Seen): Matrix4 => along(from, [from[0] + Math.cos(TURNED), from[1] - Math.sin(TURNED)]);

/**
 * Where the sun stands: high in the south-southeast at the hour of the photo, 12:27 on 9 May. It has come round some 40 degrees
 * towards us and down some 10, so that it lights the men's faces and not only the tops of their heads.
 */
export const SUN = new Vector3(-0.44, 1, 0.68).normalize();
