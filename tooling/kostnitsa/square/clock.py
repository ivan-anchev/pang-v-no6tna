"""The clocks on the tower: a wreath of reddish metal scrolls round an open dial, with a white stroke for each hour and two white hands."""
import math

from mathutils import Matrix

from .blocks import Blocks
from .palette import of

# When the reference photo was taken.
HOURS, MINUTES = 12, 27


def build_clock(b: Blocks, middle, radius: float) -> None:
    x, up = middle
    # Its face looks out: z of this frame is towards us and y is up.
    face = Matrix.Translation((x, -0.55, up)) @ Matrix.Rotation(math.pi / 2, 4, "X")
    turned = lambda share: face @ Matrix.Rotation(-share * math.tau, 4, "Z")
    hoop = lambda inner, outer, low, high, material: b.wheel(face, (radius * inner, radius * outer), (low, high), of(material), 72)
    hoop(0.80, 0.835, 0.0, 0.22, "copper")
    hoop(0.965, 1.0, 0.0, 0.22, "copper")
    hoop(0.36, 0.385, 0.02, 0.1, "copper")
    hoop(0, 0.09, 0, 0.2, "copper")
    for i in range(24):
        # Scrolls: a small ring and a leaf by turns, with gaps that the louvres show through.
        at = turned(i / 24) @ Matrix.Translation((0, radius * 0.9, 0.05))
        if i % 2:
            b.wheel(at, (radius * 0.032, radius * 0.068), (0, 0.16), of("copper"), 14)
        else:
            b.wheel(at, (0, radius * 0.075), (0, 0.24), of("copper"), 6)
        slab(b, turned((i + 0.5) / 24) @ Matrix.Rotation(0.5, 4, "Z"), (-0.05, 0.05), (radius * 0.86, radius * 0.95), (0.05, 0.16), "copper")
    for i in range(8):
        slab(b, turned(i / 8 + 1 / 16), (-0.05, 0.05), (radius * 0.08, radius * 0.82), (0.0, 0.05), "dial")
    for i in range(12):
        half = 0.11 if i % 3 == 0 else 0.06
        slab(b, turned(i / 12), (-half, half), (radius * 0.58, radius * 0.78), (0.1, 0.16), "hands")
    hand = lambda share, half, tail, tip, depth: slab(b, turned(share), (-half, half), (-tail, radius * tip), depth, "hands")
    hand((HOURS + MINUTES / 60) / 12, 0.16, 0.35, 0.45, (0.2, 0.25))
    hand(MINUTES / 60, 0.11, 0.45, 0.72, (0.28, 0.33))


def slab(b: Blocks, frame: Matrix, x, y, z, material: str) -> None:
    """A flat bar in the plane of the dial. Blocks count `out` against y."""
    b.box(x, z, (-y[1], -y[0]), of(material), frame)
