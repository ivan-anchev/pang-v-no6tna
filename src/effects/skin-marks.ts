import { Matrix4, Vector3, Vector4, type Mesh, type Object3D } from 'three';
import { Fn, If, clamp, float, fwidth, length, mix, normalLocal, positionGeometry, positionPrevious, smoothstep, uniform, uniformArray, vec3, vec4 } from 'three/tsl';
import type { MeshPhysicalNodeMaterial, Node, NodeBuilder } from 'three/webgpu';
import type { Fighter } from '../character';
import { SKIN } from '../character/materials/skin';
import { valueNoise } from '../character/materials/surface';
import { needsPrevious } from '../character/materials/moved-from';
import type { BodyBone } from '../character/rig/skeleton';
import type { Zone } from '../fight/presence';
import { createRandom } from '../geometry/noise';
import type { Vec3 } from '../geometry/sdf';

/** As many places as can show at once on one man. After that the faintest gives way. */
const MOST = 8;
/** How far from the middle of a blow the skin shows it, and how near another has to land to be the same place, in metres. */
const SPREADS = 0.034;
const SAME = 0.034;
/** No two blows land on quite the same spot: how far off it is, at most, in metres. */
const STRAYS = 0.012;
/** A blow further from any bare skin than this has landed on cloth, in metres. */
const BARE = 0.07;
/** One vertex in so many is enough to find that skin by: they are a millimetre or two apart. */
const LOOKS_AT = 9;
/** How much more one blow does to a place that has taken `MOST_HIT` at the worst: one is hardly seen, and a match of them is. How soon blood gets there, per second, and how far it can swell, in metres. */
const REDDENS = { light: 0.09, medium: 0.14, heavy: 0.2 };
const MOST_HIT = 1;
const FLUSHES = 1.1;
const SWELLS = 0.0028;

/** Where a face shows what it has taken, in head space, on the side of his left hand: where bone lies close under the skin. Flesh that gives, as at his nose and lips, spreads a blow and hardly shows it. */
const ON_BONE: readonly Vec3[] = [[3.9, 3.2, 7.4], [5.4, -2.6, 5.8], [6.7, 1.2, 3], [5.6, -6.8, 3.8]];

/** What each leaves of the red, the green and the blue of skin: blood near its surface, blood that has settled under it, the small vessels that broke, and where it was scraped. */
const [FLUSHED, SETTLED, BROKEN, SCRAPED] = [vec3(0.95, 0.56, 0.55), vec3(0.72, 0.57, 0.66), vec3(0.74, 0.34, 0.36), vec3(0.86, 0.5, 0.47)];
/** How rough skin is when it is wet all over. */
const WET = 0.3;

/** The bones that carry what is hit, where that can be bare. */
const CARRIERS: Record<Zone, readonly BodyBone[]> = { head: ['head'], chest: [], belly: [], legs: ['thighL', 'thighR', 'shinL', 'shinR'] };

/** One man's bare skin: it reddens and swells a little where he has been hit, and shines with sweat. */
export class SkinMarks {
  /** Where each is on him before any pose moved him, and how red it is by now. */
  private readonly shown = Array.from({ length: MOST }, () => new Vector4());
  private readonly due = new Float32Array(MOST);
  private readonly wetness = uniform(0);
  private readonly skins: readonly Mesh[];
  private readonly random = createRandom(7);

  constructor(private readonly fighter: Pick<Fighter, 'object' | 'figure' | 'headSpace'>) {
    this.skins = skinsOf(fighter.object);
    const places = uniformArray<'vec4'>(this.shown, 'vec4');
    for (const material of new Set(this.skins.map((skin) => skin.material as MeshPhysicalNodeMaterial))) this.weather(material, places);
  }

  clear(): void {
    for (const place of this.shown) place.set(0, 0, 0, 0);
    this.due.fill(0);
  }

  /** `at` is where on the stage it landed. */
  strike(at: Vec3, zone: Zone, force: keyof typeof REDDENS): void {
    const place = this.whereItShows(at, zone);
    if (!place) return;
    const known = this.shown.findIndex((each, i) => this.due[i]! > 0 && Math.hypot(each.x - place.x, each.y - place.y, each.z - place.z) < SAME);
    const slot = known >= 0 ? known : this.due.indexOf(Math.min(...this.due));
    if (known < 0) {
      this.shown[slot]!.set(place.x, place.y, place.z, 0);
      this.due[slot] = 0;
    }
    this.due[slot] = Math.min(MOST_HIT, this.due[slot]! + REDDENS[force]);
  }

  advance(seconds: number, wet: number): void {
    this.wetness.value = wet;
    this.shown.forEach((place, i) => (place.w += (this.due[i]! - place.w) * (1 - Math.exp(-FLUSHES * seconds))));
  }

  private stray(): number {
    return STRAYS * (this.random() * 2 - 1);
  }

  /** Where on his bare skin, as it was modelled, a blow that landed there on the stage shows, if any of it is near. */
  private whereItShows(at: Vec3, zone: Zone): Vector3 | null {
    const { object, figure } = this.fighter;
    object.updateMatrixWorld();
    const inHim = object.matrixWorld.clone().multiply(new Matrix4().makeTranslation(0, 0, figure.ahead));
    const nearest = CARRIERS[zone].map((bone) => this.nearestTo(new Vector3(...at).applyMatrix4(inHim.clone().multiply(figure.rig.carriedBy(bone)).invert())));
    const best = nearest.reduce((one, other) => (other.away < one.away ? other : one), NOWHERE);
    if (best.away > BARE) return null;
    const struck = zone === 'head' ? this.onBone(best.place) : best.place;
    return this.nearestTo(struck.add(new Vector3(this.stray(), this.stray(), this.stray()))).place;
  }

  /** The place on his face nearest to `at` where bone lies under the skin. */
  private onBone(at: Vector3): Vector3 {
    const places = ON_BONE.flatMap(([x, y, z]) => [x, -x].map((side) => new Vector3(...this.fighter.headSpace.toCharacter([side, y, z]))));
    return places.reduce((one, other) => (other.distanceTo(at) < one.distanceTo(at) ? other : one));
  }

  private nearestTo(at: Vector3): { place: Vector3; away: number } {
    let [away, place] = [Infinity, new Vector3()];
    for (const { geometry } of this.skins) {
      const { array, count, itemSize } = geometry.getAttribute('position');
      for (let i = 0; i < count; i += LOOKS_AT) {
        const [x, y, z] = [array[i * itemSize]!, array[i * itemSize + 1]!, array[i * itemSize + 2]!];
        const far = (x - at.x) ** 2 + (y - at.y) ** 2 + (z - at.z) ** 2;
        if (far < away) [away, place] = [far, place.set(x, y, z)];
      }
    }
    return { place, away: Math.sqrt(away) };
  }

  /** Has a skin show what it has been through, on top of what it is like by itself. */
  private weather(material: MeshPhysicalNodeMaterial, places: Places): void {
    const [plain, rough, moved] = [material.colorNode as Node<'vec4'>, material.roughnessNode as Node<'float'>, material.positionNode as Node<'vec3'> | null];
    material.colorNode = vec4(plain.rgb.mul(this.marked(places)), plain.a);
    // Sweat runs together into a film, and stands in beads where it doesn't.
    const film = smoothstep(0.62, 0.2, valueNoise(positionGeometry.mul(60)).add(valueNoise(positionGeometry.mul(420)).mul(0.35)).sub(this.wetness.mul(0.75)));
    material.roughnessNode = mix(rough, float(WET), film.mul(clamp(this.wetness.mul(1.3), 0, 0.85)));
    if (moved) material.positionNode = this.swollen(moved, places);
  }

  /** What is left of the colour of his skin. A blow never colours it evenly: blood comes up in blotches, more and larger ones the more it has taken, then it settles, and small vessels break. */
  private marked(places: Places): Node<'vec3'> {
    return Fn(() => {
      const at = positionGeometry;
      // Metres of skin in one pixel: what is finer than that would only flicker.
      const pixel = length(fwidth(at)).toVar();
      const seen = (size: number) => smoothstep(size * 1.2, size * 0.4, pixel);
      const pulled = at.add(vec3(valueNoise(at.mul(62)), valueNoise(at.mul(62).add(17)), valueNoise(at.mul(62).add(41))).sub(0.5).mul(0.034)).toVar();
      const taken = this.sum(places, (from) => smoothstep(SPREADS, 0, length(pulled.sub(from)))).toVar();
      const left = vec3(1).toVar();
      If(taken.greaterThan(0.004), () => {
        const mottled = valueNoise(at.mul(52).add(9)).mul(0.42).add(valueNoise(at.mul(150)).mul(0.36)).add(valueNoise(at.mul(430).add(3)).mul(0.22)).toVar();
        const uneven = valueNoise(at.mul(260).add(71)).mul(0.6).add(valueNoise(at.mul(98).add(29)).mul(0.4)).mul(0.9).add(0.3);
        const blotches = smoothstep(taken.mul(-0.34).add(0.52), taken.mul(-0.05).add(0.78), mottled).mul(clamp(taken.mul(2), 0, 0.85)).mul(uneven);
        left.mulAssign(mix(vec3(1), FLUSHED, clamp(blotches.add(taken.mul(0.2)), 0, 1)));
        const settled = smoothstep(0.35, 0.95, taken).mul(smoothstep(0.3, 0.75, valueNoise(at.mul(74).add(23))));
        left.mulAssign(mix(vec3(1), SETTLED, settled.mul(0.8)));
        const broken = smoothstep(0.74, 0.9, valueNoise(at.mul(1050))).mul(smoothstep(0.42, 0.7, valueNoise(at.mul(130).add(5)))).mul(smoothstep(0.2, 0.8, taken));
        left.mulAssign(mix(vec3(1), BROKEN, broken.mul(0.75).mul(seen(1 / 1050))));
        const lines = valueNoise(vec3(at.x.add(at.z).mul(140), at.y.add(at.x.mul(0.35)).mul(1700), at.z.mul(140)));
        const scraped = smoothstep(0.66, 0.9, lines).mul(smoothstep(0.5, 0.72, valueNoise(at.mul(105).add(63)))).mul(smoothstep(0.55, 1, taken));
        left.mulAssign(mix(vec3(1), SCRAPED, scraped.mul(0.8).mul(seen(1 / 850))));
      });
      return left;
    })();
  }

  private swollen(moved: Node<'vec3'>, places: Places): Node<'vec3'> {
    return Fn((builder: NodeBuilder) => {
      const swell = normalLocal.mul(this.sum(places, (from) => smoothstep(SPREADS * 0.9, 0, length(positionGeometry.sub(from)))).min(1).pow(1.5).mul(SWELLS)).toVar();
      const now = moved.toVar();
      if (needsPrevious(builder)) positionPrevious.addAssign(swell);
      return now.add(swell);
    })();
  }

  /** What all the places together do here. `falls` says how much one does from its middle to here. */
  private sum(places: Places, falls: (from: Node<'vec3'>) => Node<'float'>): Node<'float'> {
    const from = (i: number) => places.element(i);
    return Array.from({ length: MOST }, (_, i) => falls(from(i).xyz).mul(from(i).w)).reduce((all, each) => all.add(each));
  }
}

type Places = ReturnType<typeof uniformArray<'vec4'>>;

const NOWHERE = { place: new Vector3(), away: Infinity };

function skinsOf(object: Object3D): Mesh[] {
  const skins: Mesh[] = [];
  object.traverse((part) => {
    if ('material' in part && (part as Mesh<Mesh['geometry'], MeshPhysicalNodeMaterial>).material.name === SKIN) skins.push(part as Mesh);
  });
  return skins;
}
