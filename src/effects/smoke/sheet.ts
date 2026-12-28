import { BufferAttribute, DataTexture, DynamicDrawUsage, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, RGFormat, RepeatWrapping, Vector3 } from 'three';
import type { Node, NodeMaterial } from 'three/webgpu';
import { attribute, cameraViewMatrix, float, mix, positionView, positionViewDirection, smoothstep, texture, varying, vec2, vec4 } from 'three/tsl';
import { noise3 } from '../../geometry/noise';
import { clamp, smoothstep as eased } from '../../geometry/sdf';
import { flowingRound } from '../../stage/air';
import { StaysOnStage, type Stirs } from '../in-the-air';
import { PER_SECOND, type Carried, type Jet, type Mouthful } from './jet';
import { createSmokeMaterial, fromNear, type SmokeLook } from './smoke-material';

/** Bands of smoke in the air at once, and points across each. */
const MOST = 160;
const ACROSS = 36;
/** A band is rolled up like a scroll as it leaves: how often it goes round, and how far in its inner end is. */
const SCROLL = { turns: 1.45, inner: 0.35 };
/** Half the width and half the height of what lips leave open, in metres. */
const LIPS = { wide: 0.012, high: 0.0045 };
/** How soon a crease in it evens out, per second. */
const EVENS = 3.5;

/** A band of smoke that left his lips at one moment. */
interface Band extends Carried {
  /** When it was let go, in seconds since the first. */
  at: number;
  /** How much smoke there was in it, from 0 to 1. */
  strength: number;
  /** What each point had to cover when it was let go, in square metres. */
  covers: number;
}

/**
 * Smoke that is breathed out, from far off: one thin sheet, rolled up as it leaves his lips, that the air slows down, stretches, folds and tears.
 * Where it is stretched there is less of it, and where it is seen along its folds more: that is what makes the streaks.
 */
export class Sheet {
  private readonly bands: Band[] = [];
  private readonly geometry = new InstancedBufferGeometry();
  private readonly places = perPoint(3);
  private readonly normals = perPoint(3);
  private readonly smoke = perPoint(4);
  readonly object: StaysOnStage;

  constructor(private readonly look: SmokeLook) {
    for (const [name, attribute] of [['position', this.places], ['normal', this.normals], ['aSmoke', this.smoke]] as const) this.geometry.setAttribute(name, attribute);
    this.geometry.setIndex(joined());
    this.geometry.instanceCount = 0;
    this.object = new StaysOnStage(this.geometry, createSheetMaterial(look));
  }

  clear(): void {
    this.bands.length = 0;
  }

  add(mouthful: Mouthful): void {
    if (this.bands.length < MOST) this.bands.push(bandOf(mouthful));
  }

  /** Nothing joins one breath to the next: both ends of each are nothing. */
  endBreath(): void {
    const last = this.bands.at(-1);
    if (last) last.strength = 0;
  }

  advance(seconds: number, jet: Jet, stirs: Stirs): void {
    for (const band of this.bands) jet.carry(band, seconds, stirs);
    this.evenOut(1 - Math.exp(-EVENS * seconds));
    while (this.bands[0] && this.bands[0].age > this.look.lasts) this.bands.shift();
  }

  /** Has the next picture show it as it is now. */
  show(): void {
    this.bands.forEach((band, i) => this.writeBand(band, i));
    for (const attribute of [this.places, this.normals, this.smoke]) attribute.needsUpdate = true;
    this.geometry.setDrawRange(0, Math.max(0, this.bands.length - 1) * (ACROSS - 1) * 6);
    // A graphics card complains of being asked to draw nothing.
    this.geometry.instanceCount = this.bands.length > 1 ? 1 : 0;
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

const [NORMAL, ALONG] = [new Vector3(), new Vector3()];
/** Both edges of the sheet end in nothing. */
const TAPERS = Array.from({ length: ACROSS }, (_, i) => eased(0, 0.16, i / (ACROSS - 1)) * eased(0, 0.22, 1 - i / (ACROSS - 1)));

function bandOf({ lips, velocity, speed, side, up, opens, rolled, at, strength }: Mouthful): Band {
  const outwards = Array.from({ length: ACROSS }, (_, i) => {
    const along = i / (ACROSS - 1);
    const [round, far] = [rolled + along * SCROLL.turns * Math.PI * 2, 1 + (SCROLL.inner - 1) * along];
    return side.clone().multiplyScalar(Math.cos(round) * far).addScaledVector(up, Math.sin(round) * far);
  });
  return {
    places: outwards.map((out) => lips.clone().addScaledVector(side, out.dot(side) * LIPS.wide).addScaledVector(up, out.dot(up) * LIPS.high)),
    // It is slowest where it rubs against his lips.
    velocities: outwards.map((out) => velocity.clone().multiplyScalar(speed * (1.12 - 0.3 * out.length()))),
    outwards: outwards.map((out) => out.multiplyScalar(opens)), age: 0, gone: 0, at, strength, covers: velocity.length() / PER_SECOND * (LIPS.wide * 2 * Math.PI * SCROLL.turns) / ACROSS,
  };
}

function perPoint(numbers: number): BufferAttribute {
  return new BufferAttribute(new Float32Array(MOST * ACROSS * numbers), numbers).setUsage(DynamicDrawUsage);
}

/** Which points make up the sheet: each band is joined to the one after it. */
function joined(): BufferAttribute {
  const index = new Uint32Array((MOST - 1) * (ACROSS - 1) * 6);
  let next = 0;
  for (let row = 0; row < MOST - 1; row++) for (let i = 0; i < ACROSS - 1; i++) {
    const a = row * ACROSS + i;
    for (const point of [a, a + 1, a + ACROSS, a + 1, a + ACROSS + 1, a + ACROSS]) index[next++] = point;
  }
  return new BufferAttribute(index, 1);
}

/** Which way the outside of the roll faces, against the eye. Where the sheet is folded sharply it is shorter than one. */
const outwards = (): Node<'vec3'> => varying(cameraViewMatrix.mul(vec4(attribute('normal', 'vec3'), 0)).xyz) as Node<'vec3'>;

/** Seen from the side the eye goes along inside a sheet, and it looks thicker by at most this much. Its very edge is soft, and gets softer as the smoke spreads: how far round it that shows, new and at its oldest. */
const EDGE_ON = 4;
const SOFT = { new: 0.36, old: 0.9 };
/** The air mixes into it from the first moment on: how many times thinner that alone has made a sheet by the end. */
const THINS = 4.2;

/** From near it could be seen that it is a sheet, so there is none of it there. */
function createSheetMaterial({ thick, colour }: SmokeLook): NodeMaterial {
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
  const shows = fromNear(positionView.z.negate()).oneMinus();
  return createSmokeMaterial(colour, { depth: left.mul(holds).mul(gone).mul(edge).mul(thick).mul(shows).div(facing.max(1 / EDGE_ON)), outwards: outwards(), shades: 0.38, shows: flowingRound() });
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
