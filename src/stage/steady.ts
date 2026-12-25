import type { PerspectiveCamera } from 'three';
import type { TextureNode } from 'three/webgpu';
import { uniform, uv } from 'three/tsl';
import { taau } from 'three/addons/tsl/display/TAAUNode.js';

/** How much further off something has to be than what the last picture shows in its place, to count as uncovered since: a share of its distance. */
const UNCOVERED = 0.004;
/** How far apart in depth neighbours have to be to make an edge, as the graphics card keeps depth. */
const EDGE = 0.001;
/** How far something has to move between two pictures to count as moving, where the picture is 2 wide and 2 high. */
const MOVING = 0.0006;

/** Smooths a picture's edges with the frames before it. `newest` is the share of the newest frame in what is seen. */
export class Steady {
  readonly picture: TextureNode<'vec4'>;
  private readonly uncovered = uniform(0);

  constructor(raw: TextureNode<'vec4'>, { depth, movement }: Record<'depth' | 'movement', TextureNode<'vec4'>>, private readonly camera: PerspectiveCamera, newest: number) {
    const smoothed = taau(raw, depth, movement, camera);
    // Three.js holds on to the old colour of anything thin whose depth hasn't changed. On moving cloth that is every
    // other rib of the knit, which speckles as a fold darkens. So what moves counts as changed, and as fit to blend.
    const moving = movement.sample(uv()).xy.length().greaterThan(MOVING);
    // Three.js reads these into its shader, where a node does as well as a number.
    Object.assign(smoothed, {
      depthThreshold: moving.select(0, this.uncovered), edgeDepthDiff: moving.select(-1, EDGE), currentFrameWeight: newest,
    });
    this.picture = smoothed as unknown as TextureNode<'vec4'>;
  }

  /** Call before each picture, of something `distance` metres away. */
  lookAt(distance: number): void {
    // Depth is kept as the graphics card has it, which changes ever less the further off things are.
    this.uncovered.value = (UNCOVERED * this.camera.near) / distance;
  }
}
