import { lerp, smoothstep } from '../../geometry/sdf';
import type { Suffered } from '../suffered';
import type { Hands } from '../motion/move-set';
import type { Pose } from '../rig/pose';
import { Blinking } from './blinking';
import { CALM, FACE_MOVES, type Expression, type FaceMove } from './face-moves';

/** What a man's face goes by. His pose says how hard he strains, how far his lids are down and how far his mouth opens; the rest is why. */
export interface Actor {
  readonly pose: Pose;
  readonly doing: { readonly hands: Hands };
  /** The blow that hurts him now, if any. */
  readonly suffers: Suffered | null;
  /** How hard he draws on what he smokes, and how hard he blows out smoke, from 0 to 1. */
  readonly drawsIn: number;
  readonly breathesOut: number;
}

/** How fast a face makes a look and how slowly it lets go of it again, in seconds. */
const SHOWS = 0.025;
const FADES = 0.17;

/** What his face does as he fights, never all at once: it takes a look on faster than it drops it, and he blinks on top. `atRest` is the look he comes back to. */
export class Countenance {
  private readonly blinking = new Blinking();
  private shown: Expression = CALM;

  constructor(private readonly atRest: Partial<Expression> = {}) {}

  settle(actor: Actor): void {
    this.blinking.settle();
    this.shown = lookOf(actor);
  }

  advance(seconds: number, actor: Actor): void {
    this.blinking.advance(seconds);
    const wanted = lookOf(actor);
    this.shown = eachMove((move) => {
      const [now, next] = [this.shown[move], wanted[move]];
      const takes = Math.abs(next) > Math.abs(now) ? SHOWS : FADES;
      return lerp(next, now, Math.exp(-seconds / takes));
    });
  }

  get expression(): Expression {
    const { shown, atRest } = this;
    const resting = 1 - Math.min(1, TAKES_OVER.reduce((sum, move) => sum + Math.max(0, shown[move]), 0));
    const face = eachMove((move) => shown[move] + resting * (atRest[move] ?? 0));
    // His lids fall from where he holds them, so that they always meet.
    const held = (atRest.blink ?? 0) + (1 - (atRest.blink ?? 0)) * shown.blink;
    return { ...face, blink: held + (1 - held) * this.blinking.closed };
  }
}

/** What leaves nothing of the look he has at rest: his whole mouth is needed for it. */
const TAKES_OVER = ['aroundStick', 'pursed', 'clench', 'wince', 'gasp', 'slack'] as const satisfies readonly FaceMove[];

/** The look a face takes on in the end, if nothing changes. */
function lookOf({ pose: { mouth: [aroundStick, opens, breath], face: [strain, lids, grin] }, doing: { hands }, suffers, drawsIn, breathesOut }: Actor): Expression {
  // Under 0 there is no strain to give a reason for: his brows are up.
  const [hard, eased] = [Math.max(0, strain), Math.min(0, strain)];
  const look = suffers ? inPain(suffers, hard, opens) : { ...atWork(hands, hard), ...mouthOf(opens, hands === 'trick' ? 1 : smoothstep(0, 0.4, breath)) };
  return { ...CALM, ...look, grin, blink: lids, aroundStick, strain: (look.strain ?? 0) + eased, hollow: drawsIn - FILLED * breathesOut };
}

/** How far his cheeks fill as he blows smoke out. */
const FILLED = 0.35;

function atWork(hands: Hands, hard: number): Partial<Expression> {
  if (hands === 'heavy') return { clench: hard, strain: 0.15 * hard };
  return { clench: 0.45 * hard, strain: 0.5 * hard };
}

/** Lips that open purse as far as he blows something out. Otherwise he is short of air. */
const mouthOf = (opens: number, blows: number): Partial<Expression> => ({ pursed: opens * blows, gasp: 0.6 * opens * (1 - blows) });

/** From when to when after a blow that knocks him out his face goes slack, in seconds. */
const GOES_SLACK = { from: 0.08, to: 0.45 };
/** How long a blow to the side of his head keeps his jaw where it knocked it, in seconds. */
const JAW_STAYS = 0.12;

function inPain({ zone, force, way, ago, isOut }: Suffered, hard: number, opens: number): Partial<Expression> {
  const awake = isOut ? smoothstep(GOES_SLACK.to, GOES_SLACK.from, ago) : 1;
  const looks: Partial<Expression> = {
    head: { wince: 0.85 * hard, gasp: 0.25 * opens, aside: way[0] * (force === 'heavy' ? 1 : 0.6) * Math.exp(-ago / JAW_STAYS) },
    chest: { wince: 0.45 * hard, clench: 0.25 * hard, gasp: 0.6 * opens },
    belly: { wince: 0.4 * hard, gasp: 0.85 * Math.max(opens, 0.5 * hard) },
    legs: { wince: 0.5 * hard, clench: 0.6 * hard, gasp: 0.1 * opens },
  }[zone];
  return { ...eachMove((move) => (looks[move] ?? 0) * awake), slack: 1 - awake };
}

const eachMove = (of: (move: FaceMove) => number) => Object.fromEntries(FACE_MOVES.map((move) => [move, of(move)])) as Expression;
