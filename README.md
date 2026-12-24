# pang-v

A browser prototype of one fighter, Xiao Pang, for a side-camera fighting game. He stands in an idle guard with an IQOS in his left hand, walks, jumps, crouches, does a split leap, throws a quick straight right and a looping overhand right, and takes a drag whenever there is a moment for it. His legs and his hands work independently, so he can smoke in a crouch or punch in the air. Built with TypeScript, three.js and Vite.

## Run it

Needs Node 22 or newer, pnpm, and a browser with WebGL 2.

```sh
pnpm install
pnpm dev        # http://localhost:5274
```

| Command | What it does |
|---|---|
| `pnpm dev` | Serves the page with live reload |
| `pnpm build` | Checks types, then writes `dist/` |
| `pnpm preview` | Serves `dist/` on the same port |
| `pnpm test` | Runs the unit tests |
| `pnpm typecheck` | Checks types only |
| `pnpm capture <folder> name="view=face"` | Saves views of the running page as PNGs, using the installed Chrome |

His head comes from private files that are not in this repository. Without them the page still runs: he has no head, and a message says what is missing. See [His head](#his-head).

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
| `G` | Sunglasses on or off |
| Drag, scroll | Orbit, zoom |

Punches and the smoke work standing, walking, crouching and in the air, and the crouched and airborne punches are moves of their own. A press that comes up to 0.15 s too early is kept and plays as soon as it can.

The address can open the page on an exact picture. Options combine with `&`:

- `#view=face` picks a camera: `side`, `front`, `three-quarter` or `face`.
- `#still=crouch:0.4+heavy:0.33` holds one moment of what his legs do (`stand`, `walk-forward`, `walk-back`, `crouch`, `jump` or `leap`) and of what his hands do (`guard`, `light`, `heavy`, `smoke` or the leap's `open-arms`), in seconds. Either half can be left out.
- `#from=1,1.6,1&at=0,1.6,0` puts the camera anywhere, in metres.
- `#sunglasses=off` takes them off.

## How it is laid out

- `src/character/` is everything about him. The rest of the page sees only what `index.ts` exports: `createXiaoPang()` and the `Fighter` it returns.
  - `body`, `hands`, `outfit`, `props` make the geometry in code. `build` runs that in web workers while the page loads.
  - `head` loads the private likeness, and `hair` turns its strands into ribbons.
  - `rig` and `motion` hold the skeleton, the poses and the timing of each move. His punching arm is one chain of joint angles hanging off the chest; the guarding arm and the legs reach for targets.
    - `motion/animator.ts` puts two layers together, and `press()` and `steer()` are all a fight needs to drive him. `motion/legs.ts` stands, walks, crouches and jumps, and keeps his place on the floor. `motion/hands.ts` guards, punches and smokes; its table says what may interrupt what. What the hands do is added to the pose the legs hold him in.
    - `motion/moves` has one file per move, with a version for each stance where it needs one. `motion/blend.ts` carries any moment of one move into the start of another, and `motion/heft.ts` lets his trunk lag behind his hips.
  - `materials` holds the skin, hair and cashmere shaders.
- `src/stage/` is the studio, the cameras and the on-screen controls. It knows nothing about how he is made.
- `src/geometry/` is shared modelling maths.

Clothes are cut round the body, with the arms half raised so that there is cloth enough to lift them, and draped by a cloth simulation once per key pose while loading. The page then blends between those drapes, so nothing is simulated during play.

## His head

The head is reconstructed from private photos of a real person, so its files stay on the machines of people who have them. Git ignores `local-assets/`. The dev and preview servers read it from there, and a build never copies it into `dist/`. Never commit, upload or attach these files.

`local-assets/xiao-pang/` holds four files, with units in centimetres, +z out of the face and +x to his left:

| File | Contents |
|---|---|
| `head.glb` | Meshes `skin` (with `uv` and `_surface`: roughness, ambient light, translucency, pore depth; and two morphs, his mouth closed round a stick and pursed to blow), `teeth` and `gums`, and nodes `eyeL` and `eyeR` with a `radius` |
| `hair.glb` | Hairs as polylines in `scalp`, `loose`, `bun`, `beard` and `brows`, with `_strand` (width, shade, exposure) per point and `pointsPerStrand` per mesh; `loose` is every hair fine enough to see through: strays, the hairline and round the ears; `beard` has the same two morphs as the skin |
| `albedo.jpg` | Skin colour |
| `relief.png` | Fine skin height, mid-grey where level |

They were made on one Mac by fitting a face model to the photos, projecting the photos onto it and growing the hair along what they show. The scripts for that name the private photos, so they are not in the repository either.

## Licences

Everything in the repository is made for it: no downloaded models, textures or sounds.

- [three.js](https://github.com/mrdoob/three.js), MIT, is the only runtime dependency.
- The private `head.glb` is a fit of [ICT-FaceKit](https://github.com/ICT-VGL/ICT-FaceKit) Light, MIT, © 2020 USC Institute for Creative Technologies.
- [MediaPipe](https://github.com/google-ai-edge/mediapipe), Apache-2.0, measured the photos during that fit. Nothing of it ships.
