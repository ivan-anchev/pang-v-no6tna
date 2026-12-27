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
  light: { dry: 1100, wet: 300, threads: 12, mist: 5, speed: 7 },
  medium: { dry: 1300, wet: 400, threads: 20, mist: 8, speed: 8 },
  heavy: { dry: 3000, wet: 700, threads: 38, mist: 12, speed: 10 },
  last: { dry: 3300, wet: 700, threads: 48, mist: 18, speed: 11.5 },
};
/** What one to his body or his legs beats out of his clothes: puffs of haze, fibres, the little sweat it shakes off him, and how fast they go. */
interface Beaten { puffs: number; fibres: number; drops: number; speed: number }
const BEATEN: Record<Force | 'last', Beaten> = {
  light: { puffs: 7, fibres: 9, drops: 50, speed: 1.9 },
  medium: { puffs: 13, fibres: 20, drops: 110, speed: 2.8 },
  heavy: { puffs: 30, fibres: 54, drops: 320, speed: 4 },
  last: { puffs: 28, fibres: 76, drops: 450, speed: 4.6 },
};
/** And what a guard gives off. */
const BRUSHED: Record<Force, { puffs: number; speed: number }> = { light: { puffs: 8, speed: 1 }, medium: { puffs: 13, speed: 1.4 }, heavy: { puffs: 20, speed: 1.7 } };

/** The water leaves a head on its far side: how far behind where the blow landed that is, and how far round it, in metres. */
const FAR_SIDE = { behind: 0.15, round: 0.1 };
/** It goes on the way the blow went, in a cone: how far to the side what comes off the rim of the head goes, for each metre on. It leaves in jets, and what is in one strays from it so much. */
const CONE = { opens: 0.55, rises: 0.16, jets: 13, strays: 0.13, loose: 0.3 };
/** A little of it is squeezed out sideways from under the fist, and how fast that goes for what flies off behind. */
const SQUEEZED = { share: 0.09, slower: 0.35 };
/** Half as thick as a drop is, in metres: most are next to nothing, and a few are what he had in his mouth. */
const DROP = { least: 0.00045, more: 0.0011, big: 0.0028, bigOnes: 0.035 };
/** A thread is so many beads, thickest at its tip, where it is fastest. It holds for so many seconds. */
const THREAD = { beads: [12, 34], radius: [0.0007, 0.0018], tail: 0.45, holds: 0.11, bends: 0.2 } as const;
/** For how long it has been on its way by the time a blow counts as landed, in seconds. */
const UNDER_WAY = 0.016;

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
    else this.beat(blow, BEATEN[force], cloth);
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

  /** A sheet of spray leaves the far side of his head and goes on the way of the blow. */
  private splash(blow: Blow, { dry, wet: more, threads, mist, speed }: Splash, wet: number): void {
    const way = new Vector3(...blow.way);
    const jets = Array.from({ length: CONE.jets }, () => this.roundThe(way));
    const inAJet = () => jets[Math.floor(this.random() * jets.length)]!.clone().addScaledVector(this.anyWay(), CONE.strays);
    /** From somewhere on the far side, on out from there. */
    const leaves = (off: Vector3, fast: number) => {
      const velocity = way.clone().addScaledVector(off, CONE.opens).add(new Vector3(0, CONE.rises, 0)).multiplyScalar(speed * fast);
      return { at: new Vector3(...blow.at).addScaledVector(way, FAR_SIDE.behind).addScaledVector(off, FAR_SIDE.round).addScaledVector(velocity, UNDER_WAY), velocity };
    };
    const drops = Math.round(dry + more * wet);
    for (let i = 0; i < drops * (1 - SQUEEZED.share); i++) {
      const off = this.random() < CONE.loose ? this.roundThe(way) : inAJet();
      this.drops.add({ ...leaves(off, 0.12 + 0.88 * this.random() ** 2.2), ...this.aDrop() });
    }
    for (let i = 0; i < drops * SQUEEZED.share; i++) {
      const { from, aside } = this.outFromUnder(blow);
      this.drops.add({ at: from, velocity: aside.multiplyScalar(speed * SQUEEZED.slower * this.random()), ...this.aDrop() });
    }
    for (let i = 0; i < threads; i++) this.throwThread(leaves, inAJet());
    for (let i = 0; i < mist; i++) {
      const { at, velocity } = leaves(inAJet(), 0.2 + 0.6 * this.random());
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
  private beat(blow: Blow, { puffs, fibres, drops, speed }: Beaten, cloth: Colour): void {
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
    for (let i = 0; i < drops; i++) this.drops.add({ ...thrown(0.3 + 1.5 * this.random()), radius: DROP.least, seed: this.random() });
  }

  /** Somewhere round what has hit him, and the way out from there along his skin or his clothes. */
  private outFromUnder({ at, way }: Blow): { from: Vector3; aside: Vector3 } {
    const aside = this.anyWay().projectOnPlane(new Vector3(...way)).normalize();
    if (this.random() < THIS_SIDE) aside.z = Math.abs(aside.z);
    return { from: new Vector3(...at).add(new Vector3(0, 0, NEARER)).addScaledVector(aside, FIST * this.random()), aside };
  }

  private aDrop(): Pick<Drop, 'radius' | 'seed'> {
    const big = this.random() < DROP.bigOnes ? DROP.big * this.random() : 0;
    return { radius: DROP.least + DROP.more * this.random() ** 3 + big, seed: this.random() };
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
