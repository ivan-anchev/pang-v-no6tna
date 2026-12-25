import { HalfFloatType, NoToneMapping, SRGBColorSpace, UnsignedByteType, type PerspectiveCamera, type Scene } from 'three';
import { RenderPipeline, type Node, type NodeMaterial, type TextureNode, type WebGPURenderer } from 'three/webgpu';
import { Fn, mrt, normalView, output, pass, perspectiveDepthToViewZ, renderOutput, rtt, uniform, vec3, vec4, velocity, velocityViewZ } from 'three/tsl';
import { drawn, litScale, type Picture } from '../../stage/picture';
import { Steady } from '../../stage/steady';

/** What a drawing has to go by for each place in it. */
export interface Sketch {
  colour: TextureNode<'vec4'>;
  /** See `outlined`. */
  ink: TextureNode<'vec4'>;
  /** Metres from the camera to what is seen `at` a place. */
  distance: (at: Node<'vec2'>) => Node<'float'>;
}

/** The two steps a drawing takes once every surface has its colours. */
export interface Technique {
  /** Draws over the sketch, such as its lines. What it draws is steadied with the frames before. */
  draw: (sketch: Sketch) => Node<'vec4'>;
  /** Finishes the steadied picture. Takes and returns colours ready for the screen. */
  finish: (picture: TextureNode<'vec4'>) => Node<'vec4'>;
}

/** The share of the newest frame in the picture. Flat colours have little to smooth but their edges. */
const NEWEST = 0.14;

/** Draws the stage: one pass puts every surface down in its own colours, then come the lines and the finish. */
export class DrawnPicture implements Picture {
  bounce = true;
  private readonly pipeline: RenderPipeline;
  private readonly seen;
  private readonly raw;
  private readonly finished;
  private readonly steady: Steady;

  constructor(private readonly renderer: WebGPURenderer, scene: Scene, camera: PerspectiveCamera, { draw, finish }: Technique) {
    this.seen = pass(scene, camera, { type: HalfFloatType });
    this.seen.setMRT(mrt({ output, ink: vec4(0), velocity: vec3(velocity, velocityViewZ) }));
    this.seen.getTexture('ink').type = UnsignedByteType;
    const [colour, ink, depth, movement] = (['output', 'ink', 'depth', 'velocity'] as const).map((name) => this.seen.getTextureNode(name)) as [Seen, Seen, Seen, Seen];
    // The lines are drawn on a flat sheet with a camera of its own, so this one's reach has to be told.
    const [near, far] = [uniform(camera.near), uniform(camera.far)];
    const distance: Sketch['distance'] = (at) => perspectiveDepthToViewZ(depth.sample(at).r, near, far).negate();
    this.raw = rtt(draw({ colour, ink, distance }));
    this.steady = new Steady(this.raw as unknown as Seen, { depth, movement }, camera, NEWEST);
    this.finished = rtt(renderOutput(this.steady.picture, NoToneMapping, SRGBColorSpace));
    this.pipeline = new RenderPipeline(renderer);
    this.pipeline.outputColorTransform = false;
    this.pipeline.outputNode = Fn(() => finish(this.finished as unknown as Seen))();
  }

  async prepare(distance: number): Promise<void> {
    await this.seen.compileAsync(this.renderer);
    this.take(distance);
    await drawn(this.renderer);
  }

  resize(): void {
    const scale = litScale(this.renderer);
    this.seen.setResolutionScale(scale);
    this.raw.setResolutionScale(scale);
  }

  take(distance: number): void {
    this.steady.lookAt(distance);
    this.pipeline.render();
  }
}

type Seen = TextureNode<'vec4'>;

/** The most things that can be told apart, which is as many as fit in eight bits. */
const THINGS = 255;
let given = 0;

/**
 * Has lines drawn round `material`, `weight` from 0 to 1 thick. It leaves in the ink which way it faces, across and up the
 * screen, a number that tells it from everything else, and that weight. What never asks for it gets no lines.
 */
export function outlined<Drawn extends NodeMaterial>(material: Drawn, weight: Node<'float'>): Drawn {
  const number = (given++ % THINGS) + 1;
  material.mrtNode = mrt({ ink: vec4(normalView.xy.mul(0.5).add(0.5), uniform(number / THINGS), weight) });
  return material;
}

