# Fighting

The [controls](../README.md#controls) are in the README.

## A match

- The first to win two rounds wins.
- A round ends with a knockout, or after 60 seconds. Then whoever has more health wins it.
- If both go down at once, or are level at the end, the round is fought again.

A man low on health looks tired. It is only for show.

## The moves

| | Xiao Pang | No6tna |
|---|---|---|
| Light, up to three in a row | Quick rights: head, body, hook | The same with his left |
| Heavy | Overhand right | Two quick steps and a kick to the head |
| Heavy in a crouch | Uppercut | Sweep |
| Heavy in a jump | Hammer blow | Flying kick |
| Special | Leap: his way in, front foot first | Rising knee: beats a man coming down on him |
| Special, forward held | Shoulder charge: takes two blows to stop | Lunging kick to the belly |
| Throw | Tosses him up and bounces him off his belly | Swings him round by the ankles |

Xiao Pang is slower, so his heavies do more damage and he takes less from every blow. Their lights and heavies reach equally far.

## Guarding

A guard shuts by itself when you hold away and a blow is coming.

| What comes | Guard on your feet | Guard in a crouch |
|---|---|---|
| Blows from a standing man | Stops it | Stops it |
| Blows out of the air | Stops it | Too low |
| No6tna's sweep, and lights from a crouch | Too high | Stops it |
| Xiao Pang's uppercut, No6tna's knee | Stops it | Stops it |
| A throw | No help | No help |

- A guarded heavy costs a little health, never the last of it.
- The big moves leave their owner open when guarded. Hit back then.

## Throwing

- **To stop it:** land a blow first, jump, or dash away.
- **To break it:** press light and heavy together within a fifth of a second. Nobody is hurt.
- **A miss** leaves you open for half a second.
- **Nobody can be thrown** in the air, on the floor, just up from it, or still reeling.

## Smoking

- Once the smoke leaves his lips he has 8 seconds. The next blow that touches the other man does half as much damage again.
- A charged light lands like a harder blow. A charged heavy knocks him down.
- A miss doesn't use it up. A guard does, and being knocked down loses it.
- He can't guard while he smokes, and a hit breaks it off for nothing.
- Throws neither gain from it nor use it.

## Worth knowing

- **Trades.** Of two blows that land together, the heavier wins. Two as heavy both count.
- **Counters.** A blow that catches a man starting his own does more damage and holds him longer.
- **Strings.** The third blow in a row is the last, and knocks him away or down.
- **Dashes.** You can't guard in one, or strike out of a dash away.
- **Going over.** Jump at a man who is near and you land behind him: the way out of a corner.
- **Getting up.** Nobody can hit a man on the floor. Any key gets him up sooner.

## Changing it

| To change | Look in |
|---|---|
| Damage, stun, guards, throws, smoke, rounds | `src/match/rules.ts` |
| How quick a man is, how far he dashes and jumps, what his weight does | `motion/timing.ts` in his folder in `src/fighters` |
| How far lights and heavies reach | `src/character/motion/range.ts`, for both men |
| How good the computer is, and each man's temper | `src/match/skills.ts` |

Traps:

- **The match has to stay repeatable.** It goes in fixed steps and knows nothing of the page, the clock or chance. [Online play](online.md#it-has-to-come-out-the-same) depends on that.
- **Reach is fitted by hand.** After a change in `range.ts`, fit both men's moves until `src/fighters/range.test.ts` passes.
- **A new kind of event needs a sound.** `src/match/happenings.ts` lists them all, and `src/sound/cues.test.ts` fails when one is silent.
- **The computer has no cheats.** `src/match/computer.ts` presses what a keyboard can, from a delayed view of the fight.
