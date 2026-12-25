# Where `human.pack` comes from

The body under a fighter's clothes starts from the base mesh, joints, default skin weights and body shapes of [MakeHuman](https://github.com/makehumancommunity/makehuman), taken from commit `a8bc2d54ff0ac92e78ff71431b1023eda42bf482`.

MakeHuman's assets are released under [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/): see `LICENSE.md` in that repository. None of its code, which is under the AGPL, is used here.

`tooling/pack-human.ts` makes the pack. It keeps the skin of the body, without head, eyes, teeth, hair or helper shapes, and the few shapes that `human.ts` mixes.
