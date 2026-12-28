"""The monument of Костницата: four stepped piers that carry one massive block, on a platform with broad granite steps."""
from mathutils import Matrix, Vector

from .blocks import Blocks
from .layout import COPING, GROUND, PLATFORM, square_to
from .masonry import Masonry
from .materials import Nodes, linear, luminance, mean, stone
from .views import CRYSTALS, CRYSTALS_SHOW, GRAIN, GRAIN_METRES, STONES

# Its front left corner on the plinth.
CORNER = (0.8, 8.06)
WIDE = 1.97
# The posts at its corners, and the slimmer steps beside them that stand back a little. The two in front leave a wider gap between them.
POST = 0.44
STEP_TO, STEP_BACK = 0.64, 0.09
FRONT_STEP_TO = 0.54
# Where its courses meet, up from the photographer's eyes: tall stones, with a flat one after each that stands out by a hair.
COURSES = (0.16, 0.73, 0.92, 1.53, 1.73, 2.29, 2.49, 3.08, 3.27, 3.84, 4.04, 4.61, 4.8, 5.41, 5.59, 6.16, 6.39, 6.9, 7.2)
LEDGE = 0.007
# The stone that joins the four high up, and the beams under it.
CROWN = (6.18, 7.2, 7.72)
CROWN_IN = 0.23
BEAM_FROM, BEAM_IN, BEAM_DEEP = 5.86, 0.27, 0.24

# Each step is one massive course, high enough to sit on.
STEPS = 4
RISE = -GROUND / STEPS
TREAD = 0.82
JOINT = 0.012

PLINTH_CORNER = (0.77, 7.86)
PLINTH_FROM, PLINTH_TO = -0.62, 2.6

# Rain has run down from the top.
RAIN = lambda up: 0.3 + max(0.0, (up - 2.4) / 5.2) ** 1.2 * 1.2


def build(collection):
    monument = Masonry("monument", granite("monument granite", 0x8D8D8D), collection, 1959)
    build_piers(monument, square_to(CORNER))
    build_crown(monument, square_to(CORNER))
    plinth = square_to(PLINTH_CORNER)
    middle = (PLINTH_FROM + PLINTH_TO) / 2
    for x in ((PLINTH_FROM, middle - 0.004), (middle + 0.004, PLINTH_TO)):
        for y in ((PLINTH_FROM, middle - 0.004), (middle + 0.004, PLINTH_TO)):
            monument.block(plinth, x, (0.02, 0.16), (-y[1], -y[0]), worn=0.014, sides=("left", "right", "front", "back", "top"), dirt=0.3)
    red = Masonry("inner block", stone("red granite", "Granite005B", 0x947F74, 0.7, contrast=0.9, varied=0.03, streaks=0.3, rough=0.55), collection, 1)
    build_inner_block(red, square_to(CORNER))
    steps = Masonry("steps", granite("step granite", 0x86847F, trodden=0.4), collection, 43)
    build_steps(steps)
    build_mortar(collection)
    return [*(each.finish(STONES[each.name]) for each in (monument, red, steps))]


def granite(name: str, colour: int, trodden=0.0):
    """
    Coarse grey-brown granite that has stood outside for sixty years: some blocks browner than the next, dark runs under every ledge, soot and
    lichen where rain never dries, stains along the joints, moss in them near the ground, and pale dust where people sit and walk (`trodden`).
    """
    n = Nodes(name)
    place = n.place()
    wear = n.add("ShaderNodeVertexColor", layer_name="wear")
    tone, edge, dirt = n.add("ShaderNodeSeparateColor", {0: wear.outputs["Color"]}).outputs
    below = wear.outputs["Alpha"]
    faces_up = n.add("ShaderNodeSeparateXYZ", {0: n.add("ShaderNodeNewGeometry").outputs["Normal"]}).outputs[2]
    level = n.between(faces_up, 0.6, 0.95)
    up = n.add("ShaderNodeSeparateXYZ", {0: place}).outputs[2]
    metres = n.add("ShaderNodeUVMap", uv_map="metres").outputs[0]
    stone = n.times(linear(colour), n.times(n.mix(CRYSTALS_SHOW, (1, 1, 1), evenly(n, CRYSTALS, metres, GRAIN_METRES)), evenly(n, GRAIN, metres, GRAIN_METRES / 2)))
    stone = n.times(stone, speckle(n, metres))
    stone = n.times(stone, n.mix(tone, (0.9, 0.905, 0.915), (1.07, 1.045, 1.0)))
    # Iron in some of the blocks has gone brown.
    rust = n.math("MULTIPLY", n.between(tone, 0.72, 0.95), n.between(n.noise(place, 1.4, 5), 0.42, 0.7))
    stone = n.mix(n.math("MULTIPLY", rust, 0.55), stone, n.times(stone, (1.12, 0.86, 0.6)))
    stone = n.times(stone, n.between(n.noise(place, 2.2, 9, 0.8), 0.3, 0.7, 0.86, 1.1))
    runs = n.between(n.noise(n.moved(place, (4.2, 4.2, 0.28)), 1.0, 8, 0.68), 0.5, 0.68)
    patches = n.between(n.noise(place, 2.6, 9, 0.75), 0.5, 0.6)
    drips = n.between(n.noise(n.moved(place, (15, 15, 0.7)), 1.0, 7, 0.7), 0.54, 0.66)
    soot = n.math("MULTIPLY", n.math("ADD", n.math("MULTIPLY", runs, n.math("ADD", 0.45, n.math("MULTIPLY", patches, 0.6))), n.math("MULTIPLY", n.math("MULTIPLY", drips, patches), 0.8)), dirt, clamp=True)
    stone = n.mix(soot, stone, n.times(stone, (0.3, 0.27, 0.22) if trodden else (0.17, 0.165, 0.15)))
    # Feet and rain wash the steps, so that less of all this stays on them.
    stays = 0.35 if trodden else 1.0
    # Rain splashes back up from the ground.
    stone = n.times(stone, n.between(n.math("ADD", up, n.noise(place, 1.7, 6, 0.7)), 0.5, 2.4, 1 - 0.24 * stays, 1))
    runs_there = n.math("MULTIPLY", n.math("MULTIPLY", n.math("ADD", 0.3, n.math("MULTIPLY", dirt, 0.6)), stays), n.math("SUBTRACT", 1, level))
    stone = n.mix(n.math("MULTIPLY", under_ledges(n, metres, below), runs_there, clamp=True), stone, n.times(stone, (0.3, 0.285, 0.26)))
    # Water that stands in the joints has stained the stone beside them.
    beside = n.math("MULTIPLY", n.between(edge, 0.05, 0.95), n.between(n.noise(place, 4.5, 8, 0.75), 0.42, 0.66))
    stone = n.mix(n.math("MULTIPLY", beside, 0.6 * stays), stone, n.times(stone, (0.5, 0.47, 0.41)))
    # What the rain never reaches to wash off is blackest near the top.
    high = n.between(n.math("SUBTRACT", dirt, n.math("MULTIPLY", below, 0.4)), 0.75, 1.3)
    sooty = n.math("MULTIPLY", high, n.between(n.noise(n.moved(place, (1.9, 1.9, 1.1)), 1.0, 9, 0.78), 0.46, 0.6))
    stone = n.mix(n.math("MULTIPLY", sooty, 0.8), stone, n.times(stone, (0.24, 0.23, 0.21)))
    # Nothing washes a face that looks down.
    stone = n.times(stone, n.mix(n.between(faces_up, -0.6, -0.95), (1, 1, 1), (0.42, 0.37, 0.32)))
    shut_in = n.add("ShaderNodeAmbientOcclusion", {"Distance": 0.09}, samples=8).outputs["AO"]
    crevice = n.between(n.math("ADD", shut_in, n.math("MULTIPLY", n.noise(place, 6, 5), 0.5)), 0.65, 1.15, 1, 0)
    green = n.math("MULTIPLY", n.between(up, 0.5, -0.4), n.between(n.noise(place, 1.1, 4), 0.42, 0.6))
    stone = n.mix(n.math("MULTIPLY", crevice, 0.75), stone, n.mix(green, linear(0x2C2A25), linear(0x46501F)))
    if trodden:
        dust = n.math("MULTIPLY", level, n.between(n.noise(place, 1.9, 8, 0.7), 0.2, 0.8, 0.55, 1))
        stone = n.mix(n.math("MULTIPLY", dust, trodden), stone, n.times(stone, (1.75, 1.72, 1.65)))
        # Rain keeps the fronts of the steps darker, and never evenly.
        damp = n.between(n.noise(n.moved(place, (1.6, 1.6, 0.8)), 1.0, 7, 0.65), 0.3, 0.66, 0.35, 1)
        stone = n.mix(n.math("MULTIPLY", n.between(level, 1, 0), damp), stone, n.times(stone, (0.36, 0.375, 0.385)))
        gum = n.between(n.add("ShaderNodeTexVoronoi", {"Vector": n.moved(place, (1.7, 1.7, 0)), "Scale": 1.0}).outputs["Distance"], 0.03, 0.042, 1, 0)
        stone = n.mix(n.math("MULTIPLY", gum, 0.6), stone, linear(0x3B3936))
        stains = n.math("MULTIPLY", level, n.between(n.noise(place, 3.1, 9, 0.7), 0.52, 0.66))
        stone = n.mix(n.math("MULTIPLY", stains, 0.25), stone, n.times(stone, (0.55, 0.52, 0.46)))
    worn = n.math("MULTIPLY", edge, n.between(n.noise(place, 7, 4), 0.4, 0.65))
    stone = n.mix(n.math("MULTIPLY", worn, 0.18), stone, linear(0xBDB9AE))
    # One colour for all mortar: its pieces are so narrow that they take on some of their neighbours' in the picture of the faces.
    stone = n.mix(n.between(tone, 1.4, 1.6), stone, n.times(linear(0x7C7568), n.between(n.noise(place, 9, 7, 0.7), 0.3, 0.7, 0.6, 1.1)))
    relief = n.add("ShaderNodeBump", {"Height": n.flat_scan(GRAIN, "height", metres, GRAIN_METRES / 2), "Distance": 0.005}).outputs[0]
    return n.shade(n.add("ShaderNodeBsdfPrincipled", {"Base Color": stone, "Roughness": 0.92, "Normal": relief, "Specular IOR Level": 0.3}).outputs[0])


def speckle(n: Nodes, metres):
    """The crystals one can tell apart from a few steps away, about a centimetre wide, and the pits between them."""
    crystals = n.between(n.noise(metres, 85, 3, 0.8), 0.33, 0.67, 0.5, 1.5)
    pits = n.between(n.noise(metres, 55, 3, 0.7), 0.6, 0.7, 1, 0.4)
    return n.math("MULTIPLY", crystals, pits)


def under_ledges(n: Nodes, metres, below):
    """How dark rain that drips off a ledge has made the stone `below` it: a ragged band right under it, and thin runs that hang from there, each as long as there is water for."""
    broad = n.noise(n.moved(metres, (5, 0.3, 1)), 1.0, 5, 0.7)
    thin = n.noise(n.moved(metres, (34, 0.7, 1)), 1.0, 4, 0.6)
    water = n.math("ADD", n.math("MULTIPLY", broad, 0.62), n.math("MULTIPLY", thin, 0.38))
    runs = n.between(n.math("SUBTRACT", water, n.math("MULTIPLY", below, 0.24)), 0.46, 0.6)
    band = n.between(n.math("ADD", below, n.math("MULTIPLY", n.noise(metres, 13, 5, 0.7), 0.12)), 0.03, 0.12, 1, 0)
    return n.math("MAXIMUM", runs, n.math("MULTIPLY", band, 0.8))


def evenly(n: Nodes, scan: str, metres, wide: float):
    """The grey of a scan `wide` metres across, 1 on average."""
    return n.times(n.grey(n.flat_scan(scan, "colour", metres, wide)), (1 / luminance(mean(scan)),) * 3)


def build_piers(m: Masonry, frame: Matrix) -> None:
    for i in range(1, len(COURSES)):
        low, high = COURSES[i - 1], COURSES[i] - 0.003
        out = LEDGE if i % 2 == 0 else 0
        for right in (False, True):
            for back in (False, True):
                across = lambda a, b: (WIDE - b, WIDE - a) if right else (a, b)
                inwards = lambda a, b: (a - WIDE, b - WIDE) if back else (-b, -a)
                m.block(frame, across(-out, POST + out), (low, high), inwards(-out, POST + out), dirt=RAIN)
                m.block(frame, across(STEP_BACK - out, (STEP_TO if back else FRONT_STEP_TO) + out), (low, high), inwards(STEP_BACK - out, STEP_TO + out), dirt=RAIN)


def build_crown(m: Masonry, frame: Matrix) -> None:
    span = (CROWN_IN, WIDE - CROWN_IN)
    between = (FRONT_STEP_TO - 0.05, WIDE - FRONT_STEP_TO + 0.05)
    back = lambda s: (-s[1], -s[0])
    m.block(frame, span, (CROWN[0], CROWN[1] - 0.003), back(span), dirt=RAIN).block(frame, span, (CROWN[1], CROWN[2]), back(span), dirt=RAIN)
    # Beams all round, which leave the underside of the block deep and dark.
    for side in ((BEAM_IN, BEAM_IN + BEAM_DEEP), (WIDE - BEAM_IN - BEAM_DEEP, WIDE - BEAM_IN)):
        m.block(frame, between, (BEAM_FROM, CROWN[0]), back(side), dirt=RAIN)
        m.block(frame, side, (BEAM_FROM, CROWN[0]), back(between), dirt=RAIN)


def build_inner_block(m: Masonry, frame: Matrix) -> None:
    """A low reddish block of two stones between the feet of the piers, on a dark foot, its top cut low at the corners."""
    span = (STEP_TO + 0.03, WIDE - STEP_TO - 0.03)
    inset = (span[0] + 0.03, span[1] - 0.03)
    back = lambda s: (-s[1], -s[0])
    around = ("left", "right", "front", "back", "top")
    m.block(frame, inset, (0.16, 0.24), back(inset), worn=0.006, sides=around, dirt=0.6)
    m.block(frame, span, (0.24, 0.63), back(span), worn=0.012, sides=around, dirt=0.15)
    m.block(frame, span, (0.633, 1.07), back(span), worn=0.02, sides=around, dirt=0.15)
    cut = (span[0] + 0.1, span[1] - 0.1)
    m.block(frame, cut, (1.06, 1.11), back(cut), worn=0.02, sides=around, dirt=0.3)


def build_steps(m: Masonry) -> None:
    """Broad steps in front, the other three sides straight down, and a heavy block that ends the steps on the left."""
    left, right, back, front = (PLATFORM[side] for side in ("left", "right", "back", "front"))
    eyes = Vector((0, 0, 0))
    before = Matrix.Translation(Vector((0, front, 0)) + eyes)
    for course in range(STEPS):
        top = -course * RISE
        inwards = COPING if course == 0 else TREAD + 0.06
        # Behind the topmost lies the floor, with a joint between them like any other.
        if course == 0:
            m.fill(before, (left, right), (top - RISE, top - 0.004), (-COPING - 0.03, -COPING + 0.03), sides=("top",))
        row(m, before, (left, right), (top - RISE, top), ((course - 1) * TREAD + TREAD - inwards, course * TREAD), ("front", "top", "left", "right"))
    sides = ((Matrix.Translation((left, back, 0)) @ Matrix.Rotation(-1.5708, 4, "Z"), back - front), (Matrix.Translation((right, front, 0)) @ Matrix.Rotation(1.5708, 4, "Z"), back - front), (Matrix.Translation((right, back, 0)) @ Matrix.Rotation(3.14159, 4, "Z"), right - left))
    for frame, long in sides:
        for course in range(STEPS):
            row(m, frame, (0, long), (-(course + 1) * RISE, -course * RISE), (-COPING, 0), ("front", "top") if course == 0 else ("front",))
    end = Matrix.Translation((left, front, 0))
    for up in ((GROUND, -0.38), (-0.374, 0.42)):
        m.block(end, (-0.05, 1.5), up, (-2.1, 1.75), worn=0.02, sides=("left", "front", "back", "top"), dirt=0.45)
        m.block(end, (1.506, 3.0), up, (-2.1, 1.75), worn=0.02, sides=("right", "front", "back", "top"), dirt=0.45)


def row(m: Masonry, frame: Matrix, x, up, out, sides) -> None:
    """Blocks side by side with open joints between them."""
    at, end = x
    while at < end:
        to = end if end - at < 2 else at + m.random.uniform(1.4, 2.0)
        # The highest ones carry on the floor of the fight, which is level.
        settled = m.random.uniform(-0.001 if up[1] == 0 else -0.004, 0.0)
        m.block(frame, (at + JOINT / 2, to - JOINT / 2), (up[0], up[1] + settled), (out[0], out[1] + m.random.uniform(-0.004, 0.004)), worn=0.016, sides=sides, dirt=0.7)
        if to < end:
            m.fill(frame, (to - JOINT, to + JOINT), (up[0], up[1] - 0.003), (out[0], out[1] - 0.004), sides=[side for side in sides if side in ("front", "top")])
        at = to


def build_mortar(collection) -> None:
    """What fills the joints, a little behind the faces of the stones."""
    left, right, back, front = (PLATFORM[side] for side in ("left", "right", "back", "front"))
    b = Blocks("mortar", Matrix(), collection)
    pale = stone("mortar", "granular_concrete", 0x7A7468, 0.8, varied=0.0, dirt=0.3)
    inside = 0.008
    for course in range(STEPS):
        top = -course * RISE - inside
        b.box((left + inside, right - inside), (GROUND, top), (-back + inside, -front + course * TREAD - inside), pale)
    b.finish()
