import { Mesh, MeshStandardMaterial, Quaternion, TorusGeometry, Vector3 } from 'three';
import type { Node } from 'three/webgpu';
import type { HeadLook } from '../../character/definition';
import { Tail, type TailShape } from '../../character/hair/tail';
import { cheekShare } from '../../character/head/cheeks';
import { Swing } from '../../character/head/swing';
import type { Vec3 } from '../../geometry/sdf';
import { BODY } from './body/build';
import { HEAD_SPACE, NECK } from './head-seat';

/** The middle of his ponytail when he stands still, from the tie low at the nape to its tip behind his shoulder. */
const TAIL: readonly [Vec3, Vec3, ...Vec3[]] = [
  [0, -4, -9.26], [0.04, -5.27, -11.57], [0.12, -7.41, -12.72], [0.18, -9.8, -13.54], [0.23, -12.34, -14.17],
  [0.28, -14.95, -14.69], [0.34, -17.58, -15.19], [0.39, -20.25, -15.64], [0.44, -22.98, -16.02], [0.5, -25.8, -16.26],
];
/** What the ponytail can lie on. */
export const NECK_AND_SHOULDERS = BODY.filter(({ bone }) => /^(neck|clavicle|chest|upperArm)/.test(bone));
export const PONYTAIL: TailShape = { space: HEAD_SPACE, middle: TAIL, thickness: [0.014, 0.044], body: NECK_AND_SHOULDERS };

export const HEAD: HeadLook = {
  space: HEAD_SPACE,
  neck: NECK,
  // Dark brown all the way out.
  eyes: { inner: [138, 90, 54], outer: [94, 60, 37], white: [222, 206, 196], lids: { upper: 0.12, lower: -0.42 } },
  cheeks: { middle: [0, -6, 6], perSecond: 7, damping: 0.5, give: 0.0014 },
  oil: 0.13,
  createHair: (cheeks) => {
    const crown = new Swing(HEAD_SPACE, { middle: [0, 6, -4], perSecond: 3, damping: 0.25, give: 0.012 });
    const tail = new Tail(PONYTAIL);
    return {
      regions: {
        scalp: { shine: 0.5, scatter: 0.55, cover: 1.1, body: 'mass', curl: 0.7 },
        // Hairs that slip out at the temples and nape, and flyaways. Most are short, but the few long ones have to bend smoothly.
        loose: { shine: 0.9, cover: 1, body: 'wisps', curl: 6, carry: crown.carrying(flyaway) },
        tail: { shine: 0.8, cover: 0.8, body: 'mass', curl: 1.3, carry: tail.carry, hangsFree: true },
        // Fine hairs that stand off the ponytail and soften its edge.
        frizz: { shine: 0.6, cover: 1, body: 'wisps', curl: 1.3, carry: tail.carry, hangsFree: true },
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
