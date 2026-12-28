"""Trees grown from a trunk to where their leaves are, and spruces."""
import math
import random

import bpy
from mathutils import Matrix, Vector
from mathutils.noise import noise

from .blocks import Blocks, scatter
from .layout import spot
from .materials import Nodes, linear, stone

# Turning by this much each time never lines two leaves up.
GOLDEN = 2.39996
# Where a spruce stands on its own, with a bush right in front of it.
BEHIND_THE_BUSH = (1.6, 58)


def leaf_material(name: str, dark: int, light: int, shine: int) -> bpy.types.Material:
    """Leaves, waxy above and lit through from behind. Each leaf, each shoot and each bough has its own green, and a few leaves have gone yellow."""
    n = Nodes(name)
    leaf, spot_on_tree = n.island(), n.add("ShaderNodeNewGeometry").outputs["Position"]
    bough = n.between(n.noise(spot_on_tree, 0.75, 4, 0.6), 0.34, 0.66)
    share = n.math("ADD", n.math("MULTIPLY", leaf, 0.4), n.math("ADD", n.math("MULTIPLY", n.add("ShaderNodeObjectInfo").outputs["Random"], 0.3), n.math("MULTIPLY", bough, 0.3)))
    tone = n.mix(share, linear(dark), linear(light))
    # The young growth of some boughs is yellower, and the old in the shade of others bluer.
    tone = n.times(tone, n.mix(n.between(n.noise(spot_on_tree, 1.6, 5, 0.65), 0.36, 0.64), (0.8, 0.9, 1.05), (1.24, 1.12, 0.78)))
    tone = n.mix(n.between(leaf, 0.965, 0.985), tone, linear(0x9A8B3E))
    surface = n.add("ShaderNodeBsdfPrincipled", {"Base Color": tone, "Roughness": 0.42, "Specular IOR Level": 0.4}).outputs[0]
    through = n.add("ShaderNodeBsdfTranslucent", {"Color": n.mix(0.6, tone, linear(shine))}).outputs[0]
    return n.shade(n.blend(0.38, surface, through))


def petal_material() -> bpy.types.Material:
    n = Nodes("petals")
    tone = n.mix(n.island(), linear(0xFBF8EE), linear(0xF1E8D6))
    return n.shade(n.blend(0.3, n.add("ShaderNodeBsdfDiffuse", {"Color": tone}).outputs[0], n.add("ShaderNodeBsdfTranslucent", {"Color": tone}).outputs[0]))


class Shoot:
    """The end of a twig with its leaves, as one mesh that a tree uses thousands of times. z is the way it grows."""

    def __init__(self, seed: int):
        self.random = random.Random(seed)
        self.points, self.faces, self.of = [], [], []

    def leaflet(self, frame: Matrix, long: float, wide: float, *, widest=0.62, droop=0.25, fold=0.25) -> None:
        """A blade along x of `frame`, folded along its rib and hanging at its tip."""
        first = len(self.points)
        steps = (0.0, 0.3, widest, 0.86, 1.0)
        for t, share in zip(steps, (0.12, 0.62, 1.0, 0.62, 0.0)):
            down = -droop * long * t * t
            half = share * wide / 2
            self.points += [frame @ Vector((t * long, -half, down + fold * half)), frame @ Vector((t * long, 0, down)), frame @ Vector((t * long, half, down + fold * half))]
        for i in range(len(steps) - 1):
            a = first + i * 3
            self.faces += [(a, a + 3, a + 4, a + 1), (a + 1, a + 4, a + 5, a + 2)]
            self.of += [0, 0]

    def palmate(self, frame: Matrix, size: float) -> None:
        """Seven fingers from the end of a stalk, as a horse chestnut has."""
        for i in range(7):
            long = size * (1 - 0.13 * abs(i - 3)) * self.random.uniform(0.9, 1.1)
            tilt = Matrix.Rotation(self.random.uniform(0.05, 0.3), 4, "Y")
            self.leaflet(frame @ Matrix.Rotation((i - 3) * 0.62, 4, "Z") @ tilt, long, long * 0.36, droop=self.random.uniform(0.2, 0.5))

    def candle(self, high: float) -> None:
        """An upright cone of small white flowers."""
        for i in range(90):
            t = (i + 0.5) / 90
            turn = i * GOLDEN
            out = high * 0.2 * (1 - t) ** 0.7 + 0.008
            at = Vector((math.cos(turn) * out, math.sin(turn) * out, 0.05 + high * t))
            frame = Matrix.Translation(at) @ Matrix.Rotation(turn, 4, "Z") @ Matrix.Rotation(self.random.uniform(-1.2, 0.2), 4, "Y")
            first, s = len(self.points), 0.015 * self.random.uniform(0.8, 1.3)
            self.points += [frame @ Vector(p) for p in ((0, -s, 0), (s * 1.6, -s * 0.8, 0.3 * s), (s * 1.6, s * 0.8, 0.3 * s), (0, s, 0))]
            self.faces.append((first, first + 1, first + 2, first + 3))
            self.of.append(1)

    def mesh(self, name: str, *used) -> bpy.types.Mesh:
        made = bpy.data.meshes.new(name)
        made.from_pydata(self.points, [], self.faces)
        for material in used:
            made.materials.append(material)
        made.polygons.foreach_set("material_index", self.of)
        made.polygons.foreach_set("use_smooth", [True] * len(self.faces))
        return made


Shoots = dict[str, list[bpy.types.Mesh]]


def chestnut_shoots(leaves, petals) -> Shoots:
    made: Shoots = {"plain": [], "flowering": []}
    for kind in made:
        for seed in range(5):
            shoot = Shoot(seed + 10)
            for i in range(7):
                turn = i * GOLDEN + shoot.random.uniform(-0.3, 0.3)
                stalk = Matrix.Rotation(turn, 4, "Z") @ Matrix.Rotation(shoot.random.uniform(-0.15, 0.45), 4, "Y") @ Matrix.Translation((shoot.random.uniform(0.1, 0.2), 0, -0.03 * i))
                shoot.palmate(stalk, shoot.random.uniform(0.15, 0.21))
            if kind == "flowering":
                shoot.candle(shoot.random.uniform(0.13, 0.19))
            made[kind].append(shoot.mesh(f"chestnut {kind}", leaves, petals))
    return made


def leafy_twigs(leaves, long: float, many: int) -> Shoots:
    """Twigs with simple leaves by turns to either side."""
    made = []
    for seed in range(5):
        shoot = Shoot(seed + 50)
        for i in range(many):
            aside = Vector((shoot.random.uniform(-0.12, 0.12), shoot.random.uniform(-0.12, 0.12), i / many * 0.42 - 0.12))
            frame = Matrix.Translation(aside) @ Matrix.Rotation(i * 2.4, 4, "Z") @ Matrix.Rotation(shoot.random.uniform(-0.5, 0.6), 4, "Y") @ Matrix.Translation((0.04, 0, 0))
            shoot.leaflet(frame, long * shoot.random.uniform(0.75, 1.15), long * 0.72, widest=0.45, droop=shoot.random.uniform(0.1, 0.4))
        made.append(shoot.mesh("leafy twig", leaves))
    return {"plain": made}


class Crown:
    """Where the leaves of a tree are: lumps of them round the ends of its branches, on the outside of a shape."""

    def __init__(self, seed: int, middle: Vector, size: Vector, lumps: int, lump: float, uneven=0.28, gaps=0.0):
        """`uneven` is how much further it reaches on one side than on another, and `gaps` the share of its outer boughs that are missing, so that one sees into it."""
        self.random = random.Random(seed)
        self.middle, self.size = middle, size
        self.lumps = []
        for i in range(lumps):
            # Spread evenly over a ball, and every fourth well inside it.
            z = 1 - 2 * (i + 0.5) / lumps
            flat = math.sqrt(1 - z * z)
            way = Vector((math.cos(i * GOLDEN) * flat, math.sin(i * GOLDEN) * flat, z))
            if i % 4 and noise(way * 2.6 + Vector((0, 0, seed * 2.3))) > 0.5 - gaps:
                continue
            bulge = 1 + uneven * (noise(way * 1.9 + Vector((seed * 3.1, 0, 0))) + 0.6 * noise(way * 4.3 + Vector((0, seed * 1.7, 0))))
            deep = self.random.uniform(0.62, 0.92) if i % 4 else self.random.uniform(0.3, 0.6)
            boxy = Vector([math.copysign(abs(c) ** 0.8, c) for c in way])
            self.lumps.append((middle + Vector([a * b for a, b in zip(boxy, size)]) * bulge * deep, lump * self.random.uniform(0.7 - gaps, 1.25)))

    def outwards(self, at: Vector) -> Vector:
        """From its middle to a point, 1 long where the point is on the shape."""
        return Vector([a / b for a, b in zip(at - self.middle, self.size)])

    def shoots(self, per_lump: int):
        """Where each shoot is and which way it grows: out of its lump, and up."""
        for at, size in self.lumps:
            for _ in range(per_lump):
                way = Vector((self.random.gauss(0, 1), self.random.gauss(0, 1), self.random.gauss(0.25, 1))).normalized()
                place = at + Vector((way.x, way.y, way.z * 0.8)) * size * self.random.random() ** 0.35
                yield place, (way * 0.5 + self.outwards(place).normalized() * 0.6 + Vector((0, 0, 0.75))).normalized()


def grow(collection, name: str, foot: Vector, crown: Crown, shoots: Shoots, per_lump: int, trunk: float, bark, *, flowering=0.0, scale=1.0) -> None:
    """A trunk that forks towards every lump of leaves, and the shoots on it."""
    chance = crown.random
    build_branches(collection, name, foot, crown, trunk, bark)
    stands = []
    for at, way in crown.shoots(per_lump):
        # Blossom stands upright where the sun gets to.
        blooms = crown.outwards(at).length > 0.62 and chance.random() < flowering
        upright = (way + Vector((0, 0, 2.2))).normalized() if blooms else way
        turn = upright.to_track_quat("Z", "Y").to_matrix().to_4x4() @ Matrix.Rotation(chance.random() * 6.3, 4, "Z")
        stands.append((chance.choice(shoots["flowering" if blooms else "plain"]), Matrix.Translation(at) @ turn @ Matrix.Scale(scale * chance.uniform(0.8, 1.2), 4)))
    scatter(collection, foot, stands)


TRUNK_STEPS = 12


def build_branches(collection, name: str, foot: Vector, crown: Crown, trunk: float, bark) -> None:
    chance = crown.random
    jitter = lambda by: Vector((chance.uniform(-by, by), chance.uniform(-by, by), chance.uniform(-by, by)))
    top = crown.middle + Vector((0, 0, crown.size.z * 0.55))
    nodes = [foot.lerp(top, i / (TRUNK_STEPS - 1)) + jitter(0.4 * trunk * math.sin(i / (TRUNK_STEPS - 1) * math.pi)) for i in range(TRUNK_STEPS)]
    parents = list(range(-1, TRUNK_STEPS - 1))
    lowest = crown.middle.z - crown.size.z * 0.75
    ends = []
    for at, _ in sorted(crown.lumps, key=lambda lump: (lump[0] - crown.middle).length):
        # Off whichever branch is nearest, and lower than where it goes.
        last = min((i for i, node in enumerate(nodes) if node.z > min(lowest, at.z - 0.4) or i == 1), key=lambda i: (nodes[i] - at).length + max(0, nodes[i].z - at.z + 0.6) * 2)
        origin = nodes[last]
        bend = origin.lerp(at, 0.5) + Vector((0, 0, -0.1 * (at - origin).length))
        steps = max(2, int((at - origin).length / 0.7))
        for k in range(1, steps + 1):
            t = k / steps
            nodes.append(origin * (1 - t) ** 2 + bend * 2 * t * (1 - t) + at * t * t + jitter(0.06))
            parents.append(last)
            last = len(nodes) - 1
        ends.append(last)
    # A branch is as thick as all that hangs on it.
    carried = [0] * len(nodes)
    for end in ends:
        while end >= 0:
            carried[end] += 1
            end = parents[end]
    thick = [max(0.02, trunk * (each / max(carried)) ** 0.48) for each in carried]
    b = Blocks(f"{name} branches", Matrix(), collection)
    for i, parent in enumerate(parents):
        if parent >= 0 and carried[i]:
            b.tube([nodes[parent], nodes[i]], [min(thick[parent], thick[i] * 1.12), thick[i]], bark, 9)
    b.tube([foot - Vector((0, 0, 0.1)), foot + Vector((0, 0, 0.35)), nodes[1]], [trunk * 1.6, trunk * 1.15, thick[1]], bark, 14)
    b.finish(True)


def round_tree(collection, seed: int, seen, high: float, wide: float, shoots: Shoots, bark) -> None:
    """A broad tree of the park, `high` metres tall and `wide` to either side."""
    foot = spot(seen)
    chance = random.Random(seed)
    clear = min(2.6, high * 0.22) * chance.uniform(0.8, 1.3)
    half = (high - clear) / 2
    leaning = Vector((chance.uniform(-0.18, 0.18) * wide, chance.uniform(-0.18, 0.18) * wide, clear + half))
    crown = Crown(seed, foot + leaning, Vector((wide * chance.uniform(0.82, 1.05), wide * chance.uniform(0.82, 1.05), half)), int(62 + wide * 15), wide * 0.23, uneven=0.44, gaps=0.24)
    grow(collection, "park tree", foot, crown, shoots, 95, 0.2, bark, scale=1.1)


def spruce_sprays(needles) -> list[bpy.types.Mesh]:
    """Flat sprays of needles: a twig with shorter ones off either side, each bristling all round."""
    made = []
    for seed in range(4):
        spray = Shoot(seed + 90)
        chance = spray.random
        for side in range(-5, 6):
            start = 0.06 + abs(side) * 0.075
            long = 0.3 - abs(side) * 0.035 if side else 0.52
            twig = Matrix.Translation((start if side else 0, 0, 0)) @ Matrix.Rotation(math.copysign(0.85, side) if side else 0, 4, "Z") @ Matrix.Rotation(chance.uniform(-0.15, 0.2), 4, "Y")
            for i in range(int(long / 0.0075)):
                at = twig @ Matrix.Translation((i * 0.0075, 0, 0)) @ Matrix.Rotation(i * GOLDEN, 4, "X") @ Matrix.Rotation(-0.95, 4, "Y")
                first = len(spray.points)
                spray.points += [at @ Vector(p) for p in ((0, -0.005, 0), (0.034, 0, 0), (0, 0.005, 0))]
                spray.faces.append((first, first + 1, first + 2))
                spray.of.append(0)
        made.append(spray.mesh("spruce spray", needles))
    return made


def build_spruce(collection, seen, high: float, wide: float, sprays, bark) -> None:
    """A cone of whorls: long branches that hang a little at the foot and short ones that reach up at the top."""
    foot = spot(seen)
    chance = random.Random(f"{seen}")
    b = Blocks("spruce branches", Matrix(), collection)
    b.tube([foot, foot + Vector((0, 0, high))], [0.13, 0.015], bark, 8)
    stands = []
    up = 0.45
    while up < high - 0.05:
        share = 1 - up / high
        for i in range(11):
            turn = i / 11 * math.tau + up * 3 + chance.uniform(-0.25, 0.25)
            # Boughs of one side grow longer than those of another, and some have broken off.
            bulge = 1 + 0.42 * noise(Vector((math.cos(turn) * 1.4, math.sin(turn) * 1.4, up * 0.55)) + foot)
            long = (wide * share ** 0.85 + 0.12) * bulge * chance.uniform(0.7, 1.12) * (0.45 if chance.random() < 0.07 else 1)
            tilt = 0.55 - share * 0.75
            way = Vector((math.cos(turn), math.sin(turn), tilt)).normalized()
            start = foot + Vector((0, 0, up + chance.uniform(-0.08, 0.08)))
            tip = start + way * long + Vector((0, 0, 0.1 * long))
            b.tube([start, start + way * long * 0.6, tip], [0.018, 0.012, 0.005], bark, 5)
            for k in range(int(long / 0.1)):
                at = start.lerp(tip, 1 - k * 0.1 / long)
                aside = Matrix.Rotation(turn + chance.uniform(-0.75, 0.75) * (k > 0), 4, "Z") @ Matrix.Rotation(-tilt * 0.6 + chance.uniform(0.0, 0.45), 4, "Y") @ Matrix.Rotation(chance.uniform(-0.5, 0.5), 4, "X")
                stands.append((chance.choice(sprays), Matrix.Translation(at) @ aside @ Matrix.Scale(chance.uniform(1.0, 1.5) * min(1, 0.3 + share * 3), 4)))
        up += 0.13 + 0.1 * share
    b.finish(True)
    scatter(collection, foot, stands)


def build(collection) -> None:
    """Every tree on the square: a big horse chestnut in blossom behind the monument, spruces, and the rest."""
    bark = stone("bark", "bark_brown_02", 0x5B4F42, 1.6, bump=0.03, varied=0.02, dirt=0.3)
    chestnut = chestnut_shoots(leaf_material("chestnut leaves", 0x465C2C, 0x889A4C, 0xA6BC4C), petal_material())
    fresh = leafy_twigs(leaf_material("fresh leaves", 0x55663A, 0x7D8B55, 0x98A657), 0.13, 26)
    dark = leafy_twigs(leaf_material("dark leaves", 0x3A4A2C, 0x5F7046, 0x7F9150), 0.13, 26)
    olive = leafy_twigs(leaf_material("olive leaves", 0x5A5A3A, 0x86845C, 0x9C9A5E), 0.08, 34)
    grow(collection, "chestnut", spot((8.4, 46)), Crown(4, spot((8.4, 46), 8.7), Vector((7.2, 6.4, 7.6)), 210, 1.5), chestnut, 78, 0.42, bark, flowering=0.85, scale=1.2)
    grow(collection, "second chestnut", spot((22.3, 61.5)), Crown(9, spot((22.3, 61.5), 5.6), Vector((4.6, 4.6, 4.6)), 90, 1.3), chestnut, 50, 0.36, bark, flowering=0.45, scale=1.25)

    grey = spruce_sprays(leaf_material("needles", 0x434E40, 0x87927E, 0x7F8F62))
    build_spruce(collection, BEHIND_THE_BUSH, 7.2, 1.5, grey, bark)
    for seen, high, wide in (((-30, 51), 11, 2.5), ((-34, 50), 9, 2.1), ((-38, 47), 10, 2.4)):
        build_spruce(collection, seen, high, wide, grey, bark)

    park = (
        # Between the tower and the house of culture, and in front of the white hall.
        ((-43, 92), 9, 4.6, dark), ((-49, 97), 12, 5.6, dark), ((-56, 90), 11, 5.6, dark), ((-62, 84), 13, 6, fresh), ((69, 58), 12, 5.6, fresh), ((70, 50), 14, 6.4, dark),
        ((60, 36), 13, 6.2, fresh), ((52, 12), 9, 4.2, dark), ((52, -4), 8, 3.8, fresh), ((52, -18), 9, 4.2, dark),
        # Bushes that have grown up between the spruces.
        ((-27.6, 53.5), 4.6, 2.3, olive), ((-39.8, 48.4), 5.2, 2.5, olive), ((2.8, 44), 3.4, 1.6, olive),
        # An avenue in front of the houses on the left.
        ((-52, 44), 10, 4.6, dark), ((-50, 32), 9, 4.2, fresh), ((-49, 18), 9, 4.2, dark), ((-48, 5), 8.5, 4.0, dark), ((-47, -9), 9, 4.2, fresh), ((-46, -23), 9, 4.2, dark),
        # The park behind the camera.
        ((-34, -34), 12, 5.6, dark), ((-18, -36), 11, 5.2, fresh), ((-3, -34), 12, 5.6, dark), ((14, -35), 11, 5.2, dark), ((29, -34), 12, 5.6, fresh), ((46, -28), 12, 5.6, dark),
    )
    for i, (seen, high, wide, shoots) in enumerate(park):
        round_tree(collection, 30 + i, seen, high, wide, shoots, bark)
