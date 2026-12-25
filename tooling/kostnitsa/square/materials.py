"""What things are made of: scans laid over them at their real size, with the wear that weather and people leave."""
import pathlib
from functools import cache

import bpy
import numpy

SCANS: pathlib.Path = pathlib.Path()


def use_scans(folder: pathlib.Path) -> None:
    global SCANS
    SCANS = folder


@cache
def image(scan: str, which: str) -> bpy.types.Image:
    loaded = bpy.data.images.load(str(SCANS / scan / f"{which}.jpg"))
    if which != "colour":
        loaded.colorspace_settings.name = "Non-Color"
    return loaded


@cache
def mean(scan: str) -> tuple[float, float, float]:
    """The average colour of a scan, as light and not as the file keeps it."""
    picture = image(scan, "colour")
    small = picture.copy()
    small.scale(64, 64)
    pixels = numpy.array(small.pixels[:]).reshape(-1, 4)[:, :3]
    bpy.data.images.remove(small)
    light = numpy.where(pixels <= 0.04045, pixels / 12.92, ((pixels + 0.055) / 1.055) ** 2.4)
    return tuple(light.mean(0))


def luminance(light) -> float:
    return 0.2126 * light[0] + 0.7152 * light[1] + 0.0722 * light[2]


def linear(colour: int) -> tuple[float, float, float]:
    parts = [((colour >> shift) & 255) / 255 for shift in (16, 8, 0)]
    return tuple(p / 12.92 if p <= 0.04045 else ((p + 0.055) / 1.055) ** 2.4 for p in parts)


class Nodes:
    """Wires a material together. Every method returns an output that others take."""

    def __init__(self, name: str):
        self.material = bpy.data.materials.new(name)
        self.material.use_nodes = True
        self.tree = self.material.node_tree
        self.tree.nodes.clear()

    def add(self, kind: str, inputs: dict | None = None, **settings):
        node = self.tree.nodes.new(kind)
        for key, value in settings.items():
            setattr(node, key, value)
        for key, value in (inputs or {}).items():
            self.put(node.inputs[key], value)
        return node

    def put(self, socket, value) -> None:
        if isinstance(value, bpy.types.NodeSocket):
            self.tree.links.new(value, socket)
        elif socket.type == "RGBA" and not isinstance(value, (int, float)):
            socket.default_value = (*value[:3], 1)
        else:
            socket.default_value = value

    def math(self, operation: str, *values, clamp=False):
        node = self.add("ShaderNodeMath", operation=operation, use_clamp=clamp)
        for socket, value in zip(node.inputs, values):
            self.put(socket, value)
        return node.outputs[0]

    def times(self, colour, by):
        """Colour times colour, or times a number."""
        node = self.add("ShaderNodeVectorMath", operation="MULTIPLY")
        self.put(node.inputs[0], colour)
        self.put(node.inputs[1], by if not isinstance(by, (int, float)) else (by, by, by))
        return node.outputs[0]

    def mix(self, share, a, b):
        node = self.add("ShaderNodeMix", data_type="RGBA")
        for socket, value in ((node.inputs[0], share), (node.inputs[6], a), (node.inputs[7], b)):
            self.put(socket, value)
        return node.outputs[2]

    def blend(self, share, a, b):
        """One surface over another."""
        node = self.add("ShaderNodeMixShader", {0: share})
        self.put(node.inputs[1], a)
        self.put(node.inputs[2], b)
        return node.outputs[0]

    def between(self, value, low, high, to_low=0.0, to_high=1.0):
        node = self.add("ShaderNodeMapRange", {"Value": value, "From Min": low, "From Max": high, "To Min": to_low, "To Max": to_high}, interpolation_type="SMOOTHSTEP")
        return node.outputs[0]

    def noise(self, at, scale, detail=5.0, roughness=0.55):
        return self.add("ShaderNodeTexNoise", {"Vector": at, "Scale": scale, "Detail": detail, "Roughness": roughness}).outputs[0]

    def place(self):
        """Metres in the frame of whatever it is on."""
        return self.add("ShaderNodeTexCoord").outputs["Object"]

    def moved(self, at, scale=(1, 1, 1), by=(0, 0, 0)):
        node = self.add("ShaderNodeMapping", {"Vector": at})
        node.inputs["Scale"].default_value = scale
        self.put(node.inputs["Location"], by)
        return node.outputs[0]

    def island(self):
        """A number from 0 to 1 for each separate piece."""
        return self.add("ShaderNodeNewGeometry").outputs["Random Per Island"]

    def scan(self, name: str, which: str, at, metres: float):
        node = self.add("ShaderNodeTexImage", {"Vector": self.moved(at, (1 / metres,) * 3)}, projection="BOX", projection_blend=0.25)
        node.image = image(name, which)
        return node.outputs[0]

    def flat_scan(self, name: str, which: str, at, metres: float):
        """A scan by places on the stone itself, which already lie flat."""
        node = self.add("ShaderNodeTexImage", {"Vector": self.moved(at, (1 / metres,) * 3)})
        node.image = image(name, which)
        return node.outputs[0]

    def grey(self, colour):
        return self.add("ShaderNodeRGBToBW", {0: colour}).outputs[0]

    def shade(self, surface) -> bpy.types.Material:
        self.add("ShaderNodeOutputMaterial", {"Surface": surface})
        return self.material


def stone(name: str, scan: str, colour: int, metres: float, *, contrast=1.0, bump=0.004, varied=0.05, streaks=0.0, blotches=0.15, dirt=0.35, joints=None, lying=False, rough=0.9) -> bpy.types.Material:
    """
    A mineral surface: the grain of a scan brought to `colour` on average, each piece a little lighter or darker than the next (`varied`), rain
    streaks down its faces, blotches, and dirt where it's shut in. `joints` lays it in tiles: how long, how high, and how dark the lines are. `lying` is for the ground.
    """
    n = Nodes(name)
    place, island = n.place(), n.island()
    # Each piece is cut from another part of the stone.
    shifted = n.add("ShaderNodeVectorMath", {0: place, 1: n.add("ShaderNodeCombineXYZ", {0: n.math("MULTIPLY", island, 17.0), 1: n.math("MULTIPLY", island, 31.0), 2: n.math("MULTIPLY", island, 23.0)}).outputs[0]}, operation="ADD").outputs[0]
    average, wanted = mean(scan), linear(colour)
    grain = n.times(n.scan(scan, "colour", shifted, metres), tuple(1 / a for a in average))
    grain = n.mix(contrast, (1, 1, 1), grain)
    tone = n.times(grain, wanted)
    tone = n.times(tone, n.between(island, 0, 1, 1 - varied, 1 + varied))
    tone = n.times(tone, n.between(n.noise(n.moved(place, (1, 1, 0.6)), 0.33, 6), 0.3, 0.7, 1 - blotches, 1 + blotches * 0.6))
    if joints:
        long, high, dark = joints
        split = n.add("ShaderNodeSeparateXYZ", {0: place})
        flat = place if lying else n.add("ShaderNodeCombineXYZ", {0: n.math("ADD", split.outputs[0], split.outputs[1]), 1: split.outputs[2]}).outputs[0]
        bricks = n.add("ShaderNodeTexBrick", {"Vector": flat, "Scale": 1.0, "Mortar Size": 0.012, "Mortar Smooth": 0.3, "Brick Width": long, "Row Height": high, "Color1": (1.07,) * 3, "Color2": (0.93,) * 3, "Mortar": (dark,) * 3})
        tone = n.times(tone, bricks.outputs[0])
    if streaks:
        runs = n.noise(n.moved(place, (2.3, 2.3, 0.09)), 1.0, 7, 0.65)
        patches = n.noise(place, 0.23, 3)
        soot = n.math("MULTIPLY", n.between(runs, 0.48, 0.72), n.between(patches, 0.38, 0.62))
        tone = n.mix(n.math("MULTIPLY", soot, streaks), tone, n.times(tone, (0.33, 0.31, 0.27)))
        # Thin drips, which come in bands.
        drips = n.math("MULTIPLY", n.between(n.noise(n.moved(place, (9, 9, 0.22)), 1.0, 5, 0.6), 0.55, 0.7), n.between(n.noise(n.moved(place, (0.35, 0.35, 0.5)), 1.0, 4), 0.42, 0.6))
        tone = n.mix(n.math("MULTIPLY", drips, streaks * 0.8), tone, n.times(tone, (0.5, 0.47, 0.42)))
    if dirt:
        shut_in = n.add("ShaderNodeAmbientOcclusion", {"Distance": 0.6}, samples=6)
        grime = n.between(n.math("ADD", shut_in.outputs["AO"], n.math("MULTIPLY", n.math("SUBTRACT", n.noise(place, 1.7, 5), 0.5), 0.5)), 0.35, 0.95, 1, 0)
        tone = n.mix(n.math("MULTIPLY", grime, dirt), tone, n.times(tone, (0.4, 0.36, 0.3)))
    relief = n.add("ShaderNodeBump", {"Height": n.scan(scan, "height", shifted, metres), "Distance": bump, "Strength": 1.0}).outputs[0]
    surface = n.add("ShaderNodeBsdfPrincipled", {"Base Color": tone, "Roughness": rough, "Normal": relief, "Specular IOR Level": 0.35})
    return n.shade(surface.outputs[0])


def plaster(name: str, colour: int, worn=1.0) -> bpy.types.Material:
    """The painted plaster of a town house: bleached unevenly, dirty where rain runs and splashes, and here and there fallen off. `worn` is how much of all that it has seen."""
    n = Nodes(name)
    place = n.place()
    up = n.add("ShaderNodeSeparateXYZ", {0: place}).outputs[2]
    tone = n.times(n.times(n.scan("plastered_wall", "colour", place, 2.2), tuple(1 / a for a in mean("plastered_wall"))), linear(colour))
    tone = n.times(tone, n.between(n.noise(place, 0.28, 6, 0.6), 0.3, 0.7, 1 - 0.22 * worn, 1.08))
    runs = n.math("MULTIPLY", n.between(n.noise(n.moved(place, (3.1, 3.1, 0.12)), 1.0, 7, 0.65), 0.5, 0.7), n.between(n.noise(place, 0.31, 3), 0.38, 0.6))
    tone = n.mix(n.math("MULTIPLY", runs, 0.6 * worn), tone, n.times(tone, (0.42, 0.39, 0.34)))
    splash = n.math("MULTIPLY", n.between(up, 0.4, -1.4), n.between(n.noise(place, 1.1, 7, 0.65), 0.3, 0.6))
    tone = n.mix(n.math("MULTIPLY", splash, 0.6 * worn), tone, n.times(tone, (0.45, 0.42, 0.37)))
    fallen = n.math("MULTIPLY", n.between(n.noise(place, 0.9, 9, 0.68), 0.635, 0.65), n.between(n.noise(place, 0.13, 2), 0.5, 0.56))
    tone = n.mix(n.math("MULTIPLY", fallen, worn, clamp=True), tone, n.times(linear(0x8B8375), n.between(n.noise(place, 3, 6), 0.3, 0.7, 0.75, 1.1)))
    grime = n.between(n.math("ADD", n.add("ShaderNodeAmbientOcclusion", {"Distance": 0.5}, samples=6).outputs["AO"], n.math("MULTIPLY", n.math("SUBTRACT", n.noise(place, 1.7, 5), 0.5), 0.5)), 0.35, 0.95, 1, 0)
    tone = n.mix(n.math("MULTIPLY", grime, 0.55), tone, n.times(tone, (0.4, 0.36, 0.3)))
    relief = n.add("ShaderNodeBump", {"Height": n.scan("plastered_wall", "height", place, 2.2), "Distance": 0.004}).outputs[0]
    return n.shade(n.add("ShaderNodeBsdfPrincipled", {"Base Color": tone, "Roughness": 0.92, "Normal": relief, "Specular IOR Level": 0.25}).outputs[0])


def plain(name: str, colour: int, rough=0.6, metal=0.0, varied=0.0) -> bpy.types.Material:
    """Paint, metal or cloth without any grain that shows."""
    n = Nodes(name)
    tone = n.times(linear(colour), n.between(n.island(), 0, 1, 1 - varied, 1 + varied))
    tone = n.times(tone, n.between(n.noise(n.place(), 1.3), 0.3, 0.7, 0.88, 1.08))
    return n.shade(n.add("ShaderNodeBsdfPrincipled", {"Base Color": tone, "Roughness": rough, "Metallic": metal}).outputs[0])


def glass(name: str, tint=(0.62, 0.7, 0.68)) -> bpy.types.Material:
    """A pane that mirrors the sky and lets one see into the room. No two hang quite straight."""
    n = Nodes(name)
    island = n.island()
    lean = n.add("ShaderNodeCombineXYZ", {0: n.math("MULTIPLY", n.math("SUBTRACT", island, 0.5), 0.03), 1: 0.0, 2: n.math("MULTIPLY", n.math("SUBTRACT", n.math("FRACT", n.math("MULTIPLY", island, 7.7)), 0.5), 0.05)}).outputs[0]
    warped = n.add("ShaderNodeBump", {"Height": n.noise(n.place(), 0.9, 1), "Distance": 0.006}).outputs[0]
    facing = n.add("ShaderNodeVectorMath", {0: n.add("ShaderNodeVectorMath", {0: warped, 1: lean}, operation="ADD").outputs[0]}, operation="NORMALIZE").outputs[0]
    mirror = n.add("ShaderNodeBsdfGlossy", {"Roughness": 0.02, "Normal": facing}).outputs[0]
    through = n.add("ShaderNodeBsdfTransparent", {"Color": tint}).outputs[0]
    share = n.math("ADD", n.math("MULTIPLY", n.add("ShaderNodeFresnel", {"IOR": 1.52, "Normal": facing}).outputs[0], 1.7), 0.03, clamp=True)
    return n.shade(n.blend(share, through, mirror))
