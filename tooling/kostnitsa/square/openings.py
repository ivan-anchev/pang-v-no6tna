"""Windows with what one sees of them from the square: the frame, a pane that mirrors the sky, a blind let down some way, and a room behind."""
from mathutils import Matrix

from .blocks import Blocks
from .palette import of

FRAME = 0.075
BLINDS = ("blind", "blind", "blind", "grey blind", "yellow blind")


def window(blocks: Blocks, x, up, out: float, *, panes=2, bar: float | None = None, frame="frame", pane="glass", blinds=0.45) -> None:
    """A window that fills an opening. `out` is where its glass stands. `bar` is how far up a bar runs across, as a share."""
    (left, right), (low, high) = x, up
    material = of(frame)
    depth = (out - 0.04, out + 0.03)
    for span in ((low, low + FRAME), (high - FRAME, high)):
        blocks.box(x, span, depth, material)
    for i in range(panes + 1):
        at = left + (right - left - FRAME) * i / panes
        blocks.box((at, at + FRAME), (low + FRAME, high - FRAME), depth, material)
    if bar:
        at = low + (high - low) * bar
        blocks.box((left + FRAME, right - FRAME), (at, at + FRAME), depth, material)
    for i in range(panes):
        step = (right - left) / panes
        blocks.box((left + step * i + 0.03, left + step * (i + 1) - 0.03), (low + 0.03, high - 0.03), (out - 0.012, out), of(pane))
    dressing(blocks, x, up, out - 0.1, blinds)


def dressing(blocks: Blocks, x, up, out: float, share: float) -> None:
    """A blind let down some way, or a curtain drawn aside, behind that share of the windows."""
    chance = blocks.random.random()
    (left, right), (low, high) = x, up
    if chance < share * 0.6:
        blocks.box(x, (high - (high - low) * blocks.random.choice((0.3, 0.45, 0.6, 1.0)), high), (out - 0.02, out), of(blocks.random.choice(BLINDS)))
    elif chance < share:
        wide = (right - left) * blocks.random.uniform(0.18, 0.4)
        folds = 5
        for start in (left, right - wide):
            for i in range(folds):
                blocks.box((start + wide * i / folds, start + wide * (i + 1) / folds), up, (out - 0.05 - 0.03 * (i % 2), out - 0.03 * (i % 2)), of("curtain"))


def cooler(blocks: Blocks, x: float, up: float, out: float) -> None:
    """The box of an air conditioner on its brackets."""
    blocks.box((x, x + 0.82), (up, up + 0.56), (out + 0.08, out + 0.4), of("white box"))
    face = Matrix.Translation((x + 0.3, -(out + 0.4), up + 0.28)) @ Matrix.Rotation(1.5708, 4, "X")
    blocks.wheel(face, (0, 0.21), (0, 0.012), of("dark"), 20)
    for at in (x + 0.12, x + 0.66):
        blocks.box((at, at + 0.04), (up - 0.05, up), (out, out + 0.36), of("dark"))


def rooms(blocks: Blocks, x, floors, out: float, deep: float, apart: float) -> None:
    """Rooms behind a front: a floor and a ceiling for each pair of heights, a wall behind, and one between every two rooms."""
    left, right = x
    for low, high in floors:
        blocks.box(x, (low - 0.12, low), (out - deep, out), of("dark room"))
        blocks.box(x, (low, high), (out - deep - 0.1, out - deep), of("room"))
        at = left
        while at < right:
            blocks.box((at, at + 0.1), (low, high), (out - deep, out), of("room"))
            at += apart * blocks.random.choice((1, 1, 2))
    blocks.box(x, (floors[-1][1], floors[-1][1] + 0.12), (out - deep, out), of("room"))
