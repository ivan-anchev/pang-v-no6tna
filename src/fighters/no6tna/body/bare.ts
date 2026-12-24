import { withCoarse } from '../../../character/build/parts';
import { buildSkin } from '../../../character/body/human/skin';
import type { SkinnedPart } from '../../../character/skinned-part';
import { lerp, smoothstep, type Sdf } from '../../../geometry/sdf';
import { standingBody } from './standing';

const COMPLEXION = {  pale: [0.47, 0.27, 0.203], flushed: [0.45, 0.205, 0.15] } as const;

/** Metres from the ground: his socks end a hand's breadth over his ankles. */
export const SOCK_TOP = 0.212;

/** Where his clothes always hide him: his trunk, and his feet. */
const covered: Sdf = (x, y) => {
  // Down to his armpit, which a sleeve may show.
  const side = y > 1.5 ? 0.15 : lerp(0.205, 0.183, smoothstep(1.34, 1.38, y));
  const onTrunk = y > 0.98 && Math.abs(x) < side;
  return onTrunk || y < SOCK_TOP - 0.03 ? 1 : -1;
};

/** Under the shirt and the shorts, from a hand's breadth in from where they end. */
const drawnIn: Sdf = (x, y) => {
  const underShorts = lerp(0.4, 1, smoothstep(0.64, 0.8, y)) * smoothstep(0.6, 0.66, y) * smoothstep(0.3, 0.25, Math.abs(x) + Math.max(0, y - 1));
  const downArm = (Math.abs(x) - 0.198) * 0.64 - (y - 1.455) * 0.77;
  const [from, to] = x > 0 ? [0.16, 0.12] : [0.055, 0.04];
  const underSleeve = y > 1.1 ? smoothstep(from, to, downArm) : 0;
  return Math.max(0.034 * underShorts, 0.022 * underSleeve, 0.003 * smoothstep(SOCK_TOP, SOCK_TOP - 0.006, y));
};

export const buildBareSkin = (): SkinnedPart => withCoarse(buildSkin(standingBody(), COMPLEXION, { covered, drawnIn }), 0.0055);
