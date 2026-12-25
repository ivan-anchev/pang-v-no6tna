"""Town houses round the square: shops, rows of windows over them, and a tiled roof. No picture shows these, so they are only of the kind that stands there, each changed by whoever has lived in it."""
import math
from dataclasses import dataclass

from mathutils import Matrix, Vector

from .blocks import Blocks
from .layout import PAVING, along, distance
from .openings import cooler, rooms, window
from .palette import of

SHOPS_HIGH = 3.9
AWNINGS = ("copper", "green", "curtain", "white box")
# What the boards over the shops are painted.
BOARDS = ("render", "copper", "dark", "green", "brown frame", "white box")
FRAMES = ("frame", "frame", "old frame", "brown frame")
# How far a balcony stands out, and how high its railing is.
BALCONY, RAILING = 1.05, 1.0


@dataclass(frozen=True)
class House:
    """`start` and `end` are its corners on the square. `balconies` and `oriel` are the bays that have them, from the left. `moulded` has frames of stucco round its windows."""

    start: tuple[float, float]
    end: tuple[float, float]
    wall: str
    floors: int = 2
    deep: float = 14
    storey: float = 3.3
    bay: float = 2.9
    window: tuple[float, float] = (1.24, 1.6)
    balconies: tuple[int, ...] = ()
    oriel: tuple[int, ...] = ()
    moulded: bool = True


HOUSES = (
    House((-62, -34), (-63, -13), "ochre", storey=3.6, bay=2.6, window=(1.1, 1.95), balconies=(3, 4)),
    House((-63.5, -11.5), (-64.5, 9), "cream", floors=3, storey=3.0, bay=3.4, window=(1.9, 1.45), balconies=(0, 1, 4, 5), moulded=False),
    House((-65, 11), (-66, 29), "rose", storey=3.7, bay=2.5, window=(1.05, 2.0), oriel=(3,)),
    House((-67, 33), (-69, 56), "white", floors=4, storey=2.85, bay=3.3, window=(1.7, 1.4), balconies=(1, 2, 5), moulded=False),
    House((40, -46), (14, -44), "cream", floors=3, storey=3.0, bay=3.3, window=(1.8, 1.45), balconies=(1, 4, 5), moulded=False),
    House((11, -44), (-14, -44), "ochre", storey=3.6, bay=2.6, window=(1.1, 1.95), balconies=(4, 5), oriel=(1, 8)),
    House((-17, -44), (-44, -42), "white", floors=3, storey=3.2, bay=2.9, balconies=(2, 6)),
    House((62, 24), (63, 2), "rose", storey=3.6, bay=2.7, window=(1.1, 1.9), balconies=(4,)),
    House((63, 0), (62, -24), "ochre", floors=3, storey=3.0, bay=3.3, window=(1.8, 1.45), balconies=(0, 3, 6), moulded=False),
)


def build(collection) -> None:
    for i, house in enumerate(HOUSES):
        build_house(collection, 20 + i, house)


def build_house(collection, seed: int, house: House) -> None:
    long = distance(house.start, house.end)
    b = Blocks("house", along(house.start, house.end), collection, seed)
    foot = PAVING + SHOPS_HIGH
    eaves = foot + house.floors * house.storey
    b.box((0, long), (PAVING, eaves), (-house.deep, -4.2), of(house.wall))
    for x in ((0, 0.3), (long - 0.3, long)):
        b.box(x, (PAVING, eaves), (-4.2, -0.35), of(house.wall))
    windowed_wall(b, long, foot, eaves, house.storey, house.bay, house.wall, house.window, house.moulded)
    build_changes(b, long, foot, house)
    b.box((-0.1, long + 0.1), (foot - 0.3, foot), (-0.4, 0.18), of("render"))
    build_eaves(b, long, eaves, house)
    build_shops(b, long, foot - 0.3, house.bay)
    build_roof(b, (-0.45, long + 0.45), (-house.deep - 0.45, 0.6), eaves + 0.32)
    for x in (0.12, long - 0.24):
        b.box((x, x + 0.1), (PAVING, eaves), (0.02, 0.12), of("painted steel"))
    for _ in range(3):
        x, wide = b.random.uniform(2, long - 3), b.random.uniform(0.5, 1.1)
        b.box((x, x + wide), (eaves, eaves + 3.7), (-house.deep * 0.4 - 0.6, -house.deep * 0.4), of("rubble")).box((x - 0.06, x + wide + 0.06), (eaves + 3.7, eaves + 3.82), (-house.deep * 0.4 - 0.66, 0.06 - house.deep * 0.4), of("raw concrete"))
    b.finish()


def windowed_wall(b: Blocks, long: float, foot: float, top: float, floor_high: float, bay_wide: float, wall: str, size=(1.24, 1.6), moulded=False) -> None:
    """A front with a window in the middle of every bay on every floor, each with a sill."""
    bays = round(long / bay_wide)
    bay, half = long / bays, size[0] / 2
    floors = math.floor((top - foot + 0.3) / floor_high)
    for floor in range(floors):
        low, high = foot + floor * floor_high, foot + (floor + 1) * floor_high if floor < floors - 1 else top
        sill = low + 0.9
        head = sill + size[1]
        b.box((0, long), (low, sill), (-0.35, 0), of(wall)).box((0, long), (head, high), (-0.35, 0), of(wall))
        for i in range(bays + 1):
            left = 0 if i == 0 else (i - 0.5) * bay + half
            right = long if i == bays else (i + 0.5) * bay - half
            b.box((left, right), (sill, head), (-0.35, 0), of(wall))
        for i in range(bays):
            middle = (i + 0.5) * bay
            window(b, (middle - half, middle + half), (sill, head), -0.22, panes=3 if half > 0.8 else 2, bar=b.random.choice((0.7, 0.7, None)), frame=b.random.choice(FRAMES), blinds=0.65)
            b.box((middle - half - 0.1, middle + half + 0.1), (sill - 0.06, sill), (-0.2, 0.1), of("frame"))
            if moulded:
                mould(b, middle, half, sill, head)
        rooms(b, (0.1, long - 0.1), [(low + 0.1, high - 0.1)], -0.4, 3.5, bay)


def mould(b: Blocks, middle: float, half: float, sill: float, head: float) -> None:
    """Stucco round a window: a frame, and a ledge on two brackets over it."""
    b.box((middle - half - 0.26, middle + half + 0.26), (head + 0.22, head + 0.32), (0, 0.2), of("render"))
    b.box((middle - half - 0.14, middle + half + 0.14), (head, head + 0.14), (0, 0.06), of("render"))
    for side in (-1, 1):
        at = middle + side * (half + 0.07)
        b.box((at - 0.07, at + 0.07), (sill, head), (0, 0.05), of("render"))
        b.box((at - 0.06, at + 0.06), (head + 0.08, head + 0.22), (0, 0.14), of("render"))


def build_changes(b: Blocks, long: float, foot: float, house: House) -> None:
    """What sets one flat apart from the next: balconies, some of them glazed since, new plaster round one flat, and boxes for cool air."""
    bays = round(long / house.bay)
    bay = long / bays
    for floor in range(house.floors):
        low = foot + floor * house.storey
        for i in house.oriel:
            build_oriel(b, (i * bay + 0.15, (i + 1) * bay - 0.15), (low - (0.25 if floor == 0 else 0), low + house.storey), house)
        for i in house.balconies:
            build_balcony(b, (i * bay + 0.05, (i + 1) * bay - 0.05), low, house.storey, glazed=b.random.random() < 0.35)
        if b.random.random() < 0.55 and not house.moulded:
            first = b.random.randrange(bays - 1)
            renew(b, first * bay, bay, 2, low, house, b.random.choice(("render anew", "render sand")))
        for i in range(bays):
            if i not in house.balconies and i not in house.oriel and b.random.random() < 0.18:
                cooler(b, (i + 0.5) * bay + b.random.choice((-1.15, 0.2)), low + 0.12, 0.0)


def renew(b: Blocks, left: float, bay: float, bays: int, low: float, house: House, wall: str) -> None:
    """Warm plaster round the windows of one flat, a hand thicker than the rest."""
    half, sill, head, top = house.window[0] / 2, low + 0.9, low + 0.9 + house.window[1], low + house.storey - 0.02
    out = (0, 0.075)
    b.box((left, left + bays * bay), (low + 0.02, sill - 0.07), out, of(wall)).box((left, left + bays * bay), (head, top), out, of(wall))
    edges = [left, *(left + (i + 0.5) * bay + side * half for i in range(bays) for side in (-1, 1)), left + bays * bay]
    for start, end in zip(edges[::2], edges[1::2]):
        b.box((start, end), (sill - 0.07, head), out, of(wall))


def build_balcony(b: Blocks, x, low: float, storey: float, *, glazed: bool) -> None:
    left, right = x
    b.box(x, (low - 0.16, low), (0, BALCONY), of("raw concrete"))
    if glazed:
        b.box(x, (low, low + 0.95), (BALCONY - 0.08, BALCONY), of("render anew"))
        window(b, x, (low + 0.95, low + storey - 0.2), BALCONY - 0.04, panes=4, frame="frame", blinds=0.5)
        for at in (left, right - 0.05):
            b.box((at, at + 0.05), (low, low + storey - 0.2), (0, BALCONY), of("render anew"))
        b.box(x, (low + storey - 0.2, low + storey - 0.12), (0, BALCONY), of("raw concrete"))
        return
    for up in (low + 0.08, low + RAILING):
        b.box(x, (up, up + 0.035), (BALCONY - 0.05, BALCONY - 0.015), of("dark"))
        for at in (left, right - 0.035):
            b.box((at, at + 0.035), (up, up + 0.035), (0, BALCONY - 0.05), of("dark"))
    many = round((right - left) / 0.13)
    for i in range(many + 1):
        at = left + (right - left - 0.018) * i / many
        b.box((at, at + 0.018), (low + 0.1, low + RAILING), (BALCONY - 0.042, BALCONY - 0.024), of("dark"))
    for i in range(1, 8):
        for at in (left, right - 0.018):
            b.box((at, at + 0.018), (low + 0.1, low + RAILING), (i * 0.13, i * 0.13 + 0.018), of("dark"))


def build_oriel(b: Blocks, x, up, house: House) -> None:
    """A bay that stands out over the shops, with a window in front."""
    (left, right), (low, high) = x, up
    sill, head = high - house.storey + 0.9, high - house.storey + 0.9 + house.window[1]
    out = 0.75
    b.box(x, (low, sill), (0, out), of(house.wall)).box(x, (head, high), (0, out), of(house.wall))
    for jamb in ((left, left + 0.35), (right - 0.35, right)):
        b.box(jamb, (sill, head), (0, out), of(house.wall))
    window(b, (left + 0.35, right - 0.35), (sill, head), out - 0.12, panes=2, bar=0.7, blinds=0.7)
    b.box((left - 0.05, right + 0.05), (sill - 0.08, sill), (0, out + 0.07), of("render")).box((left - 0.04, right + 0.04), (high - 0.18, high), (0, out + 0.06), of("render"))


def build_eaves(b: Blocks, long: float, eaves: float, house: House) -> None:
    b.box((-0.3, long + 0.3), (eaves + 0.1, eaves + 0.32), (-house.deep - 0.3, 0.45), of("render")).box((-0.12, long + 0.12), (eaves - 0.15, eaves + 0.1), (-0.3, 0.16), of("render"))
    if house.moulded:
        for i in range(round(long / 0.55)):
            b.box((i * 0.55 + 0.1, i * 0.55 + 0.28), (eaves - 0.05, eaves + 0.1), (0, 0.38), of("render"))
    # The gutter.
    b.tube([Vector((-0.4, -0.55, eaves + 0.3)), Vector((long + 0.4, -0.55, eaves + 0.3))], [0.07, 0.07], of("painted steel"))


def build_shops(b: Blocks, long: float, top: float, bay_wide: float) -> None:
    """Every two or three bays are a shop of their own, with its own board and windows."""
    bays = round(long / bay_wide)
    bay = long / bays
    rooms(b, (0.1, long - 0.1), [(PAVING + 0.05, top)], -0.4, 3.6, bay * 2)
    b.box((0, long), (top - 0.75, top), (-0.35, 0), of("render"))
    i = 0
    while i < bays:
        many = min(bays - i, b.random.choice((2, 2, 3)))
        build_shop(b, i * bay, bay, many, top)
        i += many
    b.box((long, long + 0.2), (PAVING, top - 0.75), (-0.35, 0.05), of("render"))


def build_shop(b: Blocks, start: float, bay: float, bays: int, top: float) -> None:
    door, frame, blinds = b.random.randrange(bays), b.random.choice(("brown frame", "dark", "frame", "steel")), b.random.choice((0.1, 0.2, 0.7))
    board = b.random.uniform(0.45, 0.65)
    b.box((start + 0.12, start + bays * bay - 0.12), (top - 0.72, top - 0.72 + board), (0, b.random.uniform(0.05, 0.16)), of(b.random.choice(BOARDS)))
    awned = b.random.random() < 0.45
    cloth, reach = of(b.random.choice(AWNINGS)), b.random.uniform(1.0, 1.7)
    for i in range(bays):
        left, right = start + i * bay, start + (i + 1) * bay
        b.box((left - 0.2, left + 0.2), (PAVING, top - 0.75), (-0.35, 0.05), of("render"))
        sill = 0.05 if i == door else 0.5
        window(b, (left + 0.2, right - 0.2), (PAVING + sill, top - 0.75), -0.25, panes=2, bar=0.78, frame=frame, blinds=blinds)
        if i != door:
            b.box((left + 0.2, right - 0.2), (PAVING, PAVING + 0.5), (-0.35, -0.05), of("plinth"))
        if awned:
            low = top - 0.75 - reach * 0.32
            points = [Vector((x, -out, up)) for x in (left + 0.02, right - 0.02) for out, up in ((0, top - 0.74), (reach, low), (reach, low - 0.2), (reach - 0.02, low))]
            b.piece(points, [(0, 4, 5, 1), (1, 5, 6, 2)], cloth)


def build_roof(b: Blocks, x, out, foot: float) -> None:
    """Slopes up from all four sides to a ridge, with windows in the front one."""
    (left, right), (back, front) = x, out
    half = (front - back) / 2
    middle, rise = -(front + back) / 2, 0.55
    top = foot + half * rise
    corners = [Vector((left, -front, foot)), Vector((right, -front, foot)), Vector((right, -back, foot)), Vector((left, -back, foot)), Vector((left + half, middle, top)), Vector((right - half, middle, top))]
    b.piece(corners, [(0, 1, 5, 4), (2, 3, 4, 5), (1, 2, 5), (3, 0, 4)], of("tiles"))
    b.tube([corners[4], corners[5]], [0.13, 0.13], of("tiles"))
    slope = Matrix.Rotation(math.atan(rise), 4, "X")
    for _ in range(b.random.randrange(1, 4)):
        at, deep = b.random.uniform(left + half, right - half), b.random.uniform(1.6, 3.2)
        frame = Matrix.Translation((at, -front + deep, foot + deep * rise + 0.03)) @ slope
        b.box((-0.45, 0.45), (-0.02, 0.07), (-0.6, 0.6), of("dark"), frame).box((-0.38, 0.38), (0.07, 0.08), (-0.53, 0.53), of("glass"), frame)
