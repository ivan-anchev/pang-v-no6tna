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
  [0, -4, -9.26], [0.09, -6.51, -12.33], [0.21, -9.02, -13.11], [0.32, -11.53, -13.39], [0.43, -14.04, -13.39],
  [0.53, -16.56, -13.17], [0.63, -19.07, -12.76], [0.72, -21.58, -12.23], [0.78, -24.09, -11.67], [0.8, -26.6, -11.16],
];
/** What the ponytail can lie on. */
export const NECK_AND_SHOULDERS = BODY.filter(({ bone }) => /^(neck|clavicle|chest|upperArm)/.test(bone));
export const PONYTAIL: TailShape = { middle: TAIL, thickness: [0.014, 0.044], body: NECK_AND_SHOULDERS };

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
        tail: { shine: 0.8, cover: 2, body: 'mass', curl: 5, carry: tail.carry },
        // Fine hairs that stand off the ponytail and soften its edge.
        frizz: { shine: 0.6, cover: 1, body: 'wisps', curl: 5, carry: tail.carry },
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
