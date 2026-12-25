"""What the wind has left on the platform: a few dry leaves, petals of the chestnut and small stones, more of them in the joints and against the steps."""
import math
import random

import bpy
from mathutils import Matrix, Vector

from .layout import PLATFORM
from .materials import linear, plain
from .memorial import RISE, STEPS, TREAD
from .weeds import Merged

PETAL = (0xC9BEA8, 0xB8A98B, 0x9C8968, 0x7C6A50)
STONE = (0x8B877D, 0x6E6A62, 0xA39E92)
# How far to either side of the middle it lies.
WIDE = 9
LEAVES, SMALL = 30, 330
# How the scan of the leaves lies: three side by side in two rows.
SCANNED = (3, 2)


def build(collection) -> None:
    chance = random.Random(31)
    build_leaves(collection, chance)
    points, faces, colours = [], [], []
    for _ in range(SMALL):
        frame = Matrix.Translation(where(chance)) @ Matrix.Rotation(chance.random() * math.tau, 4, "Z")
        (own, sides), colour = (petal(chance), chance.choice(PETAL)) if chance.random() < 0.6 else (pebble(chance), chance.choice(STONE))
        first, tone = len(points), chance.uniform(0.7, 1.05)
        points.extend(frame @ Vector(point) for point in own)
        faces.extend(tuple(first + i for i in face) for face in sides)
        colours.extend([(*(part * tone for part in linear(colour)), 1)] * len(own))
    mesh = bpy.data.meshes.new("litter")
    mesh.from_pydata(points, [], faces)
    mesh.color_attributes.new("own", "FLOAT_COLOR", "CORNER").data.foreach_set("color", [part for face in faces for i in face for part in colours[i]])
    collection.objects.link(bpy.data.objects.new("litter", mesh))


def build_leaves(collection, chance: random.Random) -> None:
    lying = Merged("leaves")
    dry = plain("dry leaves", 0x6B4A2C)
    for _ in range(LEAVES):
        lying.add(leaf(chance, dry), Matrix.Translation(where(chance)) @ Matrix.Rotation(chance.random() * math.tau, 4, "Z") @ Matrix.Rotation(chance.uniform(-0.06, 0.06), 4, "X"))
    lying.finish(collection)


def where(chance: random.Random) -> Vector:
    front, back = PLATFORM["front"], 7.0
    x = chance.uniform(-WIDE, WIDE)
    if chance.random() < 0.3:
        course = chance.randrange(STEPS)
        return Vector((x, front - course * TREAD - chance.random() ** 3 * 0.5 - 0.03, -(course + 1) * RISE + 0.003))
    return Vector((x, chance.uniform(front + 0.05, back), 0.003))


def leaf(chance: random.Random, material) -> bpy.types.Mesh:
    """One of the scanned leaves. It lies nearly flat, and its rim has lifted here and there as it dried."""
    across, along = 5, 7
    column, row = chance.randrange(SCANNED[0]), chance.randrange(SCANNED[1])
    long = chance.uniform(0.045, 0.1)
    wide = long * SCANNED[1] / SCANNED[0] * chance.uniform(0.75, 1.0)
    fold, turned, phase = chance.uniform(0.0, 0.14), chance.uniform(0.0, 0.16), chance.random() * math.tau
    points, places = [], []
    for j in range(along):
        for i in range(across):
            u, v = i / (across - 1), j / (along - 1)
            x, y = 2 * u - 1, 2 * v - 1
            rim = max(0.0, math.hypot(x, y) - 0.45)
            up = fold * abs(x) + turned * rim * (1 + math.sin(3 * math.atan2(y, x) + phase))
            points.append((x * wide / 2, y * long / 2, up * wide))
            places.append(((column + u) / SCANNED[0], (row + v) / SCANNED[1]))
    faces = [(q, q + 1, q + across + 1, q + across) for j in range(along - 1) for i in range(across - 1) for q in (j * across + i,)]
    mesh = bpy.data.meshes.new("leaf")
    mesh.from_pydata(points, [], faces)
    mesh.uv_layers.new(name="leaf").data.foreach_set("uv", [part for face in faces for i in face for part in places[i]])
    mesh.materials.append(material)
    return mesh


def petal(chance: random.Random):
    """Too small for more than its outline, and nearly flat."""
    half, slim, up = chance.uniform(0.005, 0.011), chance.uniform(0.45, 0.8), chance.uniform(0.0, 0.25)
    rim = [(math.cos(a) * half * chance.uniform(0.75, 1.1), math.sin(a) * half * slim * chance.uniform(0.75, 1.1), up * half * max(0.0, math.cos(a - 1))) for a in (0.0, 1.0, 2.0, 3.1, 4.2, 5.2)]
    return [*rim, (0, 0, 0.0004)], [(i, (i + 1) % 6, 6) for i in range(6)]


def pebble(chance: random.Random):
    half = chance.uniform(0.003, 0.009)
    points = [(math.cos(a) * half * chance.uniform(0.7, 1.1) * wide, math.sin(a) * half * chance.uniform(0.7, 1.1) * wide, up * half) for up, wide in ((0, 0.9), (0.55, 0.8)) for a in (0.2, 1.3, 2.4, 3.5, 4.5, 5.6)] + [(0, 0, half * 0.8)]
    return points, [(i, (i + 1) % 6, 6 + (i + 1) % 6, 6 + i) for i in range(6)] + [(6 + i, 6 + (i + 1) % 6, 12) for i in range(6)]
