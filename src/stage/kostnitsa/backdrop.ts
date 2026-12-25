import { BufferAttribute, BufferGeometry, DataUtils, Mesh, Vector3, type DataTexture, type Texture } from 'three';
import { MeshBasicNodeMaterial, type Node } from 'three/webgpu';
import { Fn, Loop, acos, asin, atan, cameraPosition, float, max, mix, modelViewProjection, positionWorld, sin, step, texture, time, vec2, vec3, vec4 } from 'three/tsl';
import { loadBytes, loadNumbers, loadPicture } from './load';
import { CENTRE, GROUND, PAVING, REGIONS, SKY, WHITE, placeOn, sheet, type Region } from './taken';

/** From the nearest to the furthest, which is also which channel of the distances is whose. */
const LAYERS = ['close', 'trees', 'town', 'far'] as const;
const LEAFY: readonly string[] = ['close', 'trees'];
/** How far leaves stir, in radians, from which height up they do so in full, and how wide what stirs together is. */
const STIR = { far: 0.0007, from: 0.12, wide: 0.012 };
/** How often the way to look into a layer is put right for how far off things are there. */
const LOOKS = 3;
/** How far off the bare sky counts as being, in metres. */
const SKY_AWAY = 900;
/** As far off as anything can be drawn, as a share of how far the camera sees. */
const FURTHEST = 0.99999;
/** Degrees between two corners of the shell round the square, and how many of them there are from straight down to straight up. */
const SHELL = { degrees: 1, down: 160 };
/** How far the parts of it reach over each other, in radians, so that no gap opens between them as the camera moves. */
const OVERLAP = Math.PI / 60;
/** The sheet of the ground is this opaque where nothing is paved. Its colours would be lost where one sees right through it. */
const UNPAVED = 0.5;

/** What was photographed of one part of the view. */
interface Photographs {
  region: Region;
  layers: readonly Texture[];
  /** One over how far off each layer is, a channel for each, from the top row down. */
  nearness: DataTexture;
  /** The same for whatever is in front, as half floats. */
  front: Uint16Array;
}

/**
 * Everything beyond the platform. Blender photographed it in layers, one behind the other, from where the side camera stands when the men are in the
 * middle. Each pixel looks for what it sees in each of them from where the camera is now, so that they move against each other as it glides.
 */
export async function createBackdrop(): Promise<Mesh[]> {
  const [photographs, ground, paving, sky] = await Promise.all([Promise.all(REGIONS.map(load)), loadPicture('ground', 'colours'), loadPicture('paving', 'colours', { repeats: true }), loadNumbers('sky', SKY)]);
  return photographs.map((of) => {
    const material = new MeshBasicNodeMaterial({ fog: false });
    material.colorNode = lookAt(of, { ground, paving, sky });
    // Its corners are where things are, so that it moves as they do. It is drawn as if it were further off than anything, since lamps and flags stand in front of it.
    material.vertexNode = Fn(() => {
      const { x, y, w } = (modelViewProjection as Node<'vec4'>).toVar();
      return vec4(x, y, w.mul(FURTHEST), w);
    })();
    const part = new Mesh(buildShell(of), material);
    part.frustumCulled = false;
    return part;
  });
}

async function load(region: Region): Promise<Photographs> {
  const [nearness, front, ...layers] = await Promise.all([
    loadNumbers(`${region.name}-nearness`, region.patches), loadBytes(`${region.name}-front`),
    ...LAYERS.map((layer) => loadPicture(`${region.name}-${layer}`, 'colours')),
  ]);
  return { region, layers, nearness, front: new Uint16Array(front) };
}

/** Where a region has a direction, from 0 to 1 across and up. */
function placeIn({ towards, eitherSide, spare, lowest, highest }: Region, way: Node<'vec3'>): Node<'vec2'> {
  const half = eitherSide + spare;
  const right = atan(way.x, way.z.negate()).sub(towards);
  const wrapped = right.add(Math.PI).div(2 * Math.PI).fract().mul(2 * Math.PI).sub(Math.PI);
  return vec2(wrapped.add(half).div(2 * half), asin(way.y.clamp(-1, 1)).sub(lowest).div(highest - lowest));
}

const fromTop = (at: Node<'vec2'>): Node<'vec2'> => vec2(at.x, at.y.oneMinus());

/** 1 where a region was photographed, and 0 above and below that. */
const inside = (at: Node<'vec2'>): Node<'float'> => step(0, at.y).mul(step(at.y, 1));

/** What is behind all layers: the level ground, the slabs it is paved with, and the sky. */
interface Bare {
  ground: Texture;
  paving: Texture;
  sky: DataTexture;
}

function lookAt({ region, layers, nearness }: Photographs, { ground, paving, sky }: Bare): Node<'vec4'> {
  return Fn(() => {
    const way = positionWorld.sub(cameraPosition).normalize().toVar();
    const moved = cameraPosition.sub(vec3(CENTRE.x, CENTRE.y, CENTRE.z)).toVar();
    const along = moved.dot(way).toVar();
    const seen = skyAlong(sky, way).toVar();
    const floor = groundAlong(ground, paving, way);
    seen.assign(mix(seen, floor.rgb, floor.a));
    for (const [channel, which] of ['a', 'b', 'g', 'r'].entries()) {
      const layer = LAYERS.length - 1 - channel;
      // From where Blender stood, whatever this pixel sees lies this way. How far off it is depends on that again.
      const from = way.toVar();
      Loop(LOOKS, () => {
        const near = texture(nearness, fromTop(placeIn(region, from)));
        const away = float(1).div(max(near[which as 'r'], 1 / SKY_AWAY)).toVar();
        const far = along.negate().add(max(along.mul(along).sub(moved.dot(moved)).add(away.mul(away)), 0).sqrt());
        from.assign(moved.add(way.mul(far)).normalize());
      });
      if (LEAFY.includes(LAYERS[layer]!)) from.addAssign(stirred(from));
      const at = placeIn(region, from);
      const picture = texture(layers[layer]!, at);
      seen.assign(mix(seen, picture.rgb.mul(WHITE), picture.a.mul(inside(at))));
    }
    return vec4(seen, 1);
  })();
}

/** How far the leaves that way are from where they hang when it is still. The wind comes and goes, and trunks stand firm. */
function stirred(way: Node<'vec3'>): Node<'vec3'> {
  const gust = sin(time.mul(0.6).add(way.x.mul(5))).mul(sin(time.mul(0.37))).mul(0.4).add(0.6);
  const [a, b] = [way.x.div(STIR.wide), way.y.div(STIR.wide)];
  const across = sin(a.add(b.mul(1.7)).add(time.mul(2.3))).add(sin(a.mul(-2.3).add(b).add(time.mul(3.1))).mul(0.6));
  const up = sin(a.mul(1.3).sub(b.mul(1.9)).add(time.mul(2.7))).mul(0.7);
  return vec3(across, up, 0).mul(gust).mul(way.y.div(STIR.from).clamp(0, 1)).mul(STIR.far);
}

/** The sky from its table, which goes from straight up to straight down. */
const skyAlong = (sky: DataTexture, way: Node<'vec3'>): Node<'vec3'> => texture(sky, vec2(0.5, acos(way.y.clamp(-1, 1)).div(Math.PI))).level(float(0)).rgb;

/** The level ground along a line of sight, and whether one sees it at all. Past the edge of its picture it goes on as it is there. */
function groundAlong(ground: Texture, paving: Texture, way: Node<'vec3'>): Node<'vec4'> {
  const far = float(GROUND).sub(cameraPosition.y).div(way.y.min(-1e-4)).toVar();
  const at = cameraPosition.add(way.mul(far));
  const whole = texture(ground, placeOn(sheet('ground'), at));
  const slabs = texture(paving, vec2(at.x, at.z.negate()).div(PAVING.metres)).rgb.mul(WHITE / PAVING.mean);
  const isPaved = whole.a.sub(UNPAVED).div(1 - UNPAVED).clamp(0, 1);
  return vec4(whole.rgb.mul(WHITE).mul(mix(vec3(1), slabs, isPaved)), step(way.y, -1e-4));
}

/** The part of a shell round the square that a region has, along whatever stands in front, so that depth and movement come out right for it. */
function buildShell(of: Photographs): BufferGeometry {
  const points: number[] = [];
  const corners: number[] = [];
  const { towards } = of.region;
  const eitherSide = of.region.eitherSide + OVERLAP;
  const { down } = SHELL;
  const across = Math.round((2 * eitherSide * 180) / Math.PI / SHELL.degrees);
  for (let row = 0; row <= down; row++) for (let column = 0; column <= across; column++) {
    const [turn, tilt] = [towards + ((2 * column) / across - 1) * eitherSide, upwards(row / down)];
    const way = new Vector3(Math.sin(turn) * Math.cos(tilt), Math.sin(tilt), -Math.cos(turn) * Math.cos(tilt));
    points.push(...way.multiplyScalar(awayAlong(of, turn, tilt)).add(CENTRE).toArray());
    if (row === down || column === across) continue;
    const a = row * (across + 1) + column;
    corners.push(a, a + 1, a + across + 2, a, a + across + 2, a + across + 1);
  }
  const shell = new BufferGeometry();
  shell.setAttribute('position', new BufferAttribute(new Float32Array(points), 3));
  shell.setIndex(corners);
  shell.computeVertexNormals();
  return shell;
}

/** From straight down to straight up, with most of the rows near the horizon. */
function upwards(share: number): number {
  const from = share * 2 - 1;
  return (0.35 * from + 0.65 * from ** 3) * (Math.PI / 2 - 0.001);
}

/** How far off whatever is in front lies that way. */
function awayAlong({ region: { towards, eitherSide, spare, lowest, highest, fronts: [wide, high] }, front }: Photographs, turn: number, tilt: number): number {
  const ground = tilt < 0 ? Math.min((GROUND - CENTRE.y) / Math.sin(tilt), SKY_AWAY) : SKY_AWAY;
  const y = (highest - tilt) / (highest - lowest);
  if (y < 0 || y >= 1) return ground;
  const x = (turn - towards + eitherSide + spare) / (2 * (eitherSide + spare));
  const near = DataUtils.fromHalfFloat(front[Math.floor(y * high) * wide + Math.floor(x * wide)]!);
  return near > 0 ? 1 / near : ground;
}
