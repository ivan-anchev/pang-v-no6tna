"""Whatever else stands round the square: the low white hall on the right, a plain block, and town houses on the other three sides."""
import math

from mathutils import Matrix, Vector

from .blocks import Blocks
from .layout import PAVING, along, distance
from .openings import rooms, window
from .palette import of

FLOOR_HIGH, SHOPS_HIGH, BAY = 3.3, 3.9, 2.9
AWNINGS = ("copper", "green", "curtain", "white box")

# From where to where a house stands, how many floors it has over the shops, how deep it is, and its plaster.
HOUSES = (
    ((-62, -34), (-63, -13), 2, 14, "ochre"), ((-63.5, -11.5), (-64.5, 9), 3, 14, "cream"), ((-65, 11), (-66, 29), 2, 13, "rose"), ((-67, 33), (-69, 56), 3, 14, "white"),
    ((40, -46), (14, -44), 3, 14, "cream"), ((11, -44), (-14, -44), 2, 14, "ochre"), ((-17, -44), (-44, -42), 3, 14, "white"),
    ((62, 24), (63, 2), 2, 14, "ochre"), ((63, 0), (62, -24), 3, 14, "rose"),
)


def build(collection) -> None:
    build_white_hall(collection)
    build_block(collection, (-52, 118), (-38.5, 110), 16, 14)
    for i, house in enumerate(HOUSES):
        build_house(collection, 20 + i, *house)


def build_white_hall(collection) -> None:
    """A blank wall, then dark windows over a covered way in, under a thin flat roof that stands out."""
    long = 36.7
    b = Blocks("white hall", along((24.2, 67), (60, 58.6)), collection, 9)
    b.box((0, 9), (PAVING, 5.9), (-14, 0), of("cladding"))
    b.box((9, long), (5.4, 5.9), (-14, 0), of("render"))
    b.box((-0.5, long + 0.6), (5.9, 6.12), (-14.5, 1.0), of("render"))
    b.box((-0.55, long + 0.65), (6.12, 6.5), (-14.5, 1.05), of("roof edge"))
    bays = 8
    bay = (long - 9) / bays
    for i in range(bays):
        left = 9 + i * bay
        b.box((left - 0.14, left + 0.14), (PAVING, 5.4), (-0.6, 0.06), of("fins"))
        window(b, (left + 0.14, left + bay - 0.14), (2.55, 5.4), -0.25, panes=2, bar=0.3, blinds=0.35)
        b.box((left, left + bay), (2.2, 2.55), (-0.6, 0), of("render"))
        window(b, (left + 0.14, left + bay - 0.14), (PAVING + 0.15, 1.5), -0.3, panes=3, bar=0.75, frame="brown frame", blinds=0.2)
        b.box((left + 2.0, left + 2.35), (PAVING, 1.55), (1.7, 2.05), of("render"))
    b.box((long - 0.3, long), (PAVING, 5.9), (-14, 0), of("render"))
    rooms(b, (9, long), [(PAVING, 1.9), (2.2, 5.5)], -0.35, 7, bay * 2)
    b.box((8.6, long + 0.4), (1.55, 1.95), (-0.1, 2.5), of("raw concrete"))
    b.box((8.6, long + 0.4), (1.95, 2.02), (-0.1, 2.56), of("roof edge"))
    b.finish()


def build_block(collection, start, end, high: float, deep: float) -> None:
    """A plain building with rows of windows."""
    b = Blocks("block", along(start, end), collection, 8)
    long = distance(start, end)
    b.box((-0.3, long + 0.3), (high, high + 0.7), (-deep, 0.3), of("roof edge"))
    b.box((0, long), (PAVING, high), (-deep, -3), of("dark room"))
    windowed_wall(b, long, PAVING, high, 3.4, 2.7, "grey render")
    b.finish()


def windowed_wall(b: Blocks, long: float, foot: float, top: float, floor_high: float, bay_wide: float, wall: str, stucco: bool = False) -> None:
    """A front with a window in the middle of every bay on every floor, each with a sill."""
    bays = round(long / bay_wide)
    bay = long / bays
    floors = math.floor((top - foot + 0.3) / floor_high)
    for floor in range(floors):
        low, high = foot + floor * floor_high, foot + (floor + 1) * floor_high if floor < floors - 1 else top
        sill, head = low + 0.95, low + 2.55
        b.box((0, long), (low, sill), (-0.35, 0), of(wall)).box((0, long), (head, high), (-0.35, 0), of(wall))
        for i in range(bays + 1):
            left = 0 if i == 0 else (i - 0.5) * bay + 0.62
            right = long if i == bays else (i + 0.5) * bay - 0.62
            b.box((left, right), (sill, head), (-0.35, 0), of(wall))
        for i in range(bays):
            middle = (i + 0.5) * bay
            window(b, (middle - 0.62, middle + 0.62), (sill, head), -0.22, panes=2, bar=0.7)
            b.box((middle - 0.72, middle + 0.72), (sill - 0.08, sill), (-0.2, 0.1), of("frame"))
            if stucco:
                b.box((middle - 0.8, middle + 0.8), (head + 0.02, head + 0.2), (0, 0.1), of("render"))
                for side in (-0.74, 0.62):
                    b.box((middle + side, middle + side + 0.12), (sill, head + 0.02), (0, 0.045), of("render"))
        rooms(b, (0.1, long - 0.1), [(low + 0.1, high - 0.1)], -0.4, 3.5, bay)


def build_house(collection, seed: int, start, end, floors: int, deep: float, wall: str) -> None:
    """A town house of plaster: shops under awnings, rows of framed windows over them, and a tiled roof. No picture shows these, so they are only of the kind that stands there."""
    b = Blocks("house", along(start, end), collection, seed)
    long = distance(start, end)
    foot = PAVING + SHOPS_HIGH
    eaves = foot + floors * FLOOR_HIGH
    b.box((0, long), (PAVING, eaves), (-deep, -4.2), of(wall))
    for x in ((0, 0.3), (long - 0.3, long)):
        b.box(x, (PAVING, eaves), (-4.2, -0.35), of(wall))
    windowed_wall(b, long, foot, eaves, FLOOR_HIGH, BAY, wall, stucco=True)
    b.box((-0.1, long + 0.1), (foot - 0.3, foot), (-0.4, 0.18), of("render"))
    b.box((-0.3, long + 0.3), (eaves, eaves + 0.32), (-deep - 0.3, 0.4), of("render"))
    build_shops(b, long, foot - 0.3)
    build_roof(b, (-0.45, long + 0.45), (-deep - 0.45, 0.6), eaves + 0.32)
    for x in (0.12, long - 0.24):
        b.box((x, x + 0.1), (PAVING, eaves), (0.02, 0.12), of("painted steel"))
    for _ in range(2):
        x = b.random.uniform(2, long - 3)
        b.box((x, x + 0.9), (eaves, eaves + 3.6), (-deep * 0.4 - 0.6, -deep * 0.4), of(wall))
    b.finish()


def build_shops(b: Blocks, long: float, top: float) -> None:
    bays = round(long / BAY)
    bay = long / bays
    rooms(b, (0.1, long - 0.1), [(PAVING + 0.05, top)], -0.4, 3.6, bay * 2)
    b.box((0, long), (top - 0.75, top), (-0.35, 0), of("render"))
    for i in range(bays):
        left, right = i * bay, (i + 1) * bay
        b.box((left - 0.2, left + 0.2), (PAVING, top - 0.75), (-0.35, 0.05), of("render"))
        window(b, (left + 0.2, right - 0.2), (PAVING + (0.05 if i % 3 == 1 else 0.5), top - 0.75), -0.25, panes=2, bar=0.78, frame="brown frame", blinds=0.2)
        if i % 3 != 1:
            b.box((left + 0.2, right - 0.2), (PAVING, PAVING + 0.5), (-0.35, -0.05), of("plinth"))
        if b.random.random() < 0.5:
            awning = [Vector((x, -out, up)) for x in (left + 0.1, right - 0.1) for out, up in ((0, top - 0.7), (1.3, top - 1.15), (1.3, top - 1.35), (1.28, top - 1.15))]
            b.piece(awning, [(0, 4, 5, 1), (1, 5, 6, 2)], of(b.random.choice(AWNINGS)))
    b.box((long, long + 0.2), (PAVING, top - 0.75), (-0.35, 0.05), of("render"))


def build_roof(b: Blocks, x, out, foot: float) -> None:
    """Slopes up from all four sides to a ridge."""
    (left, right), (back, front) = x, out
    half = (front - back) / 2
    middle, top = -(front + back) / 2, foot + half * 0.55
    corners = [Vector((left, -front, foot)), Vector((right, -front, foot)), Vector((right, -back, foot)), Vector((left, -back, foot)), Vector((left + half, middle, top)), Vector((right - half, middle, top))]
    b.piece(corners, [(0, 1, 5, 4), (2, 3, 4, 5), (1, 2, 5), (3, 0, 4)], of("tiles"))
    b.tube([corners[4], corners[5]], [0.13, 0.13], of("tiles"))
