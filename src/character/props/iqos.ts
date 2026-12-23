import {
  CylinderGeometry, Group, Matrix4, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, Vector3, type BufferGeometry,
} from 'three';
import { roundedBox, smax, type Sdf, type Vec3 } from '../../geometry/sdf';
import { meshSdf } from '../../geometry/surface-nets';
import { GRIPPED_BOX } from '../hands/sculpt';
import { bindHandFrame } from '../rig/skeleton';
import { toBufferGeometry } from '../to-buffer-geometry';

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

const body: Sdf = (x, y, z) => {
  let d = roundedBox(x, y, z, HALF_WIDTH, HALF_DEPTH, HALF_LENGTH, 0.78);
  // Seam of the sliding top, the thumb button, and the mouth the stick goes into.
  d = smax(d, -(Math.max(Math.abs(z - 4.35) - 0.025, -d - 0.05)), 0.02);
  const button = Math.hypot(x, (z - 2.6) * 0.62) - 0.42;
  d = smax(d, -Math.max(Math.abs(button) - 0.022, -d - 0.04, y), 0.02);
  return smax(d, -Math.max(Math.hypot(x, y) - STICK_RADIUS - 0.05, 5.2 - z), 0.05);
};

export function createIqos(): Group {
  const device = new Group();
  device.name = 'iqos';
  const mossGreen = new MeshPhysicalMaterial({ color: 0x4d5a2c, roughness: 0.42, metalness: 0.35, clearcoat: 0.25, clearcoatRoughness: 0.35 });
  const shell = meshSdf(body, { min: [-1.8, -1.1, -6.4], max: [1.8, 1.1, 6.4] }, 0.055);
  device.add(new Mesh(toBufferGeometry({ ...shell, extras: {} }), mossGreen));

  const light = new Mesh(new CylinderGeometry(0.045, 0.045, 0.9, 8).rotateX(Math.PI / 2), new MeshStandardMaterial({ color: 0xffffff, emissive: 0xdfeee2, emissiveIntensity: 0.9 }));
  light.position.set(0, -HALF_DEPTH - 0.005, 1.3);
  light.scale.y = 0.3;
  device.add(light, createStick());

  for (const child of device.children) child.castShadow = child.receiveShadow = true;
  placeInGrip(device);
  return device;
}

/** White paper, an amber band where it meets the device, and the filter's paper rim at the lip end. */
function createStick(): Group {
  const paper = new MeshStandardMaterial({ color: 0xf1eee6, roughness: 0.82 });
  const band = new MeshStandardMaterial({ color: 0xb9742c, roughness: 0.55 });
  const filter = new MeshStandardMaterial({ color: 0xd9d4c6, roughness: 0.95 });
  const stick = new Group();
  const top = HALF_LENGTH + STICK_SHOWING;
  const addPiece = (geometry: BufferGeometry, material: MeshStandardMaterial, z: number) => {
    const piece = new Mesh(geometry.rotateX(Math.PI / 2), material);
    piece.position.z = z;
    piece.castShadow = piece.receiveShadow = true;
    stick.add(piece);
  };
  addPiece(new CylinderGeometry(STICK_RADIUS, STICK_RADIUS, 3.4, 40, 1, true), paper, top - 1.7);
  addPiece(new CylinderGeometry(STICK_RADIUS + 0.004, STICK_RADIUS + 0.004, 0.12, 40, 1, true), band, HALF_LENGTH + 0.62);
  addPiece(new CylinderGeometry(STICK_RADIUS + 0.004, STICK_RADIUS + 0.004, 0.05, 40, 1, true), band, HALF_LENGTH + 0.8);
  addPiece(new CylinderGeometry(STICK_RADIUS - 0.015, STICK_RADIUS - 0.015, 0.02, 40), filter, top - 0.03);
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
