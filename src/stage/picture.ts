import { HalfFloatType, UnsignedByteType, Vector2, type PerspectiveCamera, type Scene } from 'three';
import { RenderPipeline, type Node, type WebGPURenderer } from 'three/webgpu';
import {
  Fn, builtinIndirectDiffuseContext, mix, mrt, normalView, packNormalToRGB, pass, renderOutput, rtt, sample, screenUV, uniform, unpackRGBToNormal,
  vec3, vec4, velocity, velocityViewZ,
} from 'three/tsl';
import { temporalDenoise } from 'three/addons/tsl/display/DenoiseNode.js';
import { reprojectedBeauty } from 'three/addons/tsl/display/ReprojectedBeautyNode.js';
import { ssgi } from 'three/addons/tsl/display/SSGINode.js';
import { taau } from 'three/addons/tsl/display/TAAUNode.js';
import { grade } from './grade';

/** Most pixels lit each frame. A sharper screen gets its extra ones from the frames before. */
const MOST_PIXELS = 1920 * 1200;
/** The light between surfaces is worked out for one pixel in four, then spread over its neighbours. */
const BOUNCE_SCALE = 0.5;
/** How much further off something has to be than what the last picture shows in its place, to count as uncovered since: a share of its distance. */
const UNCOVERED = 0.004;

/** How the light between surfaces is gathered. */
const BOUNCE = { slices: 1, steps: 8, radius: 4, thickness: 0.3, strength: 18, darkness: 2.2 };

/**
 * Takes the picture. A first pass sees what is where and how it moved. From that and the last picture comes the light
 * that surfaces throw onto each other, and how little gets into the corners. The second pass lights the scene with
 * both, and the frames before smooth its edges.
 */
export class Picture {
  private readonly pipeline: RenderPipeline;
  private readonly bounced = uniform(1);
  private readonly passes;
  private readonly gathered;
  private readonly uncovered = uniform(0);
  private readonly size = new Vector2();

  constructor(private readonly renderer: WebGPURenderer, scene: Scene, private readonly camera: PerspectiveCamera) {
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
    this.gathered.giIntensity.value = BOUNCE.strength;
    const noisy = vec4(this.gathered.getGINode().rgb, this.gathered.getAONode().r);
    const smooth = temporalDenoise(noisy, { depth, normal, camera, velocity: movement, alpha: true }).getTextureNode().sample(screenUV);
    // Deepened only once smooth: before, it would deepen the noise too.
    const open = smooth.a.pow(BOUNCE.darkness);
    lit.contextNode = builtinIndirectDiffuseContext(mix(vec4(0), vec4(smooth.rgb.mul(Math.PI), open.oneMinus()), this.bounced));

    const sharp = taau(lit.getTextureNode(), depth, movement, camera);
    // Three.js reads this into its shader, where a node does as well as a number.
    Object.assign(sharp, { depthThreshold: this.uncovered });
    this.pipeline = new RenderPipeline(renderer);
    this.pipeline.outputColorTransform = false;
    this.pipeline.outputNode = Fn(() => grade(renderOutput(sharp as unknown as Node<'vec4'>)))();
  }

  /** Whether surfaces light each other. Off, every corner gets the same light from all round. */
  set bounce(on: boolean) {
    this.bounced.value = on ? 1 : 0;
  }

  /** Call when the canvas has changed size. */
  resize(): void {
    const { width, height } = this.renderer.getDrawingBufferSize(this.size);
    const scale = Math.min(1, Math.sqrt(MOST_PIXELS / (width * height)));
    for (const each of this.passes) each.setResolutionScale(scale);
    this.gathered.resolutionScale = scale * BOUNCE_SCALE;
  }

  /** Takes a picture of something `distance` metres away. */
  take(distance: number): void {
    // Depth is kept as the graphics card has it, which changes ever less the further off things are.
    this.uncovered.value = (UNCOVERED * this.camera.near) / distance;
    this.pipeline.render();
  }
}
