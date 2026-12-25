import { DoubleSide, type Material } from 'three';
import { MeshPhysicalNodeMaterial, PhysicalLightingModel, type LightingModelDirectInput, type Node, type NodeBuilder } from 'three/webgpu';
import {
  cameraProjectionMatrix, clamp, cross, diffuseColor, dot, exp, float, fract, instanceIndex, length, mat3, max, min, mix, modelViewMatrix, modelWorldMatrix,
  normalize, positionViewDirection, pow, screenSize, select, smoothstep, sqrt, uint, uniformArray, varying, vec3, vec4, vertexIndex,
} from 'three/tsl';
import type { FaceUniform, Polylines } from '../hair/polyline';
import type { Follower, Stance } from '../following';
import { FACE_MOVES } from '../head/face-moves';
import { describe } from '../../substance';
import { reflected } from './lighting';
import { movedFrom } from './moved-from';

/**
 * The parts of anybody's hair, as `hair.pack` names them: what lies on his head, single hairs along its edge, short ones that
 * hang free of what is tied, the bun or the tail that is, flyaways, his beard, and his brows with the lashes.
 */
export type HairRegion = 'scalp' | 'loose' | 'ends' | 'bun' | 'tail' | 'frizz' | 'beard' | 'brows';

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
  /** How much of what is behind them wisps hide at the least, from 0 to 1. The more, the fewer have to be drawn from far off. */
  faintest?: number;
  /** How many times more often than straight hair it has to bend to look round. */
  curl?: number;
  /** What moves it when his head does. Left out for hair that lies still. */
  carry?: Carry;
}

/** Says where a point of hair that rests `at`, that far `along` its strand from 0 to 1, is in this frame or was in the last. All in head space. */
export type Carry = (at: Node<'vec3'>, along: Node<'float'>, frame: 'now' | 'before') => Node<'vec3'>;

/** Strands never get thinner than this many pixels. */
const THINNEST_PIXELS = 0.9;

/**
 * The thinner a strand really is, the fainter it is drawn, down to `faintest`; beyond that some are left
 * out instead, always the same ones, so hair doesn't crawl. A mass always keeps the share `kept`.
 */
const BODIES = { mass: { faintest: 1, kept: 0.12 }, wisps: { faintest: 0.07, kept: 0 } };
const bodyOf = ({ body, faintest }: HairLook) => (body === 'wisps' && faintest ? { ...BODIES.wisps, faintest } : BODIES[body]);

/** The face he is making and the one he made in the last frame, for the hair that grows on it. */
export class HairOnFace implements Follower {
  readonly now: FaceUniform = uniformArray(FACE_MOVES.map(() => 0), 'float');
  readonly before: FaceUniform = uniformArray(FACE_MOVES.map(() => 0), 'float');

  settle(stance: Stance): void {
    this.advance(0, stance);
    this.advance(0, stance);
  }

  advance(_seconds: number, { expression }: Stance): void {
    this.before.array = this.now.array;
    this.now.array = FACE_MOVES.map((name) => expression[name]);
  }
}

/** The share of hairs worth drawing when one of them is `pixels` wide on the screen. */
export function shareDrawn(look: HairLook, pixels: number): number {
  const { faintest, kept } = bodyOf(look);
  return Math.min(1, ((look.cover * pixels) / Math.max(pixels, THINNEST_PIXELS) + kept) / faintest);
}

/** Hairs laid out as ribbons that face the camera: what the vertex shader needs, and what is known of the hair a pixel falls on. */
export interface Ribbon {
  position: Node<'vec3'>;
  vertex: Node<'vec4'>;
  fibre: Fibre;
  /** The hair's own colour. */
  tint: Node<'vec3'>;
  /** How much of a pixel its hair covers. */
  opacity: Node<'float'>;
  /** A number from 0 to 1 that is the same all along a hair. */
  lot: Node<'float'>;
  normal: Node<'vec3'>;
}

/** Hair this close to the floor is pressed flat between it and his head, in metres. */
const PRESSED = 0.012;

/** Where hair goes that would be in the floor, or almost. What was lower stays lower, so that it keeps its layers. */
function pressedByFloor(at: Node<'vec3'>): Node<'vec3'> {
  const rises = (x: number, y: number, z: number) => modelWorldMatrix.mul(vec4(x, y, z, 0)).y;
  const up = vec3(rises(1, 0, 0), rises(0, 1, 0), rises(0, 0, 1)).toVar();
  const place = vec3(at).toVar();
  const height = modelWorldMatrix.mul(vec4(place, 1)).y.toVar();
  const pressed = exp(height.div(PRESSED).sub(1)).mul(PRESSED);
  return place.add(up.mul(select(height.lessThan(PRESSED), pressed.sub(height), 0)).div(dot(up, up)));
}

/** Draws every hair `wider` times as wide as it is. */
function layOut(lines: Polylines, pointsPerStrand: number, look: HairLook, face: HairOnFace, wider: number): Ribbon {
  const { faintest, kept } = bodyOf(look);
  const strand = lines.look(instanceIndex);
  const step = vertexIndex.shiftRight(uint(1));
  const edge = float(vertexIndex.bitAnd(uint(1))).mul(2).sub(1);
  const first = instanceIndex.mul(uint(pointsPerStrand));
  const point = first.add(step);
  const along = float(step).div(pointsPerStrand - 1);
  const placed = (at: Node<'uint'>, frame: 'now' | 'before') => {
    const resting = lines.position(at, face[frame]).toVar();
    return pressedByFloor(look.carry ? look.carry(resting, float(at.sub(first)).div(pointsPerStrand - 1), frame) : resting);
  };
  const now = (at: Node<'uint'>) => placed(at, 'now');
  const next = select(step.equal(uint(pointsPerStrand - 1)), point, point.add(uint(1)));
  const before = select(step.equal(uint(0)), point, point.sub(uint(1)));

  const centre = modelViewMatrix.mul(vec4(now(point), 1)).xyz.toVar();
  const tangent = normalize(mat3(modelViewMatrix).mul(now(next).sub(now(before)))).toVar();
  const width = strand.width.mul(wider).mul(length(modelViewMatrix.mul(vec4(1, 0, 0, 0)).xyz)).toVar();
  const thickness = width.mul(smoothstep(0.55, 1, along).mul(-0.75).add(1)).mul(mix(0.45, 1, smoothstep(0, 0.12, along)));
  const verticalZoom = cameraProjectionMatrix.mul(vec4(0, 1, 0, 0)).y;
  const pixel = centre.z.mul(-2).div(verticalZoom.mul(screenSize.y)).toVar();
  const drawn = max(thickness, pixel.mul(THINNEST_PIXELS)).toVar();
  const across = normalize(cross(tangent, normalize(centre.negate())));

  // A strand far thinner than a pixel stands in for its neighbours, so it takes on their average look.
  const merged = varying(smoothstep(0.15, 0.7, width.div(pixel)).oneMinus());
  const fibre: Fibre = {
    tangent: normalize(varying(tangent)),
    massNormal: normalize(varying(mat3(modelViewMatrix).mul(lines.normal(point)))),
    side: varying(edge),
    along: varying(along),
    shade: varying(mix(strand.shade, 0.6, merged)),
    exposure: varying(mix(strand.exposure, 0.85, merged)),
    merged,
  };
  const round = normalize(positionViewDirection.sub(fibre.tangent.mul(dot(positionViewDirection, fibre.tangent)))
    .add(cross(fibre.tangent, positionViewDirection).mul(fibre.side).mul(0.6)));
  return {
    position: movedFrom(placed(point, 'before'), now(point)),
    vertex: cameraProjectionMatrix.mul(vec4(centre.add(across.mul(edge).mul(drawn).mul(0.5)), 1)),
    fibre,
    tint: varying(strand.colour.mul(lines.brightness(point))),
    opacity: varying(max(min(1, width.mul(look.cover).div(drawn).add(kept)), faintest)),
    lot: varying(fract(strand.shade.mul(91.7).add(strand.exposure.mul(47.3)))),
    normal: normalize(mix(round, fibre.massNormal, mix(0.72, 1, merged))),
  };
}

/**
 * Ribbons lit as fibres: a sharp highlight off the surface, a wider coloured one from light that crossed the hair, and a
 * glow when lit from behind. `region` is what `hair.pack` calls this part of his hair.
 */
export function createHairMaterial(lines: Polylines, pointsPerStrand: number, look: HairLook, face: HairOnFace, region: HairRegion): MeshPhysicalNodeMaterial {
  const material = new MeshPhysicalNodeMaterial({ roughness: 0.5, metalness: 0, side: DoubleSide });
  if (look.body === 'wisps') Object.assign(material, { transparent: true, depthWrite: false });
  const ribbon = (wider: number) => layOut(lines, pointsPerStrand, look, face, wider);
  const { position, vertex, fibre, tint, opacity, lot, normal } = ribbon(1);
  material.positionNode = position;
  material.vertexNode = vertex;
  const tone = tint.mul(mix(0.7, 1.35, fibre.shade)).mul(mix(0.75, 1.15, fibre.along));
  if (look.body === 'mass') {
    // Hairs in a mass end where they end, each a little sooner or later, instead of fading out.
    material.maskNode = fibre.along.lessThan(mix(0.72, 1, lot)).and(fibre.along.greaterThan(lot.mul(0.08)));
    material.colorNode = vec4(tone, 1);
  } else {
    material.colorNode = vec4(tone, opacity.mul(smoothstep(0, 0.1, fibre.along)).mul(smoothstep(0.6, 1, fibre.along).oneMinus()));
  }
  material.normalNode = normal;
  material.setupLightingModel = () => new HairLighting(fibre, look.shine);
  return describe(material, { kind: 'hair', region, ribbon });
}

/** The share of the hairs a material needs, where it draws them so wide that fewer do. */
const thinnedOut = new WeakMap<Material, number>();
export const drawFewer = (material: Material, share: number): void => void thinnedOut.set(material, share);
export const shareKept = (material: Material): number => thinnedOut.get(material) ?? 1;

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
    indirectSpecular.mulAssign(reached.mul(0.2 * this.shine));
  }
}

