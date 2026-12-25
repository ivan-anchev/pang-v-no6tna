"""Beds of soil under the trees with a kerb round them, and the grass that grows there, thinner where it is dark and trodden."""
import math
import random

import bpy
from mathutils import Matrix
from mathutils.noise import noise

from .blocks import Blocks, scatter
from .layout import PAVING, spot
from .materials import Nodes, linear, mean, stone
from .weeds import KINDS, load

# From left to right and from near to far.
BEDS = (
    ((-66, 54), (-44, 101)), ((-43, 43.5), (-25.5, 57)), ((-55, -30), (-46.5, 50)), ((-50, -41), (52, -31)), ((49.5, -26), (56, 40)), ((-1.2, 40), (12.5, 61)),
)
KERB, SOIL = 0.1, 0.07
# Tufts of grass on a square metre, and how wide the pieces are that go on one layer of the picture together.
TUFTS, PIECE = 26, 9.0


def build(collection) -> None:
    b = Blocks("beds", Matrix.Translation(spot((0, 0))), collection)
    kerb, earth = stone("kerb", "granular_concrete", 0x8F8B82, 1.5, varied=0.08, dirt=0.5, joints=(1.0, 3.0, 0.5)), soil()
    for (left, near), (right, far) in BEDS:
        b.box((left, right), (0, KERB), (-far, -near), kerb).box((left + 0.12, right - 0.12), (0, SOIL + KERB), (-far + 0.12, -near - 0.12), earth)
    b.finish()


def soil():
    """Earth with moss, dry stalks and old needles on it."""
    n = Nodes("soil")
    place = n.place()
    ground = n.times(n.scan("leafy_grass", "colour", place, 2.1), tuple(1 / a for a in mean("leafy_grass")))
    growing = n.between(n.noise(place, 0.6, 7, 0.65), 0.36, 0.58)
    tone = n.times(ground, n.mix(growing, linear(0x554836), linear(0x525A33)))
    return n.shade(n.add("ShaderNodeBsdfDiffuse", {"Color": n.times(tone, n.between(n.noise(place, 2.7, 6), 0.3, 0.7, 0.65, 1.2))}).outputs[0])


def build_grass(collection) -> None:
    scan, names = KINDS["grass"]
    tufts = load(scan, names)
    for material in {each.materials[0] for each in tufts}:
        fade(material)
    chance = random.Random(12)
    for (left, near), (right, far) in BEDS:
        for column in range(math.ceil((right - left) / PIECE)):
            for row in range(math.ceil((far - near) / PIECE)):
                x, y = left + column * PIECE, near + row * PIECE
                grow(collection, tufts, chance, (x, min(x + PIECE, right)), (y, min(y + PIECE, far)))


def grow(collection, tufts, chance: random.Random, across, ahead) -> None:
    stands = []
    for _ in range(round((across[1] - across[0]) * (ahead[1] - ahead[0]) * TUFTS)):
        at = spot((chance.uniform(across[0] + 0.15, across[1] - 0.15), chance.uniform(ahead[0] + 0.15, ahead[1] - 0.15)), PAVING + SOIL + KERB - 0.01)
        thick = 0.55 + noise(at * 0.35) + 0.5 * noise(at * 1.3)
        if chance.random() > thick:
            continue
        which = min(len(tufts) - 1, int(chance.random() ** 2.2 * len(tufts)))
        stands.append((tufts[which], Matrix.Translation(at) @ Matrix.Rotation(chance.random() * 6.3, 4, "Z") @ Matrix.Rotation(chance.uniform(-0.2, 0.2), 4, "X") @ Matrix.Scale(chance.uniform(0.45, 0.85) * (0.7 + 0.5 * min(1, thick)), 4)))
    if stands:
        scatter(collection, stands[0][1].translation, stands)


def fade(material: bpy.types.Material) -> None:
    """Grass of a town in May: greyer than the scan, and half dry here and there."""
    tree = material.node_tree
    plant = next(node for node in tree.nodes if node.type == "GROUP")
    plant.inputs["Saturation"].default_value *= 0.72
    dry = tree.nodes.new("ShaderNodeMapRange")
    dry.inputs["From Min"].default_value, dry.inputs["To Max"].default_value = 0.45, 0.8
    tree.links.new(tree.nodes.new("ShaderNodeObjectInfo").outputs["Random"], dry.inputs["Value"])
    tree.links.new(dry.outputs[0], plant.inputs["Dead Amount"])
