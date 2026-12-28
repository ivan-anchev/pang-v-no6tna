/** When a strike is on its way out, in seconds from the start of the act. */
export interface StrikeWindow {
  from: number;
  until: number;
  /** When it is as far out as it gets. */
  furthest: number;
}

/** What a strike does, as its reach has it. */
export interface StrikeCourse extends StrikeWindow {
  /** How long he needs to get over it once it has landed, in seconds. */
  recovers: number;
  /** When it is as far out on its way back as it was at `time` on its way there. */
  backFrom: (time: number) => number;
}

/** How often a strike is looked at, in seconds. */
const LOOK = 1 / 240;
/** It is on its way once it is past him and goes at this share of its top speed. */
const UNDER_WAY = 0.3;
/** By then it has to have gone this share of its way as well: what it brushes against before that, it has no weight behind. */
const HALF_WAY = 0.2;
/** Until it is this near to as far as it gets, in metres, and on its way back: whoever walks onto it by then is hit. */
const ALL_THE_WAY = 0.07;

/** Finds it in the move itself: `reachAt` says how far out from him his fist or foot is, less than 0 when it is behind him, at each moment of an act that lasts `duration`. */
export function strikeWindow(reachAt: (time: number) => number, duration: number): Omit<StrikeCourse, 'recovers'> {
  const reach = Array.from({ length: Math.floor(duration / LOOK) }, (_, i) => reachAt(i * LOOK));
  const speed = reach.map((ahead, i) => ahead - (reach[i - 1] ?? ahead));
  const until = reach.findLastIndex((ahead) => ahead > Math.max(...reach) - ALL_THE_WAY);
  const fastest = Math.max(...speed.slice(0, until));
  const slowBefore = speed.slice(0, speed.indexOf(fastest)).findLastIndex((each, i) => each < fastest * UNDER_WAY || reach[i]! < 0);
  const least = Math.min(...reach.slice(0, until));
  const halfWay = reach.findIndex((ahead, i) => i > slowBefore && ahead >= least + (Math.max(...reach) - least) * HALF_WAY);
  const furthest = reach.indexOf(Math.max(...reach));
  const backFrom = (time: number) => {
    const at = Math.round(time / LOOK);
    if (at >= furthest) return time;
    const back = reach.findIndex((ahead, i) => i > furthest && ahead <= reach[at]!);
    return (back < 0 ? reach.length - 1 : back) * LOOK;
  };
  return { from: Math.max(slowBefore + 1, halfWay) * LOOK, until: until * LOOK, furthest: furthest * LOOK, backFrom };
}
