import { HalfFloatType, Layers, type Camera, type Scene } from 'three';
import { PassNode, type NodeBuilder, type NodeFrame } from 'three/webgpu';
import { context, diffuseColor, mrt, positionView, vec3, vec4 } from 'three/tsl';

/** The pass that finds out how things moved leaves out what is see-through. Whatever stands in for that there is on this layer, which no other pass sees. */
export const TRACE = 3;

/** Hairs and fibres that are so fine that they are see-through are on this layer too. No trace could stand in for them: they only ever take up part of a pixel. */
export const STRANDS = 4;

/** What that pass tells the materials in it. */
export const COLOURLESS = { isColourless: true };

/** Whether nobody will see the colours of a material that is being built. Three.js leaves out most of what they take by itself, but no loops. */
export const isColourless = ({ context }: NodeBuilder): boolean => (context as Partial<typeof COLOURLESS>).isColourless ?? false;

/** What that pass sees: all that is solid, and the traces. */
export function withTraces(): Layers {
  const layers = new Layers();
  layers.enable(TRACE);
  return layers;
}

/** The hairs and fibres that are too fine for that pass, by themselves: how much of a pixel they take up, in alpha, and in the colours how near they are, as one over how far off, times as much. */
export class StrandsPass extends PassNode {
  /** Whether it is drawn with every picture. Three.js has this for textures, but not for passes. */
  autoUpdate = true;

  constructor(scene: Scene, camera: Camera) {
    super(PassNode.COLOR, scene, camera, { type: HalfFloatType });
    const layers = new Layers();
    layers.set(STRANDS);
    this.setLayers(layers);
    this.setMRT(mrt({ output: vec4(vec3(positionView.z.negate().reciprocal()), diffuseColor.a) }));
    this.contextNode = context(COLOURLESS);
  }

  override updateBefore(frame: NodeFrame): boolean | undefined {
    return this.autoUpdate && super.updateBefore(frame);
  }
}
