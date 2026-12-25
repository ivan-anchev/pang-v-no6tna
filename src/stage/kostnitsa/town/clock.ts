import { Matrix4 } from 'three';
import type { Paint, Solids } from '../solid/solids';

const BRONZE: Paint = { colour: 0x64352a, varied: 0.12, roughness: 0.55 };
const DARK: Paint = { colour: 0x4a2a24, roughness: 0.6 };
const HANDS: Paint = { colour: 0xe9e6de, roughness: 0.6 };
/** When the reference photo was taken. */
const TIME = { hours: 12, minutes: 27 };

/** A big open clock of reddish bronze: a wreath of plates, white strokes for the hours, and two white hands. */
export function buildClock(solids: Solids, frame: Matrix4, middle: readonly [number, number], radius: number): void {
  const out = 0.55;
  const face = frame.clone().multiply(new Matrix4().makeTranslation(middle[0], middle[1], out));
  solids.ring(face, [0, 0], [radius * 0.84, radius * 0.97], [0, 0.3], BRONZE, 48);
  solids.ring(face, [0, 0], [radius * 0.68, radius * 0.72], [0.02, 0.18], DARK, 48);
  solids.ring(face, [0, 0], [radius * 0.2, radius * 0.27], [0.02, 0.26], DARK, 28);
  const turned = (share: number) => face.clone().multiply(new Matrix4().makeRotationZ(-share * 2 * Math.PI));
  for (let i = 0; i < 24; i++) solids.box(turned((i + 0.5) / 24), [-0.2, 0.2], [radius * 0.88, radius], [0.2, 0.42], BRONZE);
  for (let i = 0; i < 12; i++) {
    solids.box(turned(i / 12), [-0.05, 0.05], [radius * 0.56, radius * 0.76], [0.2, 0.34], HANDS);
    solids.box(turned((i + 0.5) / 12), [-0.03, 0.03], [radius * 0.3, radius * 0.8], [0.04, 0.12], DARK);
  }
  const { hours, minutes } = TIME;
  solids.box(turned((hours + minutes / 60) / 12), [-0.17, 0.17], [-0.3, radius * 0.5], [0.36, 0.46], HANDS);
  solids.box(turned(minutes / 60), [-0.11, 0.11], [-0.4, radius * 0.76], [0.46, 0.54], HANDS);
}
