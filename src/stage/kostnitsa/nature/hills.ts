import { BufferGeometry, Color, IcosahedronGeometry, Matrix4, Vector3 } from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRandom, fbm3 } from '../../../geometry/noise';
import { PAVING } from '../layout';
import type { Solids } from '../solid/solids';
import type { Foliage } from './foliage';

/** The hills stand round the town in rings, this many metres from the square. */
const RINGS = [430, 480, 535, 600];
/** Metres between two trees in a ring. */
const APART = 6;
/** How many rows of trees go down from the top of each ring, and how far apart, in metres. */
const SLOPE = { rows: 4, apart: 7 };
/** Which way the cameras look at them, up to this far to either side of ahead: there each tree has leaves. */
const LEAFY = 1;

/**
 * How high the ridge stands over the square, as an angle from the men, by which way one looks: 0 ahead, a quarter turn to the right.
 * On the photo it rises to 8.5 degrees on the right.
 */
function ridge(way: number): number {
  const right = Math.exp(-(((way - 0.75) / 0.62) ** 2));
  return 0.075 + 0.07 * right + 0.025 * fbm3(Math.cos(way) * 2.2, Math.sin(way) * 2.2, 4, 4);
}

/** Wooded hills all round, each tree a rounded clump, with leaves where they show. */
export function buildHills(solids: Solids, foliage: Foliage): void {
  const clump = roundClump();
  for (const { at, size, shade, isLeafy, turn, tall } of trees()) {
    const frame = new Matrix4().makeRotationY(turn).scale(new Vector3(size, size * tall, size)).setPosition(at);
    solids.mesh(frame, clump.points, clump.outs, clump.triangles, { colour: shade.getHex(), grain: 2.4 });
    if (isLeafy) foliage.crown(at, new Vector3(size, size, size), 45, 2.4, { dark: shade.clone().multiplyScalar(0.45).getHex(), light: shade.clone().multiplyScalar(1.5).getHex() });
  }
}

interface Tree {
  at: Vector3;
  size: number;
  /** Its height as a share of its width. */
  tall: number;
  turn: number;
  shade: Color;
  isLeafy: boolean;
}

/** Every tree on the hills, a few rows down the slope of each ring. */
function* trees(): Generator<Tree> {
  const random = createRandom(90);
  for (const [ring, far] of RINGS.entries()) {
    const many = Math.round((2 * Math.PI * far) / APART);
    for (let i = 0; i < many; i++) {
      const way = ((i + random() * 0.8) / many) * 2 * Math.PI;
      const top = Math.tan(ridge(way)) * far * (0.32 + (0.68 * (ring + 1)) / RINGS.length);
      for (let row = 0; row < SLOPE.rows; row++) {
        const size = 4 + random() * 3;
        const up = top - row * SLOPE.apart - size * 0.6 + random() * 3;
        // Behind the houses.
        if (up < -4) continue;
        const near = far - row * SLOPE.apart;
        yield {
          at: new Vector3(Math.sin(way) * near, PAVING + up, -Math.cos(way) * near),
          size, tall: 0.8 + random() * 0.4, turn: random() * 6,
          shade: new Color(0x2f4422).lerp(new Color(0x6a7d3e), random() ** 1.5),
          isLeafy: Math.cos(way) > Math.cos(LEAFY),
        };
      }
    }
  }
}

function roundClump(): { points: Vector3[]; outs: Vector3[]; triangles: number[] } {
  const ball: BufferGeometry = new IcosahedronGeometry(1, 1);
  ball.deleteAttribute('normal').deleteAttribute('uv');
  const smooth = mergeVertices(ball);
  const position = smooth.getAttribute('position');
  const outs = Array.from({ length: position.count }, (_, i) => new Vector3().fromBufferAttribute(position, i).normalize());
  const points = outs.map((out) => out.clone().multiplyScalar(1 + 0.22 * fbm3(out.x * 3, out.y * 3, out.z * 3, 2)));
  return { points, outs, triangles: [...smooth.index!.array] };
}
