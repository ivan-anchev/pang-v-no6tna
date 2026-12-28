"""Collects blocks, wheels and slopes that share a frame into one object, which keeps Blender quick."""
import math
import random
from functools import cache

import bpy
from mathutils import Matrix, Vector


def scatter(collection: bpy.types.Collection, foot: Vector, stands: list[tuple[bpy.types.Mesh, Matrix]]) -> None:
    """Stands many copies of a few meshes, each somewhere of its own. One object holds all of a kind, as Blender is slow with thousands. It counts as standing at `foot`."""
    kinds: dict[bpy.types.Mesh, list[Matrix]] = {}
    for mesh, where in stands:
        kinds.setdefault(mesh, []).append(where)
    for mesh, places in kinds.items():
        parts = [where.decompose() for where in places]
        points = bpy.data.meshes.new(f"{mesh.name} places")
        points.from_pydata([at - foot for at, _, _ in parts], [], [])
        points.attributes.new("turn", "QUATERNION", "POINT").data.foreach_set("value", [each for _, turn, _ in parts for each in turn])
        points.attributes.new("size", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", [each for _, _, size in parts for each in size])
        host = bpy.data.objects.new(points.name, points)
        host.location = foot
        collection.objects.link(host)
        host.modifiers.new("copies", "NODES").node_group = copies_of(mesh)


@cache
def copies_of(mesh: bpy.types.Mesh) -> bpy.types.NodeTree:
    """Puts one of `mesh` on every point, turned and sized as the point says."""
    pattern = bpy.data.objects.new(mesh.name, mesh)
    tree = bpy.data.node_groups.new(f"copies of {mesh.name}", "GeometryNodeTree")
    for way in ("INPUT", "OUTPUT"):
        tree.interface.new_socket("Geometry", in_out=way, socket_type="NodeSocketGeometry")
    node = tree.nodes.new
    info, copies = node("GeometryNodeObjectInfo"), node("GeometryNodeInstanceOnPoints")
    info.inputs["Object"].default_value, info.inputs["As Instance"].default_value = pattern, True
    tree.links.new(node("NodeGroupInput").outputs[0], copies.inputs["Points"])
    tree.links.new(info.outputs["Geometry"], copies.inputs["Instance"])
    for name, kind, socket in (("turn", "QUATERNION", "Rotation"), ("size", "FLOAT_VECTOR", "Scale")):
        given = node("GeometryNodeInputNamedAttribute")
        given.data_type, given.inputs["Name"].default_value = kind, name
        tree.links.new(given.outputs["Attribute"], copies.inputs[socket])
    tree.links.new(copies.outputs[0], node("NodeGroupOutput").inputs[0])
    return tree


class Blocks:
    """Each call adds a piece in the frame's own metres: `x` along it, `up`, and `out` towards us."""

    def __init__(self, name: str, frame: Matrix, collection: bpy.types.Collection, seed: int = 1959):
        self.name, self.frame, self.collection = name, frame, collection
        self.random = random.Random(seed)
        self.points, self.faces, self.of, self.materials = [], [], [], []

    def box(self, x, up, out, material, frame: Matrix | None = None) -> "Blocks":
        corners = [Vector((a, -b, c)) for c in up for b in (out[1], out[0]) for a in x]
        return self.piece(corners, [(0, 1, 5, 4), (3, 2, 6, 7), (2, 0, 4, 6), (1, 3, 7, 5), (4, 5, 7, 6), (2, 3, 1, 0)], material, frame)

    def wheel(self, frame: Matrix, radii, depths, material, sides=48) -> "Blocks":
        """A ring round z of `frame`, from one radius and height to another."""
        (inner, outer), (low, high) = radii, depths
        points, faces = [], []
        for i in range(sides):
            cos, sin = math.cos(i / sides * math.tau), math.sin(i / sides * math.tau)
            points += [Vector((cos * r, sin * r, d)) for r, d in ((inner, low), (outer, low), (outer, high), (inner, high))]
            a, b = i * 4, (i + 1) % sides * 4
            faces += [(a + k, b + k, b + (k + 1) % 4, a + (k + 1) % 4) for k in range(4) if inner > 0 or k != 3]
        return self.piece(points, faces, material, frame)

    def turned(self, frame: Matrix, profile, material, sides=32) -> "Blocks":
        """Something turned on a lathe round z of `frame`: a list of radii and heights, from the bottom up."""
        points = [Vector((math.cos(i / sides * math.tau) * r, math.sin(i / sides * math.tau) * r, z)) for r, z in profile for i in range(sides)]
        faces = [(row * sides + i, row * sides + (i + 1) % sides, (row + 1) * sides + (i + 1) % sides, (row + 1) * sides + i) for row in range(len(profile) - 1) for i in range(sides)]
        faces += [tuple(reversed(range(sides))), tuple(range((len(profile) - 1) * sides, len(profile) * sides))]
        return self.piece(points, faces, material, frame)

    def tube(self, points, radii, material, sides=8) -> "Blocks":
        """A pipe through some points."""
        rings, faces = [], []
        for i, at in enumerate(points):
            way = (points[min(i + 1, len(points) - 1)] - points[max(i - 1, 0)]).normalized()
            side = way.orthogonal().normalized()
            other = way.cross(side)
            rings += [at + (side * math.cos(k / sides * math.tau) + other * math.sin(k / sides * math.tau)) * radii[i] for k in range(sides)]
        for i in range(len(points) - 1):
            faces += [(i * sides + k, i * sides + (k + 1) % sides, (i + 1) * sides + (k + 1) % sides, (i + 1) * sides + k) for k in range(sides)]
        return self.piece(rings, faces, material)

    def piece(self, points, faces, material, frame: Matrix | None = None) -> "Blocks":
        first = len(self.points)
        self.points += [frame @ p for p in points] if frame else points
        self.faces += [tuple(first + i for i in face) for face in faces]
        if material not in self.materials:
            self.materials.append(material)
        self.of += [self.materials.index(material)] * len(faces)
        return self

    def finish(self, smooth: bool = False) -> bpy.types.Object:
        mesh = bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.points, [], self.faces)
        for material in self.materials:
            mesh.materials.append(material)
        mesh.polygons.foreach_set("material_index", self.of)
        if smooth:
            mesh.polygons.foreach_set("use_smooth", [True] * len(self.faces))
        made = bpy.data.objects.new(self.name, mesh)
        made.matrix_world = self.frame
        self.collection.objects.link(made)
        return made
