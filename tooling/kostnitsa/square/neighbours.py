"""Whatever else stands round the square: the low white hall on the right, a plain block, and houses on the other three sides."""
from . import houses
from .blocks import Blocks
from .layout import PAVING, along, distance
from .houses import windowed_wall
from .openings import rooms, window
from .palette import of


def build(collection) -> None:
    build_white_hall(collection)
    build_block(collection, (-52, 118), (-38.5, 110), 16, 14)
    houses.build(collection)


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
