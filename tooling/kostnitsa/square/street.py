"""What stands about on the square: the tall lamp with its ring of discs, smaller lamps, flagpoles, and benches. The flags are the game's own, as they stir."""
import math

import bpy
from mathutils import Matrix, Vector

from .blocks import Blocks
from .layout import PAVING, spot
from .palette import of

TALL_LAMP = (19.25, 54)
# Smaller ones along the avenue on the left, and on the right.
LAMPS = ((-42, 38), (-41, 24), (-40, 11), (-39, -2), (-38, -16), (44, 18), (44, 2), (44, -14))
# Three with flags by the tower, and bare ones in front of the white hall.
FLAGGED = ((-36.5, 82), (-34.9, 81), (-33.3, 80))
POLES = ((20.4, 50), (21.9, 49.4), (23.4, 48.8))
POLE_TOP = 9.2
BENCHES = ((-37, 30, 1.45), (-36.5, 16, 1.5), (-35.5, 2, 1.55), (40, 8, -1.5), (40, -6, -1.55), (-10, -27, 0.05), (9, -28, -0.05))


def build_benches(collection) -> None:
    for x, ahead, turn in BENCHES:
        build_bench(collection, (x, ahead), turn)


def build_posts(collection) -> None:
    """What is so thin that the game draws it itself. In a picture of it, it would bend as the camera goes by."""
    build_tall_lamp(collection)
    for at in LAMPS:
        build_lamp(collection, at)
    for at in (*FLAGGED, *POLES):
        pole = Blocks("pole", Matrix.Translation(spot(at)), collection)
        high = POLE_TOP - PAVING
        pole.turned(Matrix(), [(0.13, 0), (0.13, 0.25), (0.07, 0.27), (0.06, high * 0.5), (0.035, high)], of("pole"), 14)
        pole.turned(Matrix.Translation((0, 0, high)), [(0.02, 0), (0.06, 0.05), (0.06, 0.09), (0.02, 0.14)], of("pole"), 12).finish(True)
    bpy.context.view_layer.update()
    join(collection, "posts")


def build_tall_lamp(collection) -> None:
    """Eight discs in a ring round the head of a post, each in two tiers and dark underneath."""
    top, ring = 17.95 - PAVING, 1.82
    b = Blocks("tall lamp", Matrix.Translation(spot(TALL_LAMP)), collection)
    b.turned(Matrix(), [(0.24, 0), (0.24, 1.1), (0.19, 1.15), (0.16, top * 0.5), (0.12, top)], of("painted steel"), 20)
    for i in range(8):
        turn = Matrix.Rotation(i / 8 * math.tau, 4, "Z")
        disc = turn @ Matrix.Translation((ring, 0, top - 0.6))
        b.turned(disc, [(0.5, 0.0), (0.56, 0.02), (0.56, 0.27), (0.53, 0.29), (0.5, 0.3), (0.5, 0.32), (0.52, 0.34), (0.52, 0.56), (0.47, 0.6), (0.1, 0.63)], of("steel"), 32)
        b.wheel(disc, (0, 0.46), (-0.012, 0.0), of("dark"), 28)
        b.tube([turn @ Vector((0.05, 0, top - 0.1)), turn @ Vector((ring - 0.5, 0, top - 0.05))], [0.035, 0.035], of("painted steel"))
        b.tube([turn @ Vector((0.05, 0, top - 0.55)), turn @ Vector((ring - 0.5, 0, top - 0.3))], [0.02, 0.02], of("painted steel"))
    b.finish(True).data.set_sharp_from_angle(angle=0.6)


def build_lamp(collection, at) -> None:
    """A post with a white globe on either side."""
    b = Blocks("lamp", Matrix.Translation(spot(at)), collection)
    b.turned(Matrix(), [(0.14, 0), (0.14, 0.5), (0.08, 0.55), (0.06, 4.5), (0.05, 4.6)], of("dark"), 14)
    b.tube([Vector((0, -0.6, 4.5)), Vector((0, 0.6, 4.5))], [0.035, 0.035], of("dark"))
    for y in (-0.6, 0.6):
        globe = [(0.23 * math.sin(k / 12 * math.pi) + 0.005, 0.23 - 0.23 * math.cos(k / 12 * math.pi)) for k in range(13)]
        b.turned(Matrix.Translation((0, y, 4.55)), globe, of("globe"), 20)
    b.finish(True).data.set_sharp_from_angle(angle=0.6)


def join(collection, name: str) -> None:
    """Makes one thing of everything in there."""
    things = list(collection.objects)
    with bpy.context.temp_override(active_object=things[0], selected_editable_objects=things, selected_objects=things):
        bpy.ops.object.join()
    things[0].name = name


def build_bench(collection, at, turn: float) -> None:
    b = Blocks("bench", Matrix.Translation(spot(at)) @ Matrix.Rotation(turn, 4, "Z"), collection)
    for i in range(4):
        b.box((-0.95, 0.95), (0.43, 0.47), (-0.24 + i * 0.12, -0.14 + i * 0.12), of("brown frame"))
    for i in range(3):
        b.box((-0.95, 0.95), (0.56 + i * 0.13, 0.66 + i * 0.13), (-0.31 - i * 0.03, -0.28 - i * 0.03), of("brown frame"))
    for x in (-0.75, 0.68):
        b.box((x, x + 0.07), (0, 0.43), (-0.25, 0.2), of("plinth"))
        b.box((x, x + 0.05), (0.4, 0.95), (-0.37, -0.31), of("dark"))
    b.finish()
