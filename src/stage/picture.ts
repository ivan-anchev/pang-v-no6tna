import { HalfFloatType, Mesh, UnsignedByteType, Vector2, type Object3D, type PerspectiveCamera, type Scene } from 'three';
import { RenderPipeline, type Node, type PassNode, type WebGPURenderer } from 'three/webgpu';
import {
  Fn, builtinIndirectDiffuseContext, mix, mrt, normalView, packNormalToRGB, pass, perspectiveDepthToViewZ, rtt, sample, uniform, unpackRGBToNormal,
  uv, vec3, vec4, velocity, velocityViewZ,
} from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { temporalDenoise } from 'three/addons/tsl/display/DenoiseNode.js';
import { reprojectedBeauty } from 'three/addons/tsl/display/ReprojectedBeautyNode.js';
import { sharpen } from 'three/addons/tsl/display/SharpenNode.js';
import { ssgi } from 'three/addons/tsl/display/SSGINode.js';
import { taau } from 'three/addons/tsl/display/TAAUNode.js';
import { AIR_SCALE, SPREADS, filmAir, softened } from './air';
import { develop } from './film';
import { grade } from './grade';
import { filmed, focusOn, smear, type Focus } from './lens';
import { smoothMovingEdges } from './moving-edges';
import { keepDetailInMotion } from './sharp-history';
import { widened } from './widened';

/** Most pixels lit each frame. A sharper screen gets its extra ones from the frames before. */
const MOST_PIXELS = 1920 * 1200;
/** The light between surfaces is worked out for one pixel in four, then spread over its neighbours. */
const BOUNCE_SCALE = 0.5;
/** How much further off something has to be than what the last picture shows in its place, to count as uncovered since: a share of its distance. */
const UNCOVERED = 0.004;

/** How far apart in depth neighbours have to be to make an edge, as the graphics card keeps depth. */
const EDGE = 0.001;
/** How far something has to move between two pictures to count as moving, where the picture is 2 wide and 2 high. */
const MOVING = 0.0006;

/** The share of the newest frame in the smoothed picture. Much less, and his skin blurs as he sways; much more, and his hair frays. */
const NEWEST = 0.09;
/** How much of the detail that smoothing takes is given back: 0 for all it can, 2 for hardly any. */
const SHARPENING = 0.3;
/** How far behind what is filmed everything is still sharp, in metres. */
const DEEP = 2.5;
/** The brightest spots shine over their edges: how much, how far and from which brightness on. */
const GLOW = { strength: 0.05, reach: 0.4, from: 1.3 };
/** The pixels round the rim never quite forget the pictures before, so the ones just inside stand in for them. A share of the width and height. */
const RIM = 0.002;

/** How the light between surfaces is gathered. */
const BOUNCE = { slices: 1, steps: 8, radius: 4, thickness: 0.3, strength: 18, darkness: 2.2 };

/**
 * Takes the picture. A first pass sees what is where and how it moved. From that and the last picture comes the light
 * that surfaces throw onto each other, and how little gets into the corners. The second pass lights the scene with
 * both, and the frames before smooth its edges, or for what moves too fast for them, the pixels round about.
 */
export class Picture {
  private readonly pipeline: RenderPipeline;
  private readonly bounced = uniform(1);
  private readonly passes;
  private readonly floating;
  private readonly gathered;
  private readonly noisy;
  private readonly uncovered = uniform(0);
  private readonly sharpUpTo = uniform(1);
  private readonly focus = { distance: uniform(1), aperture: uniform(0), lens: uniform(1) };
  private readonly size = new Vector2();

  constructor(private readonly renderer: WebGPURenderer, scene: Scene, private readonly camera: PerspectiveCamera) {
    const seen = pass(scene, camera, { type: UnsignedByteType });
    seen.setMRT(mrt({ output: packNormalToRGB(normalView), velocity: vec3(velocity, velocityViewZ) }));
    seen.getTexture('velocity').type = HalfFloatType;
    seen.transparent = false;
    const [depth, movement] = [seen.getTextureNode('depth'), seen.getTextureNode('velocity')];
    const normal = sample((at) => unpackRGBToNormal(seen.getTextureNode().sample(at)));

    const lit = pass(scene, camera, { type: HalfFloatType });
    const floating = filmAir(scene, camera, depth);
    const { distance, aperture, lens } = this.focus;
    const air = softened(floating.getTextureNode(), lens.div(distance).mul(SPREADS)).toVar();
    this.passes = [seen, lit, floating];
    this.floating = floating;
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
    lit.contextNode = builtinIndirectDiffuseContext(mix(vec4(0), vec4(smooth.rgb.mul(Math.PI), open.oneMinus()), this.bounced));

    const smoothed = taau(lit.getTextureNode(), depth, movement, camera);
    keepDetailInMotion(smoothed);
    // Three.js holds on to the old colour of anything thin whose depth hasn't changed. On moving cloth that is every
    // other rib of the knit, which speckles as a fold darkens. So what moves counts as changed, and as fit to blend.
    const moving = movement.sample(uv()).xy.length().greaterThan(MOVING);
    // Three.js reads these into its shader, where a node does as well as a number.
    Object.assign(smoothed, {
      depthThreshold: moving.select(0, this.uncovered), edgeDepthDiff: moving.select(-1, EDGE), currentFrameWeight: NEWEST,
    });
    this.pipeline = new RenderPipeline(renderer);
    this.pipeline.outputColorTransform = false;
    const [near, far] = [uniform(camera.near), uniform(camera.far)];
    const awayAt = (at: Node<'vec2'>) => perspectiveDepthToViewZ(depth.sample(at).r, near, far).negate();
    const solid = smear(filmed(focusOn(smoothed as unknown as Node<'vec4'>, depth, this.sharpUpTo), awayAt, lens, distance, aperture), movement);
    const caught = vec4(solid.rgb.mul(air.a.oneMinus()).add(air.rgb), 1);
    const glowing = caught.add(bloom(caught, GLOW.strength, GLOW.reach, GLOW.from));
    const edged = smoothMovingEdges(develop(glowing), movement);
    const sharp = sharpen(edged, SHARPENING, true).getTextureNode();
    this.pipeline.outputNode = Fn(() => grade(sharp.sample(uv().clamp(RIM, 1 - RIM))))();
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
    const scale = Math.min(1, Math.sqrt(MOST_PIXELS / (width * height)));
    for (const each of this.passes) each.setResolutionScale(scale);
    this.floating.setResolutionScale(scale * AIR_SCALE);
    this.gathered.resolutionScale = scale * BOUNCE_SCALE;
    this.noisy.setResolutionScale(scale * BOUNCE_SCALE);
  }

  /** Takes a picture with the lens set like that. */
  take({ distance, aperture }: Focus): void {
    // Depth is kept as the graphics card has it, which changes ever less the further off things are.
    this.uncovered.value = (UNCOVERED * this.camera.near) / distance;
    this.sharpUpTo.value = aperture > 0 ? this.camera.far : distance + DEEP;
    this.focus.distance.value = distance;
    this.focus.aperture.value = aperture;
    this.focus.lens.value = 1 / (2 * Math.tan((this.camera.fov * Math.PI) / 360));
    this.pipeline.render();
  }
}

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
