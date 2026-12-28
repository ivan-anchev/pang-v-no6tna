"""
Blocks of granite as a mason leaves them and years wear them: edges worn round unevenly and chipped, faces that aren't quite flat.
These are the ones the game draws itself, so each corner also says where it lies on the stone (`metres`), where its light is kept
(`light`), and how worn and how dirty it is there and how far below the top of its stone (`wear`).
"""
import math
import random

import bpy
import numpy
from mathutils import Matrix, Vector
from mathutils.noise import noise

# Metres between two corners of the mesh along a face.
STEP = 0.085
# The tone of mortar. Stones have one from 0 to 1.
MORTAR = 2.0
# Room round each face where the light is kept, in texels.
MARGIN = 3

SIDES = {"left": (0, -1), "right": (0, 1), "front": (1, -1), "back": (1, 1), "foot": (2, -1), "top": (2, 1)}


class Masonry:
    def __init__(self, name: str, material: bpy.types.Material, collection: bpy.types.Collection, seed: int):
        self.name, self.material, self.collection = name, material, collection
        self.random = random.Random(seed)
        self.points, self.normals, self.metres, self.wear, self.faces, self.sheets = [], [], [], [], [], []

    def block(self, frame: Matrix, x, up, out, *, worn=0.012, sides=("left", "right", "front", "back", "top", "foot"), dirt=0.0) -> "Masonry":
        """A block that fills these spans of `frame`. Only the `sides` that anyone can see are made. `dirt` is how black weather has made it, from 0 to 1, or how far at a height."""
        low = Vector((x[0], -out[1], up[0]))
        high = Vector((x[1], -out[0], up[1]))
        tone, offset = self.random.random(), Vector((self.random.random(), self.random.random(), self.random.random())) * 9
        for side in sides:
            self.face(frame, low, high, *SIDES[side], worn, tone, offset, dirt)
        return self

    def fill(self, frame: Matrix, x, up, out, *, sides) -> "Masonry":
        """Mortar in a joint. Its `wear` has a tone past any stone's, by which `granite` knows it."""
        low, high = Vector((x[0], -out[1], up[0])), Vector((x[1], -out[0], up[1]))
        for side in sides:
            self.face(frame, low, high, *SIDES[side], 0.001, MORTAR, Vector((self.random.random(), self.random.random(), 0)) * 9, 0.0)
        return self

    def face(self, frame: Matrix, low: Vector, high: Vector, axis: int, way: int, worn: float, tone: float, offset: Vector, dirt) -> None:
        a, b = [i for i in range(3) if i != axis]
        across, along = stops(high[a] - low[a], worn), stops(high[b] - low[b], worn)
        first = len(self.points)
        turn = frame.to_3x3()
        for v in along:
            for u in across:
                at = Vector((0, 0, 0))
                at[a], at[b], at[axis] = low[a] + u, low[b] + v, high[axis] if way > 0 else low[axis]
                point, normal, edge = self.weathered(at, low, high, worn, offset)
                world = frame @ point
                self.points.append(world)
                self.normals.append((turn @ normal).normalized())
                self.metres.append((point[a] + offset[a], point[b] + offset[b]))
                self.wear.append((tone, edge, dirt(point.z) if callable(dirt) else dirt, high.z - point.z))
        wide = len(across)
        for j in range(len(along) - 1):
            for i in range(wide - 1):
                q = first + j * wide + i
                # So that it faces out of the block.
                corners = (q, q + 1, q + wide + 1, q + wide)
                self.faces.append(corners if (way > 0) != (axis == 1) else tuple(reversed(corners)))
        self.sheets.append((first, across, along))

    def weathered(self, at: Vector, low: Vector, high: Vector, worn: float, offset: Vector) -> tuple[Vector, Vector, float]:
        """Where a point on the sharp block has ended up, which way the stone faces there, and how near an edge it is."""
        place = at + offset
        chip = max(0.0, noise(place * 5.5) - 0.42) * 2.2 + max(0.0, noise(place * 14) - 0.5)
        radius = min(worn * (0.75 + 0.5 * noise(place * 3)) + chip * 0.045, *((high[i] - low[i]) * 0.45 for i in range(3)))
        inner = Vector([min(max(at[i], low[i] + radius), high[i] - radius) for i in range(3)])
        out = at - inner
        normal = out.normalized()
        uneven = noise(place * 1.3) * 0.004 + noise(place * 5) * 0.0015
        edges = sorted(min(at[i] - low[i], high[i] - at[i]) for i in range(3))
        return inner + normal * (radius + uneven), normal, max(0.0, 1 - edges[1] / 0.06)

    def finish(self, atlas: int | None = None) -> bpy.types.Object:
        """Makes it. `atlas` is the side of the picture its light is kept in, for what the game draws stone by stone."""
        mesh = bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.points, [], self.faces)
        mesh.materials.append(self.material)
        corners = numpy.empty(len(mesh.loops), int)
        mesh.loops.foreach_get("vertex_index", corners)
        places = {"metres": numpy.array(self.metres)} | ({"light": self.pack(atlas)} if atlas else {})
        for name, values in places.items():
            layer = mesh.uv_layers.new(name=name)
            layer.data.foreach_set("uv", values[corners].astype("f").ravel())
        wear = mesh.attributes.new("wear", "FLOAT_COLOR", "POINT")
        wear.data.foreach_set("color", numpy.array(self.wear, "f").ravel())
        mesh.polygons.foreach_set("use_smooth", [True] * len(self.faces))
        mesh.normals_split_custom_set_from_vertices(self.normals)
        made = bpy.data.objects.new(self.name, mesh)
        self.collection.objects.link(made)
        return made

    def pack(self, atlas: int) -> numpy.ndarray:
        """Lays all faces out side by side in one square picture, in rows, as large as they fit."""
        sizes = [(across[-1], along[-1]) for _, across, along in self.sheets]
        scale = 400.0
        while (places := self.rows(sizes, scale, atlas)) is None:
            scale *= 0.985
            if scale < 1:
                raise ValueError(f"{len(sizes)} faces of {self.name} don't fit into {atlas} by {atlas}")
        print(f"{self.name}: {scale:.0f} texels of light a metre")
        light = numpy.empty((len(self.points), 2))
        for (first, across, along), (x, y, turned) in zip(self.sheets, places):
            for j, v in enumerate(along):
                for i, u in enumerate(across):
                    a, b = (v, u) if turned else (u, v)
                    light[first + j * len(across) + i] = ((x + a * scale) / atlas, (y + b * scale) / atlas)
        return light

    @staticmethod
    def rows(sizes, scale: float, atlas: int):
        places = [None] * len(sizes)
        lying = sorted(range(len(sizes)), key=lambda i: -min(sizes[i]))
        x = y = tall = 0.0
        for i in lying:
            long, short = max(sizes[i]) * scale + 2 * MARGIN, min(sizes[i]) * scale + 2 * MARGIN
            if x + long > atlas:
                x, y, tall = 0.0, y + tall, 0.0
            if y + short > atlas or long > atlas:
                return None
            places[i] = (x + MARGIN, y + MARGIN, sizes[i][1] > sizes[i][0])
            x += long
            tall = max(tall, short)
        return places


def stops(long: float, worn: float) -> list[float]:
    """Where along an edge the mesh has corners: close together where it is worn round, and evenly between."""
    near = [0.0, worn * 0.35, worn * 0.9, worn * 2.2]
    if long < worn * 6:
        return [long * i / 4 for i in range(5)]
    inner = long - 2 * near[-1]
    many = max(1, math.ceil(inner / STEP))
    return near + [near[-1] + inner * i / many for i in range(1, many)] + [long - each for each in reversed(near)]
