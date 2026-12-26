import { BufferAttribute, BufferGeometry, DataUtils, Mesh, Vector3, type DataTexture, type Texture } from 'three';
import { MeshBasicNodeMaterial, type Node, type NodeBuilder } from 'three/webgpu';
import { Break, Fn, If, Loop, acos, asin, atan, cameraPosition, dFdx, dFdy, float, max, min, mix, positionWorld, sin, step, texture, time, vec2, vec3, vec4 } from 'three/tsl';
import { spots } from '../disc';
import { spreadIn } from '../long-lens';
import { isColourless } from '../traces';
import { behindAll } from './behind-all';
import { hazy } from './haze';
import { loadBytes, loadNumbers, loadPicture } from './load';
import { CENTRE, GROUND, PAVING, REGIONS, SKY, WHITE, placeOn, sheet, type Region } from './taken';

/** From the nearest to the furthest, which is also which channel of the distances is whose. */
const LAYERS = ['close', 'trees', 'town', 'far'] as const;
const LEAFY: readonly string[] = ['close', 'trees'];
/** How far leaves stir, in radians, from which height up they do so in full, and how wide what stirs together is. */
const STIR = { far: 0.0007, from: 0.12, wide: 0.012 };
/**
 * How a line of sight is followed until it meets something in a layer: how far apart the places it tries are at most, in radians as seen from
 * where Blender stood, how many it tries, and how often it then closes in on where it went into something.
 */
const WALK = { stride: 0.012, most: 16, closer: 2 };
/** How far off the bare sky counts as being, in metres. */
const SKY_AWAY = 900;
/** With this little of what lies behind still to be seen, or this little of a layer there, nobody sees any. */
const NOTHING = 1 / 512;
/** Into how many points it spreads what the lens lets go of. */
const POINTS = 12;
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
  /** The most and the least of that in each layer. */
  reaches: readonly Reach[];
  /** The same for whatever is in front, as half floats. */
  front: Uint16Array;
}

interface Reach {
  nearest: number;
  furthest: number;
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
    material.vertexNode = behindAll();
    const part = new Mesh(buildShell(of), material);
    part.frustumCulled = false;
    // After all that is solid, so that what is hidden by that needn't be worked out.
    part.renderOrder = 1;
    return part;
  });
}

async function load(region: Region): Promise<Photographs> {
  const [nearness, front, ...layers] = await Promise.all([
    loadNumbers(`${region.name}-nearness`, region.patches), loadBytes(`${region.name}-front`),
    ...LAYERS.map((layer) => loadPicture(`${region.name}-${layer}`, 'colours')),
  ]);
  return { region, layers, nearness, reaches: LAYERS.map((_, channel) => reachOf(nearness, channel)), front: new Uint16Array(front) };
}

function reachOf(nearness: DataTexture, channel: number): Reach {
  const all = Array.from(nearness.image.data as Uint16Array).filter((_, i) => i % LAYERS.length === channel);
  // Half floats above nothing are in the same order as the whole numbers they are kept in.
  const near = (half: number) => Math.max(DataUtils.fromHalfFloat(half), 1 / SKY_AWAY);
  return { nearest: near(all.reduce((most, each) => Math.max(most, each))), furthest: near(all.reduce((least, each) => Math.min(least, each))) };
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

function lookAt(of: Photographs, { ground, paving, sky }: Bare): Node<'vec4'> {
  const { region, layers } = of;
  return Fn((builder: NodeBuilder) => {
    if (isColourless(builder)) return vec4(0);
    const way = positionWorld.sub(cameraPosition).normalize().toVar();
    const moved = cameraPosition.sub(vec3(CENTRE.x, CENTRE.y, CENTRE.z)).toVar();
    // How much of the pictures a pixel of the screen takes up. Within the branches below the graphics card can't tell by itself.
    const plainly = placeIn(region, way);
    const pixel = { across: dFdx(plainly).toVar(), up: dFdy(plainly).toVar() };
    const floor = groundAlong(ground, paving, way).toVar();
    // From the nearest layer to the furthest, and no further than there is something to be seen of it.
    const seen = vec3(0).toVar();
    const open = float(1).toVar();
    LAYERS.forEach((name, layer) => If(open.greaterThan(NOTHING), () => {
      const met = metBy(way, moved, of, layer).toVar();
      const from = met.xyz.toVar();
      if (LEAFY.includes(name)) from.addAssign(stirred(from));
      const away = float(1).div(met.w).toVar();
      const at = placeIn(region, from).toVar();
      const picture = spreadOut(layers[layer]!, at, region, spreadIn(builder, away), pixel).toVar();
      const hides = picture.a.mul(inside(at)).toVar();
      seen.addAssign(hazy(picture.rgb.mul(WHITE), away).mul(hides).mul(open));
      open.mulAssign(hides.oneMinus());
    }));
    return vec4(seen.add(mix(skyAlong(sky, way), floor.rgb, floor.a).mul(open)), 1);
  })();
}

interface Pixel {
  across: Node<'vec2'>;
  up: Node<'vec2'>;
}

/** What a picture of a region has at a spot, with every point of it spread over a disc that reaches so many radians. Its colours go on past the edges of what is in it, so they count by how much of them there is. */
const spreadOut = (picture: Texture, at: Node<'vec2'>, { eitherSide, spare, lowest, highest }: Region, reach: Node<'float'>, pixel: Pixel): Node<'vec4'> => Fn(() => {
  const { height } = picture.image as ImageBitmap;
  const seen = vec4(0).toVar();
  const finest = float((highest - lowest) / height).toVar();
  const far = reach.toVar();
  If(far.greaterThan(finest), () => {
    const across = vec2(1 / (2 * (eitherSide + spare)), 1 / (highest - lowest));
    // The points are this many pixels apart, and what lies between them is in the smaller copies of it.
    const level = far.div(finest).mul(2 / Math.sqrt(POINTS)).log2().max(0).toVar();
    // One pixel of this copy is as wide as the whole disc, so if there is nothing in it and those next to it, none of the points has any.
    const whole = texture(picture, at).level(far.div(finest).mul(2).log2().ceil()).a;
    If(whole.greaterThan(NOTHING), () => {
      const total = vec4(0).toVar();
      for (const [right, up] of spots(POINTS)) {
        const each = texture(picture, at.add(vec2(right, up).mul(far).mul(across))).level(level);
        total.addAssign(vec4(each.rgb.mul(each.a), each.a));
      }
      seen.assign(vec4(total.rgb.div(total.a.max(1e-3)), total.a.div(POINTS)));
    });
  }).Else(() => { seen.assign(texture(picture, at).grad(pixel.across, pixel.up)); });
  return seen;
})();

/**
 * Which way, from where Blender stood, whatever a line of sight from the camera meets first in a layer lies, and how near it is to there. `moved` is how far the camera is from there.
 * It goes along the line from the nearest thing in the layer to the furthest, as looking again and again from the last answer never settles on a
 * wall that runs away from the camera steeply.
 */
const metBy = (way: Node<'vec3'>, moved: Node<'vec3'>, { region, nearness, reaches }: Photographs, layer: number): Node<'vec4'> => Fn(() => {
  const { nearest, furthest } = reaches[layer]!;
  const which = (['r', 'g', 'b', 'a'] as const)[layer]!;
  const along = moved.dot(way).toVar();
  const across = moved.dot(moved).sub(along.mul(along)).toVar();
  /** The way to the spot on the line that is that near to where Blender stood. */
  const towards = (near: Node<'float'>) => moved.add(way.mul(max(float(1).div(near.mul(near)).sub(across), 0).sqrt().sub(along))).normalize();
  /** How near the line is there, and how much further than what the layer has that way: from 0 on it has gone into it. */
  const tried = (near: Node<'float'>) => vec2(near, max(texture(nearness, fromTop(placeIn(region, towards(near)))).level(float(0))[which], 1 / SKY_AWAY).sub(near));

  const before = tried(float(nearest)).toVar();
  const after = before.toVar();
  const steps = moved.length().mul((nearest - furthest) / WALK.stride).ceil().clamp(1, WALK.most).toVar();
  Loop({ start: 1, end: steps.toInt(), condition: '<=' }, ({ i }) => {
    after.assign(tried(mix(float(nearest), float(furthest), float(i).div(steps))));
    If(after.y.greaterThanEqual(0), () => { Break(); });
    before.assign(after);
  });
  /** Where it would have met a flat wall between the two. */
  const between = () => mix(before.x, after.x, before.y.div(min(before.y.sub(after.y), -1e-9)).clamp(0, 1));
  Loop(WALK.closer, () => {
    const closer = tried(between()).toVar();
    If(closer.y.greaterThanEqual(0), () => { after.assign(closer); }).Else(() => { before.assign(closer); });
  });
  const near = between().toVar();
  return vec4(towards(near), near);
})();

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
