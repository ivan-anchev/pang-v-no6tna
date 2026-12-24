import { DoubleSide } from 'three';
import { MeshPhysicalNodeMaterial, PhysicalLightingModel, type LightingModelDirectInput, type Node, type NodeBuilder } from 'three/webgpu';
import {
  cameraProjectionMatrix, clamp, cross, diffuseColor, dot, float, fract, instanceIndex, length, mat3, max, min, mix, modelViewMatrix,
  normalize, positionViewDirection, pow, screenSize, select, smoothstep, sqrt, uint, uniform, varying, vec3, vec4, vertexIndex,
} from 'three/tsl';
import { Vector2, Vector3 } from 'three';
import type { Polylines } from '../hair/polyline';
import { reflected } from './lighting';
import { movedFrom } from './moved-from';

export interface HairLook {
  /** Strength of the highlight that slides along the strands. */
  shine: number;
  /** How much wider than themselves strands count, to make up for the ones that aren't modelled. */
  cover: number;
  /**
   * `mass` hides what is behind it, for hair in layers. `wisps` are see-through and lie on the skin,
   * whose own photographed hair shows between them.
   */
  body: 'mass' | 'wisps';
  /** How freely a point swings with the hair, from 0 where it is held to 1. */
  loose: (at: Node<'vec3'>, along: Node<'float'>) => Node<'float'>;
}

/** Strands never get thinner than this many pixels. */
const THINNEST_PIXELS = 0.9;

/**
 * The thinner a strand really is, the fainter it is drawn, down to `faintest`; beyond that some are left
 * out instead, always the same ones, so hair doesn't crawl. A mass always keeps the share `kept`.
 */
const BODIES = { mass: { faintest: 1, kept: 0.12 }, wisps: { faintest: 0.07, kept: 0 } };

/** What moves hair from one frame to the next, with where it was in the last. All of it in the hair's own space. */
export class HairMotion {
  readonly mouth = uniform(new Vector2());
  readonly mouthBefore = uniform(new Vector2());
  readonly swing = uniform(new Vector3());
  readonly swingBefore = uniform(new Vector3());

  /** Call once a frame, with how closed round a stick and how pursed his mouth is, and how far the hair has swung. */
  move([aroundStick, pursed]: readonly [number, number], swing: Vector3): void {
    this.mouthBefore.value.copy(this.mouth.value);
    this.swingBefore.value.copy(this.swing.value);
    this.mouth.value.set(aroundStick, pursed);
    this.swing.value.copy(swing);
  }
}

/** The share of hairs worth drawing when one of them is `pixels` wide on the screen. */
export function shareDrawn({ cover, body }: HairLook, pixels: number): number {
  const { faintest, kept } = BODIES[body];
  return Math.min(1, ((cover * pixels) / Math.max(pixels, THINNEST_PIXELS) + kept) / faintest);
}

/**
 * Ribbons turned to face the camera and lit as fibres: a sharp highlight off the surface, a wider
 * coloured one from light that crossed the hair, and a glow when lit from behind.
 */
export function createHairMaterial(lines: Polylines, pointsPerStrand: number, look: HairLook, motion: HairMotion): MeshPhysicalNodeMaterial {
  const material = new MeshPhysicalNodeMaterial({ roughness: 0.5, metalness: 0, side: DoubleSide });
  if (look.body === 'wisps') Object.assign(material, { transparent: true, depthWrite: false });
  const { faintest, kept } = BODIES[look.body];

  const strand = lines.look(instanceIndex);
  const step = vertexIndex.shiftRight(uint(1));
  const edge = float(vertexIndex.bitAnd(uint(1))).mul(2).sub(1);
  const first = instanceIndex.mul(uint(pointsPerStrand));
  const point = first.add(step);
  const along = float(step).div(pointsPerStrand - 1);
  const swung = (at: Node<'uint'>, mouth: HairMotion['mouth'], swing: HairMotion['swing']) => {
    const resting = lines.position(at, mouth).toVar();
    return resting.add(swing.mul(look.loose(resting, along)));
  };
  const now = (at: Node<'uint'>) => swung(at, motion.mouth, motion.swing);
  const next = select(step.equal(uint(pointsPerStrand - 1)), point, point.add(uint(1)));
  const before = select(step.equal(uint(0)), point, point.sub(uint(1)));

  material.positionNode = movedFrom(swung(point, motion.mouthBefore, motion.swingBefore), now(point));

  const centre = modelViewMatrix.mul(vec4(now(point), 1)).xyz.toVar();
  const tangent = normalize(mat3(modelViewMatrix).mul(now(next).sub(now(before)))).toVar();
  const width = strand.width.mul(length(modelViewMatrix.mul(vec4(1, 0, 0, 0)).xyz)).toVar();
  const thickness = width.mul(smoothstep(0.55, 1, along).mul(-0.75).add(1)).mul(mix(0.45, 1, smoothstep(0, 0.12, along)));
  const verticalZoom = cameraProjectionMatrix.mul(vec4(0, 1, 0, 0)).y;
  const pixel = centre.z.mul(-2).div(verticalZoom.mul(screenSize.y)).toVar();
  const drawn = max(thickness, pixel.mul(THINNEST_PIXELS)).toVar();
  const across = normalize(cross(tangent, normalize(centre.negate())));
  material.vertexNode = cameraProjectionMatrix.mul(vec4(centre.add(across.mul(edge).mul(drawn).mul(0.5)), 1));

  // A strand far thinner than a pixel stands in for its neighbours, so it takes on their average look.
  const merged = varying(smoothstep(0.15, 0.7, width.div(pixel)).oneMinus());
  const opacity = varying(max(min(1, width.mul(look.cover).div(drawn).add(kept)), faintest));
  const fibre: Fibre = {
    tangent: normalize(varying(tangent)),
    massNormal: normalize(varying(mat3(modelViewMatrix).mul(lines.normal(point)))),
    side: varying(edge),
    along: varying(along),
    shade: varying(mix(strand.shade, 0.6, merged)),
    exposure: varying(mix(strand.exposure, 0.85, merged)),
    merged,
  };
  const tint = varying(strand.colour.mul(lines.brightness(point)));
  const tone = tint.mul(mix(0.7, 1.35, fibre.shade)).mul(mix(0.75, 1.15, fibre.along));
  if (look.body === 'mass') {
    // Hairs in a mass end where they end, each a little sooner or later, instead of fading out.
    const lot = varying(fract(strand.shade.mul(91.7).add(strand.exposure.mul(47.3))));
    material.maskNode = fibre.along.lessThan(mix(0.72, 1, lot)).and(fibre.along.greaterThan(lot.mul(0.08)));
    material.colorNode = vec4(tone, 1);
  } else {
    material.colorNode = vec4(tone, opacity.mul(smoothstep(0, 0.1, fibre.along)).mul(smoothstep(0.6, 1, fibre.along).oneMinus()));
  }
  const round = normalize(positionViewDirection.sub(fibre.tangent.mul(dot(positionViewDirection, fibre.tangent)))
    .add(cross(fibre.tangent, positionViewDirection).mul(fibre.side).mul(0.6)));
  material.normalNode = normalize(mix(round, fibre.massNormal, mix(0.72, 1, merged)));
  material.setupLightingModel = () => new HairLighting(fibre, look.shine);
  return material;
}

/** The hair a pixel falls on. */
interface Fibre {
  tangent: Node<'vec3'>;
  massNormal: Node<'vec3'>;
  /** From one edge of the ribbon, -1, to the other, 1. */
  side: Node<'float'>;
  /** From the root, 0, to the tip, 1. */
  along: Node<'float'>;
  shade: Node<'float'>;
  exposure: Node<'float'>;
  merged: Node<'float'>;
}

class HairLighting extends PhysicalLightingModel {
  constructor(private readonly fibre: Fibre, private readonly shine: number) {
    super();
  }

  override direct(input: LightingModelDirectInput): void {
    const { tangent, massNormal, shade, exposure, merged } = this.fibre;
    const { directDiffuse, directSpecular } = reflected(input);
    const [toLight, colour] = [input.lightDirection as Node<'vec3'>, input.lightColor as Node<'vec3'>];
    const halfway = normalize(toLight.add(positionViewDirection));
    const facing = clamp(dot(massNormal, toLight).add(0.3).div(1.3), 0, 1);
    const lengthways = dot(tangent, toLight);
    const acrossLight = sqrt(max(0, lengthways.mul(lengthways).oneMinus()));
    const light = colour.mul(mix(0.28, 1, exposure)).mul(facing);
    directDiffuse.addAssign(light.mul(mix(0.6, 1, acrossLight)).mul(diffuseColor.rgb).mul(1 / Math.PI));

    const jitter = shade.sub(0.5).mul(0.16);
    const lobe = (shift: Node<'float'>, power: number) => {
      const leaned = dot(normalize(tangent.add(massNormal.mul(shift))), halfway);
      return pow(sqrt(max(0, leaned.mul(leaned).oneMinus())), power).mul(smoothstep(-1, 0, leaned));
    };
    const [sharp, wide] = [lobe(jitter.add(0.09), 110), lobe(jitter.sub(0.13), 22)];
    const shine = vec3(0.05).mul(sharp).add(diffuseColor.rgb.mul(0.65).mul(wide));
    directSpecular.addAssign(light.mul(this.shine).mul(merged.mul(-0.6).add(1)).mul(shine));
    const through = pow(clamp(dot(toLight, positionViewDirection).negate(), 0, 1), 5).mul(exposure);
    directSpecular.addAssign(colour.mul(through).mul(sqrt(diffuseColor.rgb)).mul(0.12));
  }

  override indirect(builder: NodeBuilder): void {
    super.indirect(builder);
    const { indirectDiffuse, indirectSpecular } = reflected(builder.context);
    const reached = mix(0.25, 1, this.fibre.exposure).mul(mix(0.65, 1, smoothstep(0, 0.5, this.fibre.along)));
    indirectDiffuse.mulAssign(reached);
    indirectSpecular.mulAssign(reached.mul(0.35 * this.shine));
  }
}

