import { Matrix4, Vector3 } from 'three';

/**
 * Where everything stands, as whoever took the reference photo saw it: metres to his right, up from his eyes, and ahead of him.
 * Measured from that photo, a second one from the northeast and the footprints on OpenStreetMap, which agree to a few centimetres
 * at the monument and about a metre at the town hall.
 */
export type Seen = readonly [right: number, ahead: number];

/** Where he would stand on the stage: the monument and all behind it are as far from there as they were from him. */
const HE_STOOD = { x: 0, z: -2.5 };
/** The top of the platform, which is the floor of the fight, up from his eyes. */
const PLATFORM_TOP = 0.03;

export const spot = ([right, ahead]: Seen, up: number): Vector3 => new Vector3(HE_STOOD.x + right, up - PLATFORM_TOP, HE_STOOD.z - ahead);

/** How high the square round the platform is, from his eyes. */
export const PAVING = -1.52;
/** The same, from the floor of the fight. */
export const GROUND = PAVING - PLATFORM_TOP;

/**
 * The edges of the platform on the stage, in metres. It really ends 2.8 metres in front of the monument. Here it runs 8.3 metres further
 * towards us, so that the men stand on it and all of the monument fits into the picture behind them.
 */
export const PLATFORM = { left: -9.6, right: 24, back: -14.7, front: 1.15 };

/** Stands something against the line from one spot to another: x runs along it to the right, y up from his eyes, and z out towards us. */
export function along(from: Seen, to: Seen): Matrix4 {
  const origin = spot(from, 0);
  const x = spot(to, 0).sub(origin).normalize();
  const y = new Vector3(0, 1, 0);
  return new Matrix4().makeBasis(x, y, x.clone().cross(y)).setPosition(origin);
}

/** The monument is turned this far from square to where he looked. */
const TURNED = (16.5 * Math.PI) / 180;

/** Stands something square to the monument. */
export const squareTo = (from: Seen): Matrix4 => along(from, [from[0] + Math.cos(TURNED), from[1] - Math.sin(TURNED)]);

/**
 * Where the sun stands. At the hour of the photo, 12:27 on 9 May, it was high and behind the man on the left. Here it is over our
 * shoulder and at 39 degrees, so that it lights both men's faces, and still leaves the sides of the monument darker than its front.
 */
export const SUN = new Vector3(0.24, 0.8, 0.95).normalize();
