import { Matrix4, Quaternion, Vector3, type QuaternionTuple } from 'three';
import { lerp, type Vec3 } from '../../../geometry/sdf';
import { bendPoints, toRigids } from '../../rig/dual-quaternion';
import { BIND_JOINTS, BONE_INDEX, BONE_NAMES, FINGERS, SIDES, bindHandFrame, type BoneName, type Finger, type FingerPoints, type HandFrame, type Side } from '../../rig/skeleton';
import { regrouped, type SkinWeights } from '../../rig/skinning';
import { fighterBone } from './bones';
import { GRIPS, gripping, type Grip } from './grips';
import type { Human } from './human';

/** How big he is against MakeHuman's man, for what no shape in `human.pack` changes. */
export interface Stature {
  /** Thickness of his limbs, part by part, and the size of his hands and feet. */
  girth: Readonly<Record<'upperArm' | 'forearm' | 'thigh' | 'shin', number>>;
  hands: number;
  feet: number;
  /** Widths of his trunk at the hips and at the shoulders, and how deep it is from front to back. */
  hips: number;
  chest: number;
  depth: number;
}

/** What the rig needs to know about his hands, in plain numbers, so that it can be kept in a file. */
export interface Hands {
  fingers: Record<Side, FingerPoints>;
  /** What each part of a hand's fingers does when it lets go: a quaternion. */
  lettingGo: Record<Side, Record<Finger, readonly QuaternionTuple[]>>;
}

/** A body on a fighter's skeleton in its bind pose, with its hands closed round whatever they hold. */
export interface StandingBody {
  positions: Float32Array;
  indices: Uint32Array;
  skin: SkinWeights;
  hands: Hands;
}

/** What hangs from the trunk, from its root outwards, with the names of MakeHuman's joints. */
const LIMBS = {
  arm: [['upperArm', 'upperarm01'], ['forearm', 'lowerarm01'], ['wristTwist', 'lowerarm02'], ['hand', 'wrist']],
  leg: [['thigh', 'upperleg01'], ['shin', 'lowerleg01'], ['foot', 'foot'], ['toes', 'toe3-1']],
} as const;
type LimbBone = (typeof LIMBS)[keyof typeof LIMBS][number][0];

/** Turns every part of the body the way its bone points, closes the hands (each in one of `grips`), then stretches each part to the length of its bone. */
export function standOnBones(human: Human, stature: Stature, grips: Record<Side, Grip>): StandingBody {
  const skin = regrouped(human.hold, human.bones.map((name) => BONE_INDEX[fighterBone(name)]));
  const sides = { L: turnSide(human, 'L', grips.L), R: turnSide(human, 'R', grips.R) };
  const matrices = BONE_NAMES.map((name) => sides.L.matrices.get(name) ?? sides.R.matrices.get(name) ?? new Matrix4());
  const posed = bendPoints(human.positions, skin, toRigids(matrices));
  const stretch = stretches(human, sides, stature);
  return {
    positions: stretched(posed, skin, stretch),
    indices: human.indices,
    skin,
    hands: {
      fingers: { L: fingerPoints(sides.L, stretch.get('handL')!), R: fingerPoints(sides.R, stretch.get('handR')!) },
      lettingGo: { L: sides.L.lettingGo, R: sides.R.lettingGo },
    },
  };
}

interface TurnedSide {
  matrices: Map<BoneName, Matrix4>;
  /** Where the joints are once everything is turned, before anything is stretched. */
  joints: Map<LimbBone, Vector3>;
  fingers: FingerPoints;
  lettingGo: Hands['lettingGo'][Side];
}

function turnSide(human: Human, side: Side, grip: Grip): TurnedSide {
  const joint = (name: string) => new Vector3(...human.joints[`${name}.${side}`]!);
  const turned: TurnedSide = { matrices: new Map(), joints: new Map(), fingers: {} as FingerPoints, lettingGo: {} as Hands['lettingGo'][Side] };
  const turns = limbTurns(joint, side);
  for (const limb of Object.values(LIMBS)) {
    let above: Matrix4 | undefined;
    for (const [bone, name] of limb) {
      const at = above ? joint(name).applyMatrix4(above) : joint(name);
      above = turnAbout(joint(name), at, turns[bone]);
      turned.matrices.set(`${bone}${side}`, above);
      turned.joints.set(bone, at);
    }
  }
  closeHand(turned, joint, side, turns.hand, grip);
  return turned;
}

/** What turns `from` in place and then puts it at `to`. */
function turnAbout(from: Vector3, to: Vector3, turn: Quaternion): Matrix4 {
  return new Matrix4().makeRotationFromQuaternion(turn).setPosition(to.clone().sub(from.clone().applyQuaternion(turn)));
}

function limbTurns(joint: (name: string) => Vector3, side: Side): Record<LimbBone, Quaternion> {
  const between = (from: Vector3, to: Vector3) => to.clone().sub(from).normalize();
  const bone = (from: LimbBone, to: LimbBone) => between(new Vector3(...BIND_JOINTS[`${from}${side}`]), new Vector3(...BIND_JOINTS[`${to}${side}`]));
  const [shoulder, elbow, wrist] = [joint('upperarm01'), joint('lowerarm01'), joint('wrist')];
  const [hip, knee, ankle, ball] = [joint('upperleg01'), joint('lowerleg01'), joint('foot'), joint('toe3-1')];
  const forwards = new Vector3(0, 0, 1), sideways = new Vector3(1, 0, 0);
  // MakeHuman's elbow is a little bent, which says how it folds; a fighter's folds forwards.
  const [folds, foldsForwards] = [between(elbow, wrist), forwards];
  const upperArm = turnBetween(between(shoulder, elbow), folds, bone('upperArm', 'forearm'), foldsForwards);
  const forearm = turnBetween(between(elbow, wrist), between(elbow, shoulder), bone('forearm', 'hand'), foldsForwards);
  const { out, back } = bindHandFrame(side);
  const open = openHandFrame(joint, side);
  const hand = turnBetween(open.out, open.back, out, back);
  const foot = turnBetween(between(ankle, ball), sideways, bone('foot', 'toes'), sideways);
  return {
    upperArm, forearm, hand, foot, toes: foot,
    wristTwist: forearm.clone().slerp(hand, 0.5),
    thigh: turnBetween(between(hip, knee), forwards, bone('thigh', 'shin'), forwards),
    shin: turnBetween(between(knee, ankle), forwards, bone('shin', 'foot'), forwards),
  };
}

/** The turn that takes one direction to another, and brings a second one as near as it can to where it should be. */
function turnBetween(from: Vector3, fromSide: Vector3, to: Vector3, toSide: Vector3): Quaternion {
  const frame = (along: Vector3, beside: Vector3) => {
    const across = new Vector3().crossVectors(along, beside).normalize();
    return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(along, across, new Vector3().crossVectors(along, across)));
  };
  return frame(to, toSide).multiply(frame(from, fromSide).invert());
}

function openHandFrame(joint: (name: string) => Vector3, side: Side): HandFrame {
  const out = joint('finger3-1').sub(joint('wrist')).normalize();
  const towardsThumb = joint('finger2-1').sub(joint('finger5-1')).normalize();
  const back = side === 'L' ? new Vector3().crossVectors(towardsThumb, out).normalize() : new Vector3().crossVectors(out, towardsThumb).normalize();
  return { out, back, thumb: side === 'L' ? new Vector3().crossVectors(out, back) : new Vector3().crossVectors(back, out) };
}

function closeHand(turned: TurnedSide, joint: (name: string) => Vector3, side: Side, hand: Quaternion, grip: Grip): void {
  const carried = turned.matrices.get(`hand${side}`)!;
  const place = (finger: number, part: number) => joint(`finger${finger}-${part > 2 ? 'tip' : part + 1}`);
  const pointing = (finger: Finger, part: number) => {
    const n = FINGERS.indexOf(finger) + 1;
    return place(n, part + 1).sub(place(n, part)).applyQuaternion(hand).normalize();
  };
  const [closed, loose] = [grip, GRIPS.hanging].map((each) => gripping(each, bindHandFrame(side), pointing)) as [ReturnType<typeof gripping>, ReturnType<typeof gripping>];
  FINGERS.forEach((finger, i) => {
    let above = carried;
    const points = closed[finger].map((turn, part) => {
      const from = place(i + 1, part);
      const at = from.clone().applyMatrix4(above);
      above = turnAbout(from, at, turn.clone().multiply(hand));
      turned.matrices.set(`${finger}${(part + 1) as 1 | 2 | 3}${side}`, above);
      return at.toArray();
    });
    const [first, second, third] = loose[finger].map((turn, part) => turn.clone().multiply(closed[finger][part]!.clone().invert())) as [Quaternion, Quaternion, Quaternion];
    turned.lettingGo[finger] = [first, first.clone().invert().multiply(second), second.clone().invert().multiply(third)].map((turn) => turn.toArray());
    turned.fingers = { ...turned.fingers, [finger]: [...points, place(i + 1, 3).applyMatrix4(above).toArray()] };
  });
}

/** MakeHuman's man has his hips and thighs further forward of their joints than a fighter's skeleton has, and further out, by this much, in metres. */
const HIPS_BACK = 0.015;
const HIPS_IN = 0.008;
/** And his ankles, by this much. */
const ANKLES_BACK = 0.009;

type Stretch = (point: Vector3) => Vector3;

/** Takes each part, once turned, to where its bone is. What has none listed goes with the trunk. */
function stretches(human: Human, sides: Record<Side, TurnedSide>, { girth, hands, feet, ...trunk }: Stature): Map<BoneName | 'trunk', Stretch> {
  const found = new Map<BoneName | 'trunk', Stretch>([['trunk', trunkStretch(human, trunk)]]);
  for (const side of SIDES) {
    const { joints } = sides[side];
    const bone = (name: LimbBone) => new Vector3(...BIND_JOINTS[`${name}${side}`]);
    const along = (name: keyof typeof girth, next: LimbBone, atTop = new Vector3(), atBottom = new Vector3()): Stretch => {
      const [from, to, goal] = [joints.get(name)!, joints.get(next)!, bone(name)];
      const direction = bone(next).sub(goal).normalize();
      const [length, target] = [to.distanceTo(from), bone(next).distanceTo(goal)];
      const longer = target / length;
      return (point) => {
        const offset = point.clone().sub(from);
        const down = offset.dot(direction);
        return offset.addScaledVector(direction, -down).multiplyScalar(girth[name]).addScaledVector(direction, down * longer).add(goal).addScaledVector(atTop, 1 - down / length).addScaledVector(atBottom, down / length);
      };
    };
    const sized = (name: LimbBone, size: number): Stretch => (point) => point.clone().sub(joints.get(name)!).multiplyScalar(size).add(bone(name));
    const lowerArm = along('forearm', 'hand');
    const parts: Record<LimbBone, Stretch> = {
      upperArm: along('upperArm', 'forearm'), forearm: lowerArm, wristTwist: lowerArm, hand: sized('hand', hands),
      thigh: along('thigh', 'shin', new Vector3(side === 'L' ? -HIPS_IN : HIPS_IN, 0, -HIPS_BACK)), shin: along('shin', 'foot', undefined, new Vector3(0, 0, -ANKLES_BACK)), foot: sized('foot', feet), toes: sized('foot', feet),
    };
    for (const [name, stretch] of Object.entries(parts)) found.set(`${name as LimbBone}${side}`, stretch);
    for (const finger of FINGERS) for (const part of [1, 2, 3] as const) found.set(`${finger}${part}${side}`, parts.hand);
  }
  return found;
}

function trunkStretch({ joints }: Human, { hips, chest, depth }: Pick<Stature, 'hips' | 'chest' | 'depth'>): Stretch {
  const [hip, shoulder, nape] = [joints['upperleg01.L']!, joints['upperarm01.L']!, joints['neck01']!];
  const landmarks: readonly (readonly [Vec3, Vec3, number])[] = [
    [hip, [BIND_JOINTS.thighL[0] - HIPS_IN, BIND_JOINTS.thighL[1], BIND_JOINTS.thighL[2] - HIPS_BACK], hips], [shoulder, BIND_JOINTS.upperArmL, chest], [nape, BIND_JOINTS.neck, chest],
  ];
  return ({ x, y, z }) => {
    const above = Math.min(Math.max(landmarks.findIndex(([[, height]]) => y < height), 1) || 1, landmarks.length - 1);
    const next = y > nape[1] ? landmarks.length - 1 : above;
    const [[from, to, width], [fromNext, toNext, widthNext]] = [landmarks[next - 1]!, landmarks[next]!];
    const t = (y - from[1]) / (fromNext[1] - from[1]);
    const share = Math.min(Math.max(t, 0), 1);
    return new Vector3(x * lerp(width, widthNext, share), lerp(to[1], toNext[1], t), (z - lerp(from[2], fromNext[2], share)) * depth + lerp(to[2], toNext[2], share));
  };
}

function stretched(posed: Float32Array, { indices, weights }: SkinWeights, stretch: Map<BoneName | 'trunk', Stretch>): Float32Array {
  const out = new Float32Array(posed.length);
  const byBone = BONE_NAMES.map((name) => stretch.get(name) ?? stretch.get('trunk')!);
  const [point, sum] = [new Vector3(), new Vector3()];
  for (let v = 0; v < posed.length / 3; v++) {
    point.fromArray(posed, v * 3);
    sum.set(0, 0, 0);
    for (let slot = v * 4; slot < v * 4 + 4; slot++)
      if (weights[slot]! > 0) sum.addScaledVector(byBone[indices[slot]!]!(point), weights[slot]!);
    sum.toArray(out, v * 3);
  }
  return out;
}

function fingerPoints({ fingers }: TurnedSide, stretch: Stretch): FingerPoints {
  return Object.fromEntries(FINGERS.map((finger) => [finger, fingers[finger].map((point) => stretch(new Vector3(...point)).toArray())])) as unknown as FingerPoints;
}
