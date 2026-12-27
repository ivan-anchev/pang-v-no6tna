import type { Vec3 } from '../../geometry/sdf';

/**
 * A pose is a set of animatable channels, all three numbers, so any two poses blend channel by channel.
 * Positions are metres in character space. Rotations are radians as [pitch, yaw, roll]: pitch bends
 * forward, yaw turns to his left, roll tips to his right.
 *
 * The right arm throws the punches, so it hangs off the chest as one chain of joint angles: whatever the
 * trunk does carries it along. The left arm guards and the feet stand, so those are targets for IK.
 */
export interface Pose {
  hips: Vec3;
  hipsTurn: Vec3;
  /** Bend spread over the lower spine, belly and chest. */
  torsoTurn: Vec3;
  neckTurn: Vec3;
  headTurn: Vec3;
  /** [raise, bring forward, unused] of each shoulder girdle, for the right one on top of following its arm. */
  shoulderL: Vec3;
  shoulderR: Vec3;
  wristL: Vec3;
  /** Where the elbow points. */
  elbowL: Vec3;
  /** Direction from wrist to knuckles, and from the palm to the back of the hand. */
  knucklesL: Vec3;
  backL: Vec3;
  /** Upper arm seen from the chest: [swing from straight out to the side towards the front, lift above level, turn of the forearm from forwards to upwards]. */
  upperArmR: Vec3;
  /** [bend of the elbow, turn of the palm upwards, unused] */
  forearmR: Vec3;
  /** Bend of the wrist: [towards the back of the hand, towards the thumb, unused]. */
  handR: Vec3;
  /** [how far the right fist hangs open, how far both arms hang loose and neither has a job of its own any more, how much of his weight he has on his free hand, or behind that shoulder], each 0 to 1. A fist that opens to about 1.4 is a flat hand. */
  openR: Vec3;
  /** Ball of each foot on the floor. */
  footL: Vec3;
  footR: Vec3;
  /** [heel lift, turn out to his left, knee drift to his left] */
  footTurnL: Vec3;
  footTurnR: Vec3;
  /** [how far his knees may straighten, from 0, always ready to go, to 1, as he stands about, unused, unused]. */
  knees: Vec3;
  /**
   * [how far the left leg, and how far the right one, has left its stance for a kick, how far all of him has been taken off his feet],
   * each 0 to 1. A leg at 1 has its foot where its ankle is, hanging from its shin instead of being level with the floor. His trunk and
   * arms go with whichever is furthest.
   */
  kick: Vec3;
  /** [how far the left hand has brought what it holds to his lips, how far on its fingers are with what they play with it, whether his lips hold it by themselves], each 0 to 1. At his lips it stays there wherever his head goes. */
  stickToLips: Vec3;
  /** [lips closed round the stick, lips pursed to blow, breath blown out], each 0 to 1, but for the breath: more than that is as much thicker. */
  mouth: Vec3;
  /** [strain of throwing his weight into something, how far his lids have come down, how broadly he grins], each 1 at most. Below 0 his brows ease up and his eyes open wider than the face he was photographed with. */
  face: Vec3;
}

/** What his free hand has got hold of, in character space. */
export interface Hold {
  /** Where on it his fist sits, and which way is straight out of it and up along it there, each one metre long. */
  at: Vec3;
  out: Vec3;
  up: Vec3;
  /** How far his hand has got there from where the pose has it, from 0 to 1. */
  share: number;
}

/** How his skeleton is posed: `arms` is the pose his arms hang from, which is another one when his feet are switched. */
export interface Posture {
  pose: Pose;
  arms: Pose;
  /** What his free hand holds on to, if anything. */
  holds?: Hold;
  /** Whether his free arm swings from his shoulder as he walks about, further back than any move of a fight takes it. */
  swings?: boolean;
}

/** Just as it is written. */
export const asWritten = (pose: Pose): Posture => ({ pose, arms: pose });

/** How far his trunk and arms go together, out of his stance and with whatever has left it, from 0 to 1. */
export const outOfStance = ({ kick: [left, right, fallen] }: Pose): number => 1 - (1 - left) * (1 - right) * (1 - fallen);

export type Channel = keyof Pose;
export type PartialPose = Partial<Pose>;

const CHANNELS = Object.keys({
  hips: 0, hipsTurn: 0, torsoTurn: 0, neckTurn: 0, headTurn: 0, shoulderL: 0, shoulderR: 0, wristL: 0, elbowL: 0, knucklesL: 0, backL: 0,
  upperArmR: 0, forearmR: 0, handR: 0, openR: 0, footL: 0, footR: 0, footTurnL: 0, footTurnR: 0, knees: 0, kick: 0, stickToLips: 0, mouth: 0, face: 0,
} satisfies Record<Channel, 0>) as Channel[];

export function mapPose(pose: Pose, map: (value: Vec3, channel: Channel) => Vec3): Pose {
  // Every step of a fight goes through here many times, and copying one is far quicker than building it from its entries.
  const mapped = { ...pose };
  for (const channel of CHANNELS) mapped[channel] = map(pose[channel], channel);
  return mapped;
}

/** Works out one pose from the matching numbers of others. */
export function combinePoses(poses: readonly [Pose, ...Pose[]], combine: (...values: number[]) => number): Pose {
  const [one, other] = poses;
  // Two is what it nearly always is, and spreading them out costs more than the sum.
  if (other && poses.length === 2) {
    return mapPose(one, (a, channel) => {
      const b = other[channel];
      return [combine(a[0], b[0]), combine(a[1], b[1]), combine(a[2], b[2])];
    });
  }
  return mapPose(one, (_, channel) => {
    const along = (axis: 0 | 1 | 2) => combine(...poses.map((pose) => pose[channel][axis]));
    return [along(0), along(1), along(2)];
  });
}

/** Some offsets added up, so much of each. */
export function mixed(parts: readonly (readonly [offset: PartialPose, share: number])[]): PartialPose {
  const sum: PartialPose = {};
  for (const [offset, share] of parts) {
    if (share === 0) continue;
    for (const channel of CHANNELS) {
      const [add, to] = [offset[channel], sum[channel]];
      if (add) sum[channel] = to ? [to[0] + share * add[0], to[1] + share * add[1], to[2] + share * add[2]] : [share * add[0], share * add[1], share * add[2]];
    }
  }
  return sum;
}

export function addPose(base: Pose, offset: PartialPose): Pose {
  return mapPose(base, (value, channel) => {
    const o = offset[channel];
    return o ? [value[0] + o[0], value[1] + o[1], value[2] + o[2]] : value;
  });
}
