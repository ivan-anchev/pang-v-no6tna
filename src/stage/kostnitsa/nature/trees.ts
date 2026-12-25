import { Vector3 } from 'three';
import { PAVING, spot, type Seen } from '../layout';
import type { Paint, Solids } from '../solid/solids';
import { Matrix4 } from 'three';
import type { Foliage, Shades } from './foliage';

const CHESTNUT: Shades = { dark: 0x18290f, light: 0x587433 };
const FRESH: Shades = { dark: 0x25391a, light: 0x6f8742 };
const PARK: Shades = { dark: 0x1b2f16, light: 0x537432 };
const FIR: Shades = { dark: 0x101d14, light: 0x35523a };
const BLUE_SPRUCE: Shades = { dark: 0x1a2a2c, light: 0x4f6b70 };
const BARK: Paint = { colour: 0x5a4c3e, varied: 0.1 };

/** Every tree round the square. */
export function plantTrees(foliage: Foliage, solids: Solids): void {
  plantChestnut(foliage, solids);
  foliage.conifer(spot([1.6, 58], PAVING), 7.7, 2.3, 1500, 0.55, BLUE_SPRUCE);
  for (const [at, high] of [[[-39, 62], 13], [[-43, 66], 11], [[-47, 60], 12]] as const) foliage.conifer(spot(at, PAVING), high, 3.4, 1500, 0.8, FIR);
  // Between the tower and the house of culture, and in front of the white hall.
  const round: readonly [Seen, number, number, Shades][] = [
    [[-43, 92], 10, 5, FRESH], [[-49, 97], 12, 6, PARK], [[-56, 90], 11, 6, PARK], [[-62, 84], 13, 6, FRESH], [[24, 74], 13, 6, PARK], [[62, 66], 12, 6, FRESH], [[70, 50], 14, 7, PARK],
    [[60, 36], 13, 7, FRESH], [[-68, 60], 14, 7, PARK], [[-60, 40], 13, 7, PARK], [[-56, 12], 14, 7, FRESH], [[52, 4], 13, 7, PARK],
    // The park behind the camera.
    [[-34, -30], 14, 7, PARK], [[-18, -33], 15, 7, FRESH], [[-3, -31], 13, 6, PARK], [[14, -32], 15, 7, PARK], [[29, -30], 13, 7, FRESH], [[46, -20], 14, 7, PARK], [[-50, -16], 14, 7, PARK],
  ];
  for (const [at, high, wide, shades] of round) plantRound(foliage, solids, at, high, wide, shades);
}

/** A big one in white blossom right behind the monument. */
function plantChestnut(foliage: Foliage, solids: Solids): void {
  const middle = spot([8.4, 46], 8.6);
  const size = new Vector3(6.9, 6.7, 6.2);
  foliage.crown(middle, size, 24000, 0.32, CHESTNUT, 0.2).candles(middle, size, 2100, 0.27, 0xdcd8c0, 0.2);
  trunk(solids, [8.4, 46], 0.42, 5);
}

function plantRound(foliage: Foliage, solids: Solids, at: Seen, high: number, wide: number, shades: Shades): void {
  const crown = high * 0.42;
  foliage.crown(spot(at, PAVING + high - crown), new Vector3(wide * 0.8, crown, wide * 0.8), 5200, 0.52, shades);
  trunk(solids, at, 0.28, high * 0.4);
}

function trunk(solids: Solids, at: Seen, half: number, high: number): void {
  solids.box(new Matrix4().setPosition(spot(at, 0)), [-half, half], [PAVING, PAVING + high], [-half, half], BARK);
}
