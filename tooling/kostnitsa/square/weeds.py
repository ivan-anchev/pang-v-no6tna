"""Grass and dandelions from scans that have taken root in the joints of the steps, where rain runs to and nobody treads."""
import random

import bpy
from mathutils import Matrix, Vector

from . import materials
from .layout import COPING, PLATFORM, square_to
from .memorial import PLINTH_CORNER, PLINTH_FROM, PLINTH_TO, RISE, STEPS, TREAD

# Which scans, and which plants of each, from small ones to large ones.
KINDS = {"grass": ("grass_medium_01", ("tiny_a", "tiny_d", "tiny_f", "small_b", "small_a", "mid_c", "mid_b")), "dandelions": ("dandelion_01", ("d", "c", "b"))}


def build(collection) -> None:
    for kind, (scan, names) in KINDS.items():
        chance = random.Random(len(scan))
        plants = load(scan, names)
        merged = Merged(kind)
        for at, room in places(chance, 90 if kind == "grass" else 16):
            size = min(len(plants) - 1, int(chance.random() ** 1.6 * room * len(plants)))
            turn = Matrix.Rotation(chance.uniform(-0.35, 0.1), 4, "X") @ Matrix.Rotation(chance.random() * 6.3, 4, "Z")
            merged.add(plants[size], Matrix.Translation(at) @ turn @ Matrix.Scale(chance.uniform(0.6, 1.0), 4))
        merged.finish(collection)


def load(scan: str, names) -> list[bpy.types.Mesh]:
    wanted = [f"{scan}_{name}_LOD2" for name in names]
    with bpy.data.libraries.load(str(materials.SCANS / scan / f"{scan}.blend")) as (_, here):
        here.objects = wanted
    return [each.data for each in here.objects]


def places(chance: random.Random, many: int):
    """At the foot of each step, a few along the edge of the floor and round the monument, and how much room there is, from 0 to 1."""
    left, right, front = PLATFORM["left"] + 3.2, PLATFORM["right"] - 1, PLATFORM["front"]
    round_it = square_to(PLINTH_CORNER)
    for _ in range(many):
        x, where = chance.uniform(left, min(right, 14)), chance.random()
        if where < 0.78:
            course = chance.randrange(STEPS)
            yield Vector((x, front - course * TREAD - 0.004, -(course + 1) * RISE - 0.004)), 1.0
        elif where < 0.88:
            yield Vector((x, front + COPING, -0.004)), 0.4
        else:
            yield round_it @ Vector((chance.uniform(PLINTH_FROM, PLINTH_TO), PLINTH_FROM - 0.01, 0.03)), 0.8


class Merged:
    """Many plants of one kind in one mesh."""

    def __init__(self, name: str):
        self.name, self.points, self.faces, self.places, self.material = name, [], [], [], None

    def add(self, plant: bpy.types.Mesh, stand: Matrix) -> None:
        first = len(self.points)
        self.points += [stand @ point.co for point in plant.vertices]
        self.faces += [tuple(first + i for i in face.vertices) for face in plant.polygons]
        self.places += [tuple(place.uv) for place in plant.uv_layers[0].data]
        self.material = plant.materials[0]

    def finish(self, collection) -> None:
        mesh = bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.points, [], self.faces)
        mesh.uv_layers.new(name="leaf").data.foreach_set("uv", [number for place in self.places for number in place])
        mesh.materials.append(self.material)
        mesh.polygons.foreach_set("use_smooth", [True] * len(self.faces))
        collection.objects.link(bpy.data.objects.new(self.name, mesh))
