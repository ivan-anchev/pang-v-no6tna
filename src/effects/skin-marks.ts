import { Matrix4, Vector3, Vector4, type Mesh, type Object3D } from 'three';
import { Fn, clamp, float, length, mix, normalLocal, positionGeometry, positionPrevious, smoothstep, uniform, uniformArray, vec3, vec4 } from 'three/tsl';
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
const MOST = 7;
/** How far from the middle of a blow the skin is red, and how near another has to land to be the same place, in metres. */
const SPREADS = 0.036;
const SAME = 0.03;
/** No two blows land on quite the same spot: how far off it is, at most, in metres. */
const STRAYS = 0.03;
/** A blow further from any bare skin than this has landed on cloth, in metres. */
const BARE = 0.07;
/** One vertex in so many is enough to find that skin by: they are a millimetre or two apart. */
const LOOKS_AT = 9;
/** How much redder one more blow makes a place, how soon blood gets there, per second, and how far it can swell, in metres. */
const REDDENS = { light: 0.17, heavy: 0.36 };
const FLUSHES = 1.6;
const SWELLS = 0.0028;

/** What is left of the green and the blue of skin at its reddest, and once blood has settled under it. */
const [FLUSHED, BRUISED] = [vec3(0.94, 0.6, 0.58), vec3(0.72, 0.44, 0.49)];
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

  constructor(private readonly fighter: Fighter) {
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
    const place = this.onSkin(new Vector3(...at).add(new Vector3(this.stray(), this.stray(), this.stray())), zone);
    if (!place) return;
    const known = this.shown.findIndex((each, i) => this.due[i]! > 0 && Math.hypot(each.x - place.x, each.y - place.y, each.z - place.z) < SAME);
    const slot = known >= 0 ? known : this.due.indexOf(Math.min(...this.due));
    if (known < 0) {
      this.shown[slot]!.set(place.x, place.y, place.z, 0);
      this.due[slot] = 0;
    }
    this.due[slot] = Math.min(1, this.due[slot]! + REDDENS[force]);
  }

  advance(seconds: number, wet: number): void {
    this.wetness.value = wet;
    this.shown.forEach((place, i) => (place.w += (this.due[i]! - place.w) * (1 - Math.exp(-FLUSHES * seconds))));
  }

  private stray(): number {
    return STRAYS * (this.random() * 2 - 1);
  }

  /** The bare skin nearest to a place on the stage, as it was modelled, if there is any there. */
  private onSkin(at: Vector3, zone: Zone): Vector3 | null {
    const { object, figure } = this.fighter;
    object.updateMatrixWorld();
    const inHim = object.matrixWorld.clone().multiply(new Matrix4().makeTranslation(0, 0, figure.ahead));
    const nearest = CARRIERS[zone].map((bone) => this.nearestTo(at.clone().applyMatrix4(inHim.clone().multiply(figure.rig.carriedBy(bone)).invert())));
    const best = nearest.reduce((one, other) => (other.away < one.away ? other : one), NOWHERE);
    return best.away < BARE ? best.place : null;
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
  private weather(material: MeshPhysicalNodeMaterial, places: ReturnType<typeof uniformArray<'vec4'>>): void {
    const [plain, rough, moved] = [material.colorNode as Node<'vec4'>, material.roughnessNode as Node<'float'>, material.positionNode as Node<'vec3'> | null];
    const red = this.redness(places).toVar();
    // Blood is nearer the surface here than there.
    const patchy = red.mul(valueNoise(positionGeometry.mul(210)).mul(0.5).add(valueNoise(positionGeometry.mul(75)).mul(0.7)).add(0.4)).min(1.15);
    const hue = mix(vec3(1), FLUSHED, smoothstep(0, 0.75, patchy)).mul(mix(vec3(1), BRUISED.div(FLUSHED), smoothstep(0.72, 1.15, patchy).mul(0.55)));
    material.colorNode = vec4(plain.rgb.mul(hue), plain.a);
    // Sweat runs together into a film, and stands in beads where it doesn't.
    const film = smoothstep(0.62, 0.2, valueNoise(positionGeometry.mul(60)).add(valueNoise(positionGeometry.mul(420)).mul(0.35)).sub(this.wetness.mul(0.75)));
    material.roughnessNode = mix(rough, float(WET), film.mul(clamp(this.wetness.mul(1.3), 0, 0.85)));
    if (moved) material.positionNode = this.swollen(moved, places);
  }

  private redness(places: ReturnType<typeof uniformArray<'vec4'>>): Node<'float'> {
    return this.sum(places, (away) => smoothstep(SPREADS, SPREADS * 0.12, away));
  }

  private swollen(moved: Node<'vec3'>, places: ReturnType<typeof uniformArray<'vec4'>>): Node<'vec3'> {
    return Fn((builder: NodeBuilder) => {
      const swell = normalLocal.mul(this.sum(places, (away) => smoothstep(SPREADS * 0.9, 0, away)).min(1).pow(1.5).mul(SWELLS)).toVar();
      const now = moved.toVar();
      if (needsPrevious(builder)) positionPrevious.addAssign(swell);
      return now.add(swell);
    })();
  }

  /** What all the places together do here. `falls` says how much one does so far from its middle. */
  private sum(places: ReturnType<typeof uniformArray<'vec4'>>, falls: (away: Node<'float'>) => Node<'float'>): Node<'float'> {
    const from = (i: number) => places.element(i);
    return Array.from({ length: MOST }, (_, i) => falls(length(positionGeometry.sub(from(i).xyz))).mul(from(i).w)).reduce((all, each) => all.add(each));
  }
}

const NOWHERE = { place: new Vector3(), away: Infinity };

function skinsOf(object: Object3D): Mesh[] {
  const skins: Mesh[] = [];
  object.traverse((part) => {
    if ('material' in part && (part as Mesh<Mesh['geometry'], MeshPhysicalNodeMaterial>).material.name === SKIN) skins.push(part as Mesh);
  });
  return skins;
}
