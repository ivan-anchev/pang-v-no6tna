# Heads

Both heads are made from private photos, so their files are not in this repository.

## Without them

The game runs. A man without his files has no head, a message says which folder they belong in, and the other man isn't affected.

## Keep them private

- They live in `local-assets/`. A build puts copies in `dist/` and `dist-online/`. Git ignores all three.
- Never commit, upload or attach any of them. Screenshots of the game show the heads too.

`pnpm put-online` is the exception: it [publishes them](putting-it-online.md#what-goes-up) on purpose.

## The files

Each man has the same set, in `local-assets/xiao-pang/` and `local-assets/no6tna/`. Only the packed ones are loaded and built, about 21 MB a man.

| Loaded by the game | Made from | With |
|---|---|---|
| `head.pack` | `head.glb` | `pnpm pack-head <fighter>` |
| `hair.pack` | `hair.glb` and `head.glb` | `pnpm pack-hair <fighter>` |
| `acting.pack` | `acting.glb` and `hair.pack` | `pnpm pack-acting <fighter>` |
| `albedo.jpg` | Skin colour, as it is | |
| `relief.avif` | `relief.png`, at quality 85 with full-size colour | An image editor |

Run them in that order, whenever a file they are made from changes.

## Making your own

Units are centimetres, with +z out of the face and +x to his left.

**`head.glb`**

- Meshes: `skin`, `teeth`, `gums`, and `tear`, the wet line along the lids.
- `skin` has `uv` and `_surface`: roughness, ambient light, translucency and pore depth.
- `skin` has the morphs `aroundStick`, `pursed`, `blink` and `strain`.
- Nodes `eyeL` and `eyeR`, each with a `radius`.

**`hair.glb`**

- Hairs are polylines in `scalp`, `loose`, `beard`, `brows`, and either `bun` or `tail` and `frizz`.
- `loose` is every hair fine enough to see through.
- Each point has `_strand`: width, shade and exposure. Each mesh has `pointsPerStrand`.
- `beard` and `brows` have the skin's morphs that move them.

**`acting.glb`**

- The meshes of `head.glb`, with the morphs `clench`, `wince`, `gasp`, `slack`, `hollow`, `aside`, `grin` and `atEase`.

**`relief.png`**

- Red and green say how the skin rises across and down the map.
- Blue says how open its pores and lines are. 0.5 is level.

The scripts that fitted these heads to the photos name the photos, so they are private too. [Licences](licences.md#the-heads) says which face model they started from.
