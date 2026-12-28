"""The square itself: concrete slabs, and asphalt round them. One picture from above has its light and its stains, and a tile of slabs that repeats has what one sees of it close by."""
from mathutils import Matrix

from .blocks import Blocks
from .layout import PAVING, spot
from .masonry import Masonry
from .materials import Nodes, linear, mean, stone

PAVED = ((-46, 48), (-31, 83))
# How long a side of a slab is, how many of them lie along the tile, and where it is built: past the hills, where nothing shades it.
SLAB, SLABS = 1.0, 16
TILE_AT = (2000.0, 0.0)
JOINT = 0.011


def build(collection) -> None:
    b = Blocks("square", Matrix.Translation(spot((0, 0))), collection)
    paving = stone("square paving", "concrete_pavement", 0x918F88, 3.0, contrast=0.3, bump=0.0, varied=0.0, blotches=0.1, dirt=0.4)
    asphalt = stone("asphalt", "asphalt_04", 0x63625F, 3.0, bump=0.01, varied=0.0, blotches=0.35, dirt=0.4)
    (left, right), (near, far) = PAVED
    b.box((-300, 300), (-0.3, -0.02), (-300, 300), asphalt).box((left, right), (-0.2, 0.0), (-far, -near), paving).finish()


def build_tile(collection) -> None:
    """Slabs in a grid, worn round at the edges. A row more on every side has the same slabs as the far side, so that one tile meets the next in a joint like any other."""
    m = Masonry("paving", slab(), collection, 0)
    x, y = TILE_AT
    for row in range(-1, SLABS + 1):
        for column in range(-1, SLABS + 1):
            m.random.seed(f"{row % SLABS} {column % SLABS}")
            left, front = x + (column - SLABS / 2) * SLAB, y + (row - SLABS / 2) * SLAB
            m.block(Matrix(), (left + JOINT / 2, left + SLAB - JOINT / 2), (-0.06, m.random.uniform(-0.004, 0.0)), (-(front + SLAB - JOINT / 2), -(front + JOINT / 2)), worn=0.008, sides=("top",))
    m.finish()
    half = SLABS * SLAB / 2 + SLAB
    Blocks("paving joints", Matrix.Translation((x, y, 0)), collection).box((-half, half), (-0.2, -0.009), (-half, half), stone("grit", "granular_concrete", 0x57524A, 0.8, varied=0.0, blotches=0.5)).finish()


def slab():
    """Concrete that people have walked on for fifty years: every slab of its own grey, a few of them newer, dust and moss along the joints, gum, stains and hair cracks."""
    n = Nodes("slab")
    place = n.place()
    tone, edge, _ = n.add("ShaderNodeSeparateColor", {0: n.add("ShaderNodeVertexColor", layer_name="wear").outputs["Color"]}).outputs
    metres = n.add("ShaderNodeUVMap", uv_map="metres").outputs[0]
    stone = n.times(n.flat_scan("granular_concrete", "colour", metres, 1.3), tuple(1 / a for a in mean("granular_concrete")))
    stone = n.times(n.mix(0.8, (1, 1, 1), stone), linear(0x918F88))
    stone = n.times(stone, n.mix(tone, (0.85, 0.845, 0.84), (1.1, 1.09, 1.065)))
    stone = n.mix(n.between(tone, 0.955, 0.965), stone, n.times(stone, (1.13, 1.13, 1.12)))
    stone = n.times(stone, n.between(n.noise(place, 2.3, 8, 0.7), 0.3, 0.7, 0.8, 1.12))
    stains = n.between(n.noise(place, 1.4, 9, 0.72), 0.56, 0.7)
    stone = n.mix(n.math("MULTIPLY", stains, 0.45), stone, n.times(stone, (0.5, 0.47, 0.42)))
    beside = n.math("MULTIPLY", edge, n.between(n.noise(place, 5, 5, 0.65), 0.4, 0.62))
    stone = n.mix(n.math("MULTIPLY", beside, 0.6), stone, n.mix(n.between(n.noise(place, 0.7, 4), 0.5, 0.62), linear(0x4A443A), linear(0x4C5230)))
    gum = n.between(n.add("ShaderNodeTexVoronoi", {"Vector": n.moved(place, (2.1, 2.1, 0)), "Scale": 1.0}).outputs["Distance"], 0.035, 0.05, 1, 0)
    stone = n.mix(n.math("MULTIPLY", gum, 0.55), stone, linear(0x45423D))
    crack = n.between(n.add("ShaderNodeTexVoronoi", {"Vector": n.add("ShaderNodeVectorMath", {0: n.moved(place, (0.9, 0.9, 0)), 1: n.times(n.add("ShaderNodeTexNoise", {"Vector": place, "Scale": 5.0, "Detail": 5.0}).outputs[1], 0.25)}, operation="ADD").outputs[0]}, feature="DISTANCE_TO_EDGE").outputs["Distance"], 0.002, 0.006, 1, 0)
    stone = n.mix(n.math("MULTIPLY", n.math("MULTIPLY", crack, n.between(tone, 0.3, 0.22)), 0.75), stone, linear(0x35312B))
    relief = n.add("ShaderNodeBump", {"Height": n.flat_scan("granular_concrete", "height", metres, 1.3), "Distance": 0.006}).outputs[0]
    return n.shade(n.add("ShaderNodeBsdfPrincipled", {"Base Color": stone, "Roughness": 0.9, "Normal": relief, "Specular IOR Level": 0.3}).outputs[0])
