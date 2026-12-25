/** When a strike is on its way out, in seconds from the start of the act. */
export interface StrikeWindow {
  from: number;
  until: number;
}

/** What a strike does, as its reach has it. */
export interface StrikeCourse extends StrikeWindow {
  /** When it is as far out on its way back as it was at `time` on its way there. */
  backFrom: (time: number) => number;
}

/** How often a strike is looked at, in seconds. */
const LOOK = 1 / 240;
/** It is on its way once it is past him and goes at this share of its top speed. */
const UNDER_WAY = 0.3;
/** Until it is this near to as far as it gets, in metres, and on its way back. */
const ALL_THE_WAY = 0.03;

/** Finds it in the move itself: `reachAt` says how far out from him his fist or foot is, less than 0 when it is behind him, at each moment of an act that lasts `duration`. */
export function strikeWindow(reachAt: (time: number) => number, duration: number): StrikeCourse {
  const reach = Array.from({ length: Math.floor(duration / LOOK) }, (_, i) => reachAt(i * LOOK));
  const speed = reach.map((ahead, i) => ahead - (reach[i - 1] ?? ahead));
  const until = reach.findLastIndex((ahead) => ahead > Math.max(...reach) - ALL_THE_WAY);
  const fastest = Math.max(...speed.slice(0, until));
  const slowBefore = speed.slice(0, speed.indexOf(fastest)).findLastIndex((each, i) => each < fastest * UNDER_WAY || reach[i]! < 0);
  const backFrom = (time: number) => {
    const furthest = reach.indexOf(Math.max(...reach));
    const at = Math.round(time / LOOK);
    if (at >= furthest) return time;
    const back = reach.findIndex((ahead, i) => i > furthest && ahead <= reach[at]!);
    return (back < 0 ? reach.length - 1 : back) * LOOK;
  };
  return { from: (slowBefore + 1) * LOOK, until: until * LOOK, backFrom };
}
