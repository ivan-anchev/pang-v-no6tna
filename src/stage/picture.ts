import { HalfFloatType, UnsignedByteType, Vector2, type PerspectiveCamera } from 'three';
import { RenderPipeline, type PassNode, type WebGPURenderer } from 'three/webgpu';
import {
  Fn, builtinIndirectDiffuseContext, builtinShadowContext, lightTargetDirection, mix, mrt, normalView, packNormalToRGB, pass, rtt, sample, screenUV, smoothstep, uniform, unpackRGBToNormal,
  uv, vec3, vec4, velocity, velocityViewZ,
} from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { temporalDenoise } from 'three/addons/tsl/display/DenoiseNode.js';
import { reprojectedBeauty } from 'three/addons/tsl/display/ReprojectedBeautyNode.js';
import { sharpen } from 'three/addons/tsl/display/SharpenNode.js';
import { ssgi } from 'three/addons/tsl/display/SSGINode.js';
import { sss } from 'three/addons/tsl/display/SSSNode.js';
import { develop } from './film';
import { grade } from './grade';
import { focusOn, smear } from './lens';
import { smoothMovingEdges } from './moving-edges';
import { Pace } from './pace';
import { settle, type Settled } from './settled';
import type { Stage } from './stage';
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
  private readonly gathered;
  private readonly noisy;
  private readonly settled: Settled;
  private readonly sharpUpTo = uniform(1);
  private readonly size = new Vector2();
  private readonly pace = new Pace();
  private takenAt = 0;
  /** How much of the screen's width and height is lit when there is time for all of it. */
  private fullSize = 1;

  constructor(private readonly renderer: WebGPURenderer, { scene, key }: Stage, private readonly camera: PerspectiveCamera) {
    const seen = pass(scene, camera, { type: UnsignedByteType });
    seen.setMRT(mrt({ output: packNormalToRGB(normalView), velocity: vec3(velocity, velocityViewZ) }));
    seen.getTexture('velocity').type = HalfFloatType;
    seen.transparent = false;
    const [depth, movement] = [seen.getTextureNode('depth'), seen.getTextureNode('velocity')];
    const normal = sample((at) => unpackRGBToNormal(seen.getTextureNode().sample(at)));

    const lit = pass(scene, camera, { type: HalfFloatType });
    [this.seen, this.lit] = [seen, lit];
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
    lit.contextNode = builtinIndirectDiffuseContext(mix(vec4(0), vec4(smooth.rgb.mul(Math.PI), open.oneMinus()), this.bounced), touched);

    this.settled = settle({ picture: lit.getTextureNode(), depth, movement, camera });
    this.pipeline = new RenderPipeline(renderer);
    this.pipeline.outputColorTransform = false;
    const caught = smear(focusOn(this.settled, depth, this.sharpUpTo), movement);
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
   * Builds the shaders and takes a first picture, `distance` metres away. The shaders that light the scene are built all
   * at once, off the page's own thread. Left to the first picture they are built one after another, and in a browser
   * that hasn't kept them from before the page stands still for eight seconds.
   */
  async prepare(distance: number): Promise<void> {
    await Promise.all([this.seen, this.lit].map((each) => each.compileAsync(this.renderer)));
    this.take(distance);
    await drawn(this.renderer);
  }

  /** Call when the canvas has changed size. */
  resize(): void {
    const { width, height } = this.renderer.getDrawingBufferSize(this.size);
    this.fullSize = Math.min(1, Math.sqrt(MOST_PIXELS / (width * height)));
    this.seen.setResolutionScale(this.fullSize);
    this.gathered.resolutionScale = this.fullSize * BOUNCE_SCALE;
    this.noisy.setResolutionScale(this.fullSize * BOUNCE_SCALE);
  }

  /** Takes a picture of something `distance` metres away. */
  take(distance: number): void {
    this.keepPace();
    // Depth is kept as the graphics card has it, which changes ever less the further off things are.
    this.settled.uncovered.value = (UNCOVERED * this.camera.near) / distance;
    this.sharpUpTo.value = distance + DEEP;
    this.pipeline.render();
  }

  /** Lights fewer pixels while pictures come too late. What is where, and how it moved, is still seen in full. */
  private keepPace(): void {
    const now = performance.now();
    if (this.takenAt > 0) this.pace.tell((now - this.takenAt) / 1000);
    this.takenAt = now;
    this.lit.setResolutionScale(this.fullSize * this.pace.size);
  }
}

/** Waits until the graphics card has drawn everything asked of it. Three.js keeps the card, but leaves it out of its types. */
async function drawn({ backend }: WebGPURenderer): Promise<void> {
  if ('device' in backend && backend.device instanceof GPUDevice) await backend.device.queue.onSubmittedWorkDone();
}
