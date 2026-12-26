"""Puts every picture of the people side by side, and says for the game where each of them is and what it shows."""
import numpy

from .cast import CAST, Picture

WIDE = 4096
# Pixels round each picture that go on as its edge does, so that none of its neighbour's colour gets in.
MARGIN = 3


def lay_out() -> tuple[dict[str, tuple[int, int, int]], int]:
    """Where the pictures of each begin from the top, how many lie in a row, and how high all of it is."""
    places, down = {}, 0
    for picture in CAST:
        wide, high = cell(picture)
        across = WIDE // wide
        places[picture.name] = (down, across, picture.moments)
        down += high * -(-picture.moments // across)
    return places, -(-down // 8) * 8


def cell(picture: Picture) -> tuple[int, int]:
    return tuple(round(side * picture.dense) + 2 * MARGIN for side in (picture.right - picture.left, picture.high))


def side_by_side(read) -> numpy.ndarray:
    """`read` gives the picture of a name and a moment, with as many channels as it has."""
    places, high = lay_out()
    sheet = None
    for picture in CAST:
        down, across, moments = places[picture.name]
        wide, tall = cell(picture)
        for moment in range(moments):
            shown = numpy.pad(read(picture.name, moment), ((MARGIN, MARGIN), (MARGIN, MARGIN), (0, 0)), mode="edge")
            if sheet is None:
                sheet = numpy.zeros((high, WIDE, shown.shape[2]))
            top, left = down + moment // across * tall, moment % across * wide
            sheet[top:top + tall, left:left + wide] = shown
    return sheet


def manifest() -> dict:
    """Places on the sheet are shares of it from its bottom left, as the game counts. Places on the square are Blender's."""
    places, high = lay_out()
    listed = []
    for picture in CAST:
        down, across, _ = places[picture.name]
        wide, tall = cell(picture)
        first = picture.parts[0]
        listed.append({
            "name": picture.name, "from": [picture.at + picture.left, picture.ahead, picture.floor], "size": [picture.right - picture.left, picture.high],
            "first": [MARGIN / WIDE, 1 - (down + tall - MARGIN) / high], "shows": [(wide - 2 * MARGIN) / WIDE, (tall - 2 * MARGIN) / high], "step": [wide / WIDE, -tall / high],
            "across": across, "frames": first.frames, "seconds": first.seconds, "startled": first.startled, "delay": first.delay, "speed": picture.speed, "reach": picture.reach, "ahead": picture.sets_off,
        })
    return {"people": listed}
