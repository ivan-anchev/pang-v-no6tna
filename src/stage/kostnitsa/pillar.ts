import type { Lie } from '../../character/motion/stroll';

/*
 * The pillar of the monument that is nearest to the men, the right one of the two in front, and the stone it stands on. Both are turned a
 * little to the left of whoever films. Measured on the shape Blender made; the test beside this holds them to it.
 */

/** How far they are turned: so many metres nearer for each metre further to the right. */
const SLANTS = 0.295;
/** The front of either `at` one place along the stage, in metres near the camera. */
const [FACE, EDGE] = [{ along: 2.4, near: -10.085 }, { along: 2.4, near: -9.23 }];
const frontOf = ({ along, near }: typeof FACE) => (at: number): number => near + SLANTS * (at - along);

export const PILLAR = {
  /** How far it reaches along the stage, in metres. */
  left: 2.27, right: 2.71,
  /** How near the camera its face is, and the edge of the stone under it, at a place along the stage. */
  face: frontOf(FACE), edge: frontOf(EDGE),
  /** How high that stone is. */
  foot: 0.131,
  /** Which way is along its face, and which straight out of it, as [along, near]. */
  across: [Math.cos(Math.atan(SLANTS)), Math.sin(Math.atan(SLANTS))], out: [-Math.sin(Math.atan(SLANTS)), Math.cos(Math.atan(SLANTS))],
} as const;

/** How high the ground is on the way there from the men: level, and then up on that stone. */
export const lieOfTheWay: Lie = (along, near) => (near < PILLAR.edge(along) ? PILLAR.foot : 0);
