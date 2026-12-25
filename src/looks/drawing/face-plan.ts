import type { Texture } from 'three';
import type { Node, WebGPURenderer } from 'three/webgpu';
import { abs, dot, float, length, max, mix, smoothstep, step, texture, uv, vec2, vec3, vec4, vogelDiskSample } from 'three/tsl';
import { paint } from '../../stage/painted';

/**
 * A face taken apart into what somebody drawing it would see: one skin colour, and clean shapes where the hair, the lips, the
 * blush and the lines are. Nothing of the photo itself is left.
 */
export interface FacePlan {
  skin: Node<'vec3'>;
  /** Of the hair on his head and face. */
  hairColour: Node<'vec3'>;
  /** Each from 0 to 1. */
  hair: Node<'float'>;
  lips: Node<'float'>;
  blush: Node<'float'>;
  lines: Node<'float'>;
}

const SIZE = 2048;

/**
 * Places on the picture of a face, the same on every head as all are fitted from one model. Its left half is the face, as high
 * as it is wide on him and half as wide on the picture; its right half is the skull.
 */
const NECK = vec2(0.25, 0.93);
const SKULL = vec2(0.75, 0.3);
const MOUTH = { at: vec2(0.25, 0.572), size: vec2(0.057, 0.066) };
/** Of the right eye, how far it is from the middle of the face, and how high. */
const SOCKET = { at: vec2(0.0725, 0.275), size: vec2(0.062, 0.085) };
/** From where down hair is beard: beside the ears, and under the nose, whose nostrils are as dark as any. */
const BEARD = { from: 0.35, underNose: 0.447, dark: [0.27, 0.37] as const };
/** The brows end here, above the shade of the sockets. */
const BROWS = { to: 0.227, dark: [0.42, 0.52] as const };
const SCALP = { dark: [0.52, 0.62] as const };

const plans = new WeakMap<Texture, Texture>();

export function planFace(renderer: WebGPURenderer, albedo: Texture): FacePlan {
  const plan = plans.get(albedo) ?? paint(renderer, SIZE, (at) => shapesIn(albedo, at));
  plans.set(albedo, plan);
  const shapes = texture(plan, uv());
  return { skin: skinOf(albedo), hairColour: texture(albedo, SKULL).level(float(8)).rgb, hair: shapes.r, lips: shapes.g, blush: shapes.b, lines: shapes.a };
}

const skinOf = (albedo: Texture) => texture(albedo, NECK).level(float(7)).rgb;

function shapesIn(albedo: Texture, at: Node<'vec2'>): Node<'vec4'> {
  const skin = skinOf(albedo);
  const dark = (radius: number, level: number) => lightness(evenlyLit(albedo, at, radius, level)).div(lightness(skin)).oneMinus();
  const [fine, soft, wide] = [dark(0.006, 1), dark(0.018, 3), dark(0.039, 4)];
  const onFace = smoothstep(0.5, 0.49, at.x);
  const aside = abs(at.x.sub(0.25));

  const lips = smoothstep(1.06, 0.94, length(at.sub(MOUTH.at).div(MOUTH.size)));
  const beardFrom = mix(BEARD.from, BEARD.underNose, smoothstep(0.075, 0.06, aside));
  const beard = smoothstep(...BEARD.dark, soft.add(wide).div(2)).mul(smoothstep(beardFrom, beardFrom.add(0.012), at.y));
  const brows = smoothstep(...BROWS.dark, soft).mul(smoothstep(BROWS.to + 0.005, BROWS.to - 0.005, at.y));
  const roundEyes = smoothstep(0.155, 0.14, aside).mul(smoothstep(0.165, 0.175, at.y)).mul(onFace);
  const upper = mix(smoothstep(...SCALP.dark, soft), brows, roundEyes);
  const hair = mix(upper, beard, smoothstep(0.34, 0.36, at.y).mul(onFace)).mul(lips.oneMinus());

  const redder = (colour: Node<'vec3'>) => colour.r.sub(colour.g).div(lightness(colour));
  const blush = smoothstep(0.02, 0.5, redder(evenlyLit(albedo, at, 0.039, 4)).sub(redder(skin)).add(0.12)).mul(onFace);
  // Whatever is darker than all round it: nostrils, folds and the corners of the eyes, whose bags are only hinted at.
  const socket = smoothstep(1.25, 0.8, length(vec2(aside, at.y).sub(SOCKET.at).div(SOCKET.size)));
  const lines = smoothstep(0.1, 0.3, fine.sub(wide)).mul(hair.oneMinus()).mul(lips.oneMinus())
    .mul(smoothstep(0.17, 0.15, aside)).mul(smoothstep(0.17, 0.2, at.y)).mul(socket.mul(0.75).oneMinus());
  return vec4(hair, lips, blush, lines);
}

const lightness = (colour: Node<'vec3'>): Node<'float'> => max(dot(colour, vec4(0.3, 0.55, 0.15, 0).xyz), 1e-3);

const TAPS = 24;

/** Both halves of a face as one, so that the shade of the lamp it was photographed under, which lies on one side, evens out. */
function evenlyLit(albedo: Texture, at: Node<'vec2'>, radius: number, level: number): Node<'vec3'> {
  const across = vec2(mix(at.x, at.x.sub(0.5).negate(), step(at.x, 0.5)), at.y);
  return mix(blurred(albedo, at, radius, level), blurred(albedo, across, radius, level), 0.5);
}

/** `level` is how small a copy of the picture it reads, so that its few looks miss nothing. */
function blurred(albedo: Texture, at: Node<'vec2'>, radius: number, level: number): Node<'vec3'> {
  // The picture is twice as wide as it is high.
  const looks = Array.from({ length: TAPS }, (_, i) => texture(albedo, at.add(vogelDiskSample(i, TAPS, float(0)).mul(vec2(radius / 2, radius)))).level(float(level)).rgb);
  return looks.reduce<Node<'vec3'>>((sum, look) => sum.add(look), vec3(0)).div(TAPS);
}
