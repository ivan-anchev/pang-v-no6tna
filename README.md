# Xiao Pang

One three.js fighter on a neutral stage. Use Node 24, pnpm 11 and a WebGL 2 browser.

```sh
pnpm install
pnpm dev
```

Open the localhost URL printed by Vite. The page loads the fitted head from `local-assets/head.glb` at runtime. A clean checkout shows a message until the private file is present. Keep the server local. Git ignores the asset and Vite excludes it from `dist/`.

Drag to orbit, scroll to zoom, or use the on-screen controls.

| Key | Action |
| --- | --- |
| 1 / 2 / 3 / 4 | Side, front, three-quarter, face |
| G | Toggle sunglasses |
| J | Quick straight right |
| K | Looping overhand right |

## Development

Run `pnpm typecheck`, `pnpm test` and `pnpm build`. These checks work without private data.

`loadHead()` expects a self-contained GLB with a textured `Complexion`, vertex-coloured `Eyes` and `Hair`, and separate `Frame` and `Lenses` meshes. The complexion can also supply a packed map with pore height in red and roughness in green. The GLB origin is the head pivot at eye height. The rig faces +Z, with +Y up, in centimetres. `createXiaoPang(head)` attaches the group to the head bone and returns the scene root, `update(deltaSeconds)`, `attack('light' | 'heavy')` and `headPosition(target)`.

## Sources

The private head uses the [MakeHuman HM08 base mesh](https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data/3dobjs/base.obj) and [male and weight morphs](https://github.com/makehumancommunity/makehuman/tree/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data/targets/macrodetails) under [CC0 1.0](https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/LICENSE.ASSETS.md). The local fit used MediaPipe Face Landmarker, several camera angles and a blended colour map. Keep all reference images, fitted geometry, textures and comparisons off GitHub.

The procedural holder and stick use [IQOS ILUMA dimensions](https://www.iqos.com/gb/en/shop/iluma-holder-sunset-red.html) and [stick measurements](https://www.tobaccopreventioncessation.com/SuppFile/214783/11939/1e36f7d5c74a8540bbd8b5a80688500f/).
