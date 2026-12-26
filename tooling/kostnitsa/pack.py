"""
Makes the files the game loads out of what `take.py` took: `blender -b --factory-startup -P pack.py -- <folder> <scans> <src/stage/kostnitsa/taken> [layers] [ground] [probe] [floor] [stones] [plants] [posts]`, or all of it if none is named.
Colours go into WebP as a screen keeps them, `white` being the brightest. What needs finer steps than that goes into .bin files of half floats.
"""
import json
import math
import pathlib
import sys

import numpy
import OpenImageIO as oiio

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from crowd.sheet import manifest as people, side_by_side  # noqa: E402
from square.floor import rows  # noqa: E402
from square.ground import PAVED  # noqa: E402
from square.lawns import BEDS  # noqa: E402
from square.layout import HE_STOOD, SUN_COLOUR, SUNLIGHT  # noqa: E402
from square.memorial import JOINT  # noqa: E402
from square.views import FLOOR_LIGHT, FLOOR_SHEETS, CRYSTALS, CRYSTALS_SHOW, GRAIN, GROUND_SHEET, LAYERS, LITTER, PAVING_MEAN, PAVING_TILE, PLANTS, POSTS, REGIONS, SKY, SKY_ROWS, STONES, WHITE_STONE, manifest  # noqa: E402
from weather import joints, trodden, weathered  # noqa: E402

given = sys.argv[sys.argv.index("--") + 1:]
took, scans, into = (pathlib.Path(each) for each in given[:3])
wanted = given[3:]
into.mkdir(parents=True, exist_ok=True)

# The brightest light a picture can hold. Only the glint of the sun on metal is brighter.
WHITE = 1.4
# Pixels to a side of each patch of a layer whose distance is kept as one number: few enough for the end wall of a house that is seen aslant.
PATCH = 4
# The distance of what is in front is kept for a square of pixels this large.
FRONT = 16
# The distances of leaves are smoothed over this many pixels, more or less: every leaf has its own, and the picture would tear between them.
SMOOTHED = {"close": 20, "trees": 20, "far": 4}
# What is all walls and roofs. One over the distance of a flat wall changes evenly across a picture, so each goes on past its edge as it was going.
BUILT = "town"
# Patches to go on for like that, then patches to go on for at the same distance, and by how much three in a row may be out of line in one wall.
STRAIGHT_ON, LEVEL_ON, IN_LINE = 3, 2, 6e-5


def read(name: str, part: str) -> numpy.ndarray:
    path = str(took / f"{name}.exr")
    for i in range(oiio.ImageBuf(path).nsubimages):
        picture = oiio.ImageBuf(path, i, 0)
        if any(channel.startswith(f"ViewLayer.{part}") for channel in picture.spec().channelnames):
            return picture.get_pixels(oiio.FLOAT)
    raise KeyError(f"{path} has no {part}")


def for_screen(light: numpy.ndarray) -> numpy.ndarray:
    v = numpy.clip(light / WHITE, 0, 1)
    return numpy.where(v <= 0.0031308, v * 12.92, 1.055 * v ** (1 / 2.4) - 0.055)


def write(name: str, pixels: numpy.ndarray, quality=90) -> None:
    high, wide, channels = pixels.shape
    spec = oiio.ImageSpec(wide, high, channels, oiio.UINT8)
    spec["Compression"] = f"webp:{quality}"
    spec["oiio:UnassociatedAlpha"] = 1
    picture = oiio.ImageBuf(spec)
    picture.set_pixels(oiio.ROI(), pixels.astype("f"))
    path = into / f"{name}.webp"
    if not picture.write(str(path)):
        raise OSError(picture.geterror())
    print(f"packed {name}: {wide}x{high}, {path.stat().st_size / 1e6:.2f} MB")


def keep(name: str, numbers: numpy.ndarray) -> None:
    (into / f"{name}.bin").write_bytes(numbers.astype("<f2").tobytes())
    print(f"packed {name}: {numbers.shape}, {(into / f'{name}.bin').stat().st_size / 1e6:.2f} MB")


def blurred(field: numpy.ndarray) -> numpy.ndarray:
    padded = numpy.pad(field, 1, mode="edge")
    return sum(padded[1 + y:padded.shape[0] - 1 + y, 1 + x:padded.shape[1] - 1 + x] * w for y, x, w in ((0, 0, 0.25), (0, 1, 0.125), (0, -1, 0.125), (1, 0, 0.125), (-1, 0, 0.125), (1, 1, 0.0625), (1, -1, 0.0625), (-1, 1, 0.0625), (-1, -1, 0.0625)))


def patched(field: numpy.ndarray, patch: int) -> numpy.ndarray:
    """The sum over every patch."""
    high, wide = (math.ceil(side / patch) for side in field.shape)
    padded = numpy.zeros((high * patch, wide * patch))
    padded[:field.shape[0], :field.shape[1]] = field
    return padded.reshape(high, patch, wide, patch).sum((1, 3))


def whole(patches: numpy.ndarray, patch: int, shape: tuple[int, int]) -> numpy.ndarray:
    """The patches again as large as the picture. A pixel on an edge has the distance of whatever is behind it, so its own is no use there."""
    return patches.repeat(patch, 0).repeat(patch, 1)[:shape[0], :shape[1]]


def nearness(distance: numpy.ndarray, cover: numpy.ndarray, patch: int, smoothed: int) -> numpy.ndarray:
    """One over the distance for every patch, and for patches with nothing on them what is round about."""
    seen = cover * (distance < 1e6)
    near = filled(patched(seen / numpy.maximum(distance, 1), patch), patched(seen, patch))
    # Blurring once more adds as much to the square of how far it reaches, whatever a patch is.
    for _ in range(max(1, round((smoothed / patch) ** 2))):
        near = blurred(near)
    return near


def nearness_of_walls(distance: numpy.ndarray, cover: numpy.ndarray, patch: int) -> numpy.ndarray:
    """The same for a layer that is `BUILT`. Between two houses it is never something between the two, which would bend the end wall of one towards the other."""
    seen = cover * (distance < 1e6)
    total, weight = patched(seen / numpy.maximum(distance, 1), patch), patched(seen, patch)
    average = numpy.where(weight > 0.02 * patch**2, total / numpy.maximum(weight, 1e-9), numpy.inf)
    near = numpy.where(weight >= 0.9 * patch**2, average, numpy.inf)
    for _ in range(STRAIGHT_ON):
        near = numpy.where(numpy.isinf(near), furthest_round(near, straight_on), near)
    near = numpy.where(numpy.isinf(near), average, near)
    for _ in range(LEVEL_ON):
        near = numpy.where(numpy.isinf(near), furthest_round(near, lambda one, *_: one), near)
    # So that the bars of a window don't bend where a balcony stands in front of it. What is flat stays as it is.
    return blurred(numpy.where(numpy.isinf(near), filled(total, weight), near))


def straight_on(one: numpy.ndarray, two: numpy.ndarray, three: numpy.ndarray) -> numpy.ndarray:
    """What comes before three patches in a row, if they are in one wall."""
    known = numpy.isfinite(one + two + three)
    one, two, three = (numpy.where(known, each, 0) for each in (one, two, three))
    return numpy.where(known & (abs(one - 2 * two + three) < IN_LINE), numpy.maximum(2 * one - two, 1 / 5000), numpy.inf)


def furthest_round(near: numpy.ndarray, going_on) -> numpy.ndarray:
    """For every patch the furthest of what is `going_on` there from the three patches that lie in each direction. Infinite is unknown."""
    high, wide = near.shape
    padded = numpy.pad(near, 3, constant_values=numpy.inf)
    along = lambda y, x: (padded[3 + y * i:3 + y * i + high, 3 + x * i:3 + x * i + wide] for i in (1, 2, 3))
    return numpy.min([going_on(*along(y, x)) for y in (-1, 0, 1) for x in (-1, 0, 1) if y or x], 0)


def filled(total: numpy.ndarray, weight: numpy.ndarray) -> numpy.ndarray:
    """The average of each patch. One without anything on it gets that of the least square round it which has something, and so on up to the whole picture."""
    average = total / numpy.maximum(weight, 1e-9)
    if min(total.shape) == 1:
        return numpy.where(weight > 0, average, total.sum() / max(weight.sum(), 1e-9))
    high, wide = total.shape
    halved = [numpy.pad(each, ((0, high % 2), (0, wide % 2))).reshape((high + 1) // 2, 2, (wide + 1) // 2, 2).sum((1, 3)) for each in (total, weight)]
    wider = blurred(filled(*halved)).repeat(2, 0).repeat(2, 1)[:high, :wide]
    # A patch that something only just reaches into leans on what is round it.
    sure = numpy.minimum(weight, 1)
    return average * sure + wider * (1 - sure)


def spread(colour: numpy.ndarray, cover: numpy.ndarray, patch: int) -> numpy.ndarray:
    """The colour of things without what shows past them. Where there is nothing it is that of whatever is round about, so that no other colour is ever mixed in at an edge."""
    known = patched(cover[:, :, 0], patch)
    totals = [patched(colour[:, :, i], patch) for i in range(3)]
    for _ in range(3):
        wider = blurred(known)
        totals = [numpy.where(known < 1, blurred(total), total) for total in totals]
        known = numpy.where(known < 1, wider, known)
    round_about = numpy.stack([whole(total / numpy.maximum(known, 1e-5), patch, cover.shape[:2]) for total in totals], 2)
    return numpy.where(cover < 0.02, round_about, colour / numpy.maximum(cover, 1e-5))


def pack_layers() -> dict:
    """Every layer in its colours, and for each region how near all four are, and how near whatever is in front."""
    patches, fronts = {}, {}
    for region in REGIONS:
        nearnesses, front = [], None
        for layer in LAYERS:
            name = f"{region.name}-{layer}"
            picture, distance = read(name, "Combined"), read(name, "Depth")[:, :, 0]
            cover = picture[:, :, 3:]
            near = nearness_of_walls(distance, cover[:, :, 0], PATCH) if layer == BUILT else nearness(distance, cover[:, :, 0], PATCH, SMOOTHED[layer])
            write(name, numpy.concatenate([for_screen(spread(picture[:, :, :3], cover, PATCH)), cover], 2), 97 if region.name == "ahead" else 92)
            shown = patched(cover[:, :, 0], PATCH) > 0.35 * PATCH**2
            front = numpy.where(shown, near, 0) if front is None else numpy.where((front == 0) & shown, near, front)
            nearnesses.append(near)
        keep(f"{region.name}-nearness", numpy.stack(nearnesses, 2))
        patches[region.name] = [front.shape[1], front.shape[0]]
        # The shell needs no more than a corner for every few of them.
        every = FRONT // PATCH
        front = front[every // 2::every, every // 2::every]
        keep(f"{region.name}-front", front)
        fronts[region.name] = [front.shape[1], front.shape[0]]
    return {"patches": patches, "fronts": fronts}


def pack_round(name: str) -> list[int]:
    """As three.js lies round pictures out: straight down comes first, and to our right is in the middle. Blender has straight up first and ahead in the middle."""
    picture = read(name, "Combined")[::-1]
    picture = numpy.roll(picture, -picture.shape[1] // 4, axis=1)
    keep(name, numpy.concatenate([picture[:, :, :3], numpy.ones_like(picture[:, :, :1])], 2))
    return [picture.shape[1], picture.shape[0]]


def pack_sky() -> list[int]:
    """One column from straight up to straight down."""
    up = 90 - (numpy.arange(SKY_ROWS) + 0.5) / SKY_ROWS * 180
    heights = [height for height, _ in SKY]
    colours = numpy.stack([numpy.interp(up, heights, [colour[i] for _, colour in SKY]) for i in range(3)] + [numpy.ones(SKY_ROWS)], 1)
    # Two columns, as a picture one pixel wide has nothing to blend with.
    keep("sky", numpy.stack([colours, colours], 1))
    return [2, SKY_ROWS]


def pack_ground() -> None:
    """The light and the stains of all of it, more opaque where it is paved, and the slabs that lie there."""
    ground = for_screen(read(GROUND_SHEET.name, "Combined")[:, :, :3])
    write(GROUND_SHEET.name, numpy.concatenate([ground, 0.5 + 0.5 * is_paved(*ground.shape[:2])], 2), 94)
    slabs = read(PAVING_TILE.name, "Combined")[:, :, :3]
    write(PAVING_TILE.name, for_screen(slabs / slabs.mean((0, 1)) * PAVING_MEAN), 90)


def is_paved(high: int, wide: int) -> numpy.ndarray:
    """1 for every pixel of the ground where there are slabs."""
    x = GROUND_SHEET.left + (numpy.arange(wide) + 0.5) / wide * (GROUND_SHEET.right - GROUND_SHEET.left)
    # From the photographer, as everything on the square is measured, and the far side is on top.
    ahead = GROUND_SHEET.back - (numpy.arange(high) + 0.5) / high * (GROUND_SHEET.back - GROUND_SHEET.front) - HE_STOOD
    within = lambda left, right, near, far: numpy.outer((ahead > near) & (ahead < far), (x > left) & (x < right))
    (left, right), (near, far) = PAVED
    paved = within(left, right, near, far)
    for (left, near), (right, far) in BEDS:
        paved &= ~within(left, right, near, far)
    return paved[:, :, None].astype(float)


def pack_floor(name: str) -> None:
    sheet = next(sheet for sheet in FLOOR_SHEETS if sheet.name == name)
    texel = (sheet.right - sheet.left) / sheet.wide
    colour = read(name, "Diffuse Color")[:, :, :3]
    # The far side is on top.
    seams = [(sheet.back - y) / texel for y in reversed(rows())]
    write(f"{name}-colour", for_screen(trodden(colour, texel, joints(colour, seams, JOINT / texel)) * WHITE), 86)
    write(f"{name}-facing", read(name, "Normal")[:, :, :3] * 0.5 + 0.5, 88)


def pack_floor_light() -> None:
    both, sun = (read(name, "Combined")[:, :, :3] / WHITE_STONE for name in (FLOOR_LIGHT.name, "floor-sun"))
    write(FLOOR_LIGHT.name, for_screen(numpy.maximum(both - sun, 0)), 95)
    write("floor-sun", share_of_sun(sun), 95)


def share_of_sun(light: numpy.ndarray) -> numpy.ndarray:
    """How much of what the sun gives to a surface square to it: what a light throws back is its strength over pi."""
    return numpy.clip(light[:, :, :1] * math.pi / (SUNLIGHT * SUN_COLOUR[0]), 0, 1).repeat(3, 2)


def pack_stones(name: str) -> dict:
    light = {which: numpy.load(took / f"{name}-{which}.npy").astype("f")[:, :, :3] for which in ("colour", "indirect", "sky", "sun")}
    file = name.replace(" ", "-")
    write(f"{file}-light", for_screen(light["indirect"] + light["sky"]), 95)
    write(f"{file}-sun", share_of_sun(light["sun"]), 95)
    shape = numpy.load(took / f"{name}-shape.npz")
    edge = shape["triangles"][:, 0], shape["triangles"][:, 1]
    long = lambda places: numpy.linalg.norm(places[edge[0]] - places[edge[1]], axis=1).sum()
    texel = long(shape["metres"]) / long(shape["light"]) / len(light["colour"])
    # The reddish block is polished, and stands dry.
    colour = light["colour"] if name == "inner block" else weathered(light["colour"], texel)
    write(f"{file}-colour", numpy.clip(for_screen(colour * WHITE), 0, 1), 88)
    return pack_shape(file, shape, shape["metres"].astype("<f4"), numpy.round(shape["light"] * 65535).astype("<u2")) | {"texel": round(float(texel), 5)}


def pack_shape(name: str, shape, *places: numpy.ndarray) -> dict:
    """A shape as the graphics card reads it: a block of points, then which way they face, where they are in the pictures, and the triangles."""
    # Blender's y runs ahead and its z up. The game's y runs up and its z towards us.
    turned = lambda each: numpy.stack([each[:, 0], each[:, 2], -each[:, 1]], 1)
    normals = numpy.concatenate([turned(shape["normals"]), numpy.zeros((len(shape["normals"]), 1))], 1)
    parts = (turned(shape["points"]).astype("<f4"), numpy.round(normals * 127).astype("i1"), *places, shape["triangles"].astype("<u4"))
    (into / f"{name}.bin").write_bytes(b"".join(each.tobytes() for each in parts))
    print(f"packed {name}: {len(parts[0])} corners, {len(parts[-1])} triangles, {(into / f'{name}.bin').stat().st_size / 1e6:.2f} MB")
    return {"name": name, "corners": len(parts[0]), "triangles": len(parts[-1])}


def pack_coloured(name: str, colours: str) -> dict:
    """A shape whose corners have colours, kept like those of a picture."""
    shape = numpy.load(took / f"{name}-shape.npz")
    return pack_shape(name, shape, numpy.round(for_screen(shape[colours]) * 255).astype("u1"))


def pack_plants(name: str, scan: str) -> dict:
    smaller = lambda path: oiio.ImageBufAlgo.resize(oiio.ImageBuf(str(path)), roi=oiio.ROI(0, 1024, 0, 1024)).get_pixels(oiio.FLOAT)
    textures = scans / scan / "textures"
    if textures.exists():
        colour, leaf = smaller(textures / f"{scan}_diff_2k.jpg")[:, :, :3], smaller(textures / f"{scan}_alpha_2k.png")[:, :, :1]
    else:
        leaf = smaller(scans / scan / "opacity.jpg")[:, :, :1]
        colour = dried(smaller(scans / scan / "colour.jpg")[:, :, :3], leaf)
    write(f"{name}-leaves", numpy.concatenate([colour, leaf], 2), 90)
    shape = numpy.load(took / f"{name}-shape.npz")
    return pack_shape(name, shape, shape["leaf"].astype("<f4"))


# What the six leaves of the scan look like when they are dry, row by row.
DRY = ((0x6B, 0x55, 0x40), (0x85, 0x76, 0x55), (0x52, 0x45, 0x38), (0x76, 0x62, 0x48), (0x63, 0x60, 0x45), (0x7A, 0x66, 0x50))


def dried(leaves: numpy.ndarray, cover: numpy.ndarray) -> numpy.ndarray:
    """Green leaves gone brown: the same veins in other colours, with a little of the green left. The colour goes on past their rims, or those would look burnt from afar."""
    high, wide, _ = leaves.shape
    grey = leaves @ numpy.array([0.2126, 0.7152, 0.0722])
    tones = numpy.array(DRY).reshape(2, 3, 3) / 255
    tone = tones.repeat(high // 2, 0).repeat(math.ceil(wide / 3), 1)[:, :wide]
    brown = numpy.clip(tone * (grey / 0.52)[:, :, None] * 0.92 + leaves * 0.08, 0, 1)
    return numpy.where(cover > 0.6, brown, tone)


def pack_grain() -> None:
    """The scans that give the stone its grain close up, one of them twice across and twice down the other."""
    grey = lambda scan: (scan / scan.mean((0, 1))) @ numpy.array([0.2126, 0.7152, 0.0722])
    twice = lambda scan: numpy.tile(scan[::2, ::2], (2, 2, 1))
    crystals, cut, leans = (oiio.ImageBuf(str(scans / scan / f"{which}.jpg")).get_pixels(oiio.FLOAT)[:, :, :3] for scan, which in ((CRYSTALS, "colour"), (GRAIN, "colour"), (GRAIN, "normal")))
    write("grain-colour", ((0.4 * (1 + CRYSTALS_SHOW * (grey(crystals ** 2.2) - 1)) * grey(twice(cut) ** 2.2)) ** (1 / 2.2))[:, :, None].repeat(3, 2), 88)
    write("grain-normal", twice(leans), 88)


def pack_floors() -> None:
    for sheet in FLOOR_SHEETS:
        pack_floor(sheet.name)
    pack_floor_light()


def pack_people() -> dict:
    """Everybody at every moment on one sheet, and their shadows on another half as large."""
    filmed = lambda name, which, moment: oiio.ImageBuf(str(took / "people" / f"{name}-{which}-{moment:02d}.exr")).get_pixels(oiio.FLOAT)

    def shown(name: str, moment: int) -> numpy.ndarray:
        picture = filmed(name, "person", moment)
        cover = picture[:, :, 3:]
        return numpy.concatenate([for_screen(spread(picture[:, :, :3], cover, PATCH)), cover], 2)

    write("people", side_by_side(shown), 90)
    shadows = side_by_side(lambda name, moment: filmed(name, "shadow", moment)[:, :, 3:].repeat(3, 2))
    write("people-shadows", shadows.reshape(shadows.shape[0] // 2, 2, shadows.shape[1] // 2, 2, 3).mean((1, 3)), 80)
    return people()


# What each part writes about its files for the game to read.
PARTS = {
    "layers": pack_layers,
    "ground": pack_ground,
    "probe": lambda: {"probe": pack_round("probe"), "sky": pack_sky()},
    "floor": pack_floors,
    "stones": lambda: {"stones": [pack_stones(name) for name in STONES]} | (pack_grain() or {}),
    "posts": lambda: {"posts": pack_coloured(POSTS, "light")},
    "people": pack_people,
    "plants": lambda: {"plants": [pack_plants(name, scan) for name, scan in PLANTS.items()], "litter": pack_coloured(LITTER, "own")},
}
written = into / "taken.json"
taken = (json.loads(written.read_text()) if written.exists() else {}) | manifest() | {"white": WHITE}
for part in wanted or PARTS:
    taken |= PARTS[part]() or {}
written.write_text(json.dumps(taken, indent=1) + "\n")
