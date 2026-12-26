"""Puts every picture of the people side by side, and says for the game where each of them is and what it shows."""
from dataclasses import dataclass

import numpy

from square.layout import PLATFORM

from .cast import CAST, Picture

WIDE = 4096
# Pixels round each picture that go on as its edge does, so that none of its neighbour's colour gets in.
# The lens spreads them that far as well.
MARGIN = 8
# Pixels to a metre of the shadows, and how far round each picture they are filmed: to either side, towards us and away from us, where the sun throws them.
SHADOW_DENSE = 60
ROUND, NEAR, AWAY = 0.9, 0.5, 2.6


@dataclass(frozen=True)
class Ground:
    """A piece of level ground from above, in metres."""

    left: float
    near: float
    wide: float
    deep: float


def ground_of(picture: Picture) -> Ground:
    left, near = picture.at + picture.left - ROUND, picture.ahead - NEAR
    far = picture.ahead + AWAY if picture.floor < 0 else min(picture.ahead + AWAY, PLATFORM["back"])
    return Ground(left, near, picture.right - picture.left + 2 * ROUND, far - near)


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


def one_below_the_other(read) -> numpy.ndarray:
    """The same for the pictures of the ground, of which there is one of each."""
    places, wide, high = lay_out_ground()
    sheet = numpy.zeros((high, wide, 3))
    for picture in CAST:
        shown = read(picture.name)
        top = places[picture.name]
        sheet[top:top + shown.shape[0], MARGIN:MARGIN + shown.shape[1]] = shown
    return sheet


def lay_out_ground() -> tuple[dict[str, int], int, int]:
    """Where each begins from the top, and how wide and how high all of it is."""
    places, down, widest = {}, MARGIN, 0
    for picture in CAST:
        wide, high = seen_from_above(picture)
        places[picture.name] = down
        down, widest = down + high + MARGIN, max(widest, wide)
    return places, -(-(widest + 2 * MARGIN) // 8) * 8, -(-down // 8) * 8


def seen_from_above(picture: Picture) -> tuple[int, int]:
    ground = ground_of(picture)
    return round(ground.wide * SHADOW_DENSE), round(ground.deep * SHADOW_DENSE)


def shadow(picture: Picture) -> dict:
    ground, (wide, deep), (places, sheet_wide, sheet_high) = ground_of(picture), seen_from_above(picture), lay_out_ground()
    return {
        "from": [ground.left, ground.near], "size": [ground.wide, ground.deep],
        "first": [MARGIN / sheet_wide, 1 - (places[picture.name] + deep) / sheet_high], "shows": [wide / sheet_wide, deep / sheet_high],
    }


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
            "shadow": shadow(picture),
        })
    return {"people": listed}
