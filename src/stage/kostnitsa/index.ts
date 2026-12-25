import { Mesh, PlaneGeometry, Vector3, type BufferGeometry, type Object3D } from 'three';
import { fog, rangeFogFactor, vec3 } from 'three/tsl';
import type { Place, Scenery } from '../place';
import { buildMonument } from './memorial/monument';
import { buildEdge, buildPlatform, EDGE } from './memorial/platform';
import { buildHills } from './nature/hills';
import { createLeaves, Foliage } from './nature/foliage';
import { createSky } from './nature/sky';
import { plantTrees } from './nature/trees';
import { createStone } from './solid/materials';
import { Solids } from './solid/solids';
import { SUN } from './layout';
import { renderSquare } from './surroundings';
import { createFlags } from './town/flags';
import { buildNeighbours } from './town/neighbours';
import { buildStreet } from './town/street';
import { buildTownHall } from './town/town-hall';
import { CASTERS, createFarSun } from './far-sun';

/** The men fight on this much of the paving: on either side of the middle beyond where they can get to, and from behind them to the edge in front. */
const FLOOR = { beyond: 5, back: -5, front: 1.35 };
const SQUARE = 90;

/** Костницата on the main square of Gabrovo, on a clear day in May. */
export const KOSTNITSA: Place = {
  lamps: {
    // The sun doesn't turn with them. The sky picks out their edges from behind.
    at: () => ({ key: SUN.clone().multiplyScalar(6).add(new Vector3(0, 0.95, 0)), rims: [new Vector3(3.2, 3, -3), new Vector3(-3.4, 2.4, -2.6)] }),
    shadowReach: 3.4,
    tint: { key: { colour: 0xfff4e4, intensity: 1.5 }, rims: [{ colour: 0xffffff, intensity: 0.6 }, { colour: 0xffffff, intensity: 0.6 }], allRound: 1 },
  },
  build: (renderer, key, reach): Scenery => {
    const sun = createFarSun();
    const { built, paved } = createStone(renderer, sun);
    const solids = new Solids();
    const foliage = new Foliage();
    buildMonument(solids);
    buildPlatform(solids);
    buildEdge(solids, FLOOR.front, SQUARE);
    buildTownHall(solids);
    buildNeighbours(solids);
    buildStreet(solids);
    plantTrees(foliage, solids);
    const far = new Solids();
    buildHills(far, foliage);
    const side = reach + FLOOR.beyond;
    const floor = slab([-side, side], [FLOOR.back, FLOOR.front]);
    const beyond = paved(sun);
    const around = [slab([-SQUARE, -side], [FLOOR.back, FLOOR.front]), slab([side, SQUARE], [FLOOR.back, FLOOR.front]), slab([-SQUARE, SQUARE], [-150, FLOOR.back])].map((each) => new Mesh(each, beyond));
    const lower = new Mesh(slab([-SQUARE, SQUARE], [FLOOR.front + EDGE.tread, SQUARE]).translate(0, -2 * EDGE.rise, 0), beyond);
    const things = [new Mesh(solids.toGeometry(), built), new Mesh(foliage.toGeometry(), createLeaves(sun))];
    const objects: Object3D[] = [createSky(), new Mesh(floor, paved(key)), ...around, lower, ...things, new Mesh(far.toGeometry(), built), ...createFlags(sun), ...things.map(({ geometry }) => castFrom(geometry))];
    for (const object of objects) object.receiveShadow = true;
    return { objects, suns: [sun], haze: fog(vec3(0.36, 0.52, 0.74), rangeFogFactor(40, 2300)) };
  },
  surroundings: renderSquare,
  filming: { views: { side: { from: new Vector3(0, 0.68, 5.8), at: new Vector3(0, 1.2, 0), lens: 30 } }, furthest: 12 },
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
