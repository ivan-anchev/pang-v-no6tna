import { HalfFloatType, Mesh, UnsignedByteType, Vector2, type Object3D, type PerspectiveCamera } from 'three';
import { RenderPipeline, type Node, type PassNode, type RTTNode, type WebGPURenderer } from 'three/webgpu';
import {
  builtinIndirectDiffuseContext, builtinShadowContext, context, lightTargetDirection, mix, mrt, normalView, packNormalToRGB, pass, perspectiveDepthToViewZ, rtt, sample, screenUV, smoothstep, uniform, unpackRGBToNormal,
  vec3, vec4, velocity, velocityViewZ,
} from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { temporalDenoise } from 'three/addons/tsl/display/DenoiseNode.js';
import { reprojectedBeauty } from 'three/addons/tsl/display/ReprojectedBeautyNode.js';
import { ssgi } from 'three/addons/tsl/display/SSGINode.js';
import { sss } from 'three/addons/tsl/display/SSSNode.js';
import { AIR, AIR_EASES, AIR_SCALE, FLYING, SPREADS, filmAir, softened } from './air';
import { develop, undeveloped } from './film';
import { grade } from './grade';
import { CARES, type Care } from './care';
import { eased } from './eased';
import { filmed, nearBlur, type Focus } from './lens';
import { LongLens } from './long-lens';
import { smoothMovingEdges } from './moving-edges';
import { Pace, type Moment } from './pace';
import { settle, type Settled } from './settled';
import { sharpened } from './sharpened';
import type { Picked } from './picked';
import { smear } from './shutter';
import type { Stage } from './stage';
import { COLOURLESS, StrandsPass, withTraces } from './traces';
import { widened } from './widened';

/** Most pixels lit each frame. A sharper screen gets its extra ones from the frames before. */
const MOST_PIXELS = 1920 * 1200;
/** A screen with more pixels to a point of the page than this looks no sharper. */
const MOST_TO_A_POINT = 2;
/** A card that can't keep up gets no more than so many pictures at once: the one it draws, and the next. */
const MOST_UNDERWAY = 2;
/** The light between surfaces is worked out for one pixel in four, then spread over its neighbours. */
const BOUNCE_SCALE = 0.5;
/** How much further off something has to be than what the last picture shows in its place, to count as uncovered since: a share of its distance. */
const UNCOVERED = 0.004;

/** How much of the detail that smoothing takes is given back: 0 for all it can, 2 for hardly any. */
const SHARPENING = 0.3;
/** How far behind what is filmed everything is still sharp, in metres. */
const DEEP = 2.5;
/** The brightest spots shine over their edges: how much, how far and from which brightness on. */
const GLOW = { strength: 0.05, reach: 0.4, from: 1.3 };
/** The pixels round the rim never quite forget the pictures before, so the ones just inside stand in for them. A share of the width and height. */
const RIM = 0.002;

/** The shadows right where things touch, which are too small for the key light's own: how far they reach and how thick whatever throws them is taken to be, in metres. A surface has them `from` where so much of the light falls on it, and `all` of them from there. */
const CONTACT = { reach: 0.1, thickness: 0.03, from: 0.5, all: 0.8 };
/** How finely whatever throws them is looked for, as a share of the pixels on the way there. Up `close`, in metres, every pixel counts: the rim of a pair of glasses is only three wide, and where it is stepped over the sun shines through as a dot. */
const LOOKS_FOR_IT = { close: 3.3, there: 1, elsewhere: 0.5 };

/** How the light between surfaces is gathered. `strength` and `darkness` make balls in the square come out as Blender has them. */
const BOUNCE = { slices: 1, steps: 8, radius: 4, thickness: 0.3, strength: 3, darkness: 1.4 };

/**
 * Takes the picture. A first pass sees what is where and how it moved. From that and the last picture comes the light
 * that surfaces throw onto each other, and how little gets into the corners. The second pass lights the scene with
 * both, and the frames before smooth its edges, or for what moves too fast for them, the pixels round about.
 */
export class Picture {
  private readonly pipeline: RenderPipeline;
  private readonly bounced = uniform(1);
  private readonly seen: PassNode;
  private readonly strands: StrandsPass;
  private readonly lit: PassNode;
  private readonly floating: PassNode;
  private readonly flying: PassNode;
  private readonly air: RTTNode;
  private readonly gathered;
  private readonly contact;
  private readonly noisy;
  private readonly settled: Settled;
  private readonly filming: readonly (StrandsPass | RTTNode)[];
  private readonly sharpUpTo = uniform(1);
  /** 0 right behind a cut. How things have moved since the picture before means nothing then, and would smear all of it. */
  private readonly smears = uniform(1);
  private readonly focus = { distance: uniform(1), aperture: uniform(0), lens: uniform(1) };
  /** How large the picture is on the page. */
  private readonly size = new Vector2();
  private readonly shadows: Vector2;
  private readonly fullShadows: number;
  private readonly pace = new Pace(CARES.length);
  private care: Care = CARES[0];
  /** Whether late pictures are taken for too costly ones. Off while something else holds up the page, such as loading. */
  keepsPace = true;
  private takenAt = 0;
  /** How long the graphics card took over the last picture that is done, in seconds, and how many it has yet to finish. */
  private drawnIn = 0;
  private underway = 0;

  constructor(private readonly renderer: WebGPURenderer, { scene, key }: Stage, private readonly camera: PerspectiveCamera) {
    this.shadows = key.shadow.mapSize;
    this.fullShadows = this.shadows.x;
    const seen = pass(scene, camera, { type: UnsignedByteType });
    seen.setMRT(mrt({ output: packNormalToRGB(normalView), velocity: vec3(velocity, velocityViewZ) }));
    seen.getTexture('velocity').type = HalfFloatType;
    seen.transparent = false;
    seen.setLayers(withTraces());
    seen.contextNode = context(COLOURLESS);
    const [depth, movement] = [seen.getTextureNode('depth'), seen.getTextureNode('velocity')];
    const normal = sample((at) => unpackRGBToNormal(seen.getTextureNode().sample(at)));

    const lit = pass(scene, camera, { type: HalfFloatType });
    const [floating, flying] = [filmAir(scene, camera, depth, AIR), filmAir(scene, camera, depth, FLYING)];
    const { distance, lens } = this.focus;
    const longLens = new LongLens(this.sharpUpTo, lens);
    const air = rtt(softened(floating.getTextureNode(), lens.div(distance).mul(SPREADS)));
    const specks = flying.getTextureNode();
    [this.seen, this.lit, this.floating, this.flying, this.air] = [seen, lit, floating, flying, air];
    this.gathered = ssgi(rtt(reprojectedBeauty(lit, seen)), depth, normal, camera);
    this.gathered.sliceCount.value = BOUNCE.slices;
    this.gathered.stepCount.value = BOUNCE.steps;
    this.gathered.radius.value = BOUNCE.radius;
    this.gathered.thickness.value = BOUNCE.thickness;
    this.gathered.giIntensity.value = BOUNCE.strength;
    this.noisy = rtt(vec4(this.gathered.getGINode().rgb, this.gathered.getAONode().r), null, null, { resolutionScale: BOUNCE_SCALE });
    const smooth = widened(temporalDenoise(this.noisy, { depth, normal, camera, velocity: movement, alpha: true }).getTextureNode(), depth);
    // Deepened only once smooth: before, it would deepen the noise too.
    const open = smooth.a.pow(BOUNCE.darkness);
    this.contact = sss(depth, camera, key);
    this.contact.maxDistance.value = CONTACT.reach;
    this.contact.thickness.value = CONTACT.thickness;
    this.contact.useTemporalFiltering = true;
    // Where the light only grazes a surface, the surface itself would be in the way.
    const square = smoothstep(CONTACT.from, CONTACT.all, normalView.dot(lightTargetDirection(key)));
    const touched = builtinShadowContext(mix(1, this.contact.getTextureNode().sample(screenUV).r, square), key);
    lit.contextNode = builtinIndirectDiffuseContext(mix(vec4(0), vec4(smooth.rgb.mul(Math.PI), open.oneMinus()), this.bounced), context(touched, longLens.told));

    this.settled = settle({ picture: lit.getTextureNode(), depth, movement, camera });
    this.pipeline = new RenderPipeline(renderer);
    this.pipeline.outputColorTransform = false;
    const [near, far] = [uniform(camera.near), uniform(camera.far)];
    const awayAt = (at: Node<'vec2'>) => perspectiveDepthToViewZ(depth.sample(at).r, near, far).negate();
    const steadyAwayAt = (at: Node<'vec2'>) => awayAt(at.sub(this.settled.aside));
    const asked = nearBlur(steadyAwayAt, this.focus);
    const strands = new StrandsPass(scene, camera, key, (draw) => this.settled.steady(draw), asked);
    const film = filmed(longLens.soften(this.settled.picture, awayAt), { awayAt: steadyAwayAt, strands: strands.strands }, this.focus);
    this.strands = strands;
    this.filming = [asked, strands, ...film.passes];
    const still = rtt(film.picture);
    const inAir = (solid: Node<'vec4'>) => vec4(over(specks, over(eased(air, AIR_EASES), solid.rgb)), 1);
    // What shines is so wide that nobody sees whether it is smeared.
    const glow = bloom(inAir(undeveloped(still)), GLOW.strength, GLOW.reach, GLOW.from);
    const edged = rtt(smoothMovingEdges(develop(inAir(smear(still, movement, awayAt, this.smears)).add(glow)), movement));
    this.pipeline.outputNode = grade(sharpened(edged, SHARPENING, RIM));
  }

  /** Whether surfaces light each other. Off, every corner gets the same light from all round. */
  set bounce(on: boolean) {
    this.bounced.value = on ? 1 : 0;
  }

  /**
   * Builds the shaders and takes a first picture. Left to that picture, the page stands still for eight seconds in a
   * browser that hasn't kept them from before. Lighting the scene takes what the pass before has seen, so that one's
   * have to be there first, or it is drawn and they are built all in one go.
   */
  async prepare(focus: Focus): Promise<void> {
    for (const each of this.passes) await this.build(each);
    this.take(focus);
    await drawn(this.renderer);
  }

  /**
   * Gets others in the scene ready to be seen, while pictures of it go on being taken. All they are lit with is built
   * before any of them is there. Their shadows can't be, so they come in one part at a time, each with the next picture.
   * Wherever the camera looks meanwhile, everything counts as in front of it.
   */
  async getReadyFor(newcomers: readonly Object3D[]): Promise<void> {
    const parts = newcomers.flatMap(drawnPartsOf);
    const show = (visible: boolean) => parts.forEach((part) => (part.visible = visible));
    const leftOut = parts.filter(({ frustumCulled }) => frustumCulled);
    for (const part of leftOut) part.frustumCulled = false;
    for (const each of this.passes) {
      show(true);
      // It looks through the scene at once, and only what comes of that takes a while.
      const built = this.build(each);
      show(false);
      await built;
    }
    for (const part of parts.filter(({ castShadow }) => castShadow)) {
      part.visible = true;
      await nextPicture();
    }
    show(true);
    await nextPicture();
    for (const part of leftOut) part.frustumCulled = true;
  }

  /** In the order they are taken, each with what the ones before have seen. */
  private get passes(): readonly PassNode[] {
    return [this.seen, this.lit, this.strands, this.floating, this.flying];
  }

  /** Builds the shaders of all that is seen in one pass. Three.js forgets that a pass can have layers of its own. */
  private build(each: PassNode): Promise<void> {
    const { layers } = this.camera;
    const { mask } = layers;
    layers.mask = each.getLayers()?.mask ?? mask;
    const built = each.compileAsync(this.renderer);
    layers.mask = mask;
    return built;
  }

  /** Makes the picture so large, in points of the page. */
  resize(width: number, height: number): void {
    this.size.set(width, height);
    this.fit();
  }

  get picked(): Picked {
    return this.pace.picked;
  }

  /** How good it is to be from now on. */
  set picked(picked: Picked) {
    this.pace.picked = picked;
  }

  /** How many of the men's hairs are worth drawing from afar, as a share of them all. */
  get hairs(): number {
    return this.care.hairs;
  }

  /** Whether the men's clothes are to be drawn from afar with only their outline and largest folds. */
  get sparseClothes(): boolean {
    return this.care.sparseClothes;
  }

  /** Gives everything the size that the care taken over it allows. */
  private fit(): void {
    const { size, bounce, shadows } = this.care;
    const { x: width, y: height } = this.size;
    const sharpest = Math.min(devicePixelRatio, MOST_TO_A_POINT);
    const litOf = (toAPoint: number) => Math.min(1, Math.sqrt(MOST_PIXELS / (width * height)) / toAPoint);
    // Only the best picture has more pixels than are lit.
    const toAPoint = size === 1 ? sharpest : sharpest * litOf(sharpest) * size;
    this.renderer.setPixelRatio(toAPoint);
    this.renderer.setSize(width, height);
    const lit = litOf(toAPoint);
    for (const each of [this.seen, this.strands, this.lit, this.flying]) each.setResolutionScale(lit);
    for (const each of [this.floating, this.air]) each.setResolutionScale(lit * AIR_SCALE);
    this.gathered.resolutionScale = lit * BOUNCE_SCALE * bounce;
    this.noisy.setResolutionScale(lit * BOUNCE_SCALE * bounce);
    this.shadows.setScalar(this.fullShadows * shadows);
  }

  /** Takes a picture with the lens set like that, at such a `moment`. */
  take({ distance, aperture }: Focus, moment: Moment = 'calm'): void {
    const from = performance.now();
    this.keepPace(from, moment);
    // Depth is kept as the graphics card has it, which changes ever less the further off things are.
    this.settled.uncovered.value = (UNCOVERED * this.camera.near) / distance;
    this.sharpUpTo.value = distance + DEEP;
    this.smears.value = moment === 'cut' ? 0 : 1;
    this.contact.quality.value = distance < LOOKS_FOR_IT.close ? LOOKS_FOR_IT.there : LOOKS_FOR_IT.elsewhere;
    this.focus.distance.value = distance;
    this.focus.aperture.value = aperture;
    for (const each of this.filming) each.autoUpdate = aperture > 0;
    this.focus.lens.value = 1 / (2 * Math.tan((this.camera.fov * Math.PI) / 360));
    this.pipeline.render();
    void this.time(from);
  }

  /** Whether the graphics card can't keep up. Another picture now would only have to wait in line, and all that is done with the keys would show that much later. */
  get isBehind(): boolean {
    return this.pace.isBeaten && this.underway >= MOST_UNDERWAY;
  }

  /** Notes when the graphics card is done with a picture that was begun at `from`. */
  private async time(from: number): Promise<void> {
    this.underway++;
    await drawn(this.renderer);
    this.underway--;
    this.drawnIn = (performance.now() - from) / 1000;
  }

  /** Takes less care over pictures while they come too late. */
  private keepPace(now: number, moment: Moment): void {
    if (this.keepsPace && this.takenAt > 0) this.pace.tell({ after: (now - this.takenAt) / 1000, drawnIn: this.drawnIn, moment });
    this.takenAt = now;
    const care = CARES[this.pace.step]!;
    if (care === this.care) return;
    this.care = care;
    this.fit();
  }
}

/** A layer whose colours are already as strong as there is of it, in front of something. */
const over = (layer: Node<'vec4'>, behind: Node<'vec3'>): Node<'vec3'> => behind.mul(layer.a.oneMinus()).add(layer.rgb);

function drawnPartsOf(object: Object3D): Object3D[] {
  const parts: Object3D[] = [];
  object.traverseVisible((part) => part instanceof Mesh && parts.push(part));
  return parts;
}

const nextPicture = () => new Promise((goOn) => requestAnimationFrame(goOn));

/** Waits until the graphics card has drawn everything asked of it. Three.js keeps the card, but leaves it out of its types. */
async function drawn({ backend }: WebGPURenderer): Promise<void> {
  if ('device' in backend && backend.device instanceof GPUDevice) await backend.device.queue.onSubmittedWorkDone();
}
