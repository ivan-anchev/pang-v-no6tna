import { BufferAttribute, BufferGeometry, DataTexture, DoubleSide, DynamicDrawUsage, LinearFilter, LinearMipmapLinearFilter, Mesh, RGFormat, RepeatWrapping, Vector3 } from 'three';
import { LightingModel, NodeMaterial, type LightingModelDirectInput, type Node, type NodeBuilder } from 'three/webgpu';
import { attribute, cameraViewMatrix, diffuseColor, dot, exp, float, mix, positionViewDirection, pow, smoothstep, texture, varying, vec2, vec3, vec4 } from 'three/tsl';
import { createRandom, noise3 } from '../geometry/noise';
import { clamp, smoothstep as eased } from '../geometry/sdf';
import { inFront } from '../stage/air';
import { Eddies } from './eddies';
import { BREEZE, StaysOnStage, type Stirs } from './in-the-air';
import { reflected } from '../character/materials/lighting';

/** What a breath of smoke is like. */
export interface PlumeLook {
  /** Seconds until the last of it can't be seen any more. */
  lasts: number;
  /** How much of what is behind it a sheet of it hides as it leaves his lips, in lengths of light. */
  thick: number;
  /** How much of the red, the green and the blue that falls on it comes off again. */
  colour: readonly [number, number, number];
}

/** Bands of smoke in the air at once, how many are let go each second, and points across each. */
const MOST = 160;
const PER_SECOND = 95;
const ACROSS = 36;
/** A band is rolled up like a scroll as it leaves: how often it goes round, and how far in its inner end is. */
const SCROLL = { turns: 1.45, inner: 0.35 };
/** Half the width and half the height of what lips leave open, in metres. */
const LIPS = { wide: 0.012, high: 0.0045 };
/** What a jet loses of its speed on the way, per metre, how much wider it gets for each metre it goes, and how fast warm breath rises, in metres a second. */
const JET = { slows: 1.45, spreads: 0.21, rises: 0.06 };
/** The eddies it breaks up into: how big, in metres, how fast they turn against how fast it still goes, and in air that is all but still, in metres a second. */
const TURNS = [{ size: 0.14, share: 0.11, still: 0.17 }, { size: 0.055, share: 0.4, still: 0.1 }, { size: 0.026, share: 0.27, still: 0.05 }] as const;
/** How far one breath may be from the next: which way it goes, in radians, how fast it is, and how wide it opens, as shares of what is usual. */
const DIFFERS = { aim: 0.17, speed: 0.16, opens: 0.45 };
/** How much less smoke there is in the thinnest stretch of a breath, and how many stretches go by in a second. */
const UNEVEN = { by: 0.75, perSecond: 6.5 };
/** How soon the first of them have formed, in seconds, and how fast they give way to others, per second. */
const FORMS = { from: 0.01, to: 0.1 };
const CHANGES = 1.6;
/** How soon a crease in it evens out, per second. */
const EVENS = 3.5;

/** How one breath is blown. */
interface Blow {
  /** Radians to the side, and up. */
  aside: number;
  up: number;
  speed: number;
  opens: number;
  /** How far round the roll starts, in radians. */
  rolled: number;
  /** Where in the pattern of thick and thin stretches it is. */
  stretch: number;
}

/** A band of smoke that left his lips at one moment: where each point of it is, and where it is going. */
interface Band {
  places: Vector3[];
  velocities: Vector3[];
  /** Which way each point goes as the jet opens up. */
  outwards: Vector3[];
  age: number;
  /** When it was let go, in seconds since the first. */
  at: number;
  /** How much smoke there was in it, from 0 to 1. */
  strength: number;
  /** What each point had to cover when it was let go, in square metres. */
  covers: number;
}

/**
 * Smoke that is breathed out: one thin sheet, rolled up as it leaves his lips, that the air slows down, stretches, folds and tears.
 * Where it is stretched there is less of it, and where it is seen along its folds more: that is what makes the streaks.
 */
export class Plume {
  readonly object: Mesh;
  private readonly bands: Band[] = [];
  private readonly random = createRandom(23);
  private readonly eddies = TURNS.map((_, i) => new Eddies(90 + i * 3));
  private readonly geometry = new BufferGeometry();
  private readonly places = perPoint(3);
  private readonly normals = perPoint(3);
  private readonly smoke = perPoint(4);
  private clock = 0;
  private due = 0;
  /** The breath he is letting out. */
  private blow: Blow | null = null;

  constructor(private readonly look: PlumeLook) {
    for (const [name, attribute] of [['position', this.places], ['normal', this.normals], ['aSmoke', this.smoke]] as const) this.geometry.setAttribute(name, attribute);
    this.geometry.setIndex(sheet());
    this.geometry.setDrawRange(0, 0);
    this.object = new StaysOnStage(this.geometry, createSmokeMaterial(look));
  }

  clear(): void {
    this.bands.length = 0;
    this.show();
  }

  /** Lets go of what is breathed out in so many `seconds`: `velocity` is how it leaves the lips, and `strength` how much of it there is, from 0 to 1. Both ends of where the lips were are told, or it would come in steps. */
  breathe(seconds: number, [before, now]: readonly [Vector3, Vector3], velocity: Vector3, strength: number): void {
    if (strength === 0) {
      this.endBreath();
      return;
    }
    this.due += seconds * PER_SECOND;
    for (; this.due >= 1; this.due--) {
      const ago = Math.min(1, (this.due - 1) / (seconds * PER_SECOND));
      const isFirst = !this.blow;
      this.blow ??= this.anotherBlow();
      if (this.bands.length < MOST) this.bands.push(this.bandFrom(now.clone().lerp(before, ago), velocity, isFirst ? 0 : strength, this.clock - ago * seconds, this.blow));
    }
  }

  advance(seconds: number, stirs: Stirs): void {
    this.clock += seconds;
    for (const band of this.bands) this.drift(band, seconds, stirs);
    this.evenOut(1 - Math.exp(-EVENS * seconds));
    while (this.bands[0] && this.bands[0].age > this.look.lasts) this.bands.shift();
  }

  /** Has the next picture show it as it is now. */
  show(): void {
    this.bands.forEach((band, i) => this.writeBand(band, i));
    for (const attribute of [this.places, this.normals, this.smoke]) attribute.needsUpdate = true;
    this.geometry.setDrawRange(0, Math.max(0, this.bands.length - 1) * (ACROSS - 1) * 6);
  }

  /** Nothing joins one breath to the next: both ends of each are nothing. */
  private endBreath(): void {
    [this.due, this.blow] = [0, null];
    const last = this.bands.at(-1);
    if (last) last.strength = 0;
  }

  /** Nobody blows the same way twice. */
  private anotherBlow(): Blow {
    const either = (most: number) => (this.random() * 2 - 1) * most;
    return { aside: either(DIFFERS.aim), up: either(DIFFERS.aim), speed: 1 + either(DIFFERS.speed), opens: 1 + either(DIFFERS.opens), rolled: this.random() * 2 * Math.PI, stretch: this.random() * 100 };
  }

  private bandFrom(lips: Vector3, blown: Vector3, full: number, at: number, blow: Blow): Band {
    const velocity = blown.clone().applyAxisAngle(UP, blow.aside);
    const side = new Vector3().crossVectors(UP, velocity).normalize();
    velocity.applyAxisAngle(side, -blow.up);
    const up = velocity.clone().normalize().cross(side);
    // Nor evenly.
    const stretch = blow.stretch + at * UNEVEN.perSecond;
    const speed = blow.speed * (0.92 + 0.22 * noise3(stretch, 0, 5));
    const strength = full * (1 - UNEVEN.by * clamp(0.5 - 0.9 * noise3(stretch, 7, 5), 0, 1));
    const outwards = Array.from({ length: ACROSS }, (_, i) => {
      const along = i / (ACROSS - 1);
      const [round, far] = [blow.rolled + along * SCROLL.turns * Math.PI * 2, 1 + (SCROLL.inner - 1) * along];
      return side.clone().multiplyScalar(Math.cos(round) * far).addScaledVector(up, Math.sin(round) * far);
    });
    return {
      places: outwards.map((out) => lips.clone().addScaledVector(side, out.dot(side) * LIPS.wide).addScaledVector(up, out.dot(up) * LIPS.high)),
      // It is slowest where it rubs against his lips.
      velocities: outwards.map((out) => velocity.clone().multiplyScalar(speed * (1.12 - 0.3 * out.length()))),
      outwards: outwards.map((out) => out.multiplyScalar(blow.opens)), age: 0, at, strength, covers: velocity.length() / PER_SECOND * (LIPS.wide * 2 * Math.PI * SCROLL.turns) / ACROSS,
    };
  }

  private drift(band: Band, seconds: number, stirs: Stirs): void {
    band.age += seconds;
    const formed = eased(FORMS.from, FORMS.to, band.age);
    const later = this.clock * CHANGES;
    // Whoever moves through it takes the whole band along.
    const middle = band.places[ACROSS >> 1]!;
    const pushed = PUSHED.copy(band.velocities[ACROSS >> 1]!);
    stirs(middle, pushed, seconds);
    pushed.sub(band.velocities[ACROSS >> 1]!);
    for (let i = 0; i < ACROSS; i++) {
      const [at, velocity] = [band.places[i]!, band.velocities[i]!.add(pushed)];
      const fast = velocity.distanceTo(BREEZE);
      velocity.lerp(BREEZE, 1 - 1 / (1 + JET.slows * fast * seconds + 0.5 * seconds));
      const flow = FLOW.copy(velocity).addScaledVector(band.outwards[i]!, JET.spreads * fast);
      flow.y += JET.rises * eased(0.1, 0.8, band.age);
      for (let k = 0; k < TURNS.length; k++) {
        const { size, share, still } = TURNS[k]!;
        this.eddies[k]!.stir(flow, at.x / size, at.y / size + later, at.z / size, formed * (share * fast + still));
      }
      at.addScaledVector(flow, seconds);
    }
  }

  /** Has every point go some of the way to the middle of those round it. */
  private evenOut(share: number): void {
    for (let row = 1; row < this.bands.length - 1; row++) {
      const [before, { places, strength }, after] = [this.bands[row - 1]!, this.bands[row]!, this.bands[row + 1]!];
      if (strength === 0) continue;
      for (let i = 1; i < ACROSS - 1; i++) {
        const middle = NORMAL.copy(places[i - 1]!).add(places[i + 1]!).add(before.places[i]!).add(after.places[i]!).multiplyScalar(0.25);
        places[i]!.lerp(middle, share);
      }
    }
  }

  private writeBand({ places, age, at, strength, covers }: Band, row: number): void {
    const [first, last] = [Math.max(0, row - 1), Math.min(this.bands.length - 1, row + 1)];
    const [before, after] = [this.bands[first]!, this.bands[last]!];
    for (let i = 0; i < ACROSS; i++) {
      const point = row * ACROSS + i;
      const place = places[i]!;
      const [left, right] = [Math.max(0, i - 1), Math.min(ACROSS - 1, i + 1)];
      const normal = NORMAL.copy(places[right]!).sub(places[left]!).cross(ALONG.copy(after.places[i]!).sub(before.places[i]!));
      const area = normal.length() / ((right - left) * Math.max(1, last - first));
      if (area > 0) normal.normalize();
      const leftOver = strength * Math.min(1.4, (covers / Math.max(area, 1e-9)) ** 0.85);
      this.places.setXYZ(point, place.x, place.y, place.z);
      this.normals.setXYZ(point, normal.x, normal.y, normal.z);
      this.smoke.setXYZW(point, leftOver * TAPERS[i]!, age / this.look.lasts, i / (ACROSS - 1), at);
    }
  }
}

const UP = new Vector3(0, 1, 0);
const [PUSHED, FLOW, NORMAL, ALONG] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
/** Both edges of the sheet end in nothing. */
const TAPERS = Array.from({ length: ACROSS }, (_, i) => eased(0, 0.16, i / (ACROSS - 1)) * eased(0, 0.22, 1 - i / (ACROSS - 1)));

function perPoint(numbers: number): BufferAttribute {
  return new BufferAttribute(new Float32Array(MOST * ACROSS * numbers), numbers).setUsage(DynamicDrawUsage);
}

/** Which points make up the sheet: each band is joined to the one after it. */
function sheet(): BufferAttribute {
  const index = new Uint32Array((MOST - 1) * (ACROSS - 1) * 6);
  let next = 0;
  for (let row = 0; row < MOST - 1; row++) for (let i = 0; i < ACROSS - 1; i++) {
    const a = row * ACROSS + i;
    for (const point of [a, a + 1, a + ACROSS, a + 1, a + ACROSS + 1, a + ACROSS]) index[next++] = point;
  }
  return new BufferAttribute(index, 1);
}

/** How much light goes on nearly the way it came, from -1, all of it back, to 1. Smoke is as fine as light itself, so it is brightest in front of the sun. */
const ONWARD = 0.55;
/** How much of the light of the sun comes off it at all, against a white wall that faces it. */
const SCATTERS = 0.95;
/** The light of a clear sky from all round. It is what makes thin smoke blue. */
const SKY = [0.55, 0.78, 1.15] as const;

/** Which way the outside of the roll faces, against the eye. Where the sheet is folded sharply it is shorter than one. */
const outwards = (): Node<'vec3'> => varying(cameraViewMatrix.mul(vec4(attribute('normal', 'vec3'), 0)).xyz) as Node<'vec3'>;

/** Light goes through smoke as well as off it, and the side away from the sun lies in the shade of the rest. */
class SmokeLighting extends LightingModel {
  override direct(input: LightingModelDirectInput): void {
    const onward = dot((input.lightDirection as Node<'vec3'>).negate(), positionViewDirection);
    const along = float(1 - ONWARD ** 2).div(pow(float(1 + ONWARD ** 2).sub(onward.mul(2 * ONWARD)), 1.5));
    const shaded = dot(outwards(), input.lightDirection as Node<'vec3'>).mul(0.38).add(0.78);
    reflected(input).directDiffuse.addAssign((input.lightColor as Node<'vec3'>).mul(diffuseColor.rgb).mul(mix(float(1), along, 0.4).mul(shaded).mul(SCATTERS / Math.PI)));
  }

  override indirect({ context }: NodeBuilder): void {
    const { irradiance } = context as unknown as { irradiance: Node<'vec3'> };
    reflected(context).indirectDiffuse.addAssign(irradiance.add(vec3(...SKY)).mul(diffuseColor.rgb).mul(1 / Math.PI));
  }
}

/** Seen from the side the eye goes along inside a sheet, and it looks thicker by at most this much. Its very edge is soft, and gets softer as the smoke spreads: how far round it that shows, new and at its oldest. */
const EDGE_ON = 4;
const SOFT = { new: 0.36, old: 0.9 };
/** The air mixes into it from the first moment on: how many times thinner that alone has made a sheet by the end. */
const THINS = 4.2;

function createSmokeMaterial({ thick, colour }: PlumeLook): NodeMaterial {
  const material = Object.assign(new NodeMaterial(), { transparent: true, depthWrite: false, side: DoubleSide, lights: true });
  material.setupLightingModel = () => new SmokeLighting();
  const smoke = varying(attribute('aSmoke', 'vec4'));
  const [left, age, along, at] = [smoke.x, smoke.y, smoke.z, smoke.w];
  // Threads run the way it was blown. They are pulled about, and tear where they are thinnest.
  const pull = texture(threads(), vec2(along.mul(0.9), at.mul(2.1))).rg.sub(0.5);
  const broad = texture(threads(), vec2(along.mul(1.7), at.mul(1.5)).add(pull.mul(0.3))).r;
  const fine = texture(threads(), vec2(along.mul(5), at.mul(4.3)).add(pull.mul(0.55))).g;
  const grain = broad.mul(0.62).add(fine.mul(0.38));
  const torn = age.mul(0.62);
  const holds = smoothstep(torn.sub(0.12), torn.add(0.42), grain).mul(grain.mul(1.5).add(0.2));
  const facing = outwards().dot(positionViewDirection).abs();
  const edge = smoothstep(0, mix(float(SOFT.new), float(SOFT.old), age), facing);
  const gone = float(1).sub(age).div(age.mul(THINS).add(1));
  const depth = left.mul(holds).mul(gone).mul(edge).mul(thick).div(facing.max(1 / EDGE_ON));
  material.colorNode = vec4(vec3(...colour), exp(depth.negate()).oneMinus().mul(inFront()));
  return material;
}

/** Pixels across the threads. */
const THREADS = 128;
let drawn: DataTexture | null = null;

/** Two layers of threads, broad ones and fine ones, that repeat both ways. */
function threads(): DataTexture {
  if (drawn) return drawn;
  const pixels = new Uint8Array(THREADS * THREADS * 2);
  for (let y = 0; y < THREADS; y++) for (let x = 0; x < THREADS; x++) {
    const layer = (size: number, seed: number) => repeating((u, v) => noise3(u * size, v * size, seed), x / THREADS, y / THREADS);
    const [broad, fine] = [layer(4, 3) * 0.65 + layer(9, 8) * 0.35, layer(8, 21) * 0.5 + layer(19, 34) * 0.5];
    // Folds are where it changes from one side to the other.
    pixels.set([255 * clamp(1 - Math.abs(broad) * 2.4, 0, 1), 255 * clamp(1 - Math.abs(fine) * 2.4, 0, 1)], (y * THREADS + x) * 2);
  }
  drawn = new DataTexture(pixels, THREADS, THREADS, RGFormat);
  [drawn.minFilter, drawn.magFilter] = [LinearMipmapLinearFilter, LinearFilter];
  drawn.wrapS = drawn.wrapT = RepeatWrapping;
  drawn.generateMipmaps = true;
  drawn.needsUpdate = true;
  return drawn;
}

/** A pattern whose edges have been run into each other. */
function repeating(pattern: (u: number, v: number) => number, u: number, v: number): number {
  const across = (from: number) => pattern(u, from) * (1 - u) + pattern(u - 1, from) * u;
  return across(v) * (1 - v) + across(v - 1) * v;
}
