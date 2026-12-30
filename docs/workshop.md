# Workshop

## Commands

| Command | What it does |
|---|---|
| `pnpm dev` | Serves the game on http://localhost:5274, with live reload |
| `pnpm build` | Checks types and writes `dist/` |
| `pnpm preview` | Serves `dist/` on the same port |
| `pnpm bake` | Makes the clothes anew, if the code has changed them |
| `pnpm see-through` | Looks for skin through cloth, after a bake |
| `pnpm typecheck` | Checks types |
| `pnpm test` | Runs the unit tests, without a bake |
| `pnpm test:online` | [Plays 312 online matches](online.md#it-has-to-come-out-the-same) between pretend pages |
| `pnpm online` | [Try online play here](online.md#try-it-here) |
| `pnpm put-online` | [Puts it online](putting-it-online.md#from-your-own-computer) from this computer |
| `pnpm capture <folder> name="view=face"` | Saves views of the running page as pictures |
| `pnpm still` | Takes [the picture shown while loading](stage.md#loading) |
| `pnpm pack-head`, `pack-hair`, `pack-acting` | Pack [a head's files](heads.md#the-files) |
| `pnpm pack-human <folder>` | Makes the shared naked body from MakeHuman's files |

`pnpm capture` and `pnpm still` need Chrome, and `pnpm capture` a running `pnpm dev`.

## Baking the clothes

How the clothes hang is worked out beforehand, and the result is in the repository: one file a man, in `baked-clothes/`. You only need this after changing a garment, a body or a drape pose. `pnpm dev` and `pnpm build` then stop and say so.

1. Run `pnpm bake`, or `pnpm bake no6tna` for one man. It takes about 45 minutes on 4 cores and says how far it is.
2. Commit what changed in `baked-clothes/`: the new file, and the old one it removed.

Each file is named after the code that shapes it. `pnpm bake --names` prints the names this code needs.

Baking and tests use 4 cores each. `PANG_V_WORKERS=8 pnpm bake` uses more. With little memory, set it to 1 for `pnpm see-through`.

While you work on moves, `PANG_V_KEEP_PARTS=1 pnpm dev` keeps the clothes that are there, whatever code made them.

## Looking at the men

`http://localhost:5274/#fighter=both` opens the workshop instead of the game. So does any other option below.

| Key | What it does |
|---|---|
| `A` `D`, `W`, `S` | Walk, jump, crouch. The arrows work too |
| `J` `K` `L` `U` | Light, heavy, smoke, throw |
| `I` `O` | The special that goes up, and the one that goes in |
| `1` to `4` | Side, front, three-quarter and face cameras |
| `5` `6` `7` | Xiao Pang, No6tna, both |
| `C` | Hands the keys to the other man |
| `G` `H` | Sunglasses, and the shapes that can hit and be hit |
| Drag, scroll | Turn the camera, zoom |

To hit a man in a crouch, hold `S` and press `C`: he stays down. To hit him in the air, press `C` right after `W`.

## Opening one exact moment

Join these with `&`. `src/address.ts` reads them.

| Option | What it does |
|---|---|
| `fighter=both` | Who is there: `xiao-pang`, `no6tna` or `both` |
| `played=no6tna` | Who has the keys |
| `facing=left` | Which way he faces |
| `view=face` | `side`, `front`, `three-quarter` or `face` |
| `stage=studio` | `studio` or `kostnitsa` |
| `still=crouch:0.4+heavy:0.33` | Holds his legs and hands that many seconds into a move |
| `still=head-heavy:0.13` | Holds him that far into a reaction. Put `crouch+` in front for a crouch |
| `still=throw:0.34` | Holds both that far into a throw. Needs `fighter=both` |
| `from=1,1.6,1&at=0,1.6,0` | Puts the camera anywhere, in metres |
| `lens=50` | How much that camera takes in, in degrees |
| `hitboxes=on` | Blue can be hit, red strikes, yellow was just hit, grey can't be hit now |
| `sunglasses=off` | Takes them off |
| `bounce=off` | Stops surfaces lighting each other |

In `src/character/motion`, `LEGS` in `legs.ts`, `HANDS` in `hands.ts` and `REELS` in `reel.ts` list the names `still` knows. A drag of smoke is `smoke`.
