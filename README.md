# pang-v

A browser prototype of two fighters for a side-camera fighting game, alone or facing each other. Built with TypeScript, three.js and Vite.

- **Xiao Pang** stands in an idle guard with an IQOS in his left hand, walks, jumps, crouches, does a split leap, throws a quick straight right and a looping overhand right, and takes a drag whenever there is a moment for it. His legs and his hands work independently, so he can smoke in a crouch or punch in the air.
- **No6tna** stands across from him in a T-shirt with one sleeve pushed up, shorts and trainers, with a smouldering joint between the finger and thumb of his right hand. He is lighter on his feet, jabs with his free left hand, and for his heavy takes two quick steps and kicks at head height. The same kick is a sweep from a crouch and a flying kick in a jump. And he takes a hit from the joint whenever there is a moment for it.

Xiao Pang has the left side of the stage and No6tna the right. Together they fight on the stone platform of Костницата in the centre of Gabrovo, and alone each stands in a studio. See [Stages](#stages). Neither can walk through the other: they can stand right up to each other, until their bodies all but touch, and draw their front hands in as they get there. Whoever has the keys can hit the one who stands in his guard. See [Hits](#hits).

## Run it

Needs Node 22 or newer, pnpm, and a browser with WebGPU: a current Chrome, Edge, Safari or Firefox on a computer with a graphics card. Anywhere else the page says what is missing.

```sh
pnpm install
pnpm dev        # http://localhost:5274
```

The first start cuts and drapes their clothes, which takes a few minutes, and says when it is ready. The result is kept in `node_modules/.cache/pang-v`, so later starts are immediate until the code that makes them changes.

Baking the clothes and running the tests each keep at most 4 processor cores busy. Set `PANG_V_WORKERS` to change that, as in `PANG_V_WORKERS=8 pnpm dev`; it counts for `pnpm dev`, `pnpm build` and `pnpm test` alike.

| Command | What it does |
|---|---|
| `pnpm dev` | Serves the page with live reload |
| `pnpm build` | Checks types, then writes `dist/` |
| `pnpm preview` | Serves `dist/` on the same port |
| `pnpm test` | Runs the unit tests |
| `pnpm typecheck` | Checks types only |
| `pnpm capture <folder> name="view=face"` | Saves views of the running page as PNGs, using the installed Chrome |
| `pnpm pack-human` | Makes the shared naked body from a copy of MakeHuman's files |
| `pnpm pack-hair <fighter>` | Packs a fighter's private `hair.glb` into the `hair.pack` the page loads, as in `pnpm pack-hair no6tna`. Run it whenever `hair.glb` changes |

The heads come from private files that are not in this repository. Without a fighter's files the page still runs: he has no head, a message says what is missing, and the other fighter is not affected. See [The heads](#the-heads).

## Controls

| Key | Action |
|---|---|
| `A` `D` or `←` `→` | Walk left and right while held: whichever is towards the opponent is forward |
| `W` or `↑` | Jump, or jump back or forward with a walk key held |
| `I` | Xiao Pang's split leap: forward, or on the spot with back held. No6tna has none, so for him the key does nothing and has no button |
| `S` or `↓` | Crouch while held |
| `J` | Light: a quick punch into the other man's face, or at his belt from a crouch. He leans in only as far as it takes to reach him |
| `K` | Heavy: Xiao Pang's overhand punch out of a quick step, No6tna's kick out of a double one. He only steps as far as he has to, and gives way a little when the other is right in front of him. With back held he throws it on the spot |
| `L` | His own trick: a smoke for Xiao Pang, a hit from the joint for No6tna. A strike, a jump or a leap breaks it off |
| `1` `2` `3` `4` | Side, front, three-quarter and face cameras |
| `5` `6` `7` | Xiao Pang, No6tna, both together |
| `8` | The next look: animated film, realistic, painted, comic |
| `C` | With both on: hands the keys to the other man. Press it while holding `S` and the first one stays down until he has the keys back, to be hit in a crouch. Press it right after `W` to hit him in the air |
| `G` | Sunglasses on or off |
| `H` | Shows or hides where the men can be hit and what they strike with |
| Drag, scroll | Orbit, zoom |

Strikes and tricks work standing, walking, crouching and in the air, and the crouched and airborne strikes are moves of their own. Both men's lights reach equally far, and so do their heavies, in every stance. A press that comes up to 0.15 s too early is kept and plays as soon as it can.

The address can open the page on an exact picture. Options combine with `&`:

- `#fighter=no6tna` picks who is there: `xiao-pang`, `no6tna` or `both`. The controls keep it up to date.
- `#fighter=both&played=no6tna` says who the keys go to.
- `#facing=right` turns a man who is alone to face `left` or `right`.
- `#view=face` picks a camera: `side`, `front`, `three-quarter` or `face`.
- `#look=comic` draws everything another way: `film`, `realistic`, `painted` or `comic`. The controls keep it up to date too.
- `#stage=studio` picks where they are: `studio` or `kostnitsa`. Left out, two men are at Костницата and one alone is in the studio.
- `#still=crouch:0.4+heavy:0.33` holds one moment of what his legs do (`stand`, `walk-forward`, `walk-back`, `crouch`, `jump` or `leap`) and of what his hands do (`guard`, `light`, `heavy`, `open-arms` in the leap, or his own trick by its name, as in `smoke` or `hit`), in seconds. Either half can be left out. `#still=head-heavy:0.13` holds him that far into reeling from a blow (`head-light`, `head-heavy`, `body-light`, `body-heavy`, `legs-light`, `sweep` when his feet are taken away, or `aloft` when he is hit in the air), and `#still=crouch+head-heavy:0.13` does so in a crouch.
- `#hitboxes=on` shows where the men can be hit in blue and what they strike with in red. The zone that was just hit flashes yellow, and a man who can't be hit for now is grey.
- `#from=1,1.6,1&at=0,1.6,0` puts the camera anywhere, in metres, and `&lens=50` says how much it takes in from top to bottom, in degrees.
- `#sunglasses=off` takes them off.
- `#bounce=off` stops surfaces lighting and shading each other, to see what that adds.

## How it is laid out

- `src/character/` is what every fighter shares. It knows none of them by name, and offers the rest of the page `createFighter(renderer, definition)` and the `Fighter` it returns.
  - `definition.ts` says what makes a man himself. See [A fighter](#a-fighter).
  - `body`, `hands`, `outfit`, `props` and `build` help make geometry in code, and `tooling/` makes it ahead of time. `body/human` is a whole naked body for a fighter whose skin shows: it is mixed and stretched to his measurements, stood on the skeleton, given hands that grip, and bent on the graphics card without joints going thin.
  - `facing.ts` says which foot goes in front when he faces left or right. See [Facing](#facing).
  - `cloth` moves clothes on the graphics card, every frame. `body/flesh.ts`, `head/swing.ts` and `hair/tail.ts` do the same for belly and chest, for cheeks and loose hair, and for a ponytail.
  - `head` loads the private likeness and moves the face: `face-moves.ts` names what it can do, `face.ts` keeps the eyes on whoever is in front of him, `blinking.ts` blinks, and `smiling.ts` lets a smile he has earned linger. `hair` turns strands into ribbons on the graphics card.
  - `rig` and `motion` hold the skeleton and what plays the moves.
    - `motion/animator.ts` puts two layers together, and `press()` and `steer()` are all a fight needs to drive him. `motion/legs.ts` stands, walks, crouches and jumps, and keeps his place on the floor. `motion/hands.ts` guards, punches and does his trick; its table says what may interrupt what. What the hands do is added to the pose the legs hold him in. An act can bring footwork of its own, as a heavy does, and then the legs see that through first, or as a light does, whose lunge only a jump or a leap breaks off. One that needs time in the air (`airTime`), as his flying kick does, waits for the floor when it is asked for too late in a jump. `motion/thrown-leg.ts` throws a leg from the hip.
    - `motion/range.ts` says how far each blow reaches in each stance and how much of that he steps, once for everyone. Each fighter's moves are fitted to it, and `src/fighters/range.test.ts` measures them against each other. Change a range there, then fit both men's reaches until that test passes.
    - `motion/reel.ts` says what a man's reactions to a blow are made of. The reactions themselves are his own, in `motion/moves` in his folder: `reels.ts`, `low-reels.ts` for those in a crouch, and `falls.ts` for those that take him off his feet, which share the legs and the drop in `motion/fall.ts`.
    - `motion/blend.ts` carries any moment of one move into the start of another, and `motion/heft.ts` lets his trunk lag behind his hips.
  - `materials` holds the skin, hair, trainer and device shaders.
  - `figure.ts` is a man as he moves about the stage, with nothing there is to see of him: enough to play a fight in a test.
- `src/fight/` holds the rules of a hit, for any two men. See [Hits](#hits).
- `src/fighters/` has one folder per fighter with everything that is his alone, and `index.ts` lists them.
- `src/ring.ts` puts one fighter or both on the page, keeps two of them from walking into each other (`src/character/standing-apart.ts` works out how near their bodies let them), and passes the keys to whoever is played. `src/address.ts` reads and writes the page's address.
- `src/looks/` is how everything is drawn: one folder or file for each look, and `index.ts` lists them. `src/showing.ts` puts one on. See [Looks](#looks).
- `src/substance.ts` is how anything says what it is made of, such as cloth of this colour with seams there, so that a look can draw it its own way.
- `src/stage/` is the places they can be in, the lights, the cameras and the on-screen controls. `stage/places.ts` lists the places, and each has a folder: `studio` and `kostnitsa`. See [Stages](#stages). `stage/picture.ts` is what takes a picture, and `stage/photograph.ts` the one that takes them like a camera, for the film and realistic looks. None of it knows how a fighter is made.
- `src/geometry/` is shared modelling maths.
- `tooling/` runs in Node: it bakes each fighter's parts, serves them and the private files, and packs hair.

### A fighter

A fighter is a `FighterDefinition` in `src/fighters/<name>/index.ts`:

| Field | What it says |
|---|---|
| `name`, `title`, `trick` | What the address and `local-assets/` call him, what the page calls him, and what the button calls his own trick |
| `partsUrl` | Where to load the geometry baked from his `parts.ts`, which lists every part of him made in code |
| `createRig` | The shared skeleton with his hands on it, which of them holds something, and how tall he is. `HEIGHT` in his `stature.ts` is one number, upright and barefoot: his legs, trunk and arms follow it, and his head stays as big as it is. Clothes don't have to be draped again for it |
| `moves` | His `MoveSet`: poses and timings for everything the legs and hands can do. A leap is optional: without one its key does nothing and its button isn't shown |
| `body` | The round shapes he is built on, his head among them. They are also where he can be hit |
| `flesh` | How freely his belly and chest give |
| `head` | How his eyes look, cheeks, and how each region of his hair looks and moves |
| `dress` | Puts his clothes and shoes on him, and hands back his sunglasses and anything that moves by itself |

To add one, write that folder, add him and the way he faces to `ROSTER` in `src/fighters/index.ts`, and put his head in `local-assets/<name>/`. The tooling bakes any folder it finds there.

Xiao Pang's folder shows a complete one. `motion/moves` has one file per move, with a version for each stance where it needs one. His punching arm is one chain of joint angles hanging off the chest; the guarding arm and the legs reach for targets.

### Facing

Poses are written once, for a man who guards with his left hand and has his left foot in front. The rig mirrors them for someone who holds something in his right hand. Facing left or right, a man turns his chest to the camera, so the foot away from it leads. When that isn't the foot of his guarding hand, `rig/switched.ts` makes the same moment with the other foot in front and leaves his arms as they were. So whatever he holds stays in the same hand either way round.

### Hits

`src/fight/` decides who hit whom, where, how hard and from which side. It knows nothing of the page, a clock or chance: shown the same men in the same places, it always says the same.

- Each man says where he can be hit (head, chest, belly and legs, as shapes on his bones) and what he strikes with (`Presence`). His forearms and hands stop nothing, and his upper arms count as his chest. A fist, or a foot with its shin, counts from when it sets out until it is as far out as it gets. `motion/strike-window.ts` finds that in the move itself, so a changed attack needs no numbers changed here.
- `Referee` follows both men from one look to the next, along the whole way they went. Each attack lands once, on the zone it reaches first.
- `Exchange` moves the men on in steps of 1/240 s, so a hit is the same at any frame rate. It stops them where a blow lands, freezes both for a moment, and tells the one who was hit. The one who struck starts back from there, so nothing goes on through the other man. Health, blocking and rounds can be built on what it reports.

A blow breaks off whatever a man is doing. Which reaction he plays depends on the zone, the force and whether he is standing or crouching, and which way his head and trunk go depends on where the blow came from. Two take him to the floor: a heavy blow to the legs, and any blow in the air. From then until he is back on his feet he can't be hit (`canBeHit`), and nobody can stand where he is going to get up.

`src/fighters/falls.test.ts` checks that nothing of a man on the floor goes through it. If you change how he lies, look at his back, his head and his free arm there: they should touch the floor and no more.

### Clothes

Clothes are cut round the body, with the arms half raised so that there is cloth enough to lift them, and draped by a cloth simulation once per key pose, listed in the fighter's `motion/drape-poses.ts`. He is draped facing each way, as his front foot, his arms and the camera's side of him change with it. Cloth there remembers which side of other cloth it was on, and goes back to it if a bend carries it through. The floor holds cloth up as well, there and during play. If a move shows a sleeve passing into the jacket, or shorts coming through a shirt, add a moment of that move to the list. That happens before the server is ready, and `pnpm build` puts the result in `dist/`.

The simulation leaves more small ripples than real cloth has. `outfit/finishing.ts` presses them out of each drape, as often as the garment's `pressed` says, and leaves the broad folds. To make a garment calmer, press it more, or raise its `firmness` so that it folds less often and larger. Too much of either and it looks like plastic.

During play those drapes, blended and carried by his bones, say where the cloth would hang if he stood still. Every vertex is drawn there like a weight on a spring, so cloth lags, swings past and settles. Threads keep the length they were draped to, his body and the garment underneath keep it out, and it strays at most a few centimetres, so it can't tear or blow up. The round shapes of his trunk keep it off as one surface with the valleys between them filled in (`VALLEYS` in `cloth/motion.ts`), or cloth thrown against his back would show each of them. A tab that was hidden goes on from where it was. Cloth squeezed between his arm and his side stays as close to both as it was draped, and slow movement rubs itself to a stop, so nothing quivers while he only breathes.

Seams, topstitching, pocket edges and zip teeth are strips of their own, sewn onto the cloth by `outfit/trims.ts`, and go wherever it goes. Xiao Pang's knit and its loose fibres are in his `cloth/cashmere.ts`.

### Ponytail

No6tna's ponytail is a chain of ten points hanging from the tie. Each is pulled to where it would hang, more loosely towards the end, keeps its distance to the next and the curve it has at rest, and is kept off his neck, back and shoulders. Every hair in it is carried by the two points it is between.

### Detail by distance

From further than 2.4 m, which every whole-body view is, his head, hands, shoes and collar are drawn with coarser triangles, his hair with fewer, straighter strands, and his loose fibres, teeth and gums not at all: they would be smaller than a pixel. `Fighter.seenFrom()` decides.

### Looks

The game looks like a 3D animated film. Three other looks stay in it, so that the art direction can still change: the realistic one the men were first made in, and a painted and a comic one that were only tried out.

A look is a `Look`, and it is all a look can change:

| Field | What it says |
|---|---|
| `draw` | What to draw each thing with, given the material it was made with and its substance |
| `shape` | How much bigger his head and hands are, how far his clothes are smoothed until only the large folds are left, and, with `remodel`, another head altogether |
| `men` | A `draw` and a `shape` of their own for some of the men, by the name of their folder |
| `lighting` | The colour, strength and width of the lamps |
| `takePictures` | What happens to a picture after that, such as ink lines or brush strokes |

The clothes and moves are the same in all of them, so a new move needs nothing extra. Nothing outside `src/looks/`, `src/showing.ts` and the page's controls knows which look is on. Whatever a look needs beyond that, such as hair of its own, lives in its own folder. A head of a look's own is made the first time that look wants it, so the first change between a look with its own heads and one without takes up to a second. Hair comes in a few regions, which `HairRegion` in `character/materials/hair.ts` lists: a look that draws them differently says so for every one of them, or it doesn't compile.

To add a look, write its folder in `src/looks/` and give it a line in `src/looks/index.ts`. To drop one, delete both. The page opens in the first one on that list, and key `8` goes down it. `looks/drawing/` holds what several of them share. Its `face-plan.ts` takes a face apart into one skin colour and clean shapes for beard, brows, lips and lines, so nothing of a photo is left in them.

#### Animated film

`film/men/` has one file per man, and it holds everything there is to say about how he is designed: his proportions and colours and, if the look is to model his head, where his face is pressed a little more into shape, his eyes, and what his hair, beard and brows are modelled in. Leave the hair out and he keeps his own, strand by strand, as Xiao Pang does. The rest of `film/` does the modelling, while the page loads:

- `head/` keeps the shape of his own face, because that is what makes him himself. It takes out the pores and small bumps, paints it with his own colours evened out by a broad brush, and presses in the smile he has on his photos. Nothing moves further than a centimetre, and his eyes are at most 8% bigger than his own.
- `hair/` models locks along his own hairs, in up to three sizes: they grow where his do, run the way his do and take their colour. Beard, moustache and brows are the same thing, only finer. Short hair starts in the colour of the skin it grows from and thins out at the edges, so that no edge is hard. Hair that is drawn back can be combed flatter onto his skull, in darker and lighter strands that run to where it is tied: that is what tells it from a cap at the size the game shows it. What grows on his face moves with his expressions.
- `smoke.ts` draws a few of the smoke's puffs, bigger, round and soft.
- `swell.ts` thickens clothes and small things, and gives him bigger shoes that stay on the floor.

### Stages

A stage is a `Place`, in `src/stage/place.ts`, and it is all that a stage can change:

| Field | What it says |
|---|---|
| `lamps` | Where the key light and the two rim lights stand, how far to either side shadows are drawn, and the tint the place gives to the colours a look brings |
| `build` | Puts up whatever stands there, and hands back the objects, any suns of its own for what is too far off for the key light's shadows, and the haze |
| `surroundings` | The light from all round, which sunglasses mirror as well |
| `filming` | Where the camera stands for two men, and how far off it can be moved. Left out where it is the usual |

The men stand at a height of 0 and can walk 4 metres either way from the middle, so the floor has to be level there, and a little further for whoever falls. A stage doesn't know which look is on, nor who is fighting. It `describe`s each material as `scenery` or `sky` with its plain colour, and every look draws those in its own way.

To add one, write its folder in `src/stage/` and give it a line in `src/stage/places.ts`. It is only fetched when it is first wanted. `#stage=` and its name then opens it, and `usualPlace` there says who is where when the address names none. `src/stage/stage.test.ts` puts up one that nothing else knows of, in every look.

#### Костницата

The monument stands in the centre of Gabrovo, with the town hall and its clock tower behind it. All of it is made in code, from blocks, wheels and leaves that are collected into a few meshes. The stone, the sky and the shade are painted when the page loads. No picture is loaded, and no part of a photo is in it.

`layout.ts` holds where everything stands, in metres as seen from one spot in front of the steps. The monument, the tower, its wing and the lamp are within about 5% of what a photo from there shows. These things are different, for the fight:

- The platform runs 8.3 m further towards the camera, so that the men stand on it with the monument about 10 m behind them.
- Its front edge runs along the stage. The monument keeps its real turn, 16.5° from that.
- Four steps of 39 cm go down from it, instead of seven of 22. Together they are as high.
- The sun stands over the camera's shoulder, 39° high, to light both faces. At the hour of the photo it was behind the man on the left.
- The library is left out, and the houses on the other three sides of the square are made up.

`memorial/` has the monument and its platform, `town/` the buildings and the street, and `nature/` the trees, grass, hills and sky. `solid/` has what the built parts are made with. The key light goes along with the men and only draws the shadows near them. `far-sun.ts` draws all the others once.

### Loading

All shaders are built at once, off the page's thread, before the first picture. In a browser that has never drawn a fighter that takes about 4 seconds, and about 1 after that.

### Light

A picture takes two passes. The first records what is where and how it moved. From that and the last picture comes the light that surfaces throw onto each other, and how little of it reaches the corners. The second pass lights the scene with both. Shadows widen with distance, skin lets some light through, and the frames before smooth the edges. What moves too fast for that has its edges smoothed within the one picture, by `stage/moving-edges.ts`.

The renderer is three.js's `WebGPURenderer`. We tried both in three.js 0.188, with this character at 1920×1080 on an Apple M4 Max:

| | `WebGLRenderer` | `WebGPURenderer` |
|---|---|---|
| One plain frame | 10.8–11.2 ms | 7.2–8.9 ms |
| Light between surfaces | None supplied for it | Screen-space bounce and occlusion, with a denoiser that follows movement |
| Cloth on the graphics card | Has to be disguised as drawing | Compute passes |

The machine was busy with other work, so the times only compare with each other. The cost is that a browser without WebGPU shows a message instead of him.

## The heads

Each head is reconstructed from private photos of a real person, so its files stay on the machines of people who have them. Git ignores `local-assets/`. The dev and preview servers read it from there, and a build never copies it into `dist/`. Never commit, upload or attach these files.

`local-assets/xiao-pang/` and `local-assets/no6tna/` hold the same five files, with units in centimetres, +z out of the face and +x to his left:

| File | Contents |
|---|---|
| `head.glb` | Meshes `skin` (with `uv` and `_surface`: roughness, ambient light, translucency, pore depth; and the morphs `aroundStick`, `pursed`, `blink`, `strain` and `grin`), `teeth` (shaded towards the corners by vertex colours) and `gums`, and nodes `eyeL` and `eyeR` with a `radius` |
| `hair.glb` | Hairs as polylines in `scalp`, `loose`, `beard`, `brows` and either `bun` and `ends` or `tail` and `frizz`, with `_strand` (width, shade, exposure) per point and `pointsPerStrand` per mesh; `loose` is every hair fine enough to see through: strays, the hairline and round the ears; `ends` are those too short to be tied; `beard` and `brows` have the skin's morphs that move them |
| `hair.pack` | The same hairs, packed for the graphics card by `pnpm pack-hair`. The page loads this one |
| `albedo.jpg` | Skin colour |
| `relief.png` | Fine skin height, mid-grey where level |

They were made on one Mac by fitting a face model to the photos, projecting the photos onto it and growing the hair along what they show. The scripts for that name the private photos, so they are not in the repository either.

## Licences

Everything in the repository is made for it, with one exception: no other downloaded models, textures or sounds.

- `src/character/body/human/human.pack` comes from the base body of [MakeHuman](https://github.com/makehumancommunity/makehuman), whose assets are [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The [note beside it](src/character/body/human/LICENSE.md) says which version and what was kept.
- The sizes and places of what stands in Gabrovo were measured from a private photo, from [Gabrovo City Hall](https://commons.wikimedia.org/wiki/File:Gabrovo_City_Hall.jpg) on Wikimedia Commons ([CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)) and from footprints by [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) ([ODbL](https://opendatacommons.org/licenses/odbl/1-0/)). None of those pictures or files is in the repository or the build.
- [three.js](https://github.com/mrdoob/three.js), MIT, is the only runtime dependency. The light between surfaces, its denoiser, the smoothing over frames and the sharpening are its own add-ons, under the same licence.
- The private `head.glb` files are fits of [ICT-FaceKit](https://github.com/ICT-VGL/ICT-FaceKit) Light, MIT, © 2020 USC Institute for Creative Technologies.
- [MediaPipe](https://github.com/google-ai-edge/mediapipe), Apache-2.0, measured the photos during that fit. Nothing of it ships.
