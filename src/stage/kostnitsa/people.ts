import { BufferAttribute, BufferGeometry, Mesh } from 'three';
import { MeshBasicNodeMaterial, type Node } from 'three/webgpu';
import { Fn, attribute, floor, mix, mod, positionGeometry, select, texture, time, uniform, uv, varying, vec2, vec3, vec4 } from 'three/tsl';
import { loadPicture } from './load';
import { stirring } from './stirring';
import { PEOPLE, WHITE, type Person } from './taken';

/** How long it takes them to start once they have seen it, how long they stay like that, and how long until they are as before, all in seconds. */
const STARTLED = { takes: 0.45, lasts: 1.8, ebbs: 1.2 };
/** Whatever they were at gives way to that within so many seconds. */
const GIVES_WAY = 0.12;
const LONG_AGO = -1000;
/** Their shadows hang this far behind them, in metres, so as never to fall on themselves. */
const BEHIND = 0.04;

/** The people who are on the square anyway. */
export interface People {
  objects: readonly Mesh[];
  /** Whoever watches the fight has just seen a man go down. */
  startle: () => void;
}

/**
 * Those who sit, stand and stroll there. Blender filmed each of them from where the camera is, in a loop of a few seconds, and they hang on the square as
 * upright pictures. What one sees is the two moments either side of now, one giving way to the other.
 */
export async function createPeople(): Promise<People> {
  const [film, shadows] = await Promise.all([loadPicture('people', 'colours'), loadPicture('people-shadows', 'numbers')]);
  const startledAt = uniform(LONG_AGO);
  const { before, after, passed } = moments(startledAt);

  const them = new MeshBasicNodeMaterial({ alphaTest: 0.5 });
  them.positionNode = stirring(strolled);
  them.colorNode = Fn(() => {
    // Where nobody is there is no colour to mix in.
    const covered = (seen: Node<'vec4'>) => vec4(seen.rgb.mul(seen.a), seen.a);
    const both = mix(covered(texture(film, before)), covered(texture(film, after)), passed).toVar();
    return vec4(both.rgb.div(both.a.max(1e-3)).mul(WHITE), both.a);
  })();

  const shade = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  shade.positionNode = stirring((seconds) => strolled(seconds).sub(vec3(0, 0, BEHIND)));
  shade.colorNode = vec4(0, 0, 0, mix(texture(shadows, before).r, texture(shadows, after).r, passed));

  const pictures = hangUp(PEOPLE);
  const objects = [them, shade].map((material) => {
    const mesh = new Mesh(pictures, material);
    mesh.frustumCulled = false;
    return mesh;
  });
  return { objects, startle: () => { startledAt.value = time.value; } };
}

/** What `hangUp` writes about whoever a corner belongs to. A graphics card takes no more than eight such lists, so what goes together shares one. */
const cell = attribute<'vec4'>('cell', 'vec4');
const laid = attribute<'vec4'>('laid', 'vec4');
const pace = attribute<'vec4'>('pace', 'vec4');
const stroll = attribute<'vec4'>('stroll', 'vec4');
const own = {
  /** Where on the film the first moment is, how much of it each takes up, how far apart they are, and how many lie in a row. */
  first: cell.xy, shows: cell.zw, step: laid.xy, across: laid.z,
  /** How many moments the loop has and how many seconds it takes. */
  frames: laid.w, seconds: pace.x,
  /** How many more moments follow for when they are startled, and after how many seconds that is. */
  startled: pace.y, delay: pace.z,
  /** How fast they stroll, how far, and how far along they are at the start, in metres. */
  speed: stroll.x, reach: stroll.y, ahead: stroll.z,
};

/** Where on the film a corner shows the moments `before` and `after` now, and how far it has `passed` from one to the other. */
function moments(startledAt: Node<'float'>) {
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

/** Where a corner is at a time in seconds: whoever goes for a walk sets off on the left again once they are gone on the right. */
function strolled(seconds: Node<'float'>): Node<'vec3'> {
  const { speed, reach, ahead } = own;
  const gone = mod(seconds.mul(speed).add(ahead), reach.max(1)).sub(reach.div(2));
  return positionGeometry.add(vec3(select(speed.greaterThan(0), gone, 0), 0, 0));
}

function hangUp(people: readonly Person[]): BufferGeometry {
  const CORNERS = [[0, 0], [1, 0], [1, 1], [0, 1]] as const;
  const pictures = new BufferGeometry();
  const write = (name: string, each: number, of: (person: Person, corner: readonly [number, number]) => readonly number[]) => {
    pictures.setAttribute(name, new BufferAttribute(new Float32Array(people.flatMap((person) => CORNERS.flatMap((corner) => of(person, corner)))), each));
  };
  write('position', 3, ({ from: [x, ahead, floor], size: [wide, high] }, [right, up]) => [x! + right * wide!, floor! + up * high!, -ahead!]);
  write('normal', 3, () => [0, 0, 1]);
  write('uv', 2, (_, corner) => corner);
  write('cell', 4, ({ first, shows }) => [...first, ...shows]);
  write('laid', 4, ({ step, across, frames }) => [...step, across, frames]);
  write('pace', 4, ({ seconds, startled, delay }) => [seconds, startled, delay, 0]);
  write('stroll', 4, ({ speed, reach, ahead }) => [speed, reach, ahead, 0]);
  pictures.setIndex(people.flatMap((_, i) => [0, 1, 2, 0, 2, 3].map((corner) => i * CORNERS.length + corner)));
  return pictures;
}
