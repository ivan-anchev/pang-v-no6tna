# Stage

## The square

The fight is on the platform of Костницата, a monument in the centre of Gabrovo. Blender builds the square and photographs it, and the game puts those pictures back together.

### What isn't as it is in Gabrovo

The monument, tower and lamp are within about 5% of the real sizes. These were changed for the fight:

- The platform runs 8.3 m further towards the camera, so the men have the monument behind them.
- Four high steps go down from it, where there are seven low ones.
- The sun is over the camera's right shoulder, to light both faces.
- The library is left out, and the houses on the other three sides are made up.

### What it is made of

The files are in `src/stage/kostnitsa`.

| Part | How it is done | File |
|---|---|---|
| Everything beyond the platform | Photographs in four layers of depth, which shift as the camera moves | `backdrop.ts` |
| Monument and steps | Real shapes with baked light, and a scan for the grain | `stones.ts` |
| Floor | Baked sky light. The sun is live, so the men throw shadows | `floor.ts` |
| Grass, leaves, posts, flags, pigeons | Real shapes | `undergrowth.ts`, `posts.ts`, `flags.ts`, `pigeons.ts` |
| The six people watching | Flat pictures, filmed in Blender. They start when a man is knocked out | `people.ts`, `onlookers.ts` |
| Light on the men | A photograph all round them, without the sun | `surroundings.ts` |

The people are all on the platform, since its edge would hide the legs of anybody below. One who would peer out from behind a man is left out until the next cut.

### Making it again

You need [Blender](https://www.blender.org) 5.2 and Python with Pillow 11.3 or newer. It takes fifteen minutes on a Mac's graphics card, or an hour or two without one.

Change the scripts in `tooling/kostnitsa`, never the files in `taken/`. Everything's place is in `square/layout.py`. `$SCANS` and `$SHOTS` are two folders outside the repository.

```sh
python3 tooling/kostnitsa/fetch.py $SCANS
blender --online-mode --command extension install --sync --enable mpfb
blender -b --factory-startup -P tooling/kostnitsa/build.py -- $SCANS $SHOTS/square.blend
blender -b $SHOTS/square.blend -P tooling/kostnitsa/take.py -- $SHOTS layers ground probe floor stones plants posts
blender -b -P tooling/kostnitsa/people.py -- $SCANS $SHOTS
blender -b --factory-startup -P tooling/kostnitsa/pack.py -- $SHOTS $SCANS src/stage/kostnitsa/taken
python3 tooling/kostnitsa/pictures.py $SHOTS/pictures src/stage/kostnitsa/taken
pnpm still
```

`take.py` and `pack.py` can do single parts: name them. `look.py` renders the square from anywhere, for a look first.

### Adding a place

1. Write a folder in `src/stage` with a `Place` in it: see `src/stage/place.ts`.
2. Give it a line in `src/stage/places.ts`.
3. Open it with `#stage=<name>`.

The men walk 4 metres either way from the middle, at height 0. The floor has to be level there and a little beyond, for whoever falls.

## Loading

1. **At once:** `src/game/screen/still.webp` and the game's name, both part of the page itself.
2. **Then the square:** the title film's first shot has nobody in it, and goes on for as long as it has to.
3. **Behind that:** both men, the sounds and the music. Then the film cuts to them.

Traps:

- The still is the film's first moment, so nobody sees one give way to the other. After any change to the square, its light or that shot, run `pnpm still`.
- The men are never in the still or in that first shot: they aren't ready yet.
- The passes of a picture build their shaders one after the other. All at once, they would stop the picture.

## Light

Each picture takes two passes, then goes through a lens:

1. **What is where, and how it moved.** From that and the last picture come the light that surfaces throw on each other, and the shade in corners.
2. **The scene, lit with both.** Dust and drops come last, over the finished picture.
3. **The lens.** What is far off is a little soft, what is fast smears, and the brightest spots glow.

Earlier pictures make each new one sharp and smooth, in `src/stage/settled.ts`.

- **See-through things need a stand-in**, or they blur with the sky behind them. See `src/stage/traces.ts`.
- **Each man carries the shade under his soles with him**, as the light above is too coarse for it. See `src/character/outfit/contact-shadow.ts`.

### Why WebGPU

We tried both of three.js 0.188's renderers. `WebGPURenderer` drew a plain picture in 7.2 to 8.9 ms, `WebGLRenderer` in 10.8 to 11.2. It also comes with light between surfaces, and can move cloth in compute passes. The cost: a browser without WebGPU gets a message instead of the game.

## Slower computers

A fight needs its pictures on time more than it needs fine edges. So `src/stage/care.ts` has five steps. What is seen least and costs most goes first.

| Step | 0, best | 1 | 2 | 3 | 4 |
|---|---|---|---|---|---|
| Time for one picture of a fight | 8.0 ms | 80% of that | 72% | 63% | 48% |

Times are an M4 Max's at 1920×1080, from before the clothes had [lighter sets](fighters.md#detail-by-distance). Use them to compare.

`src/stage/pace.ts` picks the step:

- **Down** when six of 24 pictures were late, but never in the middle of an exchange.
- **Up** only behind a cut, after 20 seconds without trouble. If that was too much, the next try waits twice as long.

The pause menu can override it: Automatic, Best or Fast.

The fight itself runs the same at 30 pictures a second as at 60. Below ten, it slows down.
