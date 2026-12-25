import { Matrix4 } from 'three';
import type { Paint, Solids } from '../solid/solids';

const BRONZE: Paint = { colour: 0x74392b, varied: 0.12, roughness: 0.55 };
/** The dial is open. What shows through it is the dark behind the louvres. */
const DIAL: Paint = { colour: 0x2c211e, roughness: 0.8 };
const WHITE: Paint = { colour: 0xf0ede4, roughness: 0.6 };
/** When the reference photo was taken. */
const TIME = { hours: 12, minutes: 27 };

/** A big clock: a wreath of reddish bronze plates round a dark dial, with a white stroke for each hour and two white hands. */
export function buildClock(solids: Solids, frame: Matrix4, middle: readonly [number, number], radius: number): void {
  const out = 0.4;
  const face = frame.clone().multiply(new Matrix4().makeTranslation(middle[0], middle[1], out));
  solids.ring(face, [0, 0], [0, radius * 0.84], [0, 0.06], DIAL, 48);
  solids.ring(face, [0, 0], [radius * 0.82, radius * 0.97], [0, 0.3], BRONZE, 48);
  const turned = (share: number) => face.clone().multiply(new Matrix4().makeRotationZ(-share * 2 * Math.PI));
  for (let i = 0; i < 24; i++) solids.box(turned((i + 0.5) / 24), [-0.2, 0.2], [radius * 0.88, radius], [0.2, 0.42], BRONZE);
  for (let i = 0; i < 12; i++) {
    const half = i % 3 === 0 ? 0.14 : 0.07;
    solids.box(turned(i / 12), [-half, half], [radius * 0.62, radius * 0.78], [0.1, 0.16], WHITE);
  }
  const { hours, minutes } = TIME;
  solids.box(turned((hours + minutes / 60) / 12), [-0.16, 0.16], [-0.35, radius * 0.42], [0.2, 0.26], WHITE);
  solids.box(turned(minutes / 60), [-0.1, 0.1], [-0.45, radius * 0.72], [0.28, 0.34], WHITE);
}
