import { Group, InstancedBufferGeometry, Mesh, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Smoked } from '../../character/definition';
import { MEN, isAt, matchOf, nobody, playing, toRound, type Plays } from '../../fighters/matches';
import { no6tna, xiaoPang, type Man } from '../../fighters/men';
import { across, type Corner } from '../../fight/presence';
import { Listener, type Happening } from '../../match/happenings';
import type { Driver } from '../../match/driver';
import type { Match } from '../../match/match';
import { CHARGED, STEP } from '../../match/rules';
import { ChargeSmoke } from '.';

const STEPS = 4;
const FRAME = STEPS * STEP;
/** Long since smoked, in seconds from the start of the round. */
const SMOKED = 2.2;
/** Puts his bones where whoever draws him has them on the stage. */
function placed(man: Man): () => void {
  const [object, body] = [new Group(), new Group().add(man.rig.root)];
  object.add(body);
  object.scale.setScalar(man.rig.stature);
  return () => {
    const { along, near, heading } = man.ground;
    object.position.set(along, 0, near);
    object.rotation.y = heading;
    body.position.z = man.ahead;
  };
}

/** What is drawn round him: his wisps, and how many embers fly. */
function drawn({ object }: ChargeSmoke): { wisps: Vector3[]; embers: number } {
  const wisps: Vector3[] = [];
  let embers = 0;
  object.traverse((part) => {
    if (!(part instanceof Mesh) || !(part.geometry instanceof InstancedBufferGeometry)) return;
    const { instanceCount } = part.geometry;
    if (part.name === 'embers') embers += instanceCount;
    if (part.geometry.hasAttribute('aWisp')) for (let i = 0; i < instanceCount; i++) wisps.push(new Vector3().fromBufferAttribute(part.geometry.getAttribute('aWisp'), i));
  });
  return { wisps, embers };
}

/** Where what he smokes is all the while: out at the side of him, where nothing else of his is. */
const ASHTRAY = new Vector3(0, 1.4, 0.9);
/** One of them smokes as the round starts, and goes on from there. It is watched picture by picture. */
function smoking(corner: Corner, { then = () => undefined, against = nobody, apart = 1.2, burns = false, care = 1 }: { then?: (time: number) => Plays | undefined; against?: Driver; apart?: number; burns?: boolean; care?: number } = {}) {
  const him = [xiaoPang, no6tna][corner]!;
  const match = matchOf(corner, playing((time) => (isAt(time, 0.1) ? { presses: ['trick'] } : then(time))), against);
  toRound(match, corner, { apart });
  const glows: number[] = [];
  const smoked: Smoked = { at: ASHTRAY, glowsAt: ASHTRAY, burns, stoke: (glow) => void glows.push(glow) };
  const smoke = new ChargeSmoke(corner, { figure: him, smoked });
  smoke.care = care;
  const place = placed(him);
  const listener = new Listener();
  listener.hear(match);
  const goOn = (until: (match: Match, news: readonly Happening[]) => boolean) => {
    for (let picture = 0; picture < 12 / FRAME; picture++) {
      for (let i = 0; i < STEPS; i++) match.step();
      place();
      const news = listener.hear(match);
      smoke.follow(match.charged[corner], news, FRAME);
      if (until(match, news)) return drawn(smoke);
    }
    throw new Error('It never came to that');
  };
  const at = (bone: 'handL' | 'handR' | 'forearmL' | 'forearmR' | 'head') => him.rig.bones[bone].getWorldPosition(new Vector3());
  return { goOn, at, him, match, glows, until: (time: number) => goOn(({ phase }) => phase.time >= time) };
}

const heavy = (time: number): Plays | undefined => (isAt(time, SMOKED) ? { presses: ['heavy'] } : undefined);
const shareOf = <T>(all: readonly T[], isSo: (each: T) => boolean) => all.filter(isSo).length / all.length;
const spent = (_: Match, news: readonly Happening[]) => news.some(({ what }) => what === 'charge-spent');

describe.each(Object.entries(MEN))('the smoke round %s', (_, corner) => {
  it('comes with his breath and not before', () => {
    const { goOn, until } = smoking(corner, { apart: 3 });
    expect(goOn((_match, news) => news.some(({ what }) => what === 'drew')).wisps).toHaveLength(0);
    expect(until(SMOKED).wisps.length).toBeGreaterThan(60);
  });

  it('leaves his lips as one breath as big as a head, and stays off the other man', () => {
    const { goOn, him, match, until } = smoking(corner);
    goOn((_match, news) => news.some(({ what }) => what === 'charged'));
    const { wisps } = until(match.phase.time + 0.35);
    const lips = new Vector3(...him.whereIs('lips'));
    const ahead = wisps.filter((wisp) => (wisp.x - lips.x) * him.towards > 0.03 && Math.abs(wisp.y - lips.y) < 0.2);
    expect(ahead.length).toBeGreaterThan(90);
    const others = match.men[across(corner)].whereIs('lips')[0];
    expect(shareOf(ahead, ({ x }) => (others - x) * him.towards < 0.2)).toBeLessThan(0.02);
  });

  it('streams up from both his fists and from what he smokes while he waits, a forearm high, and nothing of it hangs on him', () => {
    const { until, at } = smoking(corner, { apart: 3 });
    const { wisps } = until(SMOKED + 1);
    const over = [at('handL'), at('handR'), ASHTRAY].map((from) => wisps.filter((wisp) => wisp.y > from.y - 0.1 && Math.hypot(wisp.x - from.x, wisp.z - from.z) < 0.3).map((wisp) => wisp.y - from.y));
    for (const heights of over) {
      expect(heights.length).toBeGreaterThan(40);
      expect(heights.filter((height) => height > 0.25).length).toBeGreaterThan(5);
    }
    const lowest = Math.min(at('handL').y, at('handR').y, ASHTRAY.y);
    expect(wisps.filter((wisp) => wisp.y < lowest - 0.1)).toEqual([]);
  });

  it('stays behind him as he walks', () => {
    const { until, at, him } = smoking(corner, { apart: 3, then: (time) => (time > SMOKED ? { walk: 'towards' } : undefined) });
    const { wisps } = until(SMOKED + 0.6);
    const fists = [at('handL'), at('handR')];
    const hindmost = Math.min(...fists.map(({ x }) => x * him.towards));
    const trailing = wisps.filter((wisp) => wisp.z < 0.6 && wisp.x * him.towards < hindmost - 0.15);
    expect(trailing.length).toBeGreaterThan(20);
    expect(wisps.filter((wisp) => wisp.y < 0.6)).toEqual([]);
  });

  it('trails behind a blow', () => {
    const { until, goOn, at, him } = smoking(corner, { then: heavy, apart: 3 });
    const standing = until(SMOKED).wisps.length;
    const { wisps } = goOn((match) => match.men[corner].thrown?.coming === false);
    expect(wisps.length).toBeGreaterThan(standing);
    // Whatever he strikes with is now as far out as it goes.
    const tip = Math.max(...him.presence.strike!.shapes.map(({ to }) => to[0] * him.towards), at('handL').x * him.towards, at('handR').x * him.towards);
    expect(shareOf(wisps, ({ x }) => x * him.towards < tip + 0.2)).toBeGreaterThan(0.8);
  });

  it('is still in the air behind a blow for as long as the eye follows it', () => {
    const { goOn, him, match, until } = smoking(corner, { then: heavy });
    goOn(spent);
    const { at } = match.happenings.find(({ what }) => what === 'charge-spent') as Extract<Happening, { what: 'charge-spent' }>;
    const behind = until(match.phase.time + 0.4).wisps.filter((wisp) => wisp.z < 0.6 && (at[0] - wisp.x) * him.towards > 0.1);
    expect(behind.length).toBeGreaterThan(50);
  });

  it('goes on past the other man the way of a blow that lands, and is gone soon after', () => {
    const { goOn, him, match, until } = smoking(corner, { then: heavy });
    goOn(spent);
    const { at } = match.happenings.find(({ what }) => what === 'charge-spent') as Extract<Happening, { what: 'charge-spent' }>;
    const landed = match.phase.time;
    const { wisps } = until(landed + 0.12);
    const past = wisps.filter((wisp) => (wisp.x - at[0]) * him.towards > 0.2).length;
    expect(past).toBeGreaterThan(50);
    expect(until(landed + 1.6).wisps).toHaveLength(0);
  });

  it('breaks on a guard instead of going on past it', () => {
    const struck = (against: Driver) => {
      const { goOn, match, until } = smoking(corner, { then: heavy, against });
      goOn(spent);
      const spentOn = match.happenings.find(({ what }) => what === 'charge-spent') as Extract<Happening, { what: 'charge-spent' }>;
      const { wisps } = until(match.phase.time + 0.12);
      const [at, way] = [new Vector3(...spentOn.at), new Vector3(...spentOn.way)];
      return { guarded: spentOn.guarded, past: wisps.filter((wisp) => wisp.sub(at).dot(way) > 0.45).length };
    };
    const [through, guarded] = [struck(nobody), struck(playing((time) => (time > SMOKED ? { walk: 'away' } : undefined)))];
    expect([through.guarded, guarded.guarded]).toEqual([false, true]);
    expect(guarded.past).toBeLessThan(through.past * 0.6);
  });

  it('is gone once he has waited too long', () => {
    const { until } = smoking(corner, { apart: 3 });
    expect(until(CHARGED.lasts).wisps.length).toBeGreaterThan(30);
    expect(until(SMOKED + CHARGED.lasts + 1).wisps).toHaveLength(0);
  });

  it('has fewer wisps in it where there is less time to draw them', () => {
    const [all, few] = [1, 0].map((care) => smoking(corner, { apart: 3, care }).until(SMOKED).wisps.length) as [number, number];
    expect(few / all).toBeGreaterThan(0.25);
    expect(few / all).toBeLessThan(0.55);
  });

  it('has a blow throw sparks where it lands and not before, and more of them if what he smokes burns', () => {
    const embersOf = (burns: boolean) => {
      const { goOn, until, match } = smoking(corner, { then: heavy, burns });
      const before = until(SMOKED).embers;
      goOn(spent);
      return [before, until(match.phase.time + FRAME).embers];
    };
    const [unlit, lit] = [embersOf(false), embersOf(true)];
    expect([unlit[0], lit[0]]).toEqual([0, 0]);
    expect(unlit[1]).toBeGreaterThan(5);
    expect(lit[1]).toBeGreaterThan(unlit[1]!);
  });

  it('has what he smokes glow again and again until he has spent it', () => {
    const { until, goOn, glows, match } = smoking(corner, { then: (time) => heavy(time - 1), burns: true });
    until(SMOKED);
    const before = glows.length;
    until(SMOKED + 1);
    const waiting = glows.slice(before);
    expect(Math.max(...waiting)).toBeGreaterThan(0.8);
    expect(Math.min(...waiting)).toBeLessThan(0.4);
    expect(Math.min(...waiting)).toBeGreaterThan(0);
    goOn(spent);
    until(match.phase.time + FRAME);
    expect(glows.at(-1)).toBe(0);
  });
});

it('Xiao Pang lets it out as a slow cloud, and No6tna blows it out as a narrow jet', () => {
  const [cloud, jet] = ([MEN['Xiao Pang'], MEN.No6tna] as const).map((corner) => {
    const { goOn, him, match, until } = smoking(corner, { apart: 3 });
    goOn((_match, news) => news.some(({ what }) => what === 'charged'));
    const { wisps } = until(match.phase.time + 0.25);
    const [x, y] = him.whereIs('lips');
    const breath = wisps.filter(({ z }) => ASHTRAY.z - z > 0.3).map((wisp) => ({ ahead: (wisp.x - x) * him.towards, up: wisp.y - y })).filter(({ ahead, up }) => ahead > 0.05 && Math.abs(up) < 0.2);
    return { reaches: Math.max(...breath.map(({ ahead }) => ahead)), wide: Math.max(...breath.map(({ up }) => up)) - Math.min(...breath.map(({ up }) => up)) };
  }) as [{ reaches: number; wide: number }, { reaches: number; wide: number }];
  expect(jet.reaches).toBeGreaterThan(cloud.reaches * 1.2);
  expect(jet.wide / jet.reaches).toBeLessThan(cloud.wide / cloud.reaches * 0.8);
});
