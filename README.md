# pang-v

A browser prototype of two fighters for a side-camera fighting game, one on the page at a time. Built with TypeScript, three.js and Vite.

- **Xiao Pang** stands in an idle guard with an IQOS in his left hand, walks, jumps, crouches, does a split leap, throws a quick straight right and a looping overhand right, and takes a drag whenever there is a moment for it. His legs and his hands work independently, so he can smoke in a crouch or punch in the air.
- **No6tna** is being made. His head, hair and sunglasses are his own. His body and clothes are stand-ins, and until he has his own moves he borrows Xiao Pang's.

## Run it

Needs Node 22 or newer, pnpm, and a browser with WebGPU: a current Chrome, Edge, Safari or Firefox on a computer with a graphics card. Anywhere else the page says what is missing.

```sh
pnpm install
pnpm dev        # http://localhost:5274
```

The first start cuts and drapes their clothes, which takes 20 seconds or so, and says when it is ready. The result is kept in `node_modules/.cache/pang-v`, so later starts are immediate until the code that makes them changes.

| Command | What it does |
|---|---|
| `pnpm dev` | Serves the page with live reload |
| `pnpm build` | Checks types, then writes `dist/` |
| `pnpm preview` | Serves `dist/` on the same port |
| `pnpm test` | Runs the unit tests |
| `pnpm typecheck` | Checks types only |
| `pnpm capture <folder> name="view=face"` | Saves views of the running page as PNGs, using the installed Chrome |
| `pnpm pack-hair <fighter>` | Packs a fighter's private `hair.glb` into the `hair.pack` the page loads, as in `pnpm pack-hair no6tna`. Run it whenever `hair.glb` changes |

The heads come from private files that are not in this repository. Without a fighter's files the page still runs: he has no head, a message says what is missing, and the other fighter is not affected. See [The heads](#the-heads).

## Controls

| Key | Action |
|---|---|
| `A` `D` or `←` `→` | Walk back and forward while held |
| `W` or `↑` | Jump, or jump back or forward with a walk key held |
| `I` | Split leap: forward, or on the spot with back held |
| `S` or `↓` | Crouch while held |
| `J` | Light punch |
| `K` | Heavy punch |
| `L` | Smoke; a punch, a jump or a leap breaks it off |
| `1` `2` `3` `4` | Side, front, three-quarter and face cameras |
| `5` `6` | Xiao Pang, No6tna |
| `G` | Sunglasses on or off |
| Drag, scroll | Orbit, zoom |

Punches and the smoke work standing, walking, crouching and in the air, and the crouched and airborne punches are moves of their own. A press that comes up to 0.15 s too early is kept and plays as soon as it can.

The address can open the page on an exact picture. Options combine with `&`:

- `#fighter=no6tna` picks who is there: `xiao-pang` or `no6tna`. The controls keep it up to date.
- `#view=face` picks a camera: `side`, `front`, `three-quarter` or `face`.
- `#still=crouch:0.4+heavy:0.33` holds one moment of what his legs do (`stand`, `walk-forward`, `walk-back`, `crouch`, `jump` or `leap`) and of what his hands do (`guard`, `light`, `heavy`, `smoke` or the leap's `open-arms`), in seconds. Either half can be left out.
- `#from=1,1.6,1&at=0,1.6,0` puts the camera anywhere, in metres.
- `#sunglasses=off` takes them off.
- `#bounce=off` stops surfaces lighting and shading each other, to see what that adds.

## How it is laid out

- `src/character/` is what every fighter shares. It knows none of them by name, and offers the rest of the page `createFighter(renderer, definition)` and the `Fighter` it returns.
  - `definition.ts` says what makes a man himself. See [A fighter](#a-fighter).
  - `body`, `hands`, `outfit`, `props` and `build` help make geometry in code, and `tooling/` makes it ahead of time.
  - `cloth` moves clothes on the graphics card, every frame. `body/flesh.ts`, `head/swing.ts` and `hair/tail.ts` do the same for belly and chest, for cheeks and loose hair, and for a ponytail.
  - `head` loads the private likeness and moves the face: `face-moves.ts` names what it can do, `face.ts` keeps the eyes on whoever is in front of him, and `blinking.ts` blinks. `hair` turns strands into ribbons on the graphics card.
  - `rig` and `motion` hold the skeleton and what plays the moves.
    - `motion/animator.ts` puts two layers together, and `press()` and `steer()` are all a fight needs to drive him. `motion/legs.ts` stands, walks, crouches and jumps, and keeps his place on the floor. `motion/hands.ts` guards, punches and does his trick; its table says what may interrupt what. What the hands do is added to the pose the legs hold him in.
    - `motion/blend.ts` carries any moment of one move into the start of another, and `motion/heft.ts` lets his trunk lag behind his hips.
  - `materials` holds the skin, hair, trainer and device shaders.
- `src/fighters/` has one folder per fighter with everything that is his alone, and `index.ts` lists them.
- `src/ring.ts` puts the picked fighter on the page and takes the other one off. `src/address.ts` reads and writes the page's address.
- `src/stage/` is the studio, its lights, the cameras and the on-screen controls. `stage/picture.ts` is how a picture is taken. None of it knows how a fighter is made.
- `src/geometry/` is shared modelling maths.
- `tooling/` runs in Node: it bakes each fighter's parts, serves them and the private files, and packs hair.

### A fighter

A fighter is a `FighterDefinition` in `src/fighters/<name>/index.ts`:

| Field | What it says |
|---|---|
| `name`, `title`, `calls` | What the address and `local-assets/` call him, what the page calls him, and what the buttons call his own two moves |
| `partsUrl` | Where to load the geometry baked from his `parts.ts`, which lists every part of him made in code |
| `createRig` | The shared skeleton with his hands on it |
| `moves` | His `MoveSet`: poses and timings for everything the legs and hands can do |
| `flesh` | How freely his belly and chest give |
| `head` | How his eyes look, cheeks, and how each region of his hair looks and moves |
| `dress` | Puts his clothes and shoes on him, and hands back his sunglasses and anything that moves by itself |

To add one, write that folder, add him to `ROSTER` in `src/fighters/index.ts`, and put his head in `local-assets/<name>/`. The tooling bakes any folder it finds there.

Xiao Pang's folder shows a complete one. `motion/moves` has one file per move, with a version for each stance where it needs one. His punching arm is one chain of joint angles hanging off the chest; the guarding arm and the legs reach for targets.

### Clothes

Clothes are cut round the body, with the arms half raised so that there is cloth enough to lift them, and draped by a cloth simulation once per key pose, listed in the fighter's `motion/drape-poses.ts`. Cloth there remembers which side of other cloth it was on, and goes back to it if a bend carries it through. If a move shows a sleeve passing into the jacket, add a moment of that move to the list. That happens before the server is ready, and `pnpm build` puts the result in `dist/`.

During play those drapes, blended and carried by his bones, say where the cloth would hang if he stood still. Every vertex is drawn there like a weight on a spring, so cloth lags, swings past and settles. Threads keep their length, his body and the garment underneath keep it out, and it strays at most a few centimetres, so it can't tear or blow up. A tab that was hidden goes on from where it was. Cloth squeezed between his arm and his side stays as close to both as it was draped, and slow movement rubs itself to a stop, so nothing quivers while he only breathes.

Seams, topstitching, pocket edges and zip teeth are strips of their own, sewn onto the cloth by `outfit/trims.ts`, and go wherever it goes. Xiao Pang's knit and its loose fibres are in his `cloth/cashmere.ts`.

### Ponytail

No6tna's ponytail is a chain of ten points hanging from the tie. Each is pulled to where it would hang, more loosely towards the end, keeps its distance to the next and the curve it has at rest, and is kept off his neck, back and shoulders. Every hair in it is carried by the two points it is between.

### Detail by distance

From further than 2.4 m, which every whole-body view is, his head, hands, shoes and collar are drawn with coarser triangles, his hair with fewer, straighter strands, and his loose fibres, teeth and gums not at all: they would be smaller than a pixel. `Fighter.seenFrom()` decides.

### Loading

All shaders are built at once, off the page's thread, before the first picture. In a browser that has never drawn a fighter that takes about 4 seconds, and about 1 after that.

### Light

A picture takes two passes. The first records what is where and how it moved. From that and the last picture comes the light that surfaces throw onto each other, and how little of it reaches the corners. The second pass lights the scene with both. Shadows widen with distance, skin lets some light through, and the frames before smooth the edges.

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
| `head.glb` | Meshes `skin` (with `uv` and `_surface`: roughness, ambient light, translucency, pore depth; and the morphs `aroundStick`, `pursed`, `blink` and `strain`), `teeth` and `gums`, and nodes `eyeL` and `eyeR` with a `radius` |
| `hair.glb` | Hairs as polylines in `scalp`, `loose`, `beard`, `brows` and either `bun` or `tail` and `frizz`, with `_strand` (width, shade, exposure) per point and `pointsPerStrand` per mesh; `loose` is every hair fine enough to see through: strays, the hairline and round the ears; `beard` and `brows` have the skin's morphs that move them |
| `hair.pack` | The same hairs, packed for the graphics card by `pnpm pack-hair`. The page loads this one |
| `albedo.jpg` | Skin colour |
| `relief.png` | Fine skin height, mid-grey where level |

They were made on one Mac by fitting a face model to the photos, projecting the photos onto it and growing the hair along what they show. The scripts for that name the private photos, so they are not in the repository either.

## Licences

Everything in the repository is made for it: no downloaded models, textures or sounds.

- [three.js](https://github.com/mrdoob/three.js), MIT, is the only runtime dependency. The light between surfaces, its denoiser, the smoothing over frames and the sharpening are its own add-ons, under the same licence.
- The private `head.glb` files are fits of [ICT-FaceKit](https://github.com/ICT-VGL/ICT-FaceKit) Light, MIT, © 2020 USC Institute for Creative Technologies.
- [MediaPipe](https://github.com/google-ai-edge/mediapipe), Apache-2.0, measured the photos during that fit. Nothing of it ships.
