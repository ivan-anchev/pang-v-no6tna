"""The town hall: a tower with fins and a clock on each side that shows, and a long wing with a strict grid of windows."""
from mathutils import Matrix

from .blocks import Blocks
from .clock import build_clock
from .layout import PAVING, along, distance
from .openings import cooler, rooms, window
from .palette import of

# The corners of the tower that show, and of the wing that runs off it to the right.
TOWER = ((-38.2, 99.8), (-27.7, 93.5), (-18.3, 109.2))
WING = ((-24.9, 98.2), (-3.1, 85.5), (19.4, 71.5))

BAND, LOUVRES, BEAM, WALL, FINS = 28.2, 29.8, 38.7, 39.5, 42.2
FLOOR_HIGH = 3.33
# The middle of the topmost row of windows.
TOP_WINDOWS = 27.2
CLOCK_AT, CLOCK_RADIUS = 33.9, 2.85
# Some windows have been put in anew.
FRAMES = ("frame", "frame", "frame", "old frame", "brown frame")


def build(collection) -> None:
    left, corner, right = TOWER
    wide, deep = distance(left, corner), distance(corner, right)
    front = Blocks("tower front", along(left, corner), collection, 1)
    front.box((0.5, wide - 1.2), (PAVING, WALL), (0.5 - deep, -5), of("dark room"))
    build_front(front, wide)
    front.box((0.5, wide - 0.5), (WALL - 0.3, WALL), (1 - deep, -1.2), of("roof edge"))
    front.finish()
    mast = Blocks("mast", along(left, corner), collection, 5)
    build_mast(mast, wide, deep)
    mast.finish()
    side = Blocks("tower side", along(corner, right), collection, 2)
    build_side(side, deep)
    side.finish()
    for i, (start, end) in enumerate(((WING[0], WING[1]), (WING[1], WING[2]))):
        wing = Blocks("wing", along(start, end), collection, 3 + i)
        build_wing(wing, distance(start, end))
        wing.finish()


def build_front(b: Blocks, wide: float) -> None:
    """Four tall fins, with two columns of windows between each pair and a thinner fin between those."""
    fin = 0.72
    bay = (wide - fin) / 3
    floors = [TOP_WINDOWS - i * FLOOR_HIGH for i in range(8)]
    for i in range(4):
        x = (i * bay, i * bay + fin)
        # Cast in lengths, and cut back at the top, where only a slab of each goes on over the roof.
        for low, high in ((PAVING, 9.0), (9.02, 19.4), (19.42, 29.8), (29.82, 39.6)):
            b.box(x, (low, high), (-2.6 if i == 3 else -0.9, 0.35), of("fins"))
        b.box(x, (39.62, FINS), (-2.6 if i == 3 else -0.9, 0.35), of("fins"))
        b.box((x[0] + 0.05, x[1] - 0.05), (40.2, FINS - 0.12), (-3.2, -0.9), of("roof edge"))
    b.box((fin, wide - fin), (WALL - 0.6, WALL + 0.9), (-1.2, -0.9), of("roof edge"))
    for i in range(3):
        left, right = i * bay + fin, (i + 1) * bay
        middle = (left + right) / 2
        b.box((left, right), (BAND, LOUVRES), (-0.6, -0.1), of("raw concrete"))
        b.box((middle - 0.14, middle + 0.14), (PAVING + 3, BAND), (-0.6, 0.06), of("fins"))
        louvres(b, (left, right), 5)
        for half in ((left, middle - 0.14), (middle + 0.14, right)):
            window_column(b, half, floors)
        window(b, (left + 0.3, right - 0.3), (PAVING, PAVING + 2.5), -0.7, panes=3, bar=0.75, frame="brown frame")
        b.box((left, right), (PAVING + 2.5, PAVING + 3.1), (-0.9, 0.0), of("raw concrete"))
        rooms(b, (left, right), [(at - 1.4, at + 1.7) for at in reversed(floors)], -0.75, 4, 5)
    build_clock(b, (wide / 2, CLOCK_AT), CLOCK_RADIUS)


def window_column(b: Blocks, x, floors) -> None:
    """One window over another, with a panel under each and a ledge that draws the floors across the tower."""
    left, right = x
    opening = (left + 0.16, right - 0.16)
    top = BAND
    for at in floors:
        low, high = at - 0.95, at + 0.75
        b.box(x, (high, top), (-0.72, -0.3), of("wall"))
        for jamb in ((left, opening[0]), (opening[1], right)):
            b.box(jamb, (low, high), (-0.72, -0.3), of("wall"))
        window(b, opening, (low, high), -0.62, panes=2, frame=b.random.choice(FRAMES))
        b.box((left + 0.02, right - 0.02), (low - 0.14, low), (-0.7, -0.14), of("fins"))
        if b.random.random() < 0.16:
            cooler(b, left + 0.4, low - 0.85, -0.3)
        top = low - 0.14
    b.box(x, (PAVING + 3, top), (-0.72, -0.3), of("wall"))


def build_side(b: Blocks, deep: float) -> None:
    """Blank walls of stone tiles with a column of wide windows between two fins, and a green one that stands back at the foot."""
    fin = 0.7
    fins = (0, 6.35, 11.75, deep - fin)
    for x in fins:
        at_end = x == 0 or x > 12
        for low, high in ((PAVING, 9.0), (9.02, 19.4), (19.42, 29.8), (29.82, FINS - (0 if at_end else 0.2))):
            b.box((x, x + fin), (low, high), (-0.8, 0 if at_end else 0.42), of("fins"))
    # Beams from fin to fin round the roof, with the sky under them.
    b.box((0, deep), (40.9, 42.1), (-0.6, -0.1), of("roof edge"))
    for i in range(3):
        left, right = fins[i] + fin, fins[i + 1]
        louvres(b, (left, right), 5 if i == 1 else 6)
        b.box((left, right), (BAND, LOUVRES), (-0.6, -0.12), of("raw concrete"))
        if i != 1:
            b.box((left, right), (12.3 if i == 0 else PAVING, BAND - 0.02), (-0.9, -0.16), of("cladding"))
            build_teeth(b, left if i == 0 else right, 1 if i == 0 else -1, 12.3 if i == 0 else PAVING)
    left, right = fins[1] + fin, fins[2]
    top = BAND
    floors = [TOP_WINDOWS - 0.6 - i * FLOOR_HIGH for i in range(5)]
    for at in floors:
        low, high = at - 1.35, at + 1.0
        b.box((left, right), (high, top), (-0.7, -0.35), of("raw concrete"))
        window(b, (left, right), (low, high), -0.55, panes=3, bar=0.68, blinds=0.6)
        b.box((left, right), (low - 0.12, low), (-0.7, -0.2), of("fins"))
        top = low - 0.12
    b.box((left, right), (PAVING, top), (-0.9, -0.3), of("wall"))
    rooms(b, (left, right), [(at - 1.5, at + 1.6) for at in reversed(floors)], -0.75, 5, 2.4)
    build_green(b)
    build_clock(b, (9.4, CLOCK_AT), CLOCK_RADIUS)


def build_teeth(b: Blocks, x: float, way: int, foot: float) -> None:
    """The cladding meets the fins like teeth, every other stone longer."""
    up, long = foot, False
    while up < BAND - 0.5:
        reach = 0.42 if long else 0.2
        b.box(tuple(sorted((x, x + way * reach))), (up, up + 0.44), (-0.5, -0.135), of("fins"))
        up, long = up + 0.45, not long


def build_green(b: Blocks) -> None:
    """A light well behind green frames, under the blank wall."""
    b.box((0.7, 0.95), (PAVING, 12.3), (-0.9, -0.18), of("cladding"))
    b.box((0.95, 6.6), (2.9, 12.3), (-2.6, -2.4), of("green"))
    b.box((0.7, 6.6), (12.0, 12.3), (-2.6, -0.2), of("raw concrete"))
    for up in (2.9, 5.95, 9.0, 11.85):
        b.box((0.95, 6.6), (up, up + 0.16), (-2.4, -0.4), of("green"))
    for x in (0.95, 2.8, 4.65, 6.45):
        b.box((x, x + 0.14), (2.9, 12.0), (-0.65, -0.35), of("green"))
    for floor in range(3):
        for x in (1.15, 3.0, 4.85):
            window(b, (x, x + 1.55), (3.5 + floor * 3.05, 5.7 + floor * 3.05), -1.5, panes=1, frame="green", pane="green glass", blinds=0)
    b.box((0.95, 6.6), (PAVING, 2.9), (-1.4, -0.4), of("rubble"))


def louvres(b: Blocks, x, blades: int) -> None:
    """Upright blades in front of the dark under the roof."""
    left, right = x
    b.box(x, (LOUVRES, BEAM), (-2.2, -2.0), of("dark room"))
    b.box(x, (BEAM, WALL), (-1.4, -0.1), of("fins"))
    for i in range(blades):
        at = left + (right - left) * (i + 0.5) / blades
        b.box((at - 0.1, at + 0.1), (LOUVRES, BEAM), (-1.25, -0.12), of("fins"))


def build_mast(b: Blocks, wide: float, deep: float) -> None:
    """A lattice mast with aerials on the roof, and three white drums at its foot."""
    x, out = wide * 0.62, -deep * 0.42
    at = lambda dx, dout, up: Matrix.Translation((x + dx, -(out + dout), up))
    for half, low, high, step in ((0.32, WALL, 45.5, 0.6), (0.21, 45.5, 51, 0.45), (0.12, 51, 55.5, 0.32)):
        for dx in (-half, half):
            for dout in (-half, half):
                b.box((x + dx - 0.05, x + dx + 0.05), (low, high), (out + dout - 0.05, out + dout + 0.05), of("mast"))
        # From below, aerials and cables leave no sky between them.
        b.box((x - half * 0.7, x + half * 0.7), (low, high), (out - half * 0.7, out + half * 0.7), of("mast"))
        up = low
        while up < high:
            for dout in (-half, half):
                b.box((x - half, x + half), (up, up + 0.05), (out + dout - 0.03, out + dout + 0.03), of("mast"))
                for lean in (-0.7, 0.7):
                    b.box((-half * 1.3, half * 1.3), (-0.025, 0.025), (-0.025, 0.025), of("mast"), at(0, dout, up + step / 2) @ Matrix.Rotation(lean, 4, "Y"))
            for dx in (-half, half):
                b.box((x + dx - 0.03, x + dx + 0.03), (up, up + 0.05), (out - half, out + half), of("mast"))
            up += step
    b.wheel(at(0, 0, 55.5), (0, 0.055), (0, 5.5), of("mast"), 10)
    for i in range(7):
        b.box((x - 0.55 + 0.05 * i, x), (43.5 + i * 1.8, 43.56 + i * 1.8), (out - 0.02, out + 0.02), of("mast"))
        b.box((x - 0.57 + 0.05 * i, x - 0.51 + 0.05 * i), (43.1 + i * 1.8, 43.9 + i * 1.8), (out - 0.03, out + 0.03), of("mast"))
    for dx, dout in ((-0.9, 0.3), (0.7, 0.6), (0.2, -0.8)):
        b.wheel(at(dx, dout, WALL), (0, 0.17), (0, 5.8), of("white box"), 14)
    b.wheel(at(4.4, 2.0, WALL), (0, 0.03), (0, 7), of("mast"), 6)


def build_wing(b: Blocks, long: float) -> None:
    """Three floors of windows between slim fins over shops that stand back, under a broad blank band."""
    bays = round(long / 1.87)
    bay = long / bays
    floors = ((2.75, 4.5), (6.0, 7.55), (9.25, 10.85))
    b.box((0, long), (12.8, 14.2), (-12, 0.1), of("frieze"))
    b.box((-0.05, long + 0.05), (14.2, 14.42), (-12, 0.22), of("roof edge"))
    b.box((0, long), (1.4, 1.85), (-1.6, 0.4), of("raw concrete"))
    b.box((0, long), (1.85, 12.8), (-12, -5.5), of("dark room"))
    rooms(b, (0, long), [(1.9, 5.0), (5.1, 8.4), (8.5, 12.7)], -0.4, 4.5, bay * 2)
    for i in range(bays + 1):
        b.box((i * bay - 0.13, i * bay + 0.13), (1.85, 12.8), (-0.42, 0.08), of("fins"))
    for i in range(bays):
        left, right = i * bay + 0.13, (i + 1) * bay - 0.13
        opening = (left + 0.14, right - 0.14)
        top = 12.8
        for low, high in reversed(floors):
            b.box((left, right), (high, top), (-0.42, -0.2), of("wall"))
            for jamb in ((left, opening[0]), (opening[1], right)):
                b.box(jamb, (low, high), (-0.42, -0.2), of("wall"))
            window(b, opening, (low, high), -0.36, panes=2, bar=0.7 if b.random.random() < 0.5 else None, frame=b.random.choice(FRAMES), blinds=0.7)
            b.box((left, right), (low - 0.1, low), (-0.42, -0.06), of("fins"))
            top = low - 0.1
            if b.random.random() < 0.2:
                cooler(b, left + 0.35, low - 0.78, -0.2)
        b.box((left, right), (1.85, top), (-0.42, -0.2), of("wall"))
        if i % 4 != 3:
            window(b, (i * bay + 0.1, (i + 1) * bay - 0.1), (PAVING + 0.5, 1.2), -1.2, panes=2, bar=0.72, blinds=0.3)
        else:
            b.box((i * bay, (i + 1) * bay), (PAVING, 1.4), (-1.6, -1.05), of("rubble"))
        b.box((i * bay, (i + 1) * bay), (PAVING, PAVING + 0.5), (-1.6, -1.1), of("rubble"))
    b.box((0, long), (PAVING, 1.4), (-6, -5.8), of("dark room"))
    for x in ((-0.05, 0.13), (long - 0.13, long + 0.05)):
        b.box(x, (1.4, 12.8), (-12, 0.08), of("cladding"))
        b.box(x, (PAVING, 1.4), (-12, -1.1), of("rubble"))
    # Floodlights along the roof, a cable over the band, and downpipes.
    for x in range(2, int(long), 5):
        b.box((x, x + 0.05), (14.4, 15.1), (-0.1, -0.05), of("mast"))
        b.box((x - 0.2, x + 0.25), (15.0, 15.3), (-0.12, 0.12), of("dark"))
    for x in (0.35, long * 0.52):
        b.box((x, x + 0.09), (1.85, 14.2), (0.1, 0.2), of("painted steel"))
