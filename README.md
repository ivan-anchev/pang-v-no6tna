# Pang v No6tna

A fighting game for the browser: Xiao Pang against No6tna, on a town square in Gabrovo, Bulgaria. Play somebody online, the computer, or a friend at the same keyboard.

![The square in Gabrovo, as the game draws it: the town hall and its clock tower under a blue sky](src/game/screen/still.webp)

> **A copy comes without the two heads**, which are made from private photos. The game still runs: both men fight headless. [What is missing](docs/heads.md)

## Run it

You need:

- [Node](https://nodejs.org) 24 or newer and [pnpm](https://pnpm.io)
- a current browser with WebGPU, on a computer with a graphics card
- a keyboard or a gamepad

```sh
pnpm install
pnpm bake   # once, 45 minutes
pnpm dev    # localhost:5274
```

The bake works out how their clothes hang. It takes about 45 minutes on 4 cores, and nothing starts without it. [More on baking](docs/workshop.md#baking-the-clothes)

## Controls

| | Player one | Player two | Gamepad |
|---|---|---|---|
| Walk | `A` `D` | `←` `→` | Stick |
| Jump, crouch | `W` `S` | `↑` `↓` | Stick |
| Light, heavy | `F` `G` | `J` `K` | Left, top |
| Special | `T` | `I` | Shoulder |
| Smoke | `H` | `L` | Right |

Alone, both sets are yours: walk with `A` `D` and strike with `J` `K`, for example.

- **Block:** hold away from the other man, and crouch against low blows.
- **Dash:** tap the same way twice.
- **Throw, or break one:** light and heavy together.
- **Second special:** hold forward and press special.
- **Pause:** `Escape` or Start. `M` mutes.

Smoking makes your next blow hit harder. [All the rules and moves](docs/fighting.md)

## What makes it interesting

- **Online play sends only key presses.** Both browsers play the whole fight, the same to the last digit. [How](docs/online.md)
- **Blows land on bodies.** Fists and feet touch what they hit, whatever the men are doing.
- **The clothes are cloth.** They are cut from patterns, draped by a simulation, and crease as the men move.
- **The square is a real place.** It was built and photographed in Blender. [How](docs/stage.md)
- **The computer plays by the same keys as you.** It sees you late, as a person would, and learns your habits.

## Where things are

| Folder | What is in it |
|---|---|
| `src/match` | The rules of a match, and the computer player |
| `src/fight` | Who hit whom, where and how hard |
| `src/game` | Menus, camera, controls and the title film |
| `src/online` | Matches between two browsers |
| `src/exact` | Maths that is the same in every browser |
| `src/character` | What both fighters share: body, cloth, hair, movement |
| `src/fighters` | What is each man's own |
| `src/effects` | Smoke, sweat, dust and marks |
| `src/sound` | Sounds and music |
| `src/stage` | The square, light, cameras and picture quality |
| `src/geometry` | Shared modelling maths |
| `worker` | The server that pairs players |
| `tooling`, `scripts` | Baking, Blender scripts and screenshots |

## Read more

- [Fighting](docs/fighting.md): rules and moves
- [Online](docs/online.md): staying in step
- [Putting it online](docs/putting-it-online.md): Cloudflare, and the link
- [Fighters](docs/fighters.md): bodies, clothes, hits, and adding a man
- [Heads](docs/heads.md): the private files
- [Stage](docs/stage.md): the square, light, loading and slower computers
- [Workshop](docs/workshop.md): commands, baking, and the test page

## Licences

Scans, sounds and bodies are CC0. The music and some clothes are CC BY. [Every source and licence](docs/licences.md)
