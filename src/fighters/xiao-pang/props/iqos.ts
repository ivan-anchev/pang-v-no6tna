import {
  CylinderGeometry, Group, LatheGeometry, Matrix4, Mesh, MeshStandardMaterial, Vector2, Vector3, type BufferGeometry,
} from 'three';
import { roundedBox, smax, type Sdf, type Vec3 } from '../../../geometry/sdf';
import { meshSdf } from '../../../geometry/surface-nets';
import { GRIPPED_BOX } from '../../../character/hands/sculpt';
import { bindHandFrame } from '../../../character/rig/skeleton';
import { createDeviceMaterial } from '../../../character/materials/device';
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

const body: Sdf = (x, y, z) => {
  const shell = roundedBox(x, y, z, HALF_WIDTH, HALF_DEPTH, HALF_LENGTH, 0.78);
  const mouth = Math.max(Math.hypot(x, y) - STICK_RADIUS - 0.05, 5.2 - z);
  return smax(shell, -mouth, 0.05);
};

export function createIqos(): Group {
  const device = new Group();
  device.name = 'iqos';
  const shell = meshSdf(body, { min: [-1.8, -1.1, -6.4], max: [1.8, 1.1, 6.4] }, 0.09);
  device.add(new Mesh(toBufferGeometry({ ...shell, extras: {} }), createDeviceMaterial(SEAMS)));

  const light = new Mesh(new CylinderGeometry(0.045, 0.045, 0.9, 8).rotateX(Math.PI / 2), new MeshStandardMaterial({ color: 0xffffff, emissive: 0xdfeee2, emissiveIntensity: 0.9 }));
  light.position.set(0, -HALF_DEPTH - 0.005, 1.3);
  light.scale.y = 0.3;
  device.add(light, createStick());

  for (const child of device.children) child.castShadow = child.receiveShadow = true;
  placeInGrip(device);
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

/** Sits the device in the hollow the left hand was sculpted around, relative to the hand bone. */
function placeInGrip(device: Group): void {
  const { centre, tilt } = GRIPPED_BOX;
  const { out, back, thumb } = bindHandFrame('L');
  const inHand = (a: number, b: number, c: number) =>
    new Vector3().addScaledVector(out, a).addScaledVector(back, b).addScaledVector(thumb, c);
  const x = inHand(Math.cos(tilt), 0, -Math.sin(tilt));
  const y = inHand(0, 1, 0);
  const z = inHand(Math.sin(tilt), 0, Math.cos(tilt));
  device.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(x, y, z));
  device.position.copy(inHand(...centre).multiplyScalar(0.01));
  device.scale.setScalar(0.01);
}
