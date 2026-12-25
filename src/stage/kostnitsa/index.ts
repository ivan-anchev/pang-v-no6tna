import { Mesh, PlaneGeometry, Vector3, type BufferGeometry, type Object3D } from 'three';
import { fog, positionView, vec3 } from 'three/tsl';
import type { Place, Scenery } from '../place';
import { buildMonument } from './memorial/monument';
import { buildPlatform } from './memorial/platform';
import { plantGrass } from './nature/grass';
import { buildHills } from './nature/hills';
import { createLeaves, Foliage } from './nature/foliage';
import { createSky } from './nature/sky';
import { plantTrees } from './nature/trees';
import { createStone } from './solid/materials';
import { Solids } from './solid/solids';
import { GROUND, PLATFORM, SUN } from './layout';
import { renderSquare } from './surroundings';
import { createFlags } from './town/flags';
import { buildNeighbours } from './town/neighbours';
import { buildStreet } from './town/street';
import { buildTownHall } from './town/town-hall';
import { CASTERS, createFarSun } from './far-sun';

/** The part of the platform that the men's own shadows can fall on: this far to either side of where they can get to, and behind them. */
const FLOOR = { beyond: 4, back: -6 };
const SQUARE = 90;
/** Light that the air adds from this far off, in metres: most of it after three times as much. */
const HAZE = 1900;

/** Костницата on the main square of Gabrovo, on a clear day in May. */
export const KOSTNITSA: Place = {
  lamps: {
    key: { colour: 0xffe7cb, intensity: 3.45, width: 0.05 },
    rims: [{ colour: 0xcfe0ff, intensity: 1.32 }, { colour: 0xffe3cc, intensity: 0.72 }],
    allRound: 0.85,
    // The sun doesn't turn with them. The sky picks out their edges from behind.
    at: () => ({ key: SUN.clone().multiplyScalar(6).add(new Vector3(0, 0.95, 0)), rims: [new Vector3(3.2, 3, -3), new Vector3(-3.4, 2.4, -2.6)] }),
    shadowReach: 3.4,
  },
  build: async (renderer, key, reach): Promise<Scenery> => {
    const sun = createFarSun();
    const { built, paved } = createStone(renderer, sun);
    const solids = new Solids();
    const foliage = new Foliage();
    buildMonument(solids);
    buildPlatform(solids);
    buildTownHall(solids);
    buildNeighbours(solids);
    buildStreet(solids);
    plantTrees(foliage, solids);
    plantGrass(foliage);
    const far = new Solids();
    buildHills(far, foliage);
    const { left, right, back, front } = PLATFORM;
    const [from, to] = [-reach - FLOOR.beyond, reach + FLOOR.beyond];
    const floor = new Mesh(slab([from, to], [FLOOR.back, front]), paved(key));
    const beyond = paved(sun);
    const around = [slab([left, from], [FLOOR.back, front]), slab([to, right], [FLOOR.back, front]), slab([left, right], [back, FLOOR.back]), slab([-SQUARE, SQUARE], [-150, SQUARE]).translate(0, GROUND, 0)].map((each) => new Mesh(each, beyond));
    const leaves = new Mesh(foliage.toGeometry(), createLeaves(sun));
    const things = [new Mesh(solids.toGeometry(), built), leaves];
    const objects: Object3D[] = [createSky(), floor, ...around, ...things, new Mesh(far.toGeometry(), built), ...createFlags(sun), ...things.map(({ geometry }) => castFrom(geometry))];
    for (const object of objects) object.receiveShadow = true;
    // Leaves that shaded each other would be the busiest thing in the picture. Their colours have the shade in them.
    leaves.receiveShadow = false;
    return { objects, suns: [sun], haze: fog(vec3(0.4, 0.53, 0.7), positionView.z.div(HAZE).exp().oneMinus()) };
  },
  surroundings: renderSquare,
  filming: { views: { side: { from: new Vector3(0, 0.55, 5.6), at: new Vector3(0, 1.34, 0), lens: 34.5 } }, furthest: 12 },
};

/** Level ground at the height of the floor. */
const slab = ([left, right]: readonly [number, number], [back, front]: readonly [number, number]): BufferGeometry =>
  new PlaneGeometry(right - left, front - back).rotateX(-Math.PI / 2).translate((left + right) / 2, 0, (back + front) / 2);

/** Throws the shadow of something in the far sun, which draws it once, and never in the lamp that follows the men. */
function castFrom(geometry: BufferGeometry): Mesh {
  const caster = new Mesh(geometry);
  caster.castShadow = true;
  caster.layers.set(CASTERS);
  return caster;
}
