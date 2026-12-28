import { DoubleSide } from 'three';
import { LightingModel, NodeMaterial, type LightingModelDirectInput, type Node, type NodeBuilder } from 'three/webgpu';
import { cameraProjectionMatrix, diffuseColor, dot, exp, float, mix, positionViewDirection, pow, smoothstep, vec3, vec4 } from 'three/tsl';
import { reflected } from '../../character/materials/lighting';
import { inFront } from '../../stage/air';

/** What a breath of smoke is like. */
export interface SmokeLook {
  /** Seconds until the last of it can't be seen any more. */
  lasts: number;
  /** How much of what is behind it a sheet of it hides as it leaves his lips, in lengths of light. */
  thick: number;
  /** The same for one of its billows, which are what is seen from near. */
  billowThick: number;
  /** How much of the red, the green and the blue that falls on it comes off again. */
  colour: readonly [number, number, number];
}

/** How much light goes on nearly the way it came, from -1, all of it back, to 1. Smoke is as fine as light itself, so it is brightest in front of the sun. */
const ONWARD = 0.55;
/** How much of the light of the sun comes off it at all, against a white wall that faces it. */
const SCATTERS = 0.95;
/** How much of that is left at its darkest. */
const DARKEST = 0.12;
/** The light of a clear sky from all round. It is what makes thin smoke blue. */
const SKY = [0.55, 0.78, 1.15] as const;
/** What share of the picture's height a metre at its distance takes up from where on it is seen from near, and from where on it is as near as it gets. A fight is always filmed from further off. */
const NEAR = { from: 0.46, all: 0.62 };

/** Whether it is seen from near, from 0 to 1. `away` is how far off it is. */
export const fromNear = (away: Node<'float'>): Node<'float'> => smoothstep(NEAR.from, NEAR.all, cameraProjectionMatrix.mul(vec4(0, 1, 0, 0)).y.div(away.mul(2)));

/** Light goes through smoke as well as off it, and the side away from the sun lies in the shade of the rest. */
class SmokeLighting extends LightingModel {
  constructor(private readonly outwards: Node<'vec3'>, private readonly shades: number) {
    super();
  }

  override direct(input: LightingModelDirectInput): void {
    const onward = dot((input.lightDirection as Node<'vec3'>).negate(), positionViewDirection);
    const along = float(1 - ONWARD ** 2).div(pow(float(1 + ONWARD ** 2).sub(onward.mul(2 * ONWARD)), 1.5));
    const shaded = dot(this.outwards, input.lightDirection as Node<'vec3'>).mul(this.shades).add(0.78).max(DARKEST);
    reflected(input).directDiffuse.addAssign((input.lightColor as Node<'vec3'>).mul(diffuseColor.rgb).mul(mix(float(1), along, 0.4).mul(shaded).mul(SCATTERS / Math.PI)));
  }

  override indirect({ context }: NodeBuilder): void {
    const { irradiance } = context as unknown as { irradiance: Node<'vec3'> };
    reflected(context).indirectDiffuse.addAssign(irradiance.add(vec3(...SKY)).mul(diffuseColor.rgb).mul(1 / Math.PI));
  }
}

/** Smoke that hides what is behind it by its `depth`, in lengths of light. `outwards` is which way out of it is, against the eye, `shades` how much darker the side away from the sun is, and `shows` how much of it is to be seen in front of what is solid. */
export function createSmokeMaterial(colour: SmokeLook['colour'], { depth, outwards, shades, shows = inFront() }: { depth: Node<'float'>; outwards: Node<'vec3'>; shades: number; shows?: Node<'float'> }) {
  const material = Object.assign(new NodeMaterial(), { transparent: true, depthWrite: false, side: DoubleSide, lights: true, emissiveNode: null as Node<'vec3'> | null });
  material.setupLightingModel = () => new SmokeLighting(outwards, shades);
  material.colorNode = vec4(vec3(...colour), exp(depth.negate()).oneMinus().mul(shows));
  return material;
}
