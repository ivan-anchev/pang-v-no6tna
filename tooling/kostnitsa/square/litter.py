"""What the wind has left on the platform: petals of the chestnut, bits of dry leaves and small stones, more of them in the joints and against the steps."""
import math
import random

import bpy
from mathutils import Matrix, Vector

from .layout import PLATFORM
from .materials import linear
from .memorial import RISE, STEPS, TREAD

PETAL = (0xD9CDB4, 0xCDBB98, 0xB79F78)
LEAF = (0x6B4A2C, 0x7E5C34, 0x4D3A26, 0x8A7440)
STONE = (0x8B877D, 0x6E6A62, 0xA39E92)
# How far to either side of the middle it lies.
WIDE = 9


def build(collection) -> None:
    chance = random.Random(31)
    points, faces, colours = [], [], []

    def add(shape, frame: Matrix, colour: int) -> None:
        first, tone = len(points), chance.uniform(0.75, 1.1)
        points.extend(frame @ Vector(point) for point in shape[0])
        faces.extend(tuple(first + i for i in face) for face in shape[1])
        colours.extend([(*(part * tone for part in linear(colour)), 1)] * len(shape[0]))

    for _ in range(420):
        kind = chance.random()
        frame = Matrix.Translation(where(chance)) @ Matrix.Rotation(chance.random() * math.tau, 4, "Z") @ Matrix.Rotation(chance.uniform(-0.25, 0.25), 4, "X")
        if kind < 0.5:
            add(blade(chance.uniform(0.007, 0.013), 0.8, chance.uniform(0.1, 0.5)), frame, chance.choice(PETAL))
        elif kind < 0.72:
            add(blade(chance.uniform(0.012, 0.034), 0.45, chance.uniform(0.2, 0.9)), frame, chance.choice(LEAF))
        else:
            add(pebble(chance), frame, chance.choice(STONE))
    mesh = bpy.data.meshes.new("litter")
    mesh.from_pydata(points, [], faces)
    mesh.color_attributes.new("own", "FLOAT_COLOR", "CORNER").data.foreach_set("color", [part for face in faces for i in face for part in colours[i]])
    collection.objects.link(bpy.data.objects.new("litter", mesh))


def where(chance: random.Random) -> Vector:
    front, back = PLATFORM["front"], 7.0
    x = chance.uniform(-WIDE, WIDE)
    if chance.random() < 0.3:
        course = chance.randrange(STEPS)
        return Vector((x, front - course * TREAD - chance.random() ** 3 * 0.5 - 0.02, -(course + 1) * RISE + 0.002))
    return Vector((x, chance.uniform(front + 0.05, back), 0.002))


def blade(half: float, slim: float, curl: float):
    """A petal or a scrap of leaf, its ends curled up."""
    points = [(x * half, y * half * slim * (1 - 0.6 * abs(x)), curl * half * x * x + 0.15 * half * y * y) for x in (-1, -0.5, 0, 0.5, 1) for y in (-1, 0, 1)]
    faces = [(i * 3 + k, i * 3 + 3 + k, i * 3 + 4 + k, i * 3 + 1 + k) for i in range(4) for k in range(2)]
    return points, faces


def pebble(chance: random.Random):
    half = chance.uniform(0.003, 0.009)
    points = [(math.cos(a) * half * chance.uniform(0.7, 1.1) * wide, math.sin(a) * half * chance.uniform(0.7, 1.1) * wide, up * half) for up, wide in ((0, 0.9), (0.55, 0.8)) for a in (0.2, 1.3, 2.4, 3.5, 4.5, 5.6)] + [(0, 0, half * 0.8)]
    return points, [(i, (i + 1) % 6, 6 + (i + 1) % 6, 6 + i) for i in range(6)] + [(6 + i, 6 + (i + 1) % 6, 12) for i in range(6)]
