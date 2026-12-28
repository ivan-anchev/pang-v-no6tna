import { DoubleSide } from 'three';
import { MeshPhysicalNodeMaterial, PhysicalLightingModel, type LightingModelDirectInput, type Node, type NodeBuilder } from 'three/webgpu';
import {
  Fn, If, cameraProjectionMatrix, cameraViewMatrix, clamp, cross, diffuseColor, dot, exp, float, fract, length, luminance, mat3, max, min, mix, modelViewMatrix, modelWorldMatrix,
  normalize, positionViewDirection, pow, screenSize, select, smoothstep, sqrt, uint, uniformArray, varying, vec3, vec4, vertexIndex,
} from 'three/tsl';
import type { FaceUniform, Polylines } from '../hair/polyline';
import type { Strays } from '../hair/strays';
import type { Follower, Stance } from '../following';
import { FACE_MOVES } from '../head/face-moves';
import { askedIn } from '../../stage/traces';
import { reflected } from './lighting';
import { movedFrom } from './moved-from';

export interface HairLook {
  /** Strength of the highlight that slides along the strands. */
  shine: number;
  /** How far the highlight wanders from one hair to the next: little on combed hair, a lot on loose locks. */
  scatter?: number;
  /** How much wider than themselves strands count, to make up for the ones that aren't modelled. */
  cover: number;
  /**
   * `mass` hides what is behind it, for hair in layers. `wisps` are see-through and lie on the skin,
   * whose own photographed hair shows between them.
   */
  body: 'mass' | 'wisps';
  /** How many times more often than straight hair it has to bend to look round. */
  curl?: number;
  /** How brightly it lets through the light from behind him, for hairs that stand off by themselves. Left out for those that others shade. */
  glows?: number;
  /** What moves it when his head does. Left out for hair that lies still. */
  carry?: Carry;
  /** Whether it turns another way than his head, like a ponytail, so that nobody can tell from where he looks what shows of it. */
  hangsFree?: boolean;
  /** Which of the hairs that stand off his head are packed. Left out where all of them are. */
  strays?: Strays;
}

/** Says where a point of hair that rests `at`, that far `along` its strand from 0 to 1, is in this frame or was in the last. All in head space. */
export type Carry = (at: Node<'vec3'>, along: Node<'float'>, frame: 'now' | 'before') => Node<'vec3'>;

/** How far the highlight wanders on hair that is combed. */
const COMBED = 0.16;

/** What is left of white light that came through a brown hair. */
const THROUGH_BROWN = vec3(0.6, 0.41, 0.2);
/** So far off the skin, in centimetres, a hair begins to have something else than his head behind it, and has nothing of him there. */
const STANDS_OFF = { from: 0.15, to: 0.6 };
/** How steeply somebody looks up, as the sine of the angle, when the sky begins to show behind it, over the houses and trees, and when nothing else does. */
const LOOKS_UP = { from: 0.12, to: 0.35 };

/** Strands never get thinner than this many pixels. */
const THINNEST_PIXELS = 0.9;

/**
 * The thinner a strand really is, the fainter it is drawn, down to `faintest`; beyond that some are left
 * out instead, always the same ones, so hair doesn't crawl. A mass always keeps the share `kept`.
 */
const BODIES = { mass: { faintest: 1, kept: 0.12 }, wisps: { faintest: 0.1, kept: 0 } };

/** The face he is making and the one he made in the last frame, for the hair that grows on it. */
export class HairOnFace implements Follower {
  readonly now: FaceUniform = uniformArray<'float'>(FACE_MOVES.map(() => 0), 'float');
  readonly before: FaceUniform = uniformArray<'float'>(FACE_MOVES.map(() => 0), 'float');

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
export function shareDrawn({ cover, body }: HairLook, pixels: number): number {
  const { faintest, kept } = BODIES[body];
  return Math.min(1, ((cover * pixels) / Math.max(pixels, THINNEST_PIXELS) + kept) / faintest);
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

/**
 * Ribbons turned to face the camera and lit as fibres: a sharp highlight off the surface, a wider
 * coloured one from light that crossed the hair, and a glow when lit from behind.
 */
export function createHairMaterial(lines: Polylines, drawn: Node<'uint'>, pointsPerStrand: number, look: HairLook, face: HairOnFace): MeshPhysicalNodeMaterial {
  const material = new MeshPhysicalNodeMaterial({ roughness: 0.5, metalness: 0, side: DoubleSide });
  if (look.body === 'wisps') Object.assign(material, { transparent: true, depthWrite: false });
  const { faintest, kept } = BODIES[look.body];

  const hair = drawn.toVar();
  const strand = lines.look(hair);
  const step = vertexIndex.shiftRight(uint(1));
  const edge = float(vertexIndex.bitAnd(uint(1))).mul(2).sub(1);
  const first = hair.mul(uint(pointsPerStrand));
  const point = first.add(step);
  const along = float(step).div(pointsPerStrand - 1);
  const swept = { now: lines.sweep(hair, face.now).toVar(), before: lines.sweep(hair, face.before).toVar() };
  const placed = (at: Node<'uint'>, frame: 'now' | 'before') => {
    const resting = lines.position(at, face[frame]).add(swept[frame]).toVar();
    return pressedByFloor(look.carry ? look.carry(resting, float(at.sub(first)).div(pointsPerStrand - 1), frame) : resting);
  };
  const now = (at: Node<'uint'>) => placed(at, 'now');
  // What hangs free turns as it swings, and the side of it that faces the sun with it.
  const facing = () => {
    const [resting, outwards] = [lines.position(point, face.now), lines.normal(point)];
    if (!look.carry || !look.hangsFree) return outwards;
    return look.carry(resting.add(outwards), along, 'now').sub(look.carry(resting, along, 'now'));
  };
  const next = select(step.equal(uint(pointsPerStrand - 1)), point, point.add(uint(1)));
  const before = select(step.equal(uint(0)), point, point.sub(uint(1)));

  material.positionNode = movedFrom(placed(point, 'before'), now(point));

  const centre = modelViewMatrix.mul(vec4(now(point), 1)).xyz.toVar();
  const tangent = normalize(mat3(modelViewMatrix).mul(now(next).sub(now(before)))).toVar();
  const width = strand.width.mul(length(modelViewMatrix.mul(vec4(1, 0, 0, 0)).xyz)).toVar();
  const thickness = width.mul(smoothstep(0.55, 1, along).mul(-0.75).add(1)).mul(mix(0.45, 1, smoothstep(0, 0.04, along)));
  const verticalZoom = cameraProjectionMatrix.mul(vec4(0, 1, 0, 0)).y;
  const pixel = centre.z.mul(-2).div(verticalZoom.mul(screenSize.y)).toVar();
  const shown = max(thickness, pixel.mul(THINNEST_PIXELS)).toVar();
  const across = normalize(cross(tangent, normalize(centre.negate())));
  const onScreen = (at: Node<'vec3'>) => cameraProjectionMatrix.mul(vec4(at, 1));
  const ribbon = (wide: Node<'float'>) => onScreen(centre.add(across.mul(edge).mul(wide).mul(0.5)));
  material.vertexNode = Fn((builder: NodeBuilder) => {
    const asked = askedIn(builder);
    if (!asked) return ribbon(shown);
    // Which way a hair goes takes far longer to find out than where it is.
    const place = onScreen(centre).toVar();
    If(asked(place), () => { place.assign(ribbon(shown.add(pixel))); });
    return place;
  })();

  // A strand far thinner than a pixel stands in for its neighbours, so it takes on their average look.
  const merged = varying(smoothstep(0.15, 0.7, width.div(pixel)).oneMinus());
  // Hairs that lie along his head go down from where they grow, as that is round.
  const rises = dot(lines.position(point, face.now).sub(lines.position(first, face.now)), lines.normal(first));
  const upwards = dot(normalize(centre), cameraViewMatrix.mul(vec4(0, 1, 0, 0)).xyz);
  const onSky = look.glows ? smoothstep(STANDS_OFF.from, STANDS_OFF.to, rises).mul(smoothstep(LOOKS_UP.from, LOOKS_UP.to, upwards)).toVar() : float(0);
  // Where only the sky is behind it, a fainter hair would be blue.
  const opacity = varying(max(min(1, width.mul(look.cover).div(shown).add(kept)), faintest).mul(onSky.mul(0.7).add(1)).min(1));
  // Where nothing smooths its edges afterwards, it is a pixel wider and fades out over that.
  const pixelsWide = varying(shown.div(pixel));
  const covered = Fn((builder: NodeBuilder) => (askedIn(builder) ? pixelsWide.add(1).mul(varying(edge).abs().oneMinus()).mul(0.5).min(pixelsWide).clamp(0, 1) : float(1)))();
  const fibre: Fibre = {
    tangent: normalize(varying(tangent)),
    massNormal: normalize(varying(mat3(modelViewMatrix).mul(facing()))),
    side: varying(edge),
    along: varying(along),
    shade: varying(mix(strand.shade, 0.6, merged.mul(0.6))),
    exposure: varying(mix(strand.exposure, 0.85, merged)),
    merged,
    onSky: varying(onSky),
  };
  const tint = varying(strand.colour.mul(lines.brightness(point)));
  const tone = tint.mul(mix(0.7, 1.35, fibre.shade)).mul(mix(0.75, 1.15, fibre.along));
  if (look.body === 'mass') {
    // Hairs in a mass end where they end, each a little sooner or later, instead of fading out.
    const lot = varying(fract(strand.shade.mul(91.7).add(strand.exposure.mul(47.3))));
    material.maskNode = fibre.along.lessThan(mix(0.72, 1, lot)).and(fibre.along.greaterThan(lot.mul(0.015)));
    material.colorNode = vec4(tone, 1);
  } else {
    material.colorNode = vec4(tone, opacity.mul(covered).mul(smoothstep(0, 0.1, fibre.along)).mul(smoothstep(0.6, 1, fibre.along).oneMinus()));
  }
  const round = normalize(positionViewDirection.sub(fibre.tangent.mul(dot(positionViewDirection, fibre.tangent)))
    .add(cross(fibre.tangent, positionViewDirection).mul(fibre.side).mul(0.6)));
  material.normalNode = normalize(mix(round, fibre.massNormal, mix(0.72, 1, merged)));
  material.setupLightingModel = () => new HairLighting(fibre, look);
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
  /** Whether it stands off him here with the sky behind it, from 0 to 1. Only known of hair that `glows`. */
  onSky: Node<'float'>;
}

class HairLighting extends PhysicalLightingModel {
  constructor(private readonly fibre: Fibre, private readonly look: HairLook) {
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

    const jitter = shade.sub(0.5).mul(this.look.scatter ?? COMBED);
    const lobe = (shift: Node<'float'>, power: number) => {
      const leaned = dot(normalize(tangent.add(massNormal.mul(shift))), halfway);
      return pow(sqrt(max(0, leaned.mul(leaned).oneMinus())), power).mul(smoothstep(-1, 0, leaned));
    };
    const [sharp, wide] = [lobe(jitter.add(0.09), 110), lobe(jitter.sub(0.13), 22)];
    const shine = vec3(0.05).mul(sharp).add(diffuseColor.rgb.mul(0.65).mul(wide));
    directSpecular.addAssign(light.mul(this.look.shine).mul(merged.mul(-0.6).add(1)).mul(shine));
    const through = pow(clamp(dot(toLight, positionViewDirection).negate(), 0, 1), 5).mul(exposure);
    directSpecular.addAssign(colour.mul(through).mul(sqrt(diffuseColor.rgb)).mul(0.12));
  }

  override indirect(builder: NodeBuilder): void {
    super.indirect(builder);
    const { indirectDiffuse, indirectSpecular } = reflected(builder.context);
    const reached = mix(0.25, 1, this.fibre.exposure).mul(mix(0.65, 1, smoothstep(0, 0.5, this.fibre.along)));
    indirectDiffuse.mulAssign(reached);
    indirectSpecular.mulAssign(reached.mul(0.34 * this.look.shine));
    if (this.look.glows) indirectSpecular.addAssign(this.fromBehind(builder).mul(this.look.glows));
  }

  /** The light of the sky that comes through a thin hair, brown from the way. Only past the edge of his head: elsewhere he is what is behind it. */
  private fromBehind({ context }: NodeBuilder): Node<'vec3'> {
    const { massNormal, onSky } = this.fibre;
    const pastHim = smoothstep(0.9, 0.5, dot(massNormal, positionViewDirection).abs()).mul(onSky);
    return THROUGH_BROWN.mul(luminance((context as { irradiance: Node<'vec3'> }).irradiance).div(Math.PI)).mul(pastHim);
  }
}

