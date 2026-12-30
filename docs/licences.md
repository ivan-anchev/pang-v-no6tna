# Licences

Everything here was made for this game, except what this page lists.

## Needs credit

The pause screen gives these credits, as their licences ask.

| What | By | Licence | Changes |
|---|---|---|---|
| [Uskudara Gideriken](https://freemusicarchive.org/music/Turku_Nomads_of_the_Silk_Road/Alleys_of_Istanbul/01_-Uskudara_Gideriken/), from Alleys of Istanbul | Turku, Nomads of the Silk Road | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Cut to a loop |
| [Octopussy](https://freemusicarchive.org/music/Juanitos/Exotica/juanitos_-_01_-_octopussy/), from Exotica | Juanitos | [CC BY 2.0 FR](https://creativecommons.org/licenses/by/2.0/fr/) | Cut to loops, taken apart into beat and tune |
| Jacket and shirt on the people watching, from [Shirts 02](https://files.makehumancommunity.org/asset_packs/shirts02/shirts02_ccby.zip) | Elvaerwyn | [CC BY](https://creativecommons.org/licenses/by/4.0/) | Cut wider and dyed |
| Trousers from [Pants 02](https://files.makehumancommunity.org/asset_packs/pants02/pants02_ccby.zip), cap from [Hats 03](https://files.makehumancommunity.org/asset_packs/hats03/hats03_cc-by.zip) | Mindfront | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Cut wider and dyed |

The music comes from the [Free Music Archive](https://freemusicarchive.org). [`loops.json`](../src/sound/music/loops.json) says which stretch of each piece is used.

## Free of conditions

All of this is [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

| What | From | Full list |
|---|---|---|
| The men's bodies | [MakeHuman](https://github.com/makehumancommunity/makehuman)'s base body | [Version, and what was kept](../src/character/body/human/LICENSE.md) |
| Their cloth | Scans by [Poly Haven](https://polyhaven.com) | [Each scan](../src/character/materials/fabrics/LICENSE.md) |
| Stone, plants and walls of the square | Scans by [Poly Haven](https://polyhaven.com) and [ambientCG](https://ambientcg.com) | [Each scan, and where it is](../tooling/kostnitsa/SOURCES.md) |
| The people watching | Bodies from [MakeHuman](https://static.makehumancommunity.org) | [The same list](../tooling/kostnitsa/SOURCES.md) |
| Sounds | [Freesound](https://freesound.org), by way of [FSD50K](https://zenodo.org/records/4060432) | [Title, author and page of each](../src/sound/takes/sources.json) |

## Code and type

| What | Licence |
|---|---|
| [three.js](https://github.com/mrdoob/three.js), with its add-ons for bounced light, denoising, smoothing and sharpening | MIT |
| [Sofia Sans Extra Condensed](https://github.com/lettersoup/Sofia-Sans) by Lettersoup, from `@fontsource-variable/sofia-sans-extra-condensed` | [SIL Open Font License 1.1](https://openfontlicense.org) |

Those are the only two runtime dependencies.

## The heads

The [private files](heads.md) aren't in this repository, but they build on:

| What | Used for | Licence |
|---|---|---|
| [ICT-FaceKit](https://github.com/ICT-VGL/ICT-FaceKit) Light, © 2020 USC Institute for Creative Technologies | `head.glb` is a fit of it, and `acting.glb` moves it with its muscles | MIT |
| [MediaPipe](https://github.com/google-ai-edge/mediapipe) | Measured the photos. Nothing of it ships | Apache-2.0 |

## Measured from

Sizes and places in Gabrovo were measured from these and a private photo. None of the pictures or files is in the repository or the build.

- [Gabrovo City Hall](https://commons.wikimedia.org/wiki/File:Gabrovo_City_Hall.jpg) on Wikimedia Commons, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)
- Footprints by [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL](https://opendatacommons.org/licenses/odbl/1-0/)

## What goes out with the game

three.js, Sofia Sans and ICT-FaceKit ask for their own words to go wherever the work goes. They are in [`public/licences.txt`](../public/licences.txt), which the pause screen links to.

`tooling/licences.test.ts` fails when a new runtime dependency isn't in it.
