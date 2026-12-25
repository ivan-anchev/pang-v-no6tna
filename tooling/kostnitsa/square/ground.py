"""The square itself: slabs of concrete, asphalt round it, and lawns under the trees."""
import bpy
from mathutils import Matrix, Vector

from .blocks import Blocks
from .layout import PAVING, spot
from .materials import stone

LAWNS = (((-66, 54), (-40, 101)), ((-55, -30), (-46.5, 50)), ((-50, -41), (52, -31)), ((49.5, -26), (56, 40)), ((5, 40), (12.5, 52)))


def build(collection) -> None:
    b = Blocks("square", Matrix.Translation(spot((0, 0))), collection)
    paving = stone("square paving", "concrete_pavement", 0x918F88, 3.0, bump=0.01, varied=0.0, streaks=0.0, blotches=0.3, dirt=0.4, joints=(1.5, 1.0, 0.55), lying=True)
    asphalt = stone("asphalt", "asphalt_04", 0x6A6967, 3.0, bump=0.01, varied=0.0, blotches=0.2, dirt=0.4)
    kerb = stone("kerb", "granular_concrete", 0x8F8B82, 1.5, varied=0.08, dirt=0.4)
    grass = stone("lawn", "leafy_grass", 0x53682E, 2.5, bump=0.06, varied=0.0, blotches=0.3, dirt=0.3)
    b.box((-300, 300), (-0.3, -0.02), (-300, 300), asphalt)
    b.box((-46, 48), (-0.2, 0.0), (-83, 31), paving)
    for (left, near), (right, far) in LAWNS:
        b.box((left, right), (0, 0.1), (-far, -near), kerb).box((left + 0.15, right - 0.15), (0, 0.13), (-far + 0.15, -near - 0.15), grass)
    b.finish()
