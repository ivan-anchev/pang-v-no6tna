import { Color, HalfFloatType, Layers, MaterialBlending, type Camera, type DirectionalLight, type Scene } from 'three';
import { BlendMode, PassNode, type Node, type NodeBuilder, type NodeFrame, type TextureNode } from 'three/webgpu';
import { context, diffuseColor, ivec2, mrt, positionView, textureSize, uniform, vec2, vec4 } from 'three/tsl';

/** The pass that finds out how things moved leaves out what is see-through. Whatever stands in for that there is on this layer, which no other pass sees. */
export const TRACE = 3;

/** Hairs and fibres that are so fine that they are see-through are on this layer too. No trace could stand in for them: they only ever take up part of a pixel. */
export const STRANDS = 4;

/** Whether a camera sees nothing but those. */
export const seesOnlyStrands = ({ layers }: Camera): boolean => layers.mask === 1 << STRANDS;

/** What that pass tells the materials in it. */
export const COLOURLESS = { isColourless: true };

/** Whether nobody will see the colours of a material that is being built. Three.js leaves out most of what they take by itself, but no loops. */
export const isColourless = ({ context }: NodeBuilder): boolean => (context as Partial<typeof COLOURLESS>).isColourless ?? false;

/** Tells of a point of a strand, in clip space, whether anybody asks for it in the pass that is being built. Where they don't, it needn't be any wider than nothing. In most passes everything is asked for, and then there is nobody to tell. */
export type Asked = (point: Node<'vec4'>) => Node<'bool'>;
export const askedIn = ({ context }: NodeBuilder): Asked | undefined => (context as { asked?: Asked }).asked;

/** What that pass sees: all that is solid, and the traces. */
export function withTraces(): Layers {
  const layers = new Layers();
  layers.enable(TRACE);
  return layers;
}

/** How bright a white hair is, against the key light. To light each by itself would take longer than all the rest of the picture, and before what is behind them nobody can tell. */
const LIT = 0.3;

/**
 * The hairs and fibres that are too fine for that pass, by themselves, for whoever has to lay them over something else than they stand in front of. Each colour
 * is already as strong as there is of it, as with what floats in the air. Nothing smooths their edges afterwards, so each has to fade out over a pixel by itself.
 */
export class StrandsPass extends PassNode {
  /** Whether it is drawn with every picture. Three.js has this for textures, but not for passes. */
  autoUpdate = true;
  private readonly light = uniform(new Color());

  /** `key` is what lights them, `steady` draws something as if the camera didn't shake, and `asked` is a picture, however small, of where anybody asks for them: 1 there, 0 elsewhere. */
  constructor(scene: Scene, camera: Camera, private readonly key: DirectionalLight, private readonly steady: (draw: () => void) => void, asked: TextureNode<'vec4'>) {
    super(PassNode.COLOR, scene, camera, { type: HalfFloatType });
    const layers = new Layers();
    layers.set(STRANDS);
    this.setLayers(layers);
    const told = mrt({ output: vec4(diffuseColor.rgb.mul(this.light), diffuseColor.a), nearness: vec4(positionView.z.negate().reciprocal(), 0, 0, diffuseColor.a) });
    this.setMRT(told.setBlendMode('nearness', new BlendMode(MaterialBlending)).setClearColor('nearness', 0, 0));
    const isAsked: Asked = (point) => {
      const size = vec2(textureSize(asked, 0));
      const at = point.xy.div(point.w).mul(vec2(0.5, -0.5)).add(0.5).clamp(0, 1).mul(size).min(size.sub(1));
      return asked.load(ivec2(at)).r.greaterThan(0.5);
    };
    this.contextNode = context({ ...COLOURLESS, asked: isAsked });
  }

  get strands(): Strands {
    const nearness = this.getTextureNode('nearness');
    return { light: this.getTextureNode(), nearnessAt: (at) => nearness.sample(at).ra };
  }

  override updateBefore(frame: NodeFrame): boolean | undefined {
    if (!this.autoUpdate) {
      // Two whole pictures take up a lot of memory.
      this.renderTarget.setSize(1, 1);
      return false;
    }
    this.light.value.copy(this.key.color).multiplyScalar(this.key.intensity * LIT);
    this.steady(() => super.updateBefore(frame));
    return undefined;
  }
}

/** Hairs and fibres as a `StrandsPass` has them. */
export interface Strands {
  light: TextureNode<'vec4'>;
  /** How near they are, as one over how far off, times how much of the pixel they take up, and how much that is. */
  nearnessAt: (at: Node<'vec2'>) => Node<'vec2'>;
}
