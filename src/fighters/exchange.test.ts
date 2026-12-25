import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { BodyPart } from '../character/body/body-part';
import { FACINGS, TOWARDS, opposite, type Facing } from '../character/facing';
import { Figure } from '../character/figure';
import { AT_REST, type Moment } from '../character/motion/animator';
import { IDLE_LOOP } from '../character/motion/idle';
import type { MoveSet } from '../character/motion/move-set';
import { RANGE } from '../character/motion/range';
import type { Rig } from '../character/rig/rig';
import { FINGERS, PHALANGES, type BodyBone, type Side } from '../character/rig/skeleton';
import { nearestApart } from '../character/standing-apart';
import { Exchange, FREEZE, type Combatant } from '../fight/exchange';
import type { Force, Zone } from '../fight/presence';
import type { Hit } from '../fight/referee';
import { nearness, type Capsule } from '../geometry/capsule';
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

/** One of the two, as he is on the stage, and his bare flesh to measure by. */
class Man extends Figure {
  constructor(readonly name: string, rig: Rig, moves: MoveSet, readonly flesh: readonly BodyPart[]) {
    super(rig, moves, flesh);
  }

  /** Where a place fixed to a bone is on the stage. `at` is in the bind pose. */
  onStage(bone: BodyBone, at: Vec3): Vec3 {
    const { x, y, z } = new Vector3(...at).applyMatrix4(this.rig.carriedBy(bone));
    // Only his place forward is read off him: where he was put is what the test knows.
    const towards = TOWARDS[this.facing];
    return [this.put + towards * (z + this.ahead), y, -towards * x];
  }

  put = 0;
  override takePlace(place: number, facing: Facing): void {
    this.put = place;
    super.takePlace(place, facing);
  }
}

const xiaoPang = new Man('Xiao Pang', createXiaoPangsRig(), XIAO_PANGS, [...XIAO_PANGS_BODY, ...XIAO_PANGS_HEAD]);
const no6tna = new Man('No6tna', createNo6tnasRig(standingBody().hands), NO6TNAS, [...NO6TNAS_BODY, ...NO6TNAS_HEAD]);
const PAIRS = [[xiaoPang, no6tna], [no6tna, xiaoPang]] as const;

const NEAREST = nearestApart(xiaoPang.guardReach, no6tna.guardReach);
const FRAME = 1 / 60;

const ZONE_OF: [RegExp, Zone][] = [[/^(head|neck)/, 'head'], [/^(chest|breast|clavicle)/, 'chest'], [/^(belly|paunch|spine|hips)/, 'belly'], [/^(thigh|shin|foot|toes)/, 'legs']];
const zoneOf = (bone: BodyBone) => ZONE_OF.find(([bones]) => bones.test(bone))?.[1];

/** Stands two men up to each other, so far apart. */
function faceOff(one: Man, other: Man, facing: Facing, apart: number): void {
  one.takePlace((-TOWARDS[facing] * apart) / 2, facing);
  other.takePlace((TOWARDS[facing] * apart) / 2, opposite(facing));
}

/** Someone held at one moment, whom nothing moves. */
const holding = (man: Man): Combatant => ({ get presence() { return man.presence; }, advance() {}, takeBack() {}, take() {} });

const ATTACKS = {
  standing: () => {},
  crouched: (man: Man) => man.steer({ walk: null, crouch: true }),
  airborne: (man: Man) => man.press('jump'),
} satisfies Record<string, (man: Man) => void>;
const WAITS: Record<keyof typeof ATTACKS, number> = { standing: 0.05, crouched: 0.3, airborne: 0.1 };

const VICTIMS = { standing: AT_REST, crouching: { ...AT_REST, legs: 'crouch', legsTime: 0.5 }, airborne: { ...AT_REST, legs: 'jump', legsTime: 0.3 } } satisfies Record<string, Moment>;

const allPlaces = (man: Man): Capsule[] => man.flesh.filter(({ bone }) => zoneOf(bone)).map(({ bone, from, to, fromRadius, toRadius }) => ({ from: man.onStage(bone, from), to: man.onStage(bone, to), fromRadius, toRadius }));

/** What he strikes with: thin points inside his real fingers, or his bare shin and points inside his shoe. */
function tips(man: Man, force: Force): Capsule[] {
  const free: Side = man.rig.guards === 'L' ? 'R' : 'L';
  const point = (at: Vector3, radius: number): Capsule => {
    const towards = TOWARDS[man.facing];
    const place: Vec3 = [man.put + towards * (at.z + man.ahead), at.y, -towards * at.x];
    return { from: place, to: [place[0], place[1] + 1e-4, place[2]], fromRadius: radius, toRadius: radius };
  };
  if (force === 'heavy' && man === no6tna) {
    const behind: Side = man.facing === 'right' ? 'R' : 'L';
    const x = behind === 'L' ? 0.185 : -0.185;
    const shin = man.flesh.filter(({ bone }) => bone === `shin${behind}`).map(({ bone, from, to, fromRadius, toRadius }) => ({ from: man.onStage(bone, from), to: man.onStage(bone, to), fromRadius, toRadius }));
    return [...shin, ...([['foot', 0.095, -0.03], ['foot', 0.07, 0.04], ['toes', 0.045, 0.11]] as const)
      .map(([bone, y, z]) => point(new Vector3(x, y, z).applyMatrix4(man.rig.carriedBy(`${bone}${behind}`)), 0.045))];
  }
  return FINGERS.flatMap((finger) => PHALANGES.map((n) => point(new Vector3().setFromMatrixPosition(man.rig.placement(`${finger}${n}${free}`)), 0.012)));
}

const gapBetween = (points: readonly Capsule[], flesh: readonly Capsule[]) => Math.min(...points.flatMap((point) => flesh.map((part) => nearness(point, part).apart)));

/** Throws one attack at a man held still. Says what landed, and how near his bare fist or shoe came, in all and as it went out. */
function strike(attacker: Man, other: Man, facing: Facing, from: keyof typeof ATTACKS, force: Force, victim: Moment, apart: number, framesPerSecond = 60) {
  faceOff(attacker, other, facing, apart);
  other.seek(victim);
  const flesh = allPlaces(other);
  const hits: Hit[] = [];
  const zonesThen: Zone[] = [];
  let [gap, gapOut, furthest] = [Infinity, Infinity, -Infinity];
  const exchange = new Exchange([attacker, holding(other)], (hit) => {
    hits.push(hit);
    gap = Math.min(gap, gapBetween(tips(attacker, force), flesh));
    zonesThen.push(...nearestZones(tips(attacker, force), other));
  });
  const frames = (seconds: number, watch = () => {}) => {
    for (let i = 0; i < Math.round(seconds * framesPerSecond); i++) {
      exchange.advance(1 / framesPerSecond);
      watch();
    }
  };
  ATTACKS[from](attacker);
  frames(WAITS[from]);
  attacker.press(force);
  frames(1, () => {
    if (attacker.doing.hands !== force) return;
    const striking = tips(attacker, force);
    const now = gapBetween(striking, flesh);
    gap = Math.min(gap, now);
    const reach = TOWARDS[facing] * striking.at(-1)!.from[0];
    // On its way back it may brush past him.
    if (reach > furthest) [furthest, gapOut] = [reach, Math.min(gapOut, now)];
  });
  attacker.steer({ walk: null, crouch: false });
  return { hits, gap, gapOut, zonesThen };
}

/** The zones that are as near to it as any, give or take a finger's breadth. */
function nearestZones(points: readonly Capsule[], man: Man): Zone[] {
  const flesh = man.flesh.flatMap(({ bone, from, to, fromRadius, toRadius }) => {
    const zone = zoneOf(bone);
    return zone ? [{ zone, gap: gapBetween(points, [{ from: man.onStage(bone, from), to: man.onStage(bone, to), fromRadius, toRadius }]) }] : [];
  });
  const least = Math.min(...flesh.map(({ gap }) => gap));
  return [...new Set(flesh.filter(({ gap }) => gap < least + 0.04).map(({ zone }) => zone))];
}

/** Air that nobody would call a hit, in metres. */
const VISIBLE_AIR = 0.03;
const DISTANCES = Array.from({ length: 9 }, (_, i) => 0.85 + i * 0.14);

describe.each(PAIRS)('$name strikes', (attacker, other) => {
  describe.each(FACINGS)('facing %s', (facing) => {
    describe.each(['standing', 'crouched', 'airborne'] as const)('%s', (from) => {
      it.each((['light', 'heavy'] as const).flatMap((force) => (['standing', 'crouching', 'airborne'] as const).map((victim) => [force, victim] as const)))('lands a %s one on a man who is %s when it touches him and only then, once, on the zone it touches', (force, victim) => {
        for (const apart of DISTANCES) {
          const { hits, gap, gapOut, zonesThen } = strike(attacker, other, facing, from, force, VICTIMS[victim], apart);
          const where = `${apart.toFixed(2)} m apart, ${gap.toFixed(3)} m of air`;
          if (gap > VISIBLE_AIR) expect(hits, where).toEqual([]);
          // Nearer than that they never stand, and a kick may start out inside him.
          if (gapOut < 0 && apart > NEAREST) expect(hits.length, where).toBe(1);
          expect(hits.length, where).toBeLessThanOrEqual(1);
          for (const hit of hits) expect(zonesThen, where).toContain(hit.zone);
          const [atHalf] = strike(attacker, other, facing, from, force, VICTIMS[victim], apart, 30).hits;
          expect(atHalf?.zone, where).toBe(hits[0]?.zone);
        }
      });
    });
  });
});

describe.each(PAIRS)('$name, up close', (attacker, other) => {
  it.each(FACINGS.flatMap((facing) => (['standing', 'crouched'] as const).map((from) => [facing, from] as const)))('lands a quick punch whenever he throws it, however the two of them sway: facing %s, %s', (facing, from) => {
    for (let waits = 0; waits < IDLE_LOOP; waits += 0.6) {
      faceOff(attacker, other, facing, NEAREST);
      const hits: Hit[] = [];
      const exchange = new Exchange([attacker, other], (hit) => hits.push(hit));
      const pass = (seconds: number) => { for (let t = 0; t < seconds; t += FRAME) exchange.advance(FRAME); };
      pass(waits);
      ATTACKS[from](attacker);
      pass(0.3);
      attacker.press('light');
      pass(0.3);
      attacker.steer({ walk: null, crouch: false });
      expect(hits, `after ${waits.toFixed(1)} s`).toMatchObject([{ by: 0, on: 1, force: 'light' }]);
    }
  });
});

describe.each(PAIRS)('$name is struck by the other', (striker, man) => {
  void striker;
  const blow = (zone: Zone, force: Force, way: Vec3): Hit => ({ by: 0, on: 1, zone, force, way, at: [0, 0, 0] });
  /** Which way his nose points on the stage. */
  const nose = (who: Man) => {
    const [from, to] = [who.onStage('head', [0, 1.7, 0]), who.onStage('head', [0, 1.7, 0.1])];
    return { towardsCamera: (to[2] - from[2]) * 10, up: (to[1] - from[1]) * 10 };
  };

  it.each(FACINGS)('turns his head the way the blow goes, facing %s', (facing) => {
    const ahead = TOWARDS[facing];
    const after = (way: Vec3) => {
      man.takePlace(0, facing);
      man.take(blow('head', 'heavy', way));
      man.advance(0.06);
      return nose(man);
    };
    const straight = after([-ahead, 0, 0]);
    expect(after([-ahead * 0.5, 0, 0.87]).towardsCamera).toBeGreaterThan(straight.towardsCamera + 0.2);
    expect(after([-ahead * 0.5, 0, -0.87]).towardsCamera).toBeLessThan(straight.towardsCamera - 0.2);
    expect(after([-ahead * 0.5, -0.87, 0]).up).toBeLessThan(straight.up - 0.3);
    man.takePlace(0, facing);
    expect(straight.up).toBeGreaterThan(nose(man).up + 0.3);
  });

  it.each([['head', 'light', 0.3], ['head', 'heavy', 0.6], ['chest', 'light', 0.3], ['belly', 'heavy', 0.65]] as const)('reels from a blow to his %s, %s, for as long as it should', (zone, force, seconds) => {
    man.takePlace(0, 'right');
    man.take(blow(zone, force, [-1, 0, 0]));
    let lasts = 0;
    for (; man.doing.legs === 'reel'; lasts += 1 / 240) man.advance(1 / 240);
    expect(Math.abs(lasts / seconds - 1)).toBeLessThan(0.15);
    expect(man.doing).toEqual({ legs: 'stand', hands: 'guard' });
  });

  it.each(['light', 'heavy'] as const)('is thrown back, and no further than there is room, by a %s one', (force) => {
    const thrown = (room: number) => {
      man.takePlace(0, 'right');
      man.keepWithin(-room, 4);
      man.take(blow('head', force, [-1, 0, 0]));
      for (let i = 0; i < 60; i++) man.advance(FRAME);
      return -man.place;
    };
    expect(thrown(4)).toBeGreaterThan(force === 'heavy' ? 0.35 : 0.08);
    expect(thrown(0.05)).toBeLessThan(0.051);
    man.keepWithin(-4, 4);
  });

  it.each([['jump', 0.2], ['light', 0.05], ['heavy', 0.2], ['trick', 0.3]] as const)('breaks off a %s', (press, after) => {
    man.takePlace(0, 'left');
    man.press(press);
    man.advance(after);
    man.take(blow('head', 'light', [1, 0, 0]));
    expect(man.doing).toEqual({ legs: 'reel', hands: 'reel' });
    expect(man.presence.strike).toBeNull();
  });
});

it('throws No6tna, who is lighter, further than Xiao Pang', () => {
  const thrown = (man: Man, zone: Zone, force: Force) => {
    man.takePlace(0, 'right');
    man.take({ by: 0, on: 1, zone, force, way: [-1, 0, 0], at: [0, 0, 0] });
    for (let i = 0; i < 60; i++) man.advance(FRAME);
    return -man.place;
  };
  for (const zone of ['head', 'belly'] as const) for (const force of ['light', 'heavy'] as const) expect(thrown(no6tna, zone, force)).toBeGreaterThan(thrown(xiaoPang, zone, force) * 1.25);
});

describe.each(FACINGS)('a kick to the other man, going %s', (facing) => {
  it('freezes both as it lands, and leaves them no nearer than they may stand', () => {
    const { onTheSpot, steps } = RANGE.heavy.standing;
    faceOff(no6tna, xiaoPang, facing, onTheSpot + steps - 0.05);
    const hits: Hit[] = [];
    const exchange = new Exchange([no6tna, xiaoPang], (hit) => hits.push(hit));
    no6tna.press('heavy');
    let moved = 0;
    const seconds = 1.6;
    for (let i = 0; i < seconds * 60; i++) moved += exchange.advance(FRAME);
    expect(hits).toMatchObject([{ by: 0, on: 1, force: 'heavy' }]);
    expect(seconds - moved).toBeCloseTo(FREEZE.heavy, 5);
    expect(Math.abs(no6tna.place - xiaoPang.place)).toBeGreaterThan(NEAREST);
    expect(xiaoPang.doing).toEqual({ legs: 'stand', hands: 'guard' });
  });
});
