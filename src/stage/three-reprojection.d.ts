/** Three.js ships these without types. */
declare module 'three/addons/utils/Reprojection.js' {
  import type { Camera, DepthTexture } from 'three';
  import type { Node, Renderer, TextureNode } from 'three/webgpu';

  /** Finds where a point of this picture was in the last one. */
  export class Reprojection {
    constructor(depth: TextureNode, velocity: TextureNode, camera: Camera);
    readonly previousDepthNode: TextureNode & { value: DepthTexture };
    getHistoryUV(uv: Node<'vec2'>, texel: Node<'vec2'>): Node<'vec2'>;
    getPreviousDepth(uv: Node<'vec2'>, nearAndFar: Node<'vec2'>): Node<'float'>;
    /** Keeps this picture's depth and camera for the next. */
    update(renderer: Renderer): void;
    dispose(): void;
  }
}

declare module 'three/addons/tsl/utils/TAAUtils.js' {
  import type { Node, TextureNode } from 'three/webgpu';

  interface NearestDepth {
    get(what: 'closestDepth' | 'farthestDepth'): Node<'float'>;
    get(what: 'closestPositionTexel'): Node<'vec2'>;
  }
  /** Brings a colour to the edge of a box of colours, straight towards its middle. */
  export const clipAABB: (current: Node<'vec4'>, history: Node<'vec4'>, least: Node<'vec4'>, most: Node<'vec4'>) => Node<'vec4'>;
  /** Mixes two colours so that a single glaring pixel doesn't flicker. */
  export const flickerReduction: (current: Node<'vec4'>, history: Node<'vec4'>, share: Node<'float'>) => Node<'vec4'>;
  /** Looks through the nine texels round one for the nearest and the furthest. */
  export const sampleCurrentDepth: (depth: TextureNode, texel: Node<'vec2'>, nearAndFar: Node<'vec2'>) => NearestDepth;
}
