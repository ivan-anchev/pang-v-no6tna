import { LightingModel, type LightingModelDirectInput, type Node } from 'three/webgpu';
import { dot, normalView } from 'three/tsl';
import { litShare, reflected } from '../../character/materials/lighting';

/** How a drawing shows the light. Each says what colour that light adds; `facing` is 1 where the surface looks straight at the lamp. */
export interface Shades {
  /** The big lamp in front, whose light `reaches` a place as far as 1, or not in a shadow. */
  key: (facing: Node<'float'>, reaches: Node<'float'>) => Node<'vec3'>;
  /** The lamps behind him, both alike. */
  rim: (facing: Node<'float'>) => Node<'vec3'>;
}

/** Light as somebody drawing would put it down, instead of as it falls. */
export class DrawnLight extends LightingModel {
  constructor(private readonly shades: Shades) {
    super();
  }

  override direct(input: LightingModelDirectInput): void {
    const { directDiffuse, directSpecular } = reflected(input);
    const facing = dot(normalView, input.lightDirection as Node<'vec3'>);
    const { light } = input.lightNode as unknown as { light: { castShadow: boolean } };
    if (light.castShadow) directDiffuse.addAssign(this.shades.key(facing, litShare(input)));
    else directSpecular.addAssign(this.shades.rim(facing));
  }
}
