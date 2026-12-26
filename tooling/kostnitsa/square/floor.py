"""The floor of the fight: slabs of granite in rows, laid with open joints, walked on for sixty years."""
from mathutils import Matrix

from .layout import COPING, PLATFORM
from .masonry import Masonry
from .memorial import JOINT, granite

# How long a slab is, and about how deep, in metres.
LONG, DEEP = 1.5, 0.92


def rows() -> list[float]:
    """Where each row of slabs begins, from the front one on, and where the last one ends."""
    front, back = PLATFORM["front"] + COPING, PLATFORM["back"] - COPING
    count = round((back - front) / DEEP)
    return [front + (back - front) * row / count for row in range(count + 1)]


def build(collection):
    m = Masonry("floor", granite("floor granite", 0x7F7F7C, trodden=0.35), collection, 77)
    left, right = PLATFORM["left"], PLATFORM["right"]
    edges = rows()
    deep = edges[1] - edges[0]
    for row, y in enumerate(edges[:-1]):
        x = left - LONG * (0.5 * (row % 2) + 0.5 * m.random.random())
        while x < right:
            start, end = max(x, left + COPING), min(x + LONG, right - COPING)
            if end - start > 0.1:
                m.block(Matrix(), (start + JOINT / 2, end - JOINT / 2), (-0.1, m.random.uniform(-0.003, 0.0)), (-(y + deep - JOINT / 2), -(y + JOINT / 2)), worn=0.009, sides=("top",), dirt=0.3)
            x += LONG
    return m.finish()
