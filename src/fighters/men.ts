import { Quaternion, Vector3 } from 'three';
import type { BodyPart } from '../character/body/body-part';
import { TOWARDS, opposite, type Facing } from '../character/facing';
import { Figure } from '../character/figure';
import type { MoveSet } from '../character/motion/move-set';
import type { Rig } from '../character/rig/rig';
import type { BodyBone } from '../character/rig/skeleton';
import { keepApart, nearestApart } from '../character/standing-apart';
import { Exchange, REELS_FROM_IT, type Verdict } from '../fight/exchange';
import type { Zone } from '../fight/presence';
import type { Hit } from '../fight/referee';
import type { Capsule } from '../geometry/capsule';
import type { Vec3 } from '../geometry/sdf';
import { BODY as NO6TNAS_BODY } from './no6tna/body/build';
import { standingBody } from './no6tna/body/standing';
import { SKULL_AND_NOSE as NO6TNAS_HEAD } from './no6tna/head-seat';
import { MOVES as NO6TNAS } from './no6tna/motion';
import { createCharacterRig as createNo6tnasRig } from './no6tna/rig';
import { BODY as XIAO_PANGS_BODY } from './xiao-pang/body/build';
import { SKULL_AND_NOSE as XIAO_PANGS_HEAD } from './xiao-pang/head-seat';
import { MOVES as XIAO_PANGS } from './xiao-pang/motion';
import { createCharacterRig as createXiaoPangsRig } from './xiao-pang/rig';

/** The two of them on the stage, to trade blows, for tests. */

/** One of the two, as he is on the stage, and his bare flesh to measure by. */
export class Man extends Figure {
  constructor(readonly name: string, rig: Rig, moves: MoveSet, readonly flesh: readonly BodyPart[]) {
    super(rig, moves, flesh);
  }

  /** Where a place fixed to a bone is on the stage. `at` is in the bind pose. */
  onStage(bone: BodyBone, at: Vec3): Vec3 {
    return this.fromHisSpace(new Vector3(...at).applyMatrix4(this.rig.carriedBy(bone)));
  }

  /** Only his place forward is read off him: where he was put, and how much bigger he is than his poses, is what the test knows. */
  fromHisSpace({ x, y, z }: Vector3): Vec3 {
    const [towards, { stature }] = [TOWARDS[this.facing], this.rig];
    return [this.put + towards * stature * (z + this.ahead), stature * y, -towards * stature * x];
  }

  /** How a bone is turned against another, next to how both are in the bind pose. */
  bentAt(bone: BodyBone, against: BodyBone): Quaternion {
    const [one, other] = [bone, against].map((of) => new Quaternion().setFromRotationMatrix(this.rig.carriedBy(of))) as [Quaternion, Quaternion];
    return other.invert().multiply(one);
  }

  put = 0;
  override takePlace(place: number, facing: Facing): void {
    this.put = place;
    super.takePlace(place, facing);
  }
}

/** Two of them who share nothing with any others, as every page has its own. */
export const bothMen = (): [Man, Man] => [
  new Man('Xiao Pang', createXiaoPangsRig(), XIAO_PANGS, [...XIAO_PANGS_BODY, ...XIAO_PANGS_HEAD]),
  new Man('No6tna', createNo6tnasRig(standingBody().hands), NO6TNAS, [...NO6TNAS_BODY, ...NO6TNAS_HEAD]),
];
export const [xiaoPang, no6tna] = bothMen();
/** How near they get to each other, in metres. */
export const NEAREST = nearestApart(xiaoPang, no6tna);

const ZONE_OF: [RegExp, Zone][] = [[/^(head|neck)/, 'head'], [/^(chest|breast|clavicle|upperArm)/, 'chest'], [/^(belly|paunch|spine|hips)/, 'belly'], [/^(thigh|shin|foot|toes)/, 'legs']];
/** What a blow there should count as; none on his forearms and hands. */
export const zoneOf = (bone: BodyBone) => ZONE_OF.find(([bones]) => bones.test(bone))?.[1];

/** Stands two men up to each other, so far apart. */
export function faceOff(one: Man, other: Man, facing: Facing, apart: number): void {
  one.takePlace((-TOWARDS[facing] * apart) / 2, facing);
  other.takePlace((TOWARDS[facing] * apart) / 2, opposite(facing));
}

/** Notes each hit down, and has him reel from it. `look` sees both as it lands. */
export const noting = (hits: Hit[], look: (hit: Hit) => void = () => {}) => (hit: Hit): Verdict => {
  hits.push(hit);
  look(hit);
  return REELS_FROM_IT;
};

/** Long enough to have seen every way a man sways, in seconds. */
export const A_WHILE = 6;

/** What passes between two looks at them, in seconds. */
export const FRAME = 1 / 60;

/** The two of them so far apart, as they are on the stage. `pass` lets time go by, watched frame by frame. */
export function standUp(one: Man, other: Man, facing: Facing, apart: number, look?: (hit: Hit) => void) {
  faceOff(one, other, facing, apart);
  for (const man of [one, other]) man.steer({ walk: null, crouch: false });
  const hits: Hit[] = [];
  const exchange = new Exchange([one, other], noting(hits, look));
  const pass = (seconds: number, watch: () => void = () => {}) => {
    for (let i = 0; i < Math.round(seconds / FRAME); i++) {
      keepApart([one, other], { least: NEAREST, most: 3.4, floor: 4 });
      exchange.advance(FRAME);
      watch();
    }
  };
  return { hits, pass };
}

/** Some of his bare flesh, without clothes, where it is on the stage: all that can be hit, unless told which. */
export const bareFlesh = (man: Man, bones: (bone: BodyBone) => unknown = zoneOf): Capsule[] => man.flesh.filter(({ bone }) => bones(bone))
  .map(({ bone, from, to, fromRadius, toRadius }) => ({ from: man.onStage(bone, from), to: man.onStage(bone, to), fromRadius, toRadius }));
