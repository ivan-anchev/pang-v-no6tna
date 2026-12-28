import { BufferAttribute, BufferGeometry, Mesh, type Texture } from 'three';
import { MeshBasicNodeMaterial, type Node, type NodeBuilder } from 'three/webgpu';
import { Fn, attribute, cameraPosition, floor, mix, mod, positionWorld, select, texture, time, uniform, uv, varying, vec2, vec4 } from 'three/tsl';
import { spots } from '../disc';
import { spreadIn } from '../long-lens';
import type { Take } from '../place';
import { TRACE } from '../traces';
import { behindAll } from './behind-all';
import { hazy } from './haze';
import { loadPicture } from './load';
import { isInTheWay } from './onlookers';
import { PEOPLE, WHITE, type Person } from './taken';

/** How long it takes them to start once they have seen it, how long they stay like that, and how long until they are as before, all in seconds. */
const STARTLED = { takes: 0.45, lasts: 2.2, ebbs: 0.8 };
/** Whatever they were at gives way to that within so many seconds. */
const GIVES_WAY = 0.12;
const LONG_AGO = -1000;
/** Their shadows lie this far over the ground, in metres. */
const OVER = 0.012;
/** Into how many points the lens spreads what it lets go of. */
const POINTS = 12;
/** Wherever there is this much of them, the picture is told how they moved. */
const TRACED = 0.05;

/** The people who are on the square anyway. */
export interface People {
  objects: readonly Mesh[];
  /** Whoever watches the fight has just seen a man go down. */
  startle: () => void;
  /** Only those are there who don't look out from behind a man in that take. With `null` everybody is. */
  keepClear: (take: Take | null) => void;
}

/**
 * Those who stand there and watch. Blender filmed each of them from where the camera is, in a loop of a few seconds, and they hang on the square as
 * upright pictures. What one sees is the two moments either side of now, one giving way to the other. Their shadows were filmed from above, and lie on the ground.
 */
export async function createPeople(): Promise<People> {
  const [film, shadows] = await Promise.all([loadPicture('people', 'colours'), loadPicture('people-shadows', 'numbers')]);
  const startledAt = uniform(LONG_AGO);
  const now = moments(startledAt);

  const them = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  them.outputNode = seen(film, now, POINTS);

  const shade = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  shade.outputNode = vec4(0, 0, 0, texture(shadows).r);

  // The picture lets go of whatever is not the backdrop, and they have done so themselves. So all it is told of how far off they are and how they move is a trace just in front of that.
  const trace = new MeshBasicNodeMaterial();
  trace.vertexNode = behindAll(1);
  // No lens spreads them there, so all points would be the same one.
  trace.maskNode = seen(film, now, 1).a.greaterThan(TRACED);

  const objects = [new Mesh(layDown(PEOPLE), shade), new Mesh(hangUp(PEOPLE), them), new Mesh(hangUp(PEOPLE), trace)];
  objects.forEach((each, i) => {
    each.frustumCulled = false;
    each.renderOrder = i + 1;
  });
  objects[2]!.layers.set(TRACE);

  let last: Take | null = null;
  const keepClear = (take: Take | null) => {
    if (take === last) return;
    last = take;
    const there = PEOPLE.map((person) => !take || !isInTheWay(person, take));
    for (const { geometry } of objects) showOnly(geometry, there);
  };
  return { objects, startle: () => { startledAt.value = time.value; }, keepClear };
}

/** The two moments either side of now, with every point spread over so many `points` as far as the lens spreads it from where they are. */
const seen = (film: Texture, { before, after, passed }: Moments, points: number): Node<'vec4'> => Fn((builder: NodeBuilder) => {
  const away = positionWorld.sub(cameraPosition).length().toVar();
  const reach = spreadIn(builder, away).mul(away).mul(own.perMetre).toVar();
  const total = vec4(0).toVar();
  for (const [right, up] of spots(points)) {
    const aside = vec2(right, up).mul(reach);
    const both = mix(covered(texture(film, before.add(aside))), covered(texture(film, after.add(aside))), passed);
    total.addAssign(both);
  }
  const cover = total.a.div(points);
  return vec4(hazy(total.rgb.div(total.a.max(1e-3)).mul(WHITE), away), cover);
})();

/** Where nobody is there is no colour to mix in. */
const covered = (picture: Node<'vec4'>): Node<'vec4'> => vec4(picture.rgb.mul(picture.a), picture.a);

/** What `hangUp` writes about whoever a corner belongs to. A graphics card takes no more than eight such lists, so what goes together shares one. */
const cell = attribute<'vec4'>('cell', 'vec4');
const laid = attribute<'vec4'>('laid', 'vec4');
const pace = attribute<'vec3'>('pace', 'vec3');
const own = {
  /** Where on the film the first moment is, how much of it each takes up, how far apart they are, and how many lie in a row. */
  first: cell.xy, shows: cell.zw, step: laid.xy, across: laid.z,
  /** How many moments the loop has and how many seconds it takes. */
  frames: laid.w, seconds: pace.x,
  /** How many more moments follow for when they are startled, and after how many seconds that is. */
  startled: pace.y, delay: pace.z,
  /** How much of the film a metre of them takes up. */
  perMetre: varying(attribute<'vec2'>('perMetre', 'vec2')),
};

interface Moments {
  before: Node<'vec2'>;
  after: Node<'vec2'>;
  passed: Node<'float'>;
}

/** Where on the film a corner shows the moments `before` and `after` now, and how far it has `passed` from one to the other. */
function moments(startledAt: Node<'float'>): Moments {
  const { frames, seconds, startled: more } = own;
  const since = time.sub(startledAt).sub(own.delay);
  const over = since.sub(STARTLED.takes + STARTLED.lasts + STARTLED.ebbs);
  // Whoever was startled takes the loop up again from its start, where that left them.
  const looped = (at: Node<'float'>) => mod(at.div(seconds), 1).mul(frames);
  const loop = looped(select(more.greaterThan(0).and(over.greaterThan(0)), over, time));
  const much = since.div(STARTLED.takes).min(over.div(-STARTLED.ebbs)).clamp(0, 1).mul(more);
  /** One of the moments after the loop, which begin where it does. */
  const startled = (at: Node<'float'>) => select(at.greaterThan(0), frames.add(at).sub(1), 0);

  const isStartled = more.greaterThan(0).and(since.greaterThan(0)).and(over.lessThan(0));
  const givesWay = isStartled.and(since.lessThan(GIVES_WAY));
  const one = select(givesWay, floor(loop), select(isStartled, startled(floor(much)), floor(loop)));
  const next = select(givesWay, startled(floor(much.add(0.5))), select(isStartled, startled(floor(much).add(1).min(more)), mod(floor(loop).add(1), frames)));
  const passed = select(givesWay, since.div(GIVES_WAY), select(isStartled, much.fract(), loop.fract()));

  const on = (which: Node<'float'>) => varying(own.first.add(uv().mul(own.shows)).add(vec2(mod(which, own.across), floor(which.div(own.across).add(1e-4))).mul(own.step)));
  return { before: on(one), after: on(next), passed: varying(passed) };
}

const CORNERS = [[0, 0], [1, 0], [1, 1], [0, 1]] as const;
type Corner = (typeof CORNERS)[number];

function hangUp(people: readonly Person[]): BufferGeometry {
  return rectangles(people, {
    position: ({ from: [x, ahead], size: [wide, high] }, [right, up]) => [x! + right * wide!, up * high!, -ahead!],
    normal: () => [0, 0, 1],
    uv: (_, corner) => corner,
    cell: ({ first, shows }) => [...first, ...shows],
    laid: ({ step, across, frames }) => [...step, across, frames],
    pace: ({ seconds, startled, delay }) => [seconds, startled, delay],
    perMetre: ({ shows, size }) => [shows[0]! / size[0]!, shows[1]! / size[1]!],
  });
}

function layDown(people: readonly Person[]): BufferGeometry {
  return rectangles(people, {
    position: ({ shadow: { from: [x, ahead], size: [wide, deep] } }, [right, up]) => [x! + right * wide!, OVER, -ahead! - up * deep!],
    normal: () => [0, 1, 0],
    uv: ({ shadow: { first, shows } }, [right, up]) => [first[0]! + right * shows[0]!, first[1]! + up * shows[1]!],
  });
}

/** One for each of them, with what `lists` says about each of its corners. */
function rectangles(people: readonly Person[], lists: Record<string, (person: Person, corner: Corner) => readonly number[]>): BufferGeometry {
  const made = new BufferGeometry();
  for (const [name, of] of Object.entries(lists)) {
    const corners = people.flatMap((person) => CORNERS.map((corner) => of(person, corner)));
    made.setAttribute(name, new BufferAttribute(new Float32Array(corners.flat()), corners[0]!.length));
  }
  made.setIndex(people.flatMap((_, i) => cornersOf(i)));
  return made;
}

/** The two triangles that one rectangle is made of. */
const cornersOf = (i: number): number[] => [0, 1, 2, 0, 2, 3].map((corner) => i * CORNERS.length + corner);

/** Whoever isn't there has all corners in one spot. */
function showOnly({ index }: BufferGeometry, there: readonly boolean[]): void {
  index!.array.set(there.flatMap((isThere, i) => cornersOf(i).map((corner) => (isThere ? corner : 0))));
  index!.needsUpdate = true;
}
