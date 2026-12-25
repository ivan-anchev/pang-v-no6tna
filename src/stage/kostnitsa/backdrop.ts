import { BufferAttribute, BufferGeometry, DataUtils, Mesh, Vector3, type DataTexture, type Texture } from 'three';
import { MeshBasicNodeMaterial, type Node } from 'three/webgpu';
import { Fn, Loop, acos, asin, atan, cameraPosition, float, max, mix, modelViewProjection, positionWorld, sin, step, texture, time, vec2, vec3, vec4 } from 'three/tsl';
import { loadBytes, loadNumbers, loadPicture } from './load';
import { CENTRE, GROUND, REGIONS, SKY, WHITE, placeOn, sheet, type Region } from './taken';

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
/** Corners of the shell round the square: across all round, and from straight down to straight up. */
const SHELL = { across: 360, down: 160 };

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
export async function createBackdrop(): Promise<Mesh> {
  const [photographs, ground, sky] = await Promise.all([Promise.all(REGIONS.map(load)), loadPicture('ground', 'colours'), loadNumbers('sky', SKY)]);
  const material = new MeshBasicNodeMaterial({ fog: false });
  material.colorNode = lookAround(photographs, ground, sky);
  // Its corners are where things are, so that it moves as they do. It is drawn as if it were further off than anything, since lamps and flags stand in front of it.
  material.vertexNode = Fn(() => {
    const { x, y, w } = (modelViewProjection as Node<'vec4'>).toVar();
    return vec4(x, y, w.mul(FURTHEST), w);
  })();
  const backdrop = new Mesh(buildShell(photographs), material);
  backdrop.frustumCulled = false;
  return backdrop;
}

async function load(region: Region): Promise<Photographs> {
  const [nearness, front, ...layers] = await Promise.all([
    loadNumbers(`${region.name}-nearness`, region.patches), loadBytes(`${region.name}-front`),
    ...LAYERS.map((layer) => loadPicture(`${region.name}-${layer}`, 'colours')),
  ]);
  return { region, layers, nearness, front: new Uint16Array(front) };
}

/** Where a region has a direction, from 0 to 1 across and up, and beyond that outside it. */
function placeIn({ towards, eitherSide, lowest, highest }: Region, way: Node<'vec3'>): Node<'vec2'> {
  const right = atan(way.x, way.z.negate()).sub(towards);
  const wrapped = right.add(Math.PI).div(2 * Math.PI).fract().mul(2 * Math.PI).sub(Math.PI);
  return vec2(wrapped.add(eitherSide).div(2 * eitherSide), asin(way.y.clamp(-1, 1)).sub(lowest).div(highest - lowest));
}

const fromTop = (at: Node<'vec2'>): Node<'vec2'> => vec2(at.x, at.y.oneMinus());

/** 1 inside a region and 0 outside it. */
const inside = (at: Node<'vec2'>): Node<'float'> => step(0, at.x).mul(step(at.x, 1)).mul(step(0, at.y)).mul(step(at.y, 1));

function lookAround(photographs: readonly Photographs[], ground: Texture, sky: DataTexture): Node<'vec4'> {
  const [ahead, around] = photographs as [Photographs, Photographs];
  return Fn(() => {
    const way = positionWorld.sub(cameraPosition).normalize().toVar();
    const moved = cameraPosition.sub(vec3(CENTRE.x, CENTRE.y, CENTRE.z)).toVar();
    const along = moved.dot(way).toVar();
    const seen = skyAlong(sky, way).toVar();
    const floor = groundAlong(ground, way);
    seen.assign(mix(seen, floor.rgb, floor.a));
    for (const [channel, which] of ['a', 'b', 'g', 'r'].entries()) {
      const layer = LAYERS.length - 1 - channel;
      // From where Blender stood, whatever this pixel sees lies this way. How far off it is depends on that again.
      const from = way.toVar();
      Loop(LOOKS, () => {
        const at = placeIn(ahead.region, from);
        const near = mix(texture(around.nearness, fromTop(placeIn(around.region, from))), texture(ahead.nearness, fromTop(at)), inside(at));
        const away = float(1).div(max(near[which as 'r'], 1 / SKY_AWAY)).toVar();
        const far = along.negate().add(max(along.mul(along).sub(moved.dot(moved)).add(away.mul(away)), 0).sqrt());
        from.assign(moved.add(way.mul(far)).normalize());
      });
      if (LEAFY.includes(LAYERS[layer]!)) from.addAssign(stirred(from));
      const [at, beside] = [placeIn(ahead.region, from), placeIn(around.region, from)];
      const picture = mix(texture(around.layers[layer]!, beside).mul(vec4(1, 1, 1, inside(beside))), texture(ahead.layers[layer]!, at), inside(at));
      seen.assign(mix(seen, picture.rgb.mul(WHITE), picture.a));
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
function groundAlong(picture: Texture, way: Node<'vec3'>): Node<'vec4'> {
  const far = float(GROUND).sub(cameraPosition.y).div(way.y.min(-1e-4)).toVar();
  const at = cameraPosition.add(way.mul(far));
  return vec4(texture(picture, placeOn(sheet('ground'), at)).rgb.mul(WHITE), step(way.y, -1e-4));
}

/** A shell round the square that runs along whatever stands in front, so that depth and movement come out right for it. */
function buildShell(photographs: readonly Photographs[]): BufferGeometry {
  const points: number[] = [];
  const corners: number[] = [];
  const { across, down } = SHELL;
  for (let row = 0; row <= down; row++) for (let column = 0; column <= across; column++) {
    const [turn, tilt] = [(column / across) * 2 * Math.PI, upwards(row / down)];
    const way = new Vector3(Math.sin(turn) * Math.cos(tilt), Math.sin(tilt), -Math.cos(turn) * Math.cos(tilt));
    points.push(...way.multiplyScalar(awayAlong(photographs, turn, tilt)).add(CENTRE).toArray());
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
function awayAlong(photographs: readonly Photographs[], turn: number, tilt: number): number {
  const ground = tilt < 0 ? (GROUND - CENTRE.y) / Math.sin(tilt) : SKY_AWAY;
  for (const { region: { towards, eitherSide, lowest, highest, fronts: [wide, high] }, front } of photographs) {
    const right = ((turn - towards + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
    const [x, y] = [(right + eitherSide) / (2 * eitherSide), (highest - tilt) / (highest - lowest)];
    if (x < 0 || x >= 1 || y < 0 || y >= 1) continue;
    const near = DataUtils.fromHalfFloat(front[Math.floor(y * high) * wide + Math.floor(x * wide)]!);
    return near > 0 ? 1 / near : Math.min(ground, SKY_AWAY);
  }
  return Math.min(ground, SKY_AWAY);
}
