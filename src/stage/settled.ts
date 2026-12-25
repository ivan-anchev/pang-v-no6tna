import { HalfFloatType, Matrix4, Vector2, type PerspectiveCamera } from 'three';
import { Node, NodeMaterial, NodeUpdateType, QuadMesh, RenderTarget, RendererUtils, type NodeBuilder, type NodeFrame, type TextureNode } from 'three/webgpu';
import {
  Fn, OnAfterRenderPipeline, OnBeforeRenderPipeline, convertToTexture, float, floor, ivec2, luminance, mix, safeHalfFloat, select, smoothstep, texture, textureSize, uniform, uv, vec2, vec4, velocity,
} from 'three/tsl';
import { haltonSequence } from 'three/addons/math/Halton.js';
import { clipAABB, flickerReduction, sampleCurrentDepth } from 'three/addons/tsl/utils/TAAUtils.js';
import { Reprojection } from 'three/addons/utils/Reprojection.js';

/** How far apart in depth neighbours have to be to make an edge, as the graphics card keeps depth. */
const EDGE = 0.001;
/** How many pixels something has to move between two pictures to count as moving. */
const MOVING = 0.05;
/** How many looks at a spot are averaged at most. Each new one takes the place of an older one from there. Far fewer, and hair frays. */
const LOOKS = 11;
/** What a first guess at a spot counts for beside a true look: it is only what lies round about. */
const GUESS = 0.35;
/** Moving this many pixels between two pictures, something is taken from the newest one alone. */
const TOO_FAST = 128;
/** How far from what the newest picture has round about an older colour may lie, in standard deviations: for what is still, and for what is too fast. */
const TOLERANCE = { still: 1, fast: 0.5 };
/** The pixels looked at round each: itself, then its neighbours. */
const ROUND = [[0, 0], [-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]] as const;
/** What was there before is gone for good once it was nearer by this share of the distance. Less can be the edge of one leaf or the next. */
const GONE = 0.15;
/** Two pixels this near each other in distance, as a share of it, show the same thing. */
const ALIKE = 0.08;
/** How far round a spot has to be free of movement for it to be still, in pixels. A beard is see-through, so how it moves is known only from the skin next to it. */
const REACH = 5;
const ABOUT = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]] as const;
/** After how many pictures without movement a spot counts as still. Sooner, and the last trace of a fist would be held on to as if it were a leaf. */
const STILL_AFTER = 12;
/** Where within a pixel each picture looks, one after another. */
const JITTERS = haltonSequence(2, 3, 32).map(([x, y]) => new Vector2(x! - 0.5, y! - 0.5));

/** What a picture is settled from. */
interface Taken {
  /** The newest picture, with as many pixels as there was time for. */
  picture: TextureNode<'vec4'>;
  /** How far off everything in it is and how it moved, at the size of the screen. */
  depth: TextureNode<'vec4'>;
  movement: TextureNode<'vec4'>;
  camera: PerspectiveCamera;
}

/**
 * Builds a sharp, smooth picture the size of the screen out of the newest one and all those before. Each looks at a
 * slightly different spot within every pixel, so together they know more than any one of them, even when they are smaller
 * than the screen. How large the newest is can change from one to the next without starting over.
 *
 * It does as TAAUNode of three.js does, with two differences. What moves is read out of the last picture with a filter
 * that keeps it sharp: a plain blend of four pixels softens it a little each time, and a man who only sways would look
 * out of focus in front of stone that stands still. And old colours of thin things are held on to only where nothing moves.
 */
export class Settled extends Node<'vec4'> {
  static get type(): string {
    return 'Settled';
  }

  /** How much further off something may be than what was there before, to not count as uncovered since. */
  readonly uncovered = uniform(0);
  private readonly jitter = uniform(new Vector2());
  private readonly nearAndFar = uniform(new Vector2());
  private readonly targets = ['new', 'old'].map((name) => {
    const target = new RenderTarget(1, 1, { depthBuffer: false, type: HalfFloatType });
    target.texture.name = `Settled / ${name}`;
    return target;
  });
  private readonly old: TextureNode<'vec4'> = texture(this.targets[1]!.texture);
  private readonly settled: TextureNode<'vec4'> = texture(this.targets[0]!.texture);
  private readonly settling = new NodeMaterial();
  private readonly starting = new NodeMaterial();
  private readonly quad = new QuadMesh(this.settling);
  private readonly reprojection: Reprojection;
  private readonly unshaken = new Matrix4();
  private readonly size = new Vector2();
  private turn = 0;
  private isShaken = false;

  constructor(private readonly taken: Taken) {
    super('vec4');
    this.updateBeforeType = NodeUpdateType.FRAME;
    this.reprojection = new Reprojection(taken.depth, taken.movement, taken.camera);
  }

  override updateBefore({ renderer }: NodeFrame): undefined {
    if (!renderer) return;
    const { camera } = this.taken;
    this.nearAndFar.value.set(camera.near, camera.far);
    const before = RendererUtils.saveRendererState(renderer);
    RendererUtils.resetRendererState(renderer, before);
    const isNew = this.fit(renderer.getDrawingBufferSize(this.size));
    this.targets.reverse();
    const [into, from] = this.targets as [RenderTarget, RenderTarget];
    this.old.value = from.texture;
    this.settled.value = into.texture;
    if (isNew) this.draw(renderer, this.starting, from);
    this.draw(renderer, this.settling, into);
    this.reprojection.update(renderer);
    RendererUtils.restoreRendererState(renderer, before);
  }

  override setup(builder: NodeBuilder): Node<'vec4'> {
    const { picture, depth, movement } = this.taken;
    for (const each of [depth, movement, picture]) each.build(builder);
    OnBeforeRenderPipeline(() => this.shake());
    OnAfterRenderPipeline(() => this.holdStill());
    this.settling.fragmentNode = Fn(() => this.settle())();
    this.starting.fragmentNode = vec4(picture.sample(uv()).rgb, 0);
    return this.settled;
  }

  override dispose(): void {
    super.dispose();
    for (const each of [...this.targets, this.settling, this.starting, this.reprojection]) each.dispose();
  }

  /** Whether the screen has changed size, so that there is nothing to go on from. */
  private fit({ width, height }: Vector2): boolean {
    const isNew = this.targets.some((target) => target.width !== width || target.height !== height);
    for (const target of this.targets) target.setSize(width, height);
    return isNew;
  }

  private draw(renderer: NonNullable<NodeFrame['renderer']>, material: NodeMaterial, into: RenderTarget): void {
    renderer.setRenderTarget(into);
    this.quad.material = material;
    this.quad.render(renderer);
    renderer.setRenderTarget(null);
  }

  /** Has the camera look at the next spot within each pixel. How things move is worked out as if it didn't. */
  private shake(): void {
    // Every shader that shows the settled picture asks for this, and once is enough.
    if (this.isShaken) return;
    this.isShaken = true;
    const { camera, picture } = this.taken;
    const { width, height } = picture.value.image as { width: number; height: number };
    const jitter = JITTERS[this.turn++ % JITTERS.length]!;
    this.jitter.value.copy(jitter);
    this.unshaken.copy(camera.projectionMatrix);
    velocity.setProjectionMatrix(this.unshaken);
    camera.projectionMatrix.premultiply(new Matrix4().makeTranslation((-2 * jitter.x) / width, (2 * jitter.y) / height, 0));
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  }

  private holdStill(): void {
    if (!this.isShaken) return;
    this.isShaken = false;
    const { camera } = this.taken;
    camera.projectionMatrix.copy(this.unshaken);
    camera.projectionMatrixInverse.copy(this.unshaken).invert();
    velocity.setProjectionMatrix(null);
  }

  private settle(): Node<'vec4'> {
    const { movement } = this.taken;
    const sharp = vec2(textureSize(movement, 0)).toConst();
    const { closest, furthest, texel } = this.nearest(sharp);
    const before = this.reprojection.getHistoryUV(uv(), texel).toConst();
    const depthBefore = this.reprojection.getPreviousDepth(before, this.nearAndFar).toConst();
    const pixelsMoved = (at: Node<'vec2'>): Node<'float'> => movement.sample(at).xy.mul(0.5).mul(sharp).length();
    const pixels = pixelsMoved(texel.add(0.5).div(sharp)).toConst();
    const isMoving = pixels.greaterThan(MOVING).toConst();
    const isEdge = furthest.sub(closest).greaterThan(EDGE);
    const isUncovered = closest.sub(depthBefore).greaterThan(this.uncovered);
    const wasSeen = before.greaterThanEqual(0).all().and(before.lessThanEqual(1).all()).toConst();
    const isGone = depthBefore.oneMinus().greaterThan(closest.oneMinus().mul(1 + GONE));
    const hasPast = wasSeen.and(isGone.not()).and(isMoving.or(isEdge).or(isUncovered.not())).toConst();

    const { colour, mean, deviation, weight } = this.newest(hasPast);
    const speed = pixels.div(TOO_FAST).saturate().toConst();
    const allowed = deviation.mul(mix(TOLERANCE.fast, TOLERANCE.still, speed.oneMinus().pow2())).toConst();
    const past = safeHalfFloat(sharply(this.old, before)).toConst();
    const likely = clipAABB(mean, past, mean.sub(allowed), mean.add(allowed));
    // Something thin comes and goes from one picture to the next, as each looks elsewhere. Where nothing has moved, its old colour still holds.
    const around = luminance(mean.rgb).toConst();
    const thin = smoothstep(0, 0.2, luminance(colour.rgb).sub(around).abs().div(around));
    const fastestAbout = ABOUT.map(([x, y]) => pixelsMoved(uv().add(vec2(x, y).mul(REACH).div(sharp)))).reduce((fastest, each) => fastest.max(each), pixels);
    const isStill = wasSeen.and(fastestAbout.lessThanEqual(MOVING)).and(closest.sub(depthBefore).abs().lessThanEqual(this.uncovered));
    const known = recall(this.old, before);
    const calm = select(isStill, known.calm.add(1).min(STILL_AFTER), 0).toConst();
    const kept = mix(likely, past, calm.greaterThanEqual(STILL_AFTER).select(thin, 0));
    // All looks count alike, however many there have been, so what has just come into view is sharp in a few pictures.
    const looks = select(hasPast, known.looks.add(weight).min(LOOKS), GUESS).toConst();
    const share = select(hasPast, weight.div(looks).add(speed).saturate(), 1);
    return vec4(flickerReduction(colour, kept, share).rgb, remember(looks, calm));
  }

  /** The nearest of the nine pixels round about, whose movement counts for this one too, so that edges move with what they belong to. */
  private nearest(sharp: Node<'vec2'>) {
    const found = sampleCurrentDepth(this.taken.depth, floor(uv().mul(sharp)), this.nearAndFar);
    return { closest: found.get('closestDepth'), furthest: found.get('farthestDepth'), texel: found.get('closestPositionTexel') };
  }

  /** What the newest picture has at this spot, and how colours vary round about. Its pixels count by how near they looked. */
  private newest(hasPast: Node<'bool'>) {
    const { picture, depth } = this.taken;
    const size = vec2(textureSize(picture, 0)).toConst();
    // One less its depth is as good as one over how far off something is.
    const nearness = (place: Node<'vec2'>): Node<'float'> => depth.sample(place).r.oneMinus();
    const own = nearness(uv()).toConst();
    const at = uv().mul(size).toConst();
    const closest = at.sub(this.jitter.add(0.5)).round().toConst();
    // Its pixels may be larger than the screen's. With a past to fill the gaps, each speaks only for as much as a pixel of the screen.
    const finer = select(hasPast, vec2(textureSize(this.old, 0)).div(size).min(1.99), vec2(1)).toConst();
    const [sum, weights, first, second] = [vec4(0).toVar(), float(0).toVar(), vec4(0).toVar(), vec4(0).toVar()];
    const [least, most] = [vec4(1e5).toVar(), vec4(-1e5).toVar()];
    for (const [x, y] of ROUND) {
      const tap = closest.add(vec2(x, y));
      const away = at.sub(tap.add(this.jitter).add(0.5)).mul(finer);
      // A pixel without a past would take on the colour of whatever just moved off it, so then only those as far off as it is count.
      const isAlike = nearness(tap.add(0.5).div(size)).sub(own).abs().lessThan(own.mul(ALIKE));
      const weight = lanczos(away.dot(away)).mul(select(hasPast.or(isAlike), 1, 0)).toConst();
      const seen = safeHalfFloat(picture.load(ivec2(tap.clamp(vec2(0), size.sub(1))))).toConst();
      sum.addAssign(seen.mul(weight));
      weights.addAssign(weight);
      first.addAssign(seen);
      second.addAssign(seen.mul(seen));
      least.assign(least.min(seen));
      most.assign(most.max(seen));
    }
    const mean = first.div(ROUND.length).toConst();
    const isCovered = weights.greaterThan(1e-5);
    return {
      colour: select(isCovered, sum.div(weights.max(1e-5)).clamp(least, most), mean).toConst(),
      mean,
      deviation: second.div(ROUND.length).sub(mean.mul(mean)).max(0).sqrt().toConst(),
      weight: select(isCovered, weights.mul(finer.x).mul(finer.y), 0),
    };
  }
}

/** Keeps two numbers where a picture has its opacity: how many looks its colour is made of, to an eighth, and for how many pictures it has been calm there. */
const EIGHTHS = 8;
const APART = 16;
const remember = (looks: Node<'float'>, calm: Node<'float'>): Node<'float'> => looks.mul(EIGHTHS).round().div(EIGHTHS).add(calm.mul(APART));

function recall(picture: TextureNode<'vec4'>, at: Node<'vec2'>): { looks: Node<'float'>; calm: Node<'float'> } {
  const size = vec2(textureSize(picture, 0)).toConst();
  // Between two pixels the numbers would mean nothing.
  const both = picture.load(ivec2(at.mul(size).clamp(vec2(0), size.sub(1)))).a.toConst();
  return { looks: both.mod(APART), calm: floor(both.div(APART)) };
}

/** A Lanczos filter two pixels wide, by the square of the distance, as FSR 2 comes near it. */
function lanczos(squared: Node<'float'>): Node<'float'> {
  const taper = squared.mul(0.25).oneMinus().max(0).toConst();
  return squared.oneMinus().mul(taper).mul(taper).mul(taper);
}

/** Reads between the pixels of a picture along a Catmull-Rom curve, which keeps it sharp: sixteen pixels in five looks, leaving out the corners. */
function sharply(picture: TextureNode<'vec4'>, at: Node<'vec2'>): Node<'vec4'> {
  const size = vec2(textureSize(picture, 0)).toConst();
  const place = at.mul(size).toConst();
  const middle = floor(place.sub(0.5)).add(0.5).toConst();
  const f = place.sub(middle).toConst();
  const w0 = f.mul(f.mul(f.mul(-0.5).add(1)).sub(0.5)).toConst();
  const w1 = f.mul(f).mul(f.mul(1.5).sub(2.5)).add(1).toConst();
  const w2 = f.mul(f.mul(f.mul(-1.5).add(2)).add(0.5)).toConst();
  const w3 = f.mul(f).mul(f.mul(0.5).sub(0.5)).toConst();
  const inner = w1.add(w2).toConst();
  const [p0, p1, p3] = [middle.sub(1).div(size).toConst(), middle.add(w2.div(inner)).div(size).toConst(), middle.add(2).div(size).toConst()];
  const looks: [Node<'vec2'>, Node<'float'>][] = [
    [p1, inner.x.mul(inner.y)], [vec2(p1.x, p0.y), inner.x.mul(w0.y)], [vec2(p0.x, p1.y), w0.x.mul(inner.y)],
    [vec2(p3.x, p1.y), w3.x.mul(inner.y)], [vec2(p1.x, p3.y), inner.x.mul(w3.y)],
  ];
  const [sum, total] = [vec4(0).toVar(), float(0).toVar()];
  for (const [spot, weight] of looks) {
    sum.addAssign(picture.sample(spot).mul(weight));
    total.addAssign(weight);
  }
  return sum.div(total).max(0);
}

/** Settles `taken` over the pictures before it. */
export const settle = (taken: Omit<Taken, 'picture'> & { picture: Node<'vec4'> }): Settled => new Settled({ ...taken, picture: convertToTexture(taken.picture) as TextureNode<'vec4'> });
