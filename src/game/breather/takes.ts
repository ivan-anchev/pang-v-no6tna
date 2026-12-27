import { Vector3 } from 'three';
import type { Actor } from '../../character';
import type { Spot } from '../../character/motion/stroll';
import { BREATHER } from '../../match/rules';
import { eased, towards, type Shot } from '../shot';
import { arrives, comesBack, looksAfter, seesHimBack, waits, walksOff, type Act } from './acting';

/** Who there is for it: he who walks off, and the other man. */
export interface Cast {
  goes: Actor;
  stays: Actor;
}

/** One take of it, from one cut to the next. */
export interface Take {
  /** How long it is on, in seconds. */
  lasts: number;
  goes: Act;
  stays: Act;
  /** What the camera sees `time` seconds into it. */
  shot: (time: number) => Shot;
  /** What the light has to be on, in metres along the stage and near the camera. */
  lit: Pick<Spot, 'along' | 'near'>;
}

/** Where the right one of the two pillars of the monument behind them is walked up to, in front of its lowest step, in metres. */
const PILLAR = { along: 2.45, near: -8.55 };

/** How long each take is on, in seconds: he walks off, and gets there. Then the other man waits, and he comes back for the rest of it. */
const LASTS = { leaves: 3.6, arrives: 2.8, waits: 3.0 };
const RETURNS = BREATHER.lasts - LASTS.leaves - LASTS.arrives - LASTS.waits;

/** The light in the takes from the side is on both men and on some of the way he goes. */
const BEHIND_THEM = -1.1;

/** All of it, for two men who stand like this, filmed from the `side` as the fight is. What he does at the pillar, once he is there, has yet to be written. */
export function takesOf(cast: Cast, side: Shot): readonly Take[] {
  const { goes, stays } = cast;
  const pillar: Spot = { ...PILLAR, heading: Math.sign(goes.at.heading) * Math.PI };
  const both = { along: (goes.at.along + stays.at.along) / 2, near: BEHIND_THEM };
  const [getsThere, looks] = [arrives(goes, pillar, LASTS.arrives - 0.45), looksAfter(stays)];
  const isThere: Act = () => getsThere(LASTS.arrives);
  return [
    { lasts: LASTS.leaves, goes: walksOff(goes, pillar, LASTS.leaves), stays: looks, shot: fromTheSide(side, goes.at), lit: both },
    { lasts: LASTS.arrives, goes: getsThere, stays: (time) => looks(LASTS.leaves + time), shot: atThePillar, lit: PILLAR },
    { lasts: LASTS.waits, goes: isThere, stays: waits(stays), shot: onHisFace(stays.at), lit: { along: stays.at.along, near: 0 } },
    { lasts: RETURNS, goes: comesBack(goes, pillar, RETURNS), stays: seesHimBack(stays, RETURNS), shot: () => side, lit: both },
  ];
}

/** As the fight is filmed, and then a little after him as he goes. */
function fromTheSide(side: Shot, { along }: Spot): (time: number) => Shot {
  const after: Shot = { ...side, from: side.from.clone().add(new Vector3(0, 0.05, -0.55)), at: side.at.clone().lerp(new Vector3(along, side.at.y, 0), 0.3) };
  return (time) => towards(side, after, eased(time - 1.3, 3.4));
}

/** From behind him and low down with a long lens, the square and the monument round him. */
function atThePillar(time: number): Shot {
  const { along, near } = PILLAR;
  const drift = 0.05 * time;
  return { from: new Vector3(along + 2.35 - drift, 0.62, near + 6.3), at: new Vector3(along - 0.32, 1.32, near), lens: 25, aperture: 0.02, sharpAt: new Vector3(along, 1.3, near + 0.2) };
}

/** The other man's face, from nearly where the first one stood. */
function onHisFace({ along, heading }: Spot): (time: number) => Shot {
  const ahead = Math.sign(heading);
  return (time) => ({
    from: new Vector3(along + ahead * (2.3 - 0.04 * time), 1.42, 0.55), at: new Vector3(along + ahead * 0.05, 1.36, 0), lens: 27, aperture: 0.024, sharpAt: new Vector3(along + ahead * 0.1, 1.6, 0),
  });
}
