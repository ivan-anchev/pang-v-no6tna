import { HalfFloatType, Mesh, UnsignedByteType, Vector2, type Object3D, type PerspectiveCamera } from 'three';
import { RenderPipeline, type Node, type PassNode, type RTTNode, type TextureNode, type WebGPURenderer } from 'three/webgpu';
import {
  builtinIndirectDiffuseContext, builtinShadowContext, context, lightTargetDirection, mix, mrt, normalView, packNormalToRGB, pass, perspectiveDepthToViewZ, rtt, sample, screenUV, smoothstep, uniform, unpackRGBToNormal,
  vec3, vec4, velocity, velocityViewZ,
} from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { temporalDenoise } from 'three/addons/tsl/display/DenoiseNode.js';
import { reprojectedBeauty } from 'three/addons/tsl/display/ReprojectedBeautyNode.js';
import { ssgi } from 'three/addons/tsl/display/SSGINode.js';
import { sss } from 'three/addons/tsl/display/SSSNode.js';
import { AIR, AIR_SCALE, FLYING, SPREADS, filmAir, softened } from './air';
import { develop, developedToGoBack, undeveloped } from './film';
import { grade } from './grade';
import { filmed, type Focus } from './lens';
import { LongLens } from './long-lens';
import { smoothMovingEdges } from './moving-edges';
import { Pace } from './pace';
import { settle, type Settled } from './settled';
import { sharpened } from './sharpened';
import { smear } from './shutter';
import type { Stage } from './stage';
import { COLOURLESS, withTraces } from './traces';
import { widened } from './widened';

/** Most pixels lit each frame. A sharper screen gets its extra ones from the frames before, and so does any screen while there is no time for this many. */
const MOST_PIXELS = 1920 * 1200;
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
const CONTACT = { reach: 0.1, thickness: 0.03, from: 0.15, all: 0.45 };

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
  private readonly lit: PassNode;
  private readonly floating: PassNode;
  private readonly flying: PassNode;
  private readonly air: RTTNode;
  private readonly gathered;
  private readonly noisy;
  private readonly settled: Settled;
  private readonly filming: readonly RTTNode[];
  private readonly sharpUpTo = uniform(1);
  private readonly focus = { distance: uniform(1), aperture: uniform(0), lens: uniform(1) };
  private readonly size = new Vector2();
  private readonly pace = new Pace();
  /** Whether late pictures are taken for too large ones. Off while something else holds up the page, such as loading. */
  keepsPace = true;
  private takenAt = 0;
  /** How much of the screen's width and height is lit when there is time for all of it. */
  private fullSize = 1;

  constructor(private readonly renderer: WebGPURenderer, { scene, key }: Stage, private readonly camera: PerspectiveCamera) {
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
    const { distance, aperture, lens } = this.focus;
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
    const contact = sss(depth, camera, key);
    contact.maxDistance.value = CONTACT.reach;
    contact.thickness.value = CONTACT.thickness;
    contact.useTemporalFiltering = true;
    // Where the light only grazes a surface, the surface itself would be in the way.
    const square = smoothstep(CONTACT.from, CONTACT.all, normalView.dot(lightTargetDirection(key)));
    const touched = builtinShadowContext(mix(1, contact.getTextureNode().sample(screenUV).r, square), key);
    lit.contextNode = builtinIndirectDiffuseContext(mix(vec4(0), vec4(smooth.rgb.mul(Math.PI), open.oneMinus()), this.bounced), context(touched, longLens.told));

    this.settled = settle({ picture: lit.getTextureNode(), depth, movement, camera });
    this.pipeline = new RenderPipeline(renderer);
    this.pipeline.outputColorTransform = false;
    const [near, far] = [uniform(camera.near), uniform(camera.far)];
    const awayAt = (at: Node<'vec2'>) => perspectiveDepthToViewZ(depth.sample(at).r, near, far).negate();
    const film = filmed(longLens.soften(this.settled.picture, awayAt), awayAt, lens, distance, aperture);
    this.filming = film.passes;
    const still = rtt(developedToGoBack(film.picture));
    const inAir = (solid: Node<'vec4'>) => vec4(over(specks, over(air, solid.rgb)), 1);
    // What shines is so wide that nobody sees whether it is smeared.
    const glow = bloom(inAir(undeveloped(still)), GLOW.strength, GLOW.reach, GLOW.from);
    const edged = rtt(smoothMovingEdges(develop(inAir(smear(still, movement, awayAt)).add(glow)), movement));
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
    return [this.seen, this.lit, this.floating, this.flying];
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

  /** Call when the canvas has changed size. */
  resize(): void {
    const { width, height } = this.renderer.getDrawingBufferSize(this.size);
    this.fullSize = Math.min(1, Math.sqrt(MOST_PIXELS / (width * height)));
    this.seen.setResolutionScale(this.fullSize);
    this.floating.setResolutionScale(this.fullSize * AIR_SCALE);
    this.flying.setResolutionScale(this.fullSize);
    this.air.setResolutionScale(this.fullSize * AIR_SCALE);
    this.gathered.resolutionScale = this.fullSize * BOUNCE_SCALE;
    this.noisy.setResolutionScale(this.fullSize * BOUNCE_SCALE);
  }

  /** Takes a picture with the lens set like that. */
  take({ distance, aperture }: Focus): void {
    this.keepPace();
    // Depth is kept as the graphics card has it, which changes ever less the further off things are.
    this.settled.uncovered.value = (UNCOVERED * this.camera.near) / distance;
    this.sharpUpTo.value = distance + DEEP;
    this.focus.distance.value = distance;
    this.focus.aperture.value = aperture;
    for (const each of this.filming) each.autoUpdate = aperture > 0;
    this.focus.lens.value = 1 / (2 * Math.tan((this.camera.fov * Math.PI) / 360));
    this.pipeline.render();
  }

  /** Lights fewer pixels while pictures come too late. What is where, and how it moved, is still seen in full. */
  private keepPace(): void {
    const now = performance.now();
    if (this.keepsPace && this.takenAt > 0) this.pace.tell((now - this.takenAt) / 1000);
    this.takenAt = now;
    this.lit.setResolutionScale(this.fullSize * this.pace.size);
  }
}

/** A layer whose colours are already as strong as there is of it, in front of something. */
const over = (layer: TextureNode<'vec4'>, behind: Node<'vec3'>): Node<'vec3'> => behind.mul(layer.a.oneMinus()).add(layer.rgb);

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
