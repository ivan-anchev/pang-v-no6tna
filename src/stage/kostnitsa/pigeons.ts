import { BufferAttribute, BufferGeometry, DoubleSide, Mesh } from 'three';
import { MeshBasicNodeMaterial, type Node } from 'three/webgpu';
import { attribute, cos, positionGeometry, sin, vec3 } from 'three/tsl';
import { stirring } from './stirring';

const MANY = 9;
/** They go round in front of the town hall, in metres, and how fast in radians a second. */
const ROUND = { x: 2, y: 19, z: -66, wide: 19, deep: 11, high: 2.5, speed: 0.42 };
/** How far they keep apart, in metres and in radians behind one another. */
const LOOSE = { apart: 2.6, behind: 0.32 };
const WINGBEATS = 34;
/** What the sun and the sky make of their grey. */
const GREY = [0.13, 0.135, 0.15] as const;

/** One of them from above, its beak along -z: the corners of its body and tail, then of each wing. */
const BODY = [[0, 0.02, -0.17], [0.045, 0, -0.02], [0.05, 0, 0.17], [-0.05, 0, 0.17], [-0.045, 0, -0.02]] as const;
const WING = [[0.02, 0.01, -0.08], [0.17, 0.01, -0.11], [0.34, 0, 0.03], [0.15, 0, 0.06], [0.02, 0, 0.06]] as const;

/** A few pigeons that circle high up and far off. */
export function createPigeons(): Mesh {
  const material = new MeshBasicNodeMaterial({ side: DoubleSide });
  material.positionNode = stirring((seconds) => fly(attribute('own', 'vec4') as Node<'vec4'>, seconds));
  material.colorNode = vec3(...GREY);
  const pigeons = new Mesh(buildFlock(), material);
  pigeons.frustumCulled = false;
  return pigeons;
}

/** Where a corner of a bird is at a time in seconds. `own` is how far that bird keeps from the others, and how far it is behind them. */
function fly(own: Node<'vec4'>, seconds: Node<'float'>): Node<'vec3'> {
  const turn = seconds.mul(ROUND.speed).sub(own.w);
  // They beat their wings for a while, then glide.
  const beats = sin(seconds.mul(0.9).add(own.w.mul(9))).mul(2).add(1.2).clamp(0.12, 1);
  const flap = sin(seconds.mul(WINGBEATS).add(own.w.mul(40))).mul(beats).mul(0.75).add(0.12);
  const { x, y, z } = positionGeometry;
  const bird = vec3(x, y.add(x.abs().mul(flap)), z);
  // It looks along the way it goes, and leans into the turn.
  const leaning = vec3(bird.x, bird.y.sub(bird.x.mul(0.35)), bird.z);
  const [ahead, aside] = [vec3(sin(turn).negate(), 0, cos(turn)), vec3(cos(turn).negate(), 0, sin(turn).negate())];
  const middle = vec3(cos(turn).mul(ROUND.wide).add(ROUND.x), sin(turn.mul(2.3)).mul(ROUND.high).add(ROUND.y), sin(turn).mul(ROUND.deep).add(ROUND.z));
  return middle.add(own.xyz).sub(ahead.mul(leaning.z)).add(aside.mul(leaning.x)).add(vec3(0, leaning.y, 0));
}

function buildFlock(): BufferGeometry {
  const [places, own, corners]: [number[], number[], number[]] = [[], [], []];
  for (let i = 0; i < MANY; i++) {
    const apart = [1, 2, 3].map((k) => Math.sin(i * 12.9 + k * 4.1) * LOOSE.apart);
    for (const side of [null, 1, -1]) {
      const first = places.length / 3;
      for (const [x, y, z] of side ? WING : BODY) {
        places.push(x * (side ?? 1), y, z);
        own.push(...apart, (Math.sin(i * 7.7) + 1) * LOOSE.behind);
      }
      corners.push(...[0, 1, 2, 0, 2, 3, 0, 3, 4].map((corner) => first + corner));
    }
  }
  const flock = new BufferGeometry();
  flock.setAttribute('position', new BufferAttribute(new Float32Array(places), 3));
  flock.setAttribute('own', new BufferAttribute(new Float32Array(own), 4));
  flock.setIndex(corners);
  return flock;
}
