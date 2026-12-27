import type { Vector3, Object3D, Material, SkinnedMesh } from 'three';
import type { WebGPURenderer } from 'three/webgpu';
import type { BodyPart } from './body/body-part';
import type { FleshLook } from './body/flesh';
import type { NeckBend } from './body/neck';
import type { Level } from './detail';
import type { Follower } from './following';
import type { Expression } from './head/face-moves';
import type { HeadSpace } from './head/head-space';
import type { Swing, Swinging } from './head/swing';
import type { HairLook } from './materials/hair';
import type { MoveSet } from './motion/move-set';
import type { EyeLook } from './materials/eye';
import type { Rig } from './rig/rig';
import type { SkinnedPart } from './skinned-part';

/** Everything that makes a fighter the man he is. What all fighters share is in `src/character`, and knows none of them by name. */
export interface FighterDefinition<Parts> {
  /** Names his folder in `local-assets/` and what the page's address calls him. */
  name: string;
  title: string;
  /** What the controls call his trick, which nobody else does. */
  trick: string;
  /** Where the geometry made ahead of time by his `parts.ts` is fetched from, piece by piece. */
  partsUrls: readonly string[];
  createRig: (parts: Parts) => Rig;
  moves: MoveSet;
  /** All of him in round shapes, head included. It says where he can be hit. */
  body: readonly BodyPart[];
  flesh: FleshLook;
  head: HeadLook;
  dress: (parts: Parts, fitting: Fitting) => Promise<Outfit>;
}

export interface HeadLook {
  /** Where his head sits. Everything on it is placed in this space. */
  space: HeadSpace;
  neck: NeckBend;
  eyes: EyeLook;
  /** What his face does when nothing is the matter, on top of how it was modelled. */
  atRest: Partial<Expression>;
  /** What his cheeks do when his head moves. */
  cheeks: Swinging;
  /** How much smoother than dry skin the oil makes his forehead, nose and cheekbones, as roughness from 0. */
  oil: number;
  /** Says how his hair looks and moves. The regions are those of his `hair.pack`. */
  createHair: (cheeks: Swing) => HairStyle;
}

export interface HairStyle {
  regions: Record<string, HairLook>;
  /** What hangs loose, and carries some of the hair with it. */
  followers: readonly Follower[];
  /** What is worn in the hair, in head space. */
  worn: readonly Object3D[];
}

/** What is there to dress him with. */
export interface Fitting {
  renderer: WebGPURenderer;
  rig: Rig;
  /** Puts something on him that bends with his bones. */
  wear: (part: SkinnedPart, material: Material) => SkinnedMesh;
}

/** The burning end of something he smokes. */
export interface Burning {
  /** Where it is, in the world. */
  readonly at: Vector3;
  /** Has it glow at least so brightly from now on, from 0, left to itself, to 1. */
  stoke: (glow: number) => void;
}

export interface Outfit {
  /** What moves by itself in the space he walks about in, instead of being carried by his bones. */
  loose: readonly Object3D[];
  followers: readonly Follower[];
  /** In head space. */
  sunglasses: Object3D;
  /** Null for a man whose smoke doesn't burn. */
  burning: Burning | null;
  /** Hears how much of what he wears there is any use in drawing. */
  showAt: (level: Level) => void;
}
