import { HalfFloatType, UnsignedByteType, type PerspectiveCamera, type Scene } from 'three';
import { RenderPipeline, type Node, type WebGPURenderer } from 'three/webgpu';
import {
  Fn, builtinIndirectDiffuseContext, mix, mrt, normalView, packNormalToRGB, pass, renderOutput, rtt, sample, uniform, unpackRGBToNormal,
  uv, vec3, vec4, velocity, velocityViewZ,
} from 'three/tsl';
import { temporalDenoise } from 'three/addons/tsl/display/DenoiseNode.js';
import { reprojectedBeauty } from 'three/addons/tsl/display/ReprojectedBeautyNode.js';
import { sharpen } from 'three/addons/tsl/display/SharpenNode.js';
import { ssgi } from 'three/addons/tsl/display/SSGINode.js';
import { smoothMovingEdges } from './moving-edges';
import { drawn, litScale, type Picture } from './picture';
import { Steady } from './steady';
import { widened } from './widened';

/** The light between surfaces is worked out for one pixel in four, then spread over its neighbours. */
const BOUNCE_SCALE = 0.5;
/** The share of the newest frame in the smoothed picture. Much less, and his skin blurs as he sways; much more, and his hair frays. */
const NEWEST = 0.09;
/** How much of the detail that smoothing takes is given back: 0 for all it can, 2 for hardly any. */
const SHARPENING = 0.3;
/** The pixels round the rim never quite forget the pictures before, so the ones just inside stand in for them. A share of the width and height. */
const RIM = 0.002;

/** How the light between surfaces is gathered. */
const BOUNCE = { slices: 1, steps: 8, radius: 4, thickness: 0.3, strength: 18, darkness: 2.2 };

/**
 * Takes a picture like a camera. A first pass sees what is where and how it moved. From that and the last picture comes the light
 * that surfaces throw onto each other, and how little gets into the corners. The second pass lights the scene with
 * both, and the frames before smooth its edges, or for what moves too fast for them, the pixels round about.
 */
export class Photograph implements Picture {
  private readonly pipeline: RenderPipeline;
  private readonly bounced = uniform(1);
  private readonly passes;
  private readonly gathered;
  private readonly noisy;
  private readonly steady: Steady;

  /** `develop` takes and returns colours ready for the screen. `bounce` is how much of the light that surfaces throw onto each other is let in. */
  constructor(private readonly renderer: WebGPURenderer, scene: Scene, camera: PerspectiveCamera, develop: (picture: Node<'vec4'>) => Node<'vec4'>, bounce = 1) {
    const seen = pass(scene, camera, { type: UnsignedByteType });
    seen.setMRT(mrt({ output: packNormalToRGB(normalView), velocity: vec3(velocity, velocityViewZ) }));
    seen.getTexture('velocity').type = HalfFloatType;
    seen.transparent = false;
    const [depth, movement] = [seen.getTextureNode('depth'), seen.getTextureNode('velocity')];
    const normal = sample((at) => unpackRGBToNormal(seen.getTextureNode().sample(at)));

    const lit = pass(scene, camera, { type: HalfFloatType });
    this.passes = [seen, lit];
    this.gathered = ssgi(rtt(reprojectedBeauty(lit, seen)), depth, normal, camera);
    this.gathered.sliceCount.value = BOUNCE.slices;
    this.gathered.stepCount.value = BOUNCE.steps;
    this.gathered.radius.value = BOUNCE.radius;
    this.gathered.thickness.value = BOUNCE.thickness;
    this.gathered.giIntensity.value = BOUNCE.strength * bounce;
    this.noisy = rtt(vec4(this.gathered.getGINode().rgb, this.gathered.getAONode().r), null, null, { resolutionScale: BOUNCE_SCALE });
    const smooth = widened(temporalDenoise(this.noisy, { depth, normal, camera, velocity: movement, alpha: true }).getTextureNode(), depth);
    // Deepened only once smooth: before, it would deepen the noise too.
    const open = smooth.a.pow(BOUNCE.darkness);
    lit.contextNode = builtinIndirectDiffuseContext(mix(vec4(0), vec4(smooth.rgb.mul(Math.PI), open.oneMinus()), this.bounced));

    this.steady = new Steady(lit.getTextureNode(), { depth, movement }, camera, NEWEST);
    this.pipeline = new RenderPipeline(renderer);
    this.pipeline.outputColorTransform = false;
    const smoothed = smoothMovingEdges(renderOutput(this.steady.picture as unknown as Node<'vec4'>), movement);
    const sharp = sharpen(smoothed, SHARPENING, true).getTextureNode();
    this.pipeline.outputNode = Fn(() => develop(sharp.sample(uv().clamp(RIM, 1 - RIM))))();
  }

  /** Off, every corner gets the same light from all round. */
  get bounce(): boolean {
    return this.bounced.value > 0;
  }

  set bounce(on: boolean) {
    this.bounced.value = on ? 1 : 0;
  }

  async prepare(distance: number): Promise<void> {
    await Promise.all(this.passes.map((each) => each.compileAsync(this.renderer)));
    this.take(distance);
    await drawn(this.renderer);
  }

  resize(): void {
    const scale = litScale(this.renderer);
    for (const each of this.passes) each.setResolutionScale(scale);
    this.gathered.resolutionScale = scale * BOUNCE_SCALE;
    this.noisy.setResolutionScale(scale * BOUNCE_SCALE);
  }

  take(distance: number): void {
    this.steady.lookAt(distance);
    this.pipeline.render();
  }
}
