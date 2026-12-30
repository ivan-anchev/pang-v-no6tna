# Fighters

## What makes a man

Each man is a `FighterDefinition`, in `index.ts` in his folder in `src/fighters`. `src/character` has everything the two share, and knows neither by name.

| In his folder | What it holds |
|---|---|
| `parts.ts` | Every part of him that `pnpm bake` makes |
| `stature.ts` | His height. Legs, trunk and arms follow it, his head doesn't, and no new bake is needed |
| `body/` | The round shapes he is built on. They are also where he can be hit |
| `motion/` | His moves, one file each, and `timing.ts` for how quick they are |
| `outfit/`, `cloth/`, `dress.ts` | His clothes: how they are cut, how they look, and how they go on |
| `head.ts` | His eyes, cheeks and hair |

The two throws are in `src/fighters/throws`. Both men's halves share a file, since neither looks right alone.

### Adding a man

1. Write his folder. Xiao Pang's is a complete example.
2. Add him, and the way he faces, to `ROSTER` in `src/fighters/index.ts`. It holds exactly two, so a third needs work in the menus too.
3. Put his [head files](heads.md#the-files) in `local-assets/<name>/`.
4. Run `pnpm bake`. It finds every folder with a `parts.ts` in it.

## Facing left and right

- Moves are written once: left hand guarding, left foot in front. The rig mirrors them for a man who holds something in his right hand.
- A man always turns his chest to the camera, so the foot further from it leads.
- When that isn't the foot of his guarding hand, `src/character/rig/switched.ts` swaps his feet and leaves his arms alone. That keeps his smoke in the same hand.

## How a blow is decided

This is `src/fight`. Shown the same men in the same places, it always says the same.

1. Each man says where he can be hit (head, chest, belly, legs) and what he strikes with.
2. `referee.ts` follows both along the whole way they went since the last look, so no fast fist skips through a head.
3. `exchange.ts` stops both men where the blow lands, holds them for a moment, and picks the reaction.
4. `src/match` turns that into health, guards and rounds.

`src/character/motion/strike-window.ts` reads from the move itself when a strike counts, so a changed move needs no new numbers.

## How a blow is shown

The fight only knows simple shapes, so a man bending over could be drawn with a leg in his chest. `src/character/touch` fixes the picture, never the fight:

- It brings what strikes to what it lands on, over a few pictures.
- It keeps the two bodies out of each other until they part.
- It moves nobody much faster than his quickest move. A blow that comes too suddenly misses by a little, which looks better than a jump.

| Test in `src/fighters` | What it checks |
|---|---|
| `landings-of-xiao-pang.test.ts`, `landings-of-no6tna.test.ts` | Every blow lands within 3 cm, whatever the other man is doing. A few sudden ones get more room |
| `jerks.test.ts` | Nobody jumps from one picture to the next |
| `falls.test.ts` | Nothing of a fallen man goes through the floor |
| `range.test.ts` | Both men reach equally far |

A new blow, or a new thing to be doing, belongs in the lists in `src/fighters/landings.ts`.

## Clothes

### From pattern to picture

1. **Cut.** A garment is a pattern round the body, with the arms half raised so that there is cloth enough to lift them.
2. **Draped.** `pnpm bake` hangs it with a cloth simulation, once for every pose in the man's `drape-poses.ts`, facing each way.
3. **Worn.** In play, every point follows those drapes on a spring, so cloth lags, swings and settles. It strays a few centimetres at most, so it can't tear.
4. **Creased.** That cloth is too coarse for creases. They are drawn in from how much it is squeezed, and which way.

The threads are scans of real cloth. `python3 tooling/pack-fabrics.py <folder>` makes them from Poly Haven's files.

### When clothes look wrong

| What you see | What to do |
|---|---|
| A sleeve in the jacket, or shorts through a shirt, in some move | Add a moment of that move to his `drape-poses.ts` and bake |
| Too many folds | Less `slack` in the pattern, or more `firmness` for fewer and larger ones |
| It looks inflated | Less `firmness` |
| Ripples too small to be folds | Press it more often: `pressed` in the pattern |
| Cloth pulled off a limb, or through it | A smaller `strays`: how far it may get from where his bones carry it |

Traps:

- Simulated cloth has no memory of its shape. Folds come only from the cut and from being pushed together.
- No6tna's T-shirt is too thin to lie on round shapes. At the shoulders it lies on his bare skin instead, so `UNDER_CLOTHES` in his `body/build.ts` has to stay inside that skin.
- After every bake, run `pnpm see-through`.

## Detail by distance

From further than 2.4 m, which is every view of a whole man, he is drawn with fewer triangles and hairs. His clothes have two lighter sets, made at the bake by `src/character/outfit/thinned.ts`: `afar`, and `sparse` for [slower computers](stage.md#slower-computers).
