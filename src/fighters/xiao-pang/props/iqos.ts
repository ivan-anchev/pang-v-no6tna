import {
  CylinderGeometry, Group, LatheGeometry, Mesh, MeshStandardMaterial, Vector2, Vector3, type BufferGeometry,
} from 'three';
import type { Smoked } from '../../../character/definition';
import { lerp, roundedBox, smax, type Sdf, type Vec3 } from '../../../geometry/sdf';
import { meshSdf } from '../../../geometry/surface-nets';
import type { Follower, Stance } from '../../../character/following';
import { seatInHand } from '../../../character/hands/placement';
import { GRIPPED_BOX } from '../../../character/hands/sculpt';
import type { Finger } from '../../../character/rig/skeleton';
import { createDeviceMaterial } from '../../../character/materials/device';
import type { PartGeometry } from '../../../character/skinned-part';
import { toBufferGeometry } from '../../../character/to-buffer-geometry';

/**
 * An IQOS ILUMA ONE, 121.6 × 30.6 × 16.4 mm, with a TEREA stick in it. Device space is centimetres:
 * x across the flat face, y through it, z along the device towards the stick.
 * Dimensions: iqos.com product page; stick diameter and exposed length judged from product photos.
 */
const [HALF_WIDTH, HALF_DEPTH, HALF_LENGTH] = GRIPPED_BOX.half;
const STICK_RADIUS = 0.36;
const STICK_SHOWING = 2.5;

/** The end of the stick that goes to his lips, in hand space. */
export const STICK_END: Vec3 = alongDevice(HALF_LENGTH + STICK_SHOWING);

/** A point on the device's long axis, in hand space. */
function alongDevice(from: number): Vec3 {
  const { centre: [a, b, c], tilt } = GRIPPED_BOX;
  return [a + from * Math.sin(tilt), b, c + from * Math.cos(tilt)];
}

/** Lines let into the shell: where the lid turns, and round the button on the side away from his palm. */
const SEAMS = { lid: 4.35, button: { along: 2.6, radius: 0.42 } };

/** How brightly its light shines, left to itself and with the device at its hottest. */
const SHINES = [0.9, 14] as const;

const body: Sdf = (x, y, z) => {
  const shell = roundedBox(x, y, z, HALF_WIDTH, HALF_DEPTH, HALF_LENGTH, 0.78);
  const mouth = Math.max(Math.hypot(x, y) - STICK_RADIUS - 0.05, 5.2 - z);
  return smax(shell, -mouth, 0.05);
};

export const buildIqosShell = (): PartGeometry => ({ ...meshSdf(body, { min: [-1.8, -1.1, -6.4], max: [1.8, 1.1, 6.4] }, 0.09), extras: {} });

/** The IQOS in his left hand, which he turns over in his fingers when he has nothing else to do. */
export class Iqos implements Follower, Smoked {
  readonly object = new Group();
  readonly burns = false;
  private readonly light = new MeshStandardMaterial({ color: 0xffffff, emissive: 0xdfeee2, emissiveIntensity: SHINES[0] });
  private readonly device: Group;

  constructor(shell: PartGeometry) {
    this.device = createDevice(shell, this.light);
    this.object.name = 'iqos';
    this.object.add(this.device);
    placeInGrip(this.object);
  }

  get at(): Vector3 {
    return this.along(HALF_LENGTH + STICK_SHOWING);
  }

  /** It is hot where the stick goes in. */
  get glowsAt(): Vector3 {
    return this.along(HALF_LENGTH);
  }

  private along(from: number): Vector3 {
    this.object.updateWorldMatrix(true, false);
    return this.object.localToWorld(new Vector3(0, 0, from));
  }

  stoke(glow: number): void {
    this.light.emissiveIntensity = lerp(...SHINES, glow);
  }

  settle({ pose: { stickToLips: [, turned] } }: Stance): void {
    this.device.rotation.z = Math.PI * turned;
  }

  advance(_seconds: number, stance: Stance): void {
    this.settle(stance);
  }
}

/** How far his fingers let go of it for it to get round between them, when it is so far round to its other side. */
export const makingRoom = (turned: number): Partial<Record<Finger, number>> => {
  const room = Math.sin(Math.PI * Math.min(1, Math.max(0, turned)));
  return { index: 0.2 * room, middle: 0.3 * room, ring: 0.34 * room, little: 0.4 * room };
};

function createDevice(shell: PartGeometry, shines: MeshStandardMaterial): Group {
  const device = new Group();
  device.add(new Mesh(toBufferGeometry(shell), createDeviceMaterial(SEAMS)));

  const light = new Mesh(new CylinderGeometry(0.045, 0.045, 0.9, 8).rotateX(Math.PI / 2), shines);
  light.position.set(0, -HALF_DEPTH - 0.005, 1.3);
  light.scale.y = 0.3;
  device.add(light, createStick());

  for (const child of device.children) child.castShadow = child.receiveShadow = true;
  return device;
}

/** White paper, two amber bands where it meets the device, and a hollow filter inside a paper rim at the lip end. */
function createStick(): Group {
  const paper = new MeshStandardMaterial({ color: 0xeeeae0, roughness: 0.88 });
  const band = new MeshStandardMaterial({ color: 0xa9692b, roughness: 0.6 });
  const filter = new MeshStandardMaterial({ color: 0xcfc6b2, roughness: 1 });
  const stick = new Group();
  const top = HALF_LENGTH + STICK_SHOWING;
  const addPiece = (geometry: BufferGeometry, material: MeshStandardMaterial, z: number) => {
    const piece = new Mesh(geometry.rotateX(Math.PI / 2), material);
    piece.position.z = z;
    piece.castShadow = piece.receiveShadow = true;
    stick.add(piece);
  };
  const [hollow, inside, rim] = [0.13, STICK_RADIUS - 0.022, STICK_RADIUS - 0.012];
  const turned = (profile: [number, number][]) => new LatheGeometry(profile.map(([radius, along]) => new Vector2(radius, along)), 40);
  addPiece(turned([[STICK_RADIUS, -3.4], [STICK_RADIUS, -0.012], [rim, 0], [inside, -0.012], [inside, -0.09]]), paper, top);
  addPiece(turned([[inside, -0.07], [hollow + 0.02, -0.06], [hollow, -0.08], [hollow * 0.9, -0.5], [0, -0.5]]), filter, top);
  addPiece(new CylinderGeometry(STICK_RADIUS + 0.002, STICK_RADIUS + 0.002, 0.12, 40, 1, true), band, HALF_LENGTH + 0.62);
  addPiece(new CylinderGeometry(STICK_RADIUS + 0.002, STICK_RADIUS + 0.002, 0.05, 40, 1, true), band, HALF_LENGTH + 0.8);
  return stick;
}

/** Sits the device in the hollow the left hand was sculpted around. */
function placeInGrip(device: Group): void {
  const { centre, tilt } = GRIPPED_BOX;
  seatInHand(device, 'L', centre, [Math.cos(tilt), 0, -Math.sin(tilt)], [Math.sin(tilt), 0, Math.cos(tilt)]);
}
