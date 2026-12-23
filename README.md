# Xiao Pang

One procedural three.js fighter on a neutral stage. Use Node 24, pnpm 11 and a WebGL 2 browser.

```sh
pnpm install
pnpm dev
```

Open the local URL printed by Vite. Drag to orbit and scroll to zoom. Click a control or press its key.

| Key | Action |
| --- | --- |
| 1 / 2 / 3 / 4 | Side, front, three-quarter, face |
| J | Quick straight right |
| K | Looping overhand right |

![Browser preview of the punches and camera views](docs/xiao-pang.gif)

## Development

Run `pnpm typecheck`, `pnpm test` and `pnpm build`. Vite emits the site in `dist/`.

`createXiaoPang()` in `src/fighter` returns the scene root, `update(deltaSeconds)`, `attack('light' | 'heavy')` and `headPosition(target)` for camera tracking. The rig faces +Z, with +Y up. One unit is one centimetre. Each attack blends back into the ongoing guard. Inputs during a punch are ignored.

Geometry, knit and pore maps, hair and studio lighting are generated in TypeScript. The left hand holds a model based on the [IQOS ILUMA dimensions](https://www.iqos.com/gb/en/shop/iluma-holder-sunset-red.html) and [stick measurements](https://www.tobaccopreventioncessation.com/SuppFile/214783/11939/1e36f7d5c74a8540bbd8b5a80688500f/). The GIF shows the rendered page. The app loads no media files.
