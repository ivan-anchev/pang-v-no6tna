import { Mesh, MeshStandardMaterial, Quaternion, TorusGeometry, Vector3 } from 'three';
import type { Node } from 'three/webgpu';
import type { HeadLook } from '../../character/definition';
import { Tail, type TailShape } from '../../character/hair/tail';
import { cheekShare } from '../../character/head/cheeks';
import { Swing } from '../../character/head/swing';
import type { Vec3 } from '../../geometry/sdf';
import { BODY } from './body/build';

/** The middle of his ponytail when he stands still, from the tie low at the nape to its tip behind his shoulder. */
const TAIL: readonly [Vec3, Vec3, ...Vec3[]] = [
  [0, -4.6, -9.06], [0.06, -7.04, -10.86], [0.19, -9.49, -11.39], [0.31, -11.93, -11.67], [0.41, -14.38, -11.78],
  [0.52, -16.82, -11.74], [0.62, -19.27, -11.58], [0.71, -21.71, -11.32], [0.77, -24.16, -11], [0.8, -26.6, -10.66],
];
/** What the ponytail can lie on. */
export const NECK_AND_SHOULDERS = BODY.filter(({ bone }) => /^(neck|clavicle|chest|upperArm)/.test(bone));
export const PONYTAIL: TailShape = { middle: TAIL, thickness: [0.014, 0.038], body: NECK_AND_SHOULDERS };

export const HEAD: HeadLook = {
  // Dark brown all the way out.
  eyes: { inner: [112, 66, 36], outer: [76, 45, 27], white: [204, 184, 173] },
  cheeks: { middle: [0, -6, 6], perSecond: 7, damping: 0.5, give: 0.0014 },
  createHair: (cheeks) => {
    const crown = new Swing({ middle: [0, 6, -4], perSecond: 3, damping: 0.25, give: 0.012 });
    const tail = new Tail(PONYTAIL);
    return {
      regions: {
        scalp: { shine: 0.9, cover: 2, body: 'mass', curl: 1.7 },
        // Hairs that slip out at the temples and nape, and flyaways.
        loose: { shine: 0.9, cover: 1, body: 'wisps', carry: crown.carrying(flyaway) },
        tail: { shine: 0.8, cover: 2, body: 'mass', curl: 3, carry: tail.carry },
        beard: { shine: 0.3, cover: 1, body: 'wisps', carry: cheeks.carrying(cheekShare) },
        // With the lashes.
        brows: { shine: 0.3, cover: 1, body: 'wisps' },
      },
      followers: [crown, tail],
      worn: [createHairTie()],
    };
  },
};

const flyaway = (_at: Node<'vec3'>, along: Node<'float'>) => along.mul(along).mul(0.8);

/** A plain black elastic, wound twice. */
function createHairTie(): Mesh {
  const [from, to] = [new Vector3(...TAIL[0]), new Vector3(...TAIL[1])];
  const tie = new Mesh(new TorusGeometry(0.95, 0.24, 12, 40), new MeshStandardMaterial({ color: 0x0c0c0d, roughness: 0.95 }));
  tie.position.copy(from);
  tie.quaternion.copy(new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), to.sub(from).normalize()));
  return tie;
}
