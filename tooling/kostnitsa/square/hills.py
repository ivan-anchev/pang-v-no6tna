"""Wooded hills round the town, about half a kilometre off."""
import math
import random

import bpy
from mathutils import Matrix, Vector
from mathutils.noise import fractal, noise

from .blocks import scatter
from .layout import GROUND
from .materials import Nodes, linear

NEAREST, FURTHEST = 330, 900
# How far apart the trees stand, in metres.
APART = 4.2
SPECIES = 6
# How many clusters of leaves the crown of one has.
CLUSTERS = 70


def ridge(way: float) -> float:
    """How high the hills stand over the square, as an angle, by which way one looks: 0 ahead, a quarter turn to the right. On the photo it is 8.5 degrees on the right."""
    right = math.exp(-(((way - 0.75) / 0.62) ** 2))
    return 0.075 + 0.075 * right + 0.02 * noise(Vector((math.cos(way) * 2.2, math.sin(way) * 2.2, 4)))


def height(x: float, y: float) -> float:
    far = math.hypot(x, y)
    climb = min(1, max(0, (far - NEAREST) / 330))
    climb = climb * climb * (3 - 2 * climb)
    return GROUND + math.tan(ridge(math.atan2(x, y))) * 640 * climb + fractal(Vector((x, y, 0)) / 90, 0.6, 2.2, 4) * 9 * climb


def build(collection) -> None:
    build_slopes(collection)
    trees = [woodland_tree(i) for i in range(SPECIES * 2)]
    chance = random.Random(7)
    stands = []
    x = -FURTHEST
    while x < FURTHEST:
        y = -FURTHEST
        while y < FURTHEST:
            at = Vector((x + chance.uniform(-1, 1) * APART * 0.5, y + chance.uniform(-1, 1) * APART * 0.5, 0))
            y += APART
            # Only what faces the square, up to the ridge.
            if not NEAREST + 20 < at.length < 700:
                continue
            at.z = height(at.x, at.y)
            # Trees of a kind stand together.
            kind = int((noise(at / 70) * 0.5 + 0.5) * SPECIES + chance.uniform(-1.2, 1.2)) % SPECIES
            size = chance.uniform(0.28, 0.6) + 0.5 * chance.random() ** 4
            stands.append((trees[kind * 2 + chance.randrange(2)], Matrix.Translation(at) @ Matrix.Rotation(chance.random() * 6.3, 4, "Z") @ Matrix.Diagonal((size, size, size * chance.uniform(0.85, 1.5), 1))))
        x += APART
    scatter(collection, Vector((0, 0, 0)), stands)


def build_slopes(collection) -> None:
    rings, spokes = 60, 240
    points = []
    for i in range(rings):
        far = 260 + (FURTHEST - 260) * i / (rings - 1)
        for k in range(spokes):
            x, y = math.sin(k / spokes * math.tau) * far, math.cos(k / spokes * math.tau) * far
            points.append((x, y, height(x, y)))
    faces = [(i * spokes + k, i * spokes + (k + 1) % spokes, (i + 1) * spokes + (k + 1) % spokes, (i + 1) * spokes + k) for i in range(rings - 1) for k in range(spokes)]
    mesh = bpy.data.meshes.new("slopes")
    mesh.from_pydata(points, [], faces)
    n = Nodes("undergrowth")
    mesh.materials.append(n.shade(n.add("ShaderNodeBsdfDiffuse", {"Color": n.mix(n.noise(n.place(), 0.05), linear(0x1F2714), linear(0x3A4022))}).outputs[0]))
    collection.objects.link(bpy.data.objects.new("slopes", mesh))


GREENS = ((0x6B7F35, 0x8FA250), (0x79883F, 0x9CAB5C), (0x586E34, 0x768A47), (0x757A3F, 0x959A54), (0x65783D, 0x859850), (0x556834, 0x708443))
# What they turn to towards the top of the hill, by how much, and between which heights in metres.
HIGH_UP, TURNS, FROM, TO = 0x6A7253, 0.42, 20, 90


def woodland_tree(which: int) -> bpy.types.Mesh:
    """A tree as it looks from half a kilometre: branches, and leaves in clusters of half a metre."""
    chance = random.Random(which + 300)
    high = chance.uniform(11, 15)
    points, faces, of = [], [], []
    # A few boughs that each hold up a part of the crown, so that none is round.
    boughs = [Vector((chance.gauss(0, 0.13), chance.gauss(0, 0.13), chance.uniform(-0.2, 0.2))) * high for _ in range(5)]
    lumps = []
    for i in range(CLUSTERS):
        z = 1 - 2 * (i + 0.5) / CLUSTERS
        flat = math.sqrt(1 - z * z)
        way = Vector((math.cos(i * 2.4) * flat, math.sin(i * 2.4) * flat, z))
        lumps.append((Vector((0, 0, high * 0.6)) + boughs[i % len(boughs)] + Vector((way.x * 0.16, way.y * 0.16, way.z * 0.25)) * high * chance.uniform(0.35, 1.12), high * chance.uniform(0.04, 0.12)))
    for at, size in lumps:
        for _ in range(90):
            way = Vector((chance.gauss(0, 1), chance.gauss(0, 1), chance.gauss(0.3, 1))).normalized()
            middle = at + way * size * chance.random() ** 0.4
            facing = (way + Vector((chance.uniform(-1, 1), chance.uniform(-1, 1), chance.uniform(-0.4, 1))) * 0.8).to_track_quat("Z", "Y").to_matrix()
            half = chance.uniform(0.1, 0.24)
            first = len(points)
            points += [middle + facing @ Vector((x * half, y * half, bend * half)) for x, y, bend in ((-1, -0.7, 0), (0.2, -1, 0.35), (1, 0.1, 0), (0.3, 1, -0.3), (-0.8, 0.7, 0.2))]
            faces.append(tuple(first + i for i in range(5)))
            of.append(0)
    for at, _ in [(Vector((0, 0, high * 0.75)), 0), *lumps[::3]]:
        first = len(points)
        start = Vector((0, 0, min(at.z * 0.75, high * 0.45)))
        points += [start + Vector((0.12, 0, 0)), start - Vector((0.12, 0, 0)), at] if at.xy.length else [Vector((0.2, 0, 0)), Vector((-0.2, 0, 0)), at]
        faces.append((first, first + 1, first + 2))
        of.append(1)
    mesh = bpy.data.meshes.new("woodland tree")
    mesh.from_pydata(points, [], faces)
    for material in (woodland_leaves(which // 2), woodland_bark()):
        mesh.materials.append(material)
    mesh.polygons.foreach_set("material_index", of)
    return mesh


def woodland_leaves(species: int) -> bpy.types.Material:
    name = f"woodland leaves {species}"
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    dark, light = GREENS[species]
    n = Nodes(name)
    tone = n.mix(n.math("ADD", n.math("MULTIPLY", n.island(), 0.4), n.math("MULTIPLY", n.add("ShaderNodeObjectInfo").outputs["Random"], 0.6)), linear(dark), linear(light))
    up = n.add("ShaderNodeMapRange", {"Value": n.add("ShaderNodeSeparateXYZ", {"Vector": n.add("ShaderNodeNewGeometry").outputs["Position"]}).outputs["Z"], "From Min": FROM, "From Max": TO, "To Max": TURNS})
    tone = n.mix(up.outputs[0], tone, linear(HIGH_UP))
    return n.shade(n.blend(0.48, n.add("ShaderNodeBsdfDiffuse", {"Color": tone}).outputs[0], n.add("ShaderNodeBsdfTranslucent", {"Color": tone}).outputs[0]))


def woodland_bark() -> bpy.types.Material:
    name = "woodland bark"
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    n = Nodes(name)
    return n.shade(n.add("ShaderNodeBsdfDiffuse", {"Color": linear(0x6A5D4C)}).outputs[0])
