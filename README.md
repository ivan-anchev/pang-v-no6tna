# pang-v

A fighting game for the browser between two men on a town square: against somebody anywhere else, against the computer, or two at one keyboard. Built with TypeScript, three.js and Vite.

- **Xiao Pang** stands in an idle guard with an IQOS in his left hand, walks, jumps, crouches, does a split leap, charges in with his shoulder, throws quick rights (one to the head, one to the body, then a hook) and a looping overhand right, and takes a drag whenever there is a moment for it. His legs and his hands work independently, so he can smoke in a crouch or punch in the air.
- **No6tna** stands across from him in a T-shirt with one sleeve pushed up, shorts and trainers, with a smouldering joint between the finger and thumb of his right hand. He is lighter on his feet, throws the same three quick punches in his own way with his free left hand, and for his heavy takes two quick steps and kicks at head height. The same kick is a sweep from a crouch and a flying kick in a jump. He has a straight kick that lunges in at the belly, and a knee that comes up at whoever jumps at him. And he takes a hit from the joint whenever there is a moment for it.

Xiao Pang has the left side of the stage and No6tna the right. They fight on the stone platform of Костницата in the centre of Gabrovo. See [Stages](#stages). Neither can walk through the other: they can stand right up to each other, until their bodies all but touch, and draw their front hands in as they get there. Where each can be hit is under [Hits](#hits).

## Run it

Needs Node 24 or newer, pnpm, and a browser with WebGPU: a current Chrome, Edge, Safari or Firefox on a computer with a graphics card. Anywhere else the page says what is missing. It also says so when the graphics card stops answering later on, with a button to reload.

```sh
pnpm install
pnpm bake       # cuts and drapes their clothes
pnpm dev        # http://localhost:5274
```

`pnpm bake` takes about three quarters of an hour of hard work on 4 cores, and says how far it is, so on a laptop it is better done on another computer. It leaves a file for each fighter in `node_modules/.cache/pang-v`, named after what decides how his clothes come out: `pnpm bake --names` says which files this code needs, and one made anywhere else will do. `pnpm dev` and `pnpm build` make none themselves. They stop and say so when a file is missing, as after a change to a garment, a body or a pose the clothes are draped in.

Baking the clothes and running the tests each keep at most 4 processor cores busy. Set `PANG_V_WORKERS` to change that, as in `PANG_V_WORKERS=8 pnpm bake`; it counts for `pnpm test` as well.

| Command | What it does |
|---|---|
| `pnpm bake` | Makes the clothes this code needs, if they haven't been made |
| `pnpm dev` | Serves the page with live reload |
| `pnpm build` | Checks types, then writes `dist/`, with its own copy of the private heads |
| `pnpm preview` | Serves `dist/` on the same port |
| `pnpm online` | Builds the page and runs it here together with the server that pairs players, on http://localhost:8787. Two windows can play each other |
| `pnpm put-online` | The same, but puts it on Cloudflare, and only with both heads. See [Online](#online) |
| `pnpm test` | Runs the unit tests |
| `pnpm test:online` | Plays 312 matches between pairs of pretend pages over bad lines, and checks that both sides see the same. Takes about half an hour on 4 cores |
| `pnpm typecheck` | Checks types only |
| `pnpm capture <folder> name="view=face"` | Saves views of the running page as PNGs, using the installed Chrome |
| `pnpm still` | Takes the picture the page shows while it loads, using the installed Chrome. Run it as the last step whenever the square, its light or the first shot of the title changes |
| `pnpm pack-human` | Makes the shared naked body from a copy of MakeHuman's files |
| `pnpm see-through [fighter]` | Dresses the men in what was baked and looks from all round them for skin through cloth, in every move, reaction, fall and scene. It lists what it finds, and fails if there is anything but what `MAY_STAY` in it names. Run it after every bake; with little memory to spare, with `PANG_V_WORKERS=1` |
| `pnpm pack-head <fighter>` | Packs the shape of a fighter's head, his private `head.glb`, into `head.pack`. Run it whenever that changes |
| `pnpm pack-hair <fighter>` | Packs a fighter's private `hair.glb` into the `hair.pack` the page loads, as in `pnpm pack-hair no6tna`, leaves out some of the hairs that stand off his head (`strays` in his `head.ts`), and finds out which hairs show from where. Takes about two minutes. Run it whenever `hair.glb` or `head.glb` changes |
| `pnpm pack-acting <fighter>` | Packs how a fighter's face moves when he acts, his private `acting.glb`, into `acting.pack`. Run it whenever that or `hair.pack` changes |

The heads come from private files that are not in this repository. Without a fighter's files the page still runs: he has no head, a message says what is missing, and the other fighter is not affected. See [The heads](#the-heads).

## The game

The page opens on a short film of the square and both men, and any key, click or button cuts to the choices; left alone for 50 seconds, it plays again. Pick whom to play against and then your man, with the arrows and `Enter`, the mouse, or a gamepad. How strong the computer is can be set below the men.

| | Alone | Two at one keyboard: player one | Player two | Gamepad |
|---|---|---|---|---|
| Walk | `A` `D` or `←` `→` | `A` `D` | `←` `→` | Stick or cross |
| Dash | The same way twice, quickly | `A` `A` or `D` `D` | `←` `←` or `→` `→` | The same way twice |
| Jump, crouch | `W`, `S` or `↑`, `↓` | `W`, `S` | `↑`, `↓` | Stick, cross, or the bottom button to jump |
| Light, heavy | `J`, `K` | `F`, `G` | `J`, `K` | Left, top button |
| Throw, or break his | `J` `K` together | `F` `G` together | `J` `K` together | Left and top together |
| Smoke, powers up the next blow | `L` | `H` | `L` | Right button |
| His special: up, or in with forward held | `I` | `T` | `I` | Shoulder buttons |

Keys go by where they are on the keyboard, whatever is printed on them. Player one's `F` `G` `H` `T` work for somebody alone as well. `Escape` or Start pauses, and so does hiding the tab, but not online: there the fight goes on behind the menu. `M` turns the sound off and on, and how loud the effects and the music are is set while paused. The browser keeps both for the next visit.

- **Health.** Each starts a round with 100. A light takes 4, or 3 out of a crouch, the front foot of Xiao Pang's leap 8 and a heavy 12, as do all the other specials. A heavy to the head takes two fifths more, unless it comes from below. Xiao Pang's weight makes his heavies do 15% more and has him take a tenth less of every blow, for being the slower one.
- **Guarding.** Hold away from the other man and he shuts his guard when a blow is on its way. On his feet he stops high blows and those out of the air, crouching he stops high and low ones. No6tna's sweep has to be guarded in a crouch, and Xiao Pang's uppercut out of one is stopped by either guard. Both put whoever they hit on the floor, and leave their owner wide open when they are guarded: whoever stopped one is free a third of a second before him. A guarded light costs nothing, a guarded leap 1 and a guarded heavy 2, but a guarded blow never finishes anybody. With nothing coming, he just walks back. The guard is shut before the blow gets there, the blow lands on his forearms and fists, sounds duller, leaves no mark, and knocks him back a short step.
- **Throwing.** Light and heavy together, and he goes for the other man's clothes from up to 1.2 m off. No guard stops that: Xiao Pang tosses him up and bounces him off his belly, No6tna sweeps him, takes him by the ankles, swings him round and lets go. It costs him 12 and can win a round, and then sends him further still. A blow that lands first stops it, and so does leaving: a jump, or a dash away. A hand that closes on nothing leaves its owner open for half a second. Whoever is held has a fifth of a second to press light and heavy together himself: then he shoves the other off, nobody is hurt and neither is ahead. A man on his way in can be caught in the middle of a step. Nobody can be thrown out of a string, in the air, on the floor or when he has only just stood up. A drag of smoke neither helps a throw nor is spent on one.
- **Dashing.** Two quick taps the same way and he bursts in or away. In, he can strike from about half-way on and takes the speed of it into the blow. Away, he has to see it through. He can't guard in either. Xiao Pang shoves himself 1 m in off his back foot, No6tna skips 1.3 m in less time.
- **Trades.** Two blows that land within a twentieth of a second of each other land together: the heavier one wins, and two as hard both count. A blow that catches the other man on his way into one of his own does a fifth more, takes him longer to get over, and if it is a heavy one, the fight holds still for longer.
- **Strings.** Lights pressed one after another are different punches: one to the head, one to the body, then a hook to the head. A light that lands goes on into another light or a heavy, if it is pressed in time. The third takes off a fifth less and is the last: a light sends him out of reach, and anything harder puts him on the floor, where nobody can hit him. Whoever has thrown three has to catch his breath before the next, whether they landed or not, and a man who guarded them all has time to hit back.
- **Specials.** The special key has two blows for each man that the other hasn't got: one with the key alone, one with forward held. All but the leap put whoever they hit on the floor.
  - Xiao Pang's **leap** is his way in: his front foot lands at the end of it and knocks the other back. A man on his feet can guard it, and then Xiao Pang comes down open.
  - His **shoulder charge** is slow and hard to stop. The first blow he takes on the way in hurts him, and he keeps coming; the second one stops him. Whoever it hits flies a metre and a half back onto his own. A guard holds it and is shoved half a metre back, and a throw catches him in the middle of it.
  - No6tna's **rising knee** goes straight up and answers a man who comes down on him: whatever that one throws from the air glances off it. It hardly reaches a man on the floor, and guarded or missed it leaves No6tna wide open.
  - His **lunging kick** goes a long step in and lands with the sole in the belly. Whoever guards it is free before him.
- **Getting tired.** With less than 45 health left a man begins to show it: he sinks into his knees, breathes hard and lets his hands drop, more so the less he has. It is only how he looks: he is no slower and hits no softer.
- **Going over.** A jump towards a man who is near goes over him, and both turn round. It is also the way out from the end of the stage.
- **Rounds.** Whoever first wins two has the match. A round lasts 60 seconds at most, and then whoever has more left wins it. When both go down at once, or both have as much left at the end, nobody gets the round and it is fought again. Before the first one each man makes his entrance, which any key skips, and as every round starts a marker over each says who plays him.
- **Getting up.** A man on the floor can't be hit until he stands again, about a second later. Any press meanwhile has him up in two thirds of that.
- **The smoke** puts more behind his next blow. Once it leaves his lips he has 8 seconds: whatever he touches the other man with first takes off half as much again, a light one lands like a harder one and a heavy one knocks him down. A guard stops it, for a little of his health. Until the smoke is out he can't guard, and a hit, a strike or a jump breaks it off for nothing. A miss doesn't cost it; being knocked down does.

What a blow does and how a match goes is all in `src/match/rules.ts`. How quick each man is with everything he does, how far he dashes and jumps, and what his weight does for him is in `motion/timing.ts` in his folder in `src/fighters`.

## Online

Whoever picks a man waits until somebody picks the other one. First come, first served, with no accounts, rooms or names, and he can fight the computer meanwhile. Then it is a best of three as always, with whichever keys he likes, and another one once both want it. If the other man leaves, or nothing is heard of him for 8 seconds, he is gone and whoever is left wins.

**Both pages play the whole match** and send each other only what their player wants, 60 times a second (`src/online/bout.ts`). A sixtieth is played once both men's orders for it are there. So that they are, everybody's own orders are held back by a fixed 3 to 8 sixtieths, which the page works out from how long a message takes before the match begins: 3 up to 60 ms there and back, 4 at 80 and 5 at 120. If they still aren't there, both wait. Nothing is guessed, and so nothing ever has to be taken back. Skipping, hurrying on and wanting a rematch travel with the orders, so they happen at the same moment on both sides.

**It has to come out the same to the last digit.** Browsers don't agree on the last digit of a sine or a power, and within four seconds two engines played visibly equal but no longer identical matches. `src/exact` replaces those functions of `Math` with ones that only add and multiply, and `tooling/exact-powers.ts` has `**` go through them too. Once a second the pages compare a checksum, and should they ever differ, the match ends with a plain message. For the same reason a match must never depend on the picture rate, on what is only shown, or on `Math.random`.

**The server** (`worker/`, set up in `wrangler.jsonc`) is one Cloudflare Worker with one Durable Object. It pairs whoever waits, passes messages on, hangs up on whoever sends too many or too large ones, and keeps and records nothing. A page that is an older build than the one served is told to load again.

**What goes up** is laid out in `dist-online/` by `tooling/lay-out-online.ts`: the built page with the files of both heads. It prints every file with its size, and stops at any kind it doesn't know, anything over 25 MiB, source maps, notes a camera left in a picture, and paths or the user name of the computer it was made on. Search engines are told to stay away.

To put it online for the first time:

1. `pnpm wrangler login`, and allow it in the browser that opens.
2. `pnpm put-online`, on a computer that has the clothes and both heads. The first time it asks for a name for your `workers.dev` address: take one that says nothing about anybody.
3. It prints the address. Send that to whoever is to come.

After a change, `pnpm put-online` alone. `pnpm wrangler delete` takes it all down again.

On Cloudflare's free plan a day's share is about 16,000 seconds of online matches. After that, online says "Too many fights today" until midnight UTC, and the rest of the page goes on working.

## The workshop

Any address with something after a `#`, such as `#fighter=xiao-pang` or `#fighter=both`, opens a page to look at the men on instead, with its own keys:

| Key | Action |
|---|---|
| `A` `D` or `←` `→` | Walk left and right while held: whichever is towards the opponent is forward |
| `W` or `↑` | Jump, or jump back or forward with a walk key held |
| `I` | His special that goes up: Xiao Pang's split leap, forward, or on the spot with back held, and No6tna's rising knee |
| `O` | His special that goes in: Xiao Pang's shoulder charge, and No6tna's lunging kick |
| `S` or `↓` | Crouch while held |
| `J` | Light: a quick punch into the other man's face, or at his belt from a crouch. Pressed again within 0.6 s, the next one goes to his body, and the third is a hook. He leans in only as far as it takes to reach him |
| `K` | Heavy: Xiao Pang's overhand punch out of a quick step, No6tna's kick out of a double one. He only steps as far as he has to, and gives way a little when the other is right in front of him. With back held he throws it on the spot |
| `U` | Goes for a hold on the other man, and throws him if he is near enough |
| `L` | A smoke: Xiao Pang has his IQOS, No6tna a joint. A strike, a jump or a leap breaks it off |
| `1` `2` `3` `4` | Side, front, three-quarter and face cameras |
| `5` `6` `7` | Xiao Pang, No6tna, both together |
| `C` | With both on: hands the keys to the other man. Press it while holding `S` and the first one stays down until he has the keys back, to be hit in a crouch. Press it right after `W` to hit him in the air |
| `G` | Sunglasses on or off |
| `H` | Shows or hides where the men can be hit and what they strike with |
| Drag, scroll | Orbit, zoom |

Strikes and tricks work standing, walking, crouching and in the air, and the crouched and airborne strikes are moves of their own. Both men's lights reach equally far, and so do their heavies, in every stance. A press that comes up to 0.15 s too early is kept and plays as soon as it can.

The address can open the page on an exact picture. Options combine with `&`:

- `#fighter=no6tna` picks who is there: `xiao-pang`, `no6tna` or `both`. The controls keep it up to date.
- `#fighter=both&played=no6tna` says who the keys go to.
- `#facing=right` turns whoever has the keys to face `left` or `right`, and the other man, if there are two, to face him.
- `#view=face` picks a camera: `side`, `front`, `three-quarter` or `face`.
- `#stage=studio` picks where they are: `studio` or `kostnitsa`. Left out, two men are at Костницата and one alone is in the studio.
- `#still=crouch:0.4+heavy:0.33` holds one moment of what his legs do (`stand`, `walk-forward`, `walk-back`, `dash-forward`, `dash-back`, `crouch`, `shut` or `shut-low` with his guard shut, `jump`, `over` the other man, `leap`, or `won` and `lost` for how he ends a round) and of what his hands do (`guard`, `light`, `heavy`, `special-up` for No6tna's knee, `special-ahead`, `open-arms` in the leap, or `smoke` for a drag), in seconds. Either half can be left out. `#still=head-heavy:0.13` holds him that far into reeling from a blow (`head-light`, `head-heavy`, `body-light`, `body-heavy`, `legs-light`, `sweep` when his feet are taken away, `aloft` when he is hit in the air, `shut-light` and `shut-heavy` on his guard, or knocked out by what finished him: `knockout-high`, `knockout-body`, `knockout-low` and `knockout-aloft`), and `#still=crouch+head-heavy:0.13` does so in a crouch.
- `#fighter=both&still=throw:0.34` holds both men that far into the throw of whoever has the keys, in seconds from when he has got hold of the other.
- `#hitboxes=on` shows where the men can be hit in blue and what they strike with in red. The zone that was just hit flashes yellow, and a man who can't be hit for now is grey.
- `#from=1,1.6,1&at=0,1.6,0` puts the camera anywhere, in metres, and `&lens=50` says how much it takes in from top to bottom, in degrees.
- `#sunglasses=off` takes them off.
- `#bounce=off` stops surfaces lighting and shading each other, to see what that adds.

## How it is laid out

- `src/match/` is the rules of a match, in fixed steps of 1/240 s. It knows nothing of three.js, the page, the clock on the wall or chance: the same orders in the same steps always end the same way.
  - `match.ts` plays rounds between two `Contestant`s. `rules.ts` has the numbers it goes by.
  - `blow.ts` says what a blow does to the man it lands on, and `charge.ts` keeps what a drag of smoke has given a man for his next one.
  - `both-keys.ts` hears light and heavy pressed together, and `hold.ts` keeps who has got hold of whom.
  - `happenings.ts` is all that happens in a match that can be heard, felt or seen: blows thrown, landed and guarded, holds and throws, steps, jumps, landings, falls, smoke and what it gives him, knockouts, and rounds. Each says when, who, where on the stage, and how hard. `Match.happenings` is the list and `Listener` hands out what is new in it. Sounds and effects hang on it, and it never changes the fight. `witness.ts` works out what the men themselves do.
  - `driver.ts` is all it knows of a player: something that says what is held and what was pressed, once for each step. `computer.ts` is one that plays by the same presses as anybody else, sees the fight with a person's delay, and decides by a seed. `habits.ts` is how it comes to expect what the other man keeps doing, and how it keeps from doing the same itself. How good each strength is, and what sort of a fighter each man is, stands in `skills.ts`.
- `src/game/` is the game around it: `game.ts` goes from the first screen to the result, `match-camera.ts` films (it goes a little up and back with a jump, so that no head gets behind the health bars, and comes down again too slowly to bob; from the last blow it follows the fall and then moves in on whoever has won, from the side as ever and with the other man still in the picture), `players/` reads keyboard and gamepads (what is pressed while nobody takes orders is forgotten, but for the last tenth of a second before the bell), and `screen/` is what is written over the picture. They read the match and never change it.
  - `title/` is the film the title screen is. `cuts.ts` has its cuts, each a plain account of where the camera is at every moment, how far open its lens is, where both men stand and who is smoking: the opening, both men, and each man for when he is chosen. `title-film.ts` plays them. `shot.ts` says what a shot is, for these and for the match.
  - `impact.ts` says how hard a blow is felt by whoever watches: light, medium, heavy, a `big` one (`Blow.big`, which the match says of a blow), or the last of a round, and a guard leaves 30% of it. `recoil.ts` shoves and shakes the camera by that from the picture that shows it land, and `sway.ts` has him who was hit tremble off what struck him, never into it, for as long as the blow holds them, on top of how he gives way to it himself. Both only change the picture. For whoever's computer asks for less motion the camera stays still and the men tremble a third as much.
  - `venue.ts` is the square and the picture taken of it, and `arena.ts` puts both men in it. `readiness.ts` says how much of all that is ready, from how long each step usually takes. See [Loading](#loading).
- `src/sound/` is all that can be heard.
  - `cues.ts` is one table from what happens in a match to what is heard of it: which sound, how loud, and from where. Its test fails when something new happens in silence. `ear.ts` follows a match and says what is due now, and `square.ts` does the same for the birds, the wind and the clock.
  - `desk.ts` mixes it: from the side it happens on, with what the houses round the square give back, and never louder than a decibel below full. One source says how fast time goes by on the stage and drives every sound there, so slow motion slows them all and a pause stops them where they are.
  - `takes/` has a few takes of every sound, never the same twice in a row, and `sources.json` says whose recordings each is made of. `tooling/sounds/cut.py` cuts them all from those recordings by the recipes in `takes.py`.
  - `music/` is the music. `score.ts` says how it goes at each moment of a match: which loop, how much of its beat, how open and how fast. `band.ts` plays the loops that way, `loops.json` says where each goes round and whose it is, and `tooling/music` cuts them.
- `src/effects/` is what a fight leaves in the air and on the men. `air.ts` throws up sweat, dust and lint, `charge/` has the smoke of a man who has smoked stream off his fists and what he smokes, trail behind his next blow and burst past the other man where that lands, in sparks that bounce off the stone, `puffs.ts` draws the dust, `plume.ts` the smoke they breathe out, as one thin sheet that the eddies of `eddies.ts` fold and tear, `skin-marks.ts` brings blood up in blotches where he was hit and wets his skin with sweat, `scuffs.ts` leaves the dust of the paving on the clothes that touched it, and `condition.ts` keeps how tired and how wet each man is.
- `src/workshop.ts` is the page to look at the men on.
- `src/character/` is what every fighter shares. It knows none of them by name, and offers the rest of the page `createFighter(renderer, definition)` and the `Fighter` it returns.
  - `definition.ts` says what makes a man himself. See [A fighter](#a-fighter).
  - `body`, `hands`, `outfit`, `props` and `build` help make geometry in code, and `tooling/` makes it ahead of time. `small-pack.ts` keeps what it made, and the hair, small enough to load: numbers rounded to what can be seen, then packed. `body/human` is a whole naked body for a fighter whose skin shows: it is mixed and stretched to his measurements, stood on the skeleton, given hands that grip, and bent on the graphics card without joints going thin.
  - `facing.ts` says which foot goes in front when he faces left or right. See [Facing](#facing).
  - `cloth` moves clothes on the graphics card, every frame. `body/flesh.ts`, `head/swing.ts` and `hair/tail.ts` do the same for belly and chest, for cheeks and loose hair, and for a ponytail.
  - `head` loads the private likeness and moves the face: `face-moves.ts` names what it can do, `face.ts` keeps the eyes on what `Fighter.lookAt()` names, which `meet-eyes.ts` makes the other man's face, and `blinking.ts` blinks. `eye.ts` makes an eyeball, and `materials/eye.ts` lets it look wet and clear. `hair` turns strands into ribbons on the graphics card.
  - `rig` and `motion` hold the skeleton and what plays the moves.
    - `motion/animator.ts` puts two layers together, and `press()` and `steer()` are all a fight needs to drive him. `motion/legs.ts` stands, walks, crouches and jumps, and keeps his place on the floor. `motion/hands.ts` guards, punches and does his trick; its table says what may interrupt what. What the hands do is added to the pose the legs hold him in. An act can bring footwork of its own, as a heavy does, and then the legs see that through first, or as a light does, whose lunge only a jump or a leap breaks off. One that needs time in the air (`airTime`), as his flying kick does, waits for the floor when it is asked for too late in a jump. `motion/thrown-leg.ts` throws a leg from the hip.
    - `motion/range.ts` says how far each blow reaches in each stance and how much of that he steps, once for everyone. Each fighter's moves are fitted to it, and `src/fighters/range.test.ts` measures them against each other. Change a range there, then fit both men's reaches until that test passes.
    - `motion/reel.ts` says what a man's reactions to a blow are made of. The reactions themselves are his own, in `motion/moves` in his folder: `reels.ts`, `low-reels.ts` for those in a crouch, `falls.ts` for those that take him off his feet, which share the legs and the drop in `motion/fall.ts`, and `knockouts.ts` for the four ways he goes down for good, whose limp body `motion/limp.ts` lets drop part by part.
    - `motion/blend.ts` carries any moment of one move into the start of another, `motion/heft.ts` lets his trunk lag behind his hips, `motion/balance.ts` has him rock and find his feet again after a blow, and `motion/idle.ts` sways him as he stands, fresh or weary. While nobody fights, `standEasy(true)` has him let his hands sink and stand about in his own way (`moves/at-ease.ts`) wherever he is put, until `standEasy(false)` or a new match brings him back into his guard.
  - `materials` holds the skin, hair, trainer and device shaders.
  - `figure.ts` is a man as he moves about the stage, with nothing there is to see of him: enough to play a fight in a test.
- `src/fight/` holds the rules of a hit, for any two men. See [Hits](#hits).
- `src/fighters/` has one folder per fighter with everything that is his alone, and `index.ts` lists them. `throws/` has how each throws the other: both halves of a throw are in one file, as neither looks right without the other.
- `src/ring.ts` puts one fighter or both on the page, keeps two of them from walking into each other (`src/character/standing-apart.ts` works out how near their bodies let them), and passes the keys to whoever is played. `src/address.ts` reads and writes the page's address.
- `src/stage/` is the places they can be in, the lights, the cameras, the picture and the on-screen controls. `stage/places.ts` lists the places, and each has a folder: `studio` and `kostnitsa`. See [Stages](#stages). `stage/picture.ts` is how a picture is taken, `stage/long-lens.ts` how what is far off gets softer, and `stage/lens.ts` what is sharp in the title film, as each man shows himself and while a match is paused: only what it is focused on. None of it knows how a fighter is made.
- `src/geometry/` is shared modelling maths.
- `tooling/` runs in Node: it bakes each fighter's parts and serves them, and packs his head, his hair and how he acts. `tooling/kostnitsa/` is Python for Blender: it builds the square and photographs it.

### A fighter

A fighter is a `FighterDefinition` in `src/fighters/<name>/index.ts`:

| Field | What it says |
|---|---|
| `name`, `title`, `trick` | What the address and `local-assets/` call him, what the page calls him, and what the button calls his own trick |
| `partsUrls` | Where to load the geometry baked from his `parts.ts`, which lists every part of him made in code |
| `createRig` | The shared skeleton with his hands on it, which of them holds something, and how tall he is. `HEIGHT` in his `stature.ts` is one number, upright and barefoot: his legs, trunk and arms follow it, and his head stays as big as it is. Clothes don't have to be draped again for it |
| `moves` | His `MoveSet`: poses and timings for everything the legs and hands can do. Two specials: `ahead` is a must, and what goes `up` is either one of those or a leap |
| `body` | The round shapes he is built on, his head among them. They are also where he can be hit |
| `flesh` | How freely his belly and chest give |
| `head` | How his eyes look, cheeks, and how each region of his hair looks and moves |
| `dress` | Puts his clothes and shoes on him, and hands back his sunglasses and anything that moves by itself |

To add one, write that folder, add him and the way he faces to `ROSTER` in `src/fighters/index.ts`, and put his head in `local-assets/<name>/`. The tooling bakes any folder it finds there with a `parts.ts` in it.

Xiao Pang's folder shows a complete one. `motion/moves` has one file per move, with a version for each stance where it needs one. His punching arm is one chain of joint angles hanging off the chest; the guarding arm and the legs reach for targets.

### Facing

Poses are written once, for a man who guards with his left hand and has his left foot in front. The rig mirrors them for someone who holds something in his right hand. Facing left or right, a man turns his chest to the camera, so the foot away from it leads. When that isn't the foot of his guarding hand, `rig/switched.ts` makes the same moment with the other foot in front and leaves his arms as they were. It keeps little of what he turns into a blow, but once a round is over he turns just as far either way round, so that he is side-on to the camera as he wins or loses. So whatever he holds stays in the same hand either way round.

### Hits

`src/fight/` decides who hit whom, where, how hard and from which side. It knows nothing of the page, a clock or chance: shown the same men in the same places, it always says the same.

- Each man says where he can be hit (head, chest, belly and legs, as shapes on his bones) and what he strikes with (`Presence`). His forearms and hands stop nothing until he shuts them in front of him, and his upper arms count as his chest. A fist, or a foot with its shin, counts once it is half way there until it is as far out as it gets. `motion/strike-window.ts` finds that in the move itself, so a changed attack needs no numbers changed here.
- `Referee` follows both men from one look to the next, along the whole way they went. Each attack lands once, on the zone it reaches first.
- `Exchange` moves the men on in steps of 1/240 s, so a hit is the same at any frame rate. It stops them where a blow lands, freezes both for a moment, 0.12 s for a light and 0.2 s for a heavy (`FREEZE`), in which the one who was hit trembles, and tells him what to do about it. A quick punch and a crouched heavy start back from there; a heavy thrown on his feet or in the air goes on through where the other man was, who is on his way out of it. `src/match/` builds health, blocking and rounds on what it reports.

A blow breaks off whatever a man is doing. Which reaction he plays depends on the zone, the force and whether he is standing or crouching, and which way his head and trunk go depends on where the blow came from. Three take him to the floor: a heavy blow to the legs, a heavy one from below, and any blow in the air. From then until he is back on his feet he can't be hit (`canBeHit`), and nobody can stand where he is going to get up.

`src/character/touch/` sees to it that a blow is seen to land where it lands. The fight only knows shapes and moments; without it a man who is bent over, coming in or in the middle of a blow of his own would have a leg in his chest. `Touch` changes nothing but the picture: before each one it brings what strikes to what it lands on, over the last few pictures before that, and keeps both bodies out of each other until they part. Then it gives both skeletons back, so what the fight reads is never touched. It works from where the two are and has no list of moves. `landing.ts` finds where a blow is going to land, `body.ts` is what of a man may give way and how far, with his joints in `joints.ts`, and `together.ts` has the two meet there, with `apart.ts` to take them out of each other. `Touch` does that for the moment the blow lands before it gets there, and goes the same bit of the way in every picture until then. `pace.ts` has the last word: nobody is seen to go more than a few centimetres further from one picture to the next than his fastest move takes him, and whoever stands keeps his feet where they are. A blow that comes too suddenly for that is a little off, or a little in him, for a few pictures: a small miss is better than a jump. `landings.ts` in `src/fighters/` says how much of that the tests let pass, and `jerks.ts` what a jump is.

The pause at a blow shows what it does to him. A `Reeling` with a `heldAt` gets to that moment of it while the pause lasts, such as Xiao Pang bent double over the knee.

`src/fighters/landings-of-xiao-pang.test.ts` and `landings-of-no6tna.test.ts` go through every blow against a man who does each thing he can do, from three distances and both ways round. Whatever strikes has to be within 3 cm of what it hits, and nothing of one man more than 3 cm inside the other. A new blow, or something new to be doing, belongs in the lists in `landings.ts`.

`src/fighters/falls.test.ts` checks that nothing of a man on the floor goes through it. If you change how he lies, look at his back, his head and his free arm there: they should touch the floor and no more.

### Clothes

Clothes are cut round the body, with the arms half raised so that there is cloth enough to lift them, and draped by a cloth simulation once per key pose, listed in the fighter's `motion/drape-poses.ts`. He is draped facing each way, as his front foot, his arms and the camera's side of him change with it. Cloth there remembers which side of other cloth it was on, and goes back to it if a bend carries it through. It remembers which side of his arms and legs it is worn on as well, and never gets further from where his bones alone would carry it than its garment's `strays`, so a hip folded shut can't press his shorts through his thigh or pull them off it: 18 cm for a loose sleeve, 8 cm for a leg of his shorts, which would slide up to his hip otherwise. It lies on the round shapes of its garment's `body`. No6tna's T-shirt is too thin for that round his shoulders, where round shapes come apart as he lifts an arm: there it lies on his bare skin (`WEARER` in his `cloth/drapes.ts`), and the shapes under his clothes (`UNDER_CLOTHES` in his `body/build.ts`) keep inside that. The floor holds cloth up as well, there and during play. If a move shows a sleeve passing into the jacket, or shorts coming through a shirt, add a moment of that move to the list and run `pnpm bake`.

The simulation gives cloth its full weight and keeps no memory of the shape it was cut in, so it falls straight and folds only where it is pushed together: behind the knee, and where a long leg lies on the shoe. Folds come from the cut: `slack` in a garment's pattern says how much longer the cloth is than what it covers. To make a garment calmer, give it less slack, or raise its `firmness` so that it folds less often and larger. Too firm, and it looks inflated. `outfit/finishing.ts` then presses out ripples too small to be folds, as often as `pressed` says.

During play those drapes, blended and carried by his bones, say where the cloth would hang if he stood still. Every vertex is drawn there like a weight on a spring, so cloth lags, swings past and settles. Threads keep the length they were draped to, his body and the garment underneath keep it out, and it strays at most a few centimetres, so it can't tear or blow up. The round shapes of his trunk keep it off as one surface with the valleys between them filled in (`VALLEYS` in `cloth/motion.ts`), or cloth thrown against his back would show each of them. A tab that was hidden goes on from where it was. Cloth squeezed between his arm and his side stays as close to both as it was draped, and slow movement rubs itself to a stop, so nothing quivers while he only breathes.

That cloth is too coarse for creases, so they are worked out from it. `cloth/squeeze.ts` measures, for every point of the surface in every frame, how much shorter the cloth is than it was cut and which way it was pushed. `materials/creases.ts` draws creases across that way, as steep as it takes to use up the length. Elbows and armpits crease as they bend, and a calm chest stays calm. Folds light each other, which would make dyed cloth glow in its own colour, so `materials/cotton.ts` and the skin take most of that colour back out (`untinted` in `materials/lighting.ts`). How strongly each cloth shows its creases is `CREASED` in `materials/cotton.ts` and `PLUMP` in `cloth/cashmere.ts`.

The threads come from scans of real cloth, one per fabric, in `materials/fabrics`. `materials/fabric.ts` lays them on the flat garment at their true size, so they never stretch or slide. `python3 tooling/pack-fabrics.py <folder>` makes them from Poly Haven's files; it needs numpy, OpenCV and Pillow.

Seams, topstitching, pocket edges and zip teeth are strips of their own, sewn onto the cloth by `outfit/trims.ts`, and go wherever it goes. Xiao Pang's knit and its loose fibres are in his `cloth/cashmere.ts`.

### Ponytail

No6tna's ponytail is a chain of ten points hanging from the tie. Each is pulled to where it would hang, more loosely towards the end, keeps its distance to the next and the curve it has at rest, and is kept off his neck, back and shoulders. Every hair in it is carried by the two points it is between.

### Detail by distance

From further than 2.4 m, which every whole-body view is, his head, hands, shoes and collar are drawn with coarser triangles, his hair with fewer, straighter strands, and his loose fibres, teeth and gums not at all: they would be smaller than a pixel. `Fighter.seenFrom()` decides. On [slower computers](#slower-computers) some of the hairs are left out as well.

His clothes have two sets of fewer triangles, over the same cloth, so it moves and folds as it does close up:

| Set | Triangles | Drawn |
|---|---|---|
| `afar` | 15% | From further than 2.4 m |
| `sparse` | 5% | From there as well, on the last two steps for [slower computers](#slower-computers): hems get a little angular |

`outfit/thinned.ts` picks them when the clothes are baked, once every drape is there. `src/geometry/fewer.ts` takes away the vertices that change the least in any of the drapes, so calm cloth loses most, and hems, collars, seams and folds keep theirs.

### Stages

A stage is a `Place`, in `src/stage/place.ts`, and it is all that a stage can change:

| Field | What it says |
|---|---|
| `lamps` | The key light, the two rim lights and the light from all round: their colour and strength, how wide the key light is, where they stand, and how far to either side shadows are drawn |
| `build` | Fetches and puts up whatever stands there, behind the loading screen, and hands back the objects and the light from all round the men, which sunglasses mirror as well. It can also hand back `startle`, which is called when a man is knocked out in front of whoever watches there, and `keepClear`, which is told from where everything up to the next cut is filmed, and leaves out whoever would stand right behind a man in it |
| `filming` | Where the camera stands for two men, and how far off it can be moved. Left out where it is the usual |

The men stand at a height of 0 and can walk 4 metres either way from the middle, so the floor has to be level there, and a little further for whoever falls. A stage doesn't know who is fighting.

To add one, write its folder in `src/stage/` and give it a line in `src/stage/places.ts`. It is only fetched when it is first wanted. `#stage=` and its name then opens it, and `usualPlace` there says who is where when the address names none. `src/stage/stage.test.ts` puts up one that nothing else knows of.

#### Костницата

The monument stands in the centre of Gabrovo, with the town hall and its clock tower behind it. Blender builds the whole square, lights it and photographs it, and the game puts those pictures back together.

`tooling/kostnitsa/square/` builds it. `layout.py` holds where everything stands, in metres as seen from one spot in front of the steps. The monument, the tower, its wing and the lamp are within about 5% of what a photo from there shows. These things are different, for the fight:

- The platform runs 8.3 m further towards the camera, so that the men stand on it with the monument about 10 m behind them.
- Its front edge runs along the stage. The monument keeps its real turn, 16.5° from that.
- Four steps of 39 cm go down from it, instead of seven of 22. Together they are as high.
- The sun stands over the camera's right shoulder, 40° high, to light both faces. At the hour of the photo it was behind the man on the left.
- The library is left out, and the houses on the other three sides of the square are made up.

The game gets it in these parts:

| Part | What it is | Drawn by |
|---|---|---|
| Everything beyond the platform | Photographs in four directions, each in four layers behind one another, from where the side camera stands. They say how far off things are in them. For every pixel the game works out where to look in each layer from where the camera is now, so that they move against each other as it glides. Leaves stir in the wind | `backdrop.ts` |
| The ground beyond the platform | One picture from above has the light and the stains on it. A tile of slabs, 16 m wide, repeats over it with what one sees close by | `backdrop.ts` |
| The monument and the steps | Real stones, with their own colour and the light on them baked into pictures, and a scan for the grain close up | `stones.ts` |
| The floor | Its colour, its relief and the light of the sky on it. The key light adds the sun, so that the men throw their shadows there | `floor.ts` |
| Grass in the joints, dry leaves, petals and small stones, benches, lamps, poles, flags, pigeons | Real shapes. The flags stir and the pigeons circle | `undergrowth.ts`, `posts.ts`, `flags.ts`, `pigeons.ts` |
| Six people who stand and watch | Upright pictures, each filmed in Blender in a loop of its own length, in clothes that fall and fold as they move. Their shadows lie on the ground, and the lens blurs them for how far off they are. They look at the fight, and start when a man is knocked out. They are all on the platform, since its edge hides the legs of anybody down on the square. `crowd/cast.py` says who is where. In the title film and the entrances whoever would look out from behind a man isn't there | `people.ts`, `onlookers.ts` |
| The light on the men | A photograph of everything round them without the sun. The key light is the sun, as strong as in Blender | `surroundings.ts` |

To change it, change the scripts and make its files again. It needs [Blender](https://www.blender.org) 5.2 and takes about fifteen minutes on the graphics card of a Mac. Any other machine does it on its processor, which takes an hour or two. Pick a folder outside the repository for `$SCANS` and `$SHOTS`.

```sh
python3 tooling/kostnitsa/fetch.py $SCANS
blender --online-mode --command extension install --sync --enable mpfb
blender -b --factory-startup -P tooling/kostnitsa/build.py -- $SCANS $SHOTS/square.blend
blender -b $SHOTS/square.blend -P tooling/kostnitsa/take.py -- $SHOTS layers ground probe floor stones plants posts
blender -b -P tooling/kostnitsa/people.py -- $SCANS $SHOTS
blender -b --factory-startup -P tooling/kostnitsa/pack.py -- $SHOTS $SCANS src/stage/kostnitsa/taken
python3 tooling/kostnitsa/pictures.py $SHOTS/pictures src/stage/kostnitsa/taken
```

`take.py` and `pack.py` do only the parts that are named, or `pack.py` all of them if none is. `pictures.py` makes the pictures small enough to download, and needs Pillow. `look.py` renders the square from anywhere, for a look before that. `taken/` has the files the game loads, and `taken.json` there tells it from where and how large each was taken.

### Loading

The title film starts before the men are there:

1. `screen/still.webp` is on the page at once, with the game's name over it. Both, and the letters the name is written in, are in `index.html` and its styles, so nothing is waited for and no letter changes. The still is the page's own picture of the first moment of the film, and the film sets off from a stand, so one gives way to the other unseen. `pnpm still` takes it again, which it needs whenever the square changes. The men are kept out of it, as they are private and it is in the repository, and so are the birds and whoever goes for a walk, who are never in the same place twice.
2. The square's files, its light and its shaders. Then `title/overture.ts` films the first shot of the title, which has nobody in it, and goes on for as long as it has to.
3. Behind that both men, the sounds and the music. The shaders the men are lit with are built off the page's thread, and their shadows' one part at a time, so the picture hardly stops when they come in. Then the film cuts to them.

A build names every file after what is in it, the private ones too (`likeness-files.ts`). So a browser that has been here before only asks for the page itself and for what a new version has changed, and never puts an old file together with new code. Numbers come packed: those of the square without any loss (`tooling/kostnitsa/small.py` and `unpack.ts`), and those of the men a hair's breadth off at most (`small-pack.ts`).

Each pass of the picture has its shaders built after the one before it. The second needs what the first has seen, and would otherwise draw it and build everything for it in one go.

### Light

A picture takes two passes. The first records what is where and how it moved. From that and the last picture comes the light that surfaces throw onto each other, and how little of it reaches the corners. The second pass lights the scene with both. Shadows widen with distance, skin lets some light through, and small shadows close to whatever touches fill in what the key light's own are too coarse for. Dust and drops of water come last, over the finished picture: they are too thin and too fast for the light and the smoothing that go by what is where.

The frames before make each picture sharp and smooth, in `settled.ts`. Every one looks at a slightly different spot within each pixel, and what moves is followed from one to the next. What is written over the picture is never part of it.

The floor right under a sole gets less light than any of that can work out, so each man carries that shade with him: `outfit/contact-shadow.ts`. It works out from his bones how near each part of him is to the floor, so a hand, a knee or a back that lies on it darkens it as a shoe does, and all of it goes as he lifts off. On the square the stone in his shadow gets about a sixth of the light beside it, as in photographs taken in such sun: `SKY_LEFT` in `kostnitsa/floor.ts`.

Then it goes through a lens: what is far behind the men is a little soft, what moves fast smears as far as it goes while the shutter is open, and the brightest spots glow. The picture only knows how far off solid things are. Whatever is see-through needs a stand-in, as the people on the square have, or a pass of its own, as fine hair has, or it is blurred along with the sky behind it: see `traces.ts`. `film.ts` turns the light into colours for the screen.

### Slower computers

A fight needs its pictures on time more than it needs fine edges. So there are five steps in `care.ts`, what is seen least and costs most going first, and how bright anything is and what colour it has is the same in all of them:

| Step | Width and height | Light between surfaces | Shadow picture | Hairs from afar | Clothes from afar | Fight view | Exchange of blows |
|---|---|---|---|---|---|---|---|
| 0, the best | 100% | 100% | 100% | 100% | `afar` | 8.0 ms | 8.4 ms |
| 1 | 100% | 50% | 50% | 60% | `afar` | 80% of it | 7.0 ms |
| 2 | 85% | 50% | 50% | 50% | `afar` | 72% | 5.9 ms |
| 3 | 70% | 50% | 50% | 35% | `sparse` | 63% | 5.1 ms |
| 4 | 50% | 50% | 50% | 20% | `sparse` | 48% | 4.4 ms |

That is the graphics card's time for one picture at 1920×1080 on an Apple M4 Max, each step taken by turns with the best one. The people on the square, the smear and the lenses are in all of them, as they cost 0.1 ms or less each. The times are from before their clothes had fewer triangles. `sparse` instead of `afar` takes another 0.4 ms off the last step.

`pace.ts` picks the step. It goes one down as soon as six of 24 pictures were late, though never while they are fighting, and one up only behind a cut, after 20 seconds without trouble. When that turns out to be too much, the next try waits twice as long. `settled.ts` carries the last picture over to the new size, so nothing starts anew. On a card that is too slow for the last step, pictures are left out rather than queued, so what is seen is never far behind the keys.

Fighting time doesn't depend on any of that: it goes by in steps of its own, and `late-pictures.test.ts` holds it to the same length and the same blows at 30 pictures a second as at 60. Below ten a second it slows down.

Whoever would rather choose has it in the pause menu: Automatic, Best or Fast. The browser keeps it for the next visit.

The renderer is three.js's `WebGPURenderer`. We tried both in three.js 0.188, with this character at 1920×1080 on an Apple M4 Max:

| | `WebGLRenderer` | `WebGPURenderer` |
|---|---|---|
| One plain frame | 10.8–11.2 ms | 7.2–8.9 ms |
| Light between surfaces | None supplied for it | Screen-space bounce and occlusion, with a denoiser that follows movement |
| Cloth on the graphics card | Has to be disguised as drawing | Compute passes |

The machine was busy with other work, so the times only compare with each other. The cost is that a browser without WebGPU shows a message instead of him.

## The heads

Each head is reconstructed from private photos of a real person, so its files stay on the machines of people who have them. Git ignores `local-assets/`, where the dev server reads them, and `dist/`, where `pnpm build` puts a copy. That makes `dist/` private too: never commit, upload or attach either.

`local-assets/xiao-pang/` and `local-assets/no6tna/` hold the same files, with units in centimetres, +z out of the face and +x to his left:

| File | Contents |
|---|---|
| `head.glb` | Meshes `skin` (with `uv` and `_surface`: roughness, ambient light, translucency, pore depth; and the morphs `aroundStick`, `pursed`, `blink` and `strain`), `teeth`, `gums` and `tear` (the wet line along the lids), and nodes `eyeL` and `eyeR` with a `radius`. The page never loads it |
| `head.pack` | The same, a quarter as big, packed by `pnpm pack-head`. The page loads this one |
| `hair.glb` | Hairs as polylines in `scalp`, `loose`, `beard`, `brows` and either `bun` or `tail` and `frizz`, with `_strand` (width, shade, exposure) per point and `pointsPerStrand` per mesh; `loose` is every hair fine enough to see through: strays, the baby hair along the hairline and round the ears; `beard` and `brows` have the skin's morphs that move them |
| `hair.pack` | The same hairs, packed for the graphics card by `pnpm pack-hair`, each with the sides of the head it can be seen from, so that the page draws only those that show. The page loads this one |
| `acting.glb` | How each part of his head goes when he acts, as the morphs `clench`, `wince`, `gasp`, `slack`, `hollow` and `aside` of `skin`, `teeth`, `gums` and `tear`. The page never loads it |
| `acting.pack` | The same with the hair on his face, packed by `pnpm pack-acting`. The page loads this one |
| `albedo.jpg` | Skin colour |
| `relief.png` | Fine skin relief: red and green say how it rises across and down the map, blue how open its pores and lines are, 0.5 where it is level. The page never loads it |
| `relief.avif` | The same as an AVIF of quality 85 with its colours at full size, a quarter as big. The page loads this one |

A build takes only what the page loads: `head.pack`, `hair.pack`, `acting.pack`, `albedo.jpg` and `relief.avif`, about 21 MB for each man.

They were made on one Mac by fitting a face model to the photos, projecting the photos onto it and growing the hair along what they show. The scripts for that name the private photos, so they are not in the repository either.

## Licences

Everything in the repository is made for it, with five exceptions, a body, scans of cloth, scans and people for one of the places, the recordings the sounds are cut from and the music: no other downloaded models, textures or sounds.

- `src/character/body/human/human.pack` comes from the base body of [MakeHuman](https://github.com/makehumancommunity/makehuman), whose assets are [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The [note beside it](src/character/body/human/LICENSE.md) says which version and what was kept.
- The cloth in `src/character/materials/fabrics` is made from scans by [Poly Haven](https://polyhaven.com), which are [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The [note beside it](src/character/materials/fabrics/LICENSE.md) says which.
- Костницата is built with scanned materials and plants from [Poly Haven](https://polyhaven.com) and [ambientCG](https://ambientcg.com), and the people on it with the bodies that come with [MakeHuman](https://static.makehumancommunity.org), all [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Four of their garments are by Elvaerwyn and Mindfront, under [CC BY](https://creativecommons.org/licenses/by/4.0/), which asks for credit, so the pause screen gives it. [Each one and where it is](tooling/kostnitsa/SOURCES.md).
- The sounds in `src/sound/takes` are cut from recordings on [Freesound](https://freesound.org) and got from [FSD50K](https://zenodo.org/records/4060432). Every one is [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). [`sources.json`](src/sound/takes/sources.json) names the title, the author and the page of each one in each take.
- The music in `src/sound/music` is played by people and got from the [Free Music Archive](https://freemusicarchive.org). [`loops.json`](src/sound/music/loops.json) names each piece, who plays it, its page, its licence ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) or [CC BY 2.0 FR](https://creativecommons.org/licenses/by/2.0/fr/)) and what was changed. Those licences ask for both to be said, so the pause screen says it.
- The sizes and places of what stands in Gabrovo were measured from a private photo, from [Gabrovo City Hall](https://commons.wikimedia.org/wiki/File:Gabrovo_City_Hall.jpg) on Wikimedia Commons ([CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)) and from footprints by [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) ([ODbL](https://opendatacommons.org/licenses/odbl/1-0/)). None of those pictures or files is in the repository or the build.
- The type on the screen is [Sofia Sans Extra Condensed](https://github.com/lettersoup/Sofia-Sans) by Lettersoup, under the [SIL Open Font License 1.1](https://openfontlicense.org), from the package `@fontsource-variable/sofia-sans-extra-condensed`.
- [three.js](https://github.com/mrdoob/three.js), MIT, is the only other runtime dependency. The light between surfaces, its denoiser, the smoothing over frames and the sharpening are its own add-ons, under the same licence.
- The private `head.glb` files are fits of, and `acting.glb` moves them with the muscles of, [ICT-FaceKit](https://github.com/ICT-VGL/ICT-FaceKit) Light, MIT, © 2020 USC Institute for Creative Technologies.
- [MediaPipe](https://github.com/google-ai-edge/mediapipe), Apache-2.0, measured the photos during that fit. Nothing of it ships.

The licences of the type, three.js and ICT-FaceKit ask for their own words to go wherever the work goes. They are in `public/licences.txt`, which is served with the page and linked on the pause screen. `tooling/licences.test.ts` fails when a new runtime dependency isn't in it.
