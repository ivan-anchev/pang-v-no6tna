import { Quaternion, Vector3, type Matrix4 } from 'three';
import { Soft } from '../body/soft';
import type { Follower, Stance } from '../following';
import type { HairMotion } from '../materials/hair';
import type { Moving } from '../materials/moved-from';
import { BONE_INDEX } from '../rig/skeleton';
import { CENTIMETRE, headToCharacter } from './head-space';

/** The middle of each, in head space. */
const BUN = new Vector3(...headToCharacter([0, 2, -12]));
const CHEEKS = new Vector3(...headToCharacter([0, -6, 6]));

/** What swings and shakes on his head when it moves: the bun and loose hairs, his cheeks and the beard on them. */
export class HeadSway implements Follower {
  private readonly bun = new Soft({ perSecond: 3.2, damping: 0.2, give: 0.02 });
  private readonly cheeks = new Soft({ perSecond: 6, damping: 0.4, give: 0.0035 });

  constructor(private readonly shown: { hair: HairMotion; beard: HairMotion; cheeks: Moving }) {}

  settle(stance: Stance): void {
    this.move(stance, (part, rests) => part.settle(rests));
    // Twice, so that the frame before this one also shows him here.
    this.show(stance);
  }

  advance(seconds: number, stance: Stance): void {
    this.move(stance, (part, rests) => part.advance(seconds, rests));
  }

  private move(stance: Stance, how: (part: Soft, rests: Vector3) => void): void {
    const head = headIn(stance);
    how(this.bun, BUN.clone().applyMatrix4(head));
    how(this.cheeks, CHEEKS.clone().applyMatrix4(head));
    this.show(stance);
  }

  private show(stance: Stance): void {
    const { pose: { mouth: [aroundStick, pursed] } } = stance;
    const upright = new Quaternion().setFromRotationMatrix(headIn(stance)).invert();
    const inHeadSpace = (swing: Vector3) => swing.applyQuaternion(upright).divideScalar(CENTIMETRE);
    this.shown.hair.move([aroundStick, pursed], inHeadSpace(this.bun.swing));
    this.shown.beard.move([aroundStick, pursed], inHeadSpace(this.cheeks.swing));
    this.shown.cheeks.move(this.cheeks.swing);
  }
}

const headIn = ({ matrices }: Stance): Matrix4 => matrices[BONE_INDEX.head]!;
