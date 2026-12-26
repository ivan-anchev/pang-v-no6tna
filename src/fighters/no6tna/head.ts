import { Mesh, MeshStandardMaterial, Quaternion, TorusGeometry, Vector3 } from 'three';
import type { Node } from 'three/webgpu';
import type { HeadLook } from '../../character/definition';
import { Tail, type TailShape } from '../../character/hair/tail';
import { cheekShare } from '../../character/head/cheeks';
import { Swing } from '../../character/head/swing';
import type { Vec3 } from '../../geometry/sdf';
import { BODY } from './body/build';
import { HEAD_SPACE, NECK } from './head-seat';

/** The middle of his ponytail when he stands still: from the tie at the nape, under his ears, down to its tip behind his right shoulder. The hair itself is grown round this line. */
const TAIL: readonly [Vec3, Vec3, ...Vec3[]] = [
  [-0.2, -6.1, -8.5], [-0.9, -7.1, -9.89], [-1.75, -8.39, -10.8], [-2.65, -9.98, -11.39], [-3.45, -11.73, -11.76],
  [-4.15, -13.6, -11.93], [-4.7, -15.57, -12], [-5.1, -17.66, -11.92], [-5.4, -19.81, -11.73], [-5.6, -22, -11.5],
];
/** What the ponytail can lie on. */
export const NECK_AND_SHOULDERS = BODY.filter(({ bone }) => /^(neck|clavicle|chest|upperArm)/.test(bone));
export const PONYTAIL: TailShape = { space: HEAD_SPACE, middle: TAIL, thickness: [0.014, 0.044], body: NECK_AND_SHOULDERS };

export const HEAD: HeadLook = {
  space: HEAD_SPACE,
  neck: NECK,
  // Dark brown all the way out.
  eyes: { inner: [138, 90, 54], outer: [94, 60, 37], white: [222, 206, 196], lids: { upper: 0.12, lower: -0.42 } },
  atRest: { atEase: 1, grin: 0.2, blink: -0.24 },
  cheeks: { middle: [0, -6, 6], perSecond: 7, damping: 0.5, give: 0.0014 },
  oil: 0.13,
  createHair: (cheeks) => {
    const crown = new Swing(HEAD_SPACE, { middle: [0, 6, -4], perSecond: 3, damping: 0.25, give: 0.012 });
    const tail = new Tail(PONYTAIL);
    return {
      regions: {
        scalp: { shine: 1.3, scatter: 0.6, cover: 1.1, body: 'mass', curl: 0.7 },
        // Hairs that slip out at the temples and nape, and flyaways. Most are short, but the few long ones have to bend smoothly.
        loose: { shine: 0.5, cover: 1, body: 'wisps', curl: 6, carry: crown.carrying(flyaway) },
        tail: { shine: 1, scatter: 0.6, cover: 0.8, body: 'mass', curl: 1.3, carry: tail.carry, hangsFree: true },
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
