import { Group, Vector3, type Object3D } from 'three';
import type { Force } from '../fight/presence';
import type { Blow } from '../match/match';
import { Drops, type Drop } from './drops';
import { Lint } from './lint';
import { Puffs, type Colour, type PuffLook } from './puffs';

/** The haze that is beaten out of cloth: hardly there, in the colour of the cloth, and gone soon. */
const HAZE: PuffLook = {
  most: 60, drag: 6, rises: -0.05, wanders: 0.02, lasts: [0.2, 0.6],
  size: { from: 0.05, grows: 0.2, perSecond: 6 }, high: 0.8, colour: [1, 1, 1], opacity: 0.32,
};
/** The finest of what flies off a wet face, too small to see one by one. */
const MIST: PuffLook = {
  most: 60, drag: 8, rises: -0.18, wanders: 0.01, lasts: [0.08, 0.24],
  size: { from: 0.03, grows: 0.16, perSecond: 14 }, high: 0.7, colour: [1.15, 1.25, 1.36], opacity: 0.15,
};
/** What a guard gives off: thicker than haze, as it stays where the fist is, and gone almost at once. */
const CHAFF: PuffLook = {
  most: 40, drag: 9, rises: -0.04, wanders: 0.01, lasts: [0.24, 0.5],
  size: { from: 0.04, grows: 0.1, perSecond: 8 }, high: 1, colour: [1, 1, 1], opacity: 0.42,
};

/** The water a blow throws off a face: drops, of a man who is dry and how many more of one who is wet through, threads that break up, puffs of mist, and how fast the fastest go, in metres a second. */
interface Splash { dry: number; wet: number; threads: number; mist: number; speed: number }
const SPLASH: Record<Force | 'last', Splash> = {
  light: { dry: 9, wet: 20, threads: 1, mist: 2, speed: 4.6 },
  medium: { dry: 15, wet: 32, threads: 1, mist: 3, speed: 5.4 },
  heavy: { dry: 28, wet: 52, threads: 2, mist: 5, speed: 6.8 },
  last: { dry: 36, wet: 64, threads: 3, mist: 7, speed: 7.6 },
};
/** What one to his body or his legs beats out of his clothes: puffs of haze, fibres, the drops it shakes off him once he is wet through, and how fast they go. */
interface Beaten { puffs: number; fibres: number; wet: number; speed: number }
const BEATEN: Record<Force | 'last', Beaten> = {
  light: { puffs: 7, fibres: 3, wet: 3, speed: 1.9 },
  medium: { puffs: 13, fibres: 6, wet: 6, speed: 2.8 },
  heavy: { puffs: 30, fibres: 13, wet: 12, speed: 4 },
  last: { puffs: 28, fibres: 18, wet: 16, speed: 4.6 },
};
/** And what a guard gives off. */
const BRUSHED: Record<Force, { puffs: number; speed: number }> = { light: { puffs: 8, speed: 1 }, medium: { puffs: 13, speed: 1.4 }, heavy: { puffs: 20, speed: 1.7 } };

/** Water leaves from where he was hit and goes on the way the blow went, in a cone: from how far round there, in metres, and how far to the side and up it goes for each metre on. */
const CONE = { from: 0.05, opens: 0.6, rises: 0.22 };
/** A blow from above drives none of it down through him: this is as steeply down as it goes. */
const STEEPEST = -0.1;
/** Half as thick as a drop is, in metres: most are fine, and a few are what he had in his mouth. */
const DROP = { least: 0.0006, more: 0.0017, big: 0.0022, bigOnes: 0.1 };
/** A thread is so many beads, thickest at its tip, where it is fastest. It holds for so many seconds. */
const THREAD = { beads: [12, 34], radius: [0.0007, 0.0018], tail: 0.45, holds: 0.11, bends: 0.07 } as const;

/** How far round where a fist lands dust comes out from behind it, in metres. */
const FIST = 0.12;
/** How much of the dust comes out on the side the match is filmed from. What goes the other way is hidden behind the men. */
const THIS_SIDE = 0.8;
/** How much nearer than where a fist lands it is first seen, in metres: arms and fists are in front of that. */
const NEARER = 0.1;
/** What comes out of cloth slides along it, and goes on with the blow by so much of that. */
const GOES_ON = 0.45;
/** So much of the way from its own colour to white is what comes out of cloth. */
const PALER = 0.22;

/** What a blow throws into the air where it lands: sweat and spit off a face, haze and fibres out of clothes, and next to nothing off a guard. */
export class Bursts {
  readonly object: Object3D;
  private readonly haze: Puffs;
  private readonly mist: Puffs;
  private readonly chaff: Puffs;
  private readonly lint: Lint;
  private readonly drops = new Drops();

  constructor(private readonly random: () => number) {
    [this.haze, this.mist, this.chaff] = [new Puffs(HAZE, random), new Puffs(MIST, random), new Puffs(CHAFF, random)];
    this.lint = new Lint(random);
    this.object = new Group().add(this.haze.object, this.mist.object, this.chaff.object, this.lint.object, this.drops.object);
  }

  clear(): void {
    for (const each of [this.haze, this.mist, this.chaff, this.lint, this.drops]) each.clear();
  }

  advance(seconds: number): void {
    for (const puffs of [this.haze, this.mist, this.chaff]) {
      puffs.advance(seconds);
      puffs.show();
    }
    this.lint.advance(seconds);
    this.drops.advance(seconds);
  }

  /** `wet` is how wet he is who has been hit, from 0 to 1, and `cloth` the colour of what he wears there. */
  land(blow: Blow, force: Force | 'last', wet: number, cloth: Colour): void {
    if (blow.zone === 'head') this.splash(blow, SPLASH[force], wet);
    else this.beat(blow, BEATEN[force], wet, cloth);
  }

  guard(blow: Blow, cloth: Colour): void {
    if (staysOnHim(blow)) return;
    const colour = paler(cloth);
    const { puffs, speed } = BRUSHED[blow.force];
    for (let i = 0; i < puffs; i++) {
      const { from, aside } = this.outFromUnder(blow);
      this.chaff.add(from, aside.addScaledVector(new Vector3(...blow.way), 0.35 - 0.8 * this.random()).multiplyScalar(speed * (0.25 + 0.75 * this.random())), { colour });
    }
  }

  /** Drops leave from where he was hit, away from the blow. */
  private splash({ at: [x, y, z], way: [on, up, near] }: Blow, { dry, wet: more, threads, mist, speed }: Splash, wet: number): void {
    const way = new Vector3(on, Math.max(up, STEEPEST), near).normalize();
    const leaves = (off: Vector3, fast: number) => ({
      at: new Vector3(x, y, z).addScaledVector(off, CONE.from),
      velocity: way.clone().addScaledVector(off, CONE.opens).add(new Vector3(0, CONE.rises, 0)).multiplyScalar(speed * fast),
    });
    for (let i = 0; i < Math.round(dry + more * wet); i++) this.drops.add({ ...leaves(this.roundThe(way), 0.15 + 0.85 * this.random() ** 1.6), ...this.aDrop() });
    for (let i = 0; i < threads; i++) this.throwThread(leaves, this.roundThe(way));
    for (let i = 0; i < mist; i++) {
      const { at, velocity } = leaves(this.roundThe(way), 0.2 + 0.6 * this.random());
      this.mist.add(at, velocity, { thick: 0.7 + 0.3 * wet });
    }
  }

  /** Its tip goes fastest and the rest is drawn out behind, a little bent. */
  private throwThread(leaves: (off: Vector3, fast: number) => Pick<Drop, 'at' | 'velocity'>, off: Vector3): void {
    const between = ([least, most]: readonly [number, number]) => least + (most - least) * this.random();
    const [beads, radius, fast, bend] = [Math.round(between(THREAD.beads)), between(THREAD.radius), 0.2 + 0.7 * this.random(), this.anyWay()];
    this.drops.addThread(Array.from({ length: beads }, (_, i) => {
      const along = (i + 0.9 * this.random()) / beads;
      const bent = off.clone().addScaledVector(bend, THREAD.bends * Math.sin(along * Math.PI * 1.3));
      return { ...leaves(bent, fast * (0.55 + 0.45 * along)), radius: radius * (THREAD.tail + (1 - THREAD.tail) * along) * (0.3 + 1.5 * this.random() ** 3), seed: this.random() };
    }), THREAD.holds);
  }

  /** What is loose in cloth is driven out sideways all round where the blow lands, slides along it, and goes on with the blow. */
  private beat(blow: Blow, { puffs, fibres, wet: drops, speed }: Beaten, wet: number, cloth: Colour): void {
    const colour = paler(cloth);
    const thrown = (fast: number) => {
      const { from, aside } = this.outFromUnder(blow);
      return { at: from, velocity: aside.addScaledVector(new Vector3(...blow.way), GOES_ON).multiplyScalar(speed * fast) };
    };
    for (let i = 0; i < (staysOnHim(blow) ? 0 : puffs); i++) {
      const { at, velocity } = thrown(0.25 + 0.75 * this.random());
      this.haze.add(at, velocity, { colour });
    }
    for (let i = 0; i < fibres; i++) {
      const { at, velocity } = thrown(0.4 + this.random());
      this.lint.add(at, velocity, colour);
    }
    for (let i = 0; i < Math.round(drops * wet); i++) this.drops.add({ ...thrown(0.3 + 0.9 * this.random()), ...this.aDrop() });
  }

  /** Somewhere round what has hit him, and the way out from there along his skin or his clothes. */
  private outFromUnder({ at, way }: Blow): { from: Vector3; aside: Vector3 } {
    const aside = this.anyWay().projectOnPlane(new Vector3(...way)).normalize();
    if (this.random() < THIS_SIDE) aside.z = Math.abs(aside.z);
    return { from: new Vector3(...at).add(new Vector3(0, 0, NEARER)).addScaledVector(aside, FIST * this.random()), aside };
  }

  private aDrop(): Pick<Drop, 'radius' | 'seed'> {
    const big = this.random() < DROP.bigOnes ? DROP.big * this.random() : 0;
    return { radius: DROP.least + DROP.more * this.random() ** 2.4 + big, seed: this.random() };
  }

  /** Off to the side of a way, by up to one metre. */
  private roundThe(way: Vector3): Vector3 {
    return this.anyWay().projectOnPlane(way);
  }

  /** Up to one metre long. */
  private anyWay(): Vector3 {
    const eitherWay = () => this.random() * 2 - 1;
    return new Vector3(eitherWay(), eitherWay(), eitherWay()).clampLength(0, 1);
  }
}

/** Over a shoulder, which stays where it hit for as long as that holds them both, a puff hangs like a stain. */
const staysOnHim = ({ special }: Blow): boolean => special === 'shoulder-charge';

/** The colour of what comes out of cloth. */
function paler([red, green, blue]: Colour): Colour {
  const whiter = (each: number) => each + (1 - each) * PALER;
  return [whiter(red), whiter(green), whiter(blue)];
}
