"""The house of culture on its rise at the far left: a porch of round columns under a heavy cornice with bronze horsemen on it, and a taller hall behind."""
import bpy
from mathutils import Matrix, Vector

from .blocks import Blocks
from .layout import PAVING, along
from .openings import rooms, window
from .palette import of

FRONT = ((-97, 135), (-61, 136))
LONG, DEEP = 36, 50
# Up from the photographer's eyes: where the columns stand, what they carry, and where the hall behind begins and ends.
BASE, BEAM, CORNICE, ROOF, HALL = 9.5, 20.4, 21.9, 24, 33
COLUMNS = 9


def build(collection) -> None:
    b = Blocks("house of culture", along(*FRONT), collection, 5)
    b.box((-1, LONG + 1), (PAVING, BASE), (-DEEP, 1), of("plinth"))
    for i in range(5):
        b.box((2, LONG - 2), (PAVING, BASE - 0.4 - i * 0.17), (1, 1.4 + i * 0.36), of("plinth"))
    build_porch(b)
    build_cornice(b)
    build_hall(b)
    b.finish()
    for x in (LONG - 25, LONG - 2.2):
        build_horseman(collection, along(*FRONT) @ Matrix.Translation((x, 1.6, CORNICE + 1.75)))


def build_porch(b: Blocks) -> None:
    """Round columns, wider in the lower third, on bases and under square slabs, and tall windows in the shade behind them."""
    apart = (LONG - 2) / (COLUMNS - 1)
    b.box((0, LONG), (BASE, BASE + 0.4), (-3.6, 0.4), of("plinth"))
    for i in range(COLUMNS):
        x = 1 + i * apart
        tall = BEAM - 1.1 - BASE
        shaft = [(0.56, 0.5), (0.57, tall * 0.33), (0.545, tall * 0.6), (0.49, tall)]
        profile = [(0.78, 0), (0.78, 0.18), (0.72, 0.24), (0.76, 0.3), (0.66, 0.42), (0.6, 0.46), *shaft, (0.52, tall + 0.03), (0.52, tall + 0.1), (0.5, tall + 0.14), (0.7, tall + 0.4), (0.72, tall + 0.5)]
        b.turned(Matrix.Translation((x, 0.75, BASE)), profile, of("render"), 36)
        b.box((x - 0.82, x + 0.82), (BEAM - 0.6, BEAM), (-1.57, 0.07), of("render"))
        if i == COLUMNS - 1:
            break
        left, right = x + 1.15, x + apart - 1.15
        top = BEAM
        for low, high in ((BASE + 6.2, BASE + 8.9), (BASE + 0.4, BASE + 5.0)):
            b.box((x, x + apart), (high, top), (-4, -3.4), of("render shade"))
            for jamb in ((x, left), (right, x + apart)):
                b.box(jamb, (low, high), (-4, -3.4), of("render shade"))
            window(b, (left, right), (low, high), -3.75, panes=2, bar=0.72, frame="brown frame", blinds=0.3)
            top = low
    rooms(b, (0, LONG), [(BASE, BASE + 5.6), (BASE + 5.8, BEAM)], -4, 6, apart)
    for x in ((0, 1), (LONG - 1, LONG)):
        b.box(x, (BASE, BEAM), (-DEEP, -3.4), of("render shade"))


def build_cornice(b: Blocks) -> None:
    """A beam, a row of small blocks, a shelf that stands far out, and two steps back up to the roof."""
    for out, up, material in (
        (0, (BEAM, BEAM + 0.8), "render"), (0.08, (BEAM + 0.72, BEAM + 0.8), "render"), (-0.2, (BEAM + 0.8, CORNICE - 0.3), "render"), (0.95, (CORNICE - 0.3, CORNICE), "render"),
        (0.6, (CORNICE, CORNICE + 0.45), "render"), (-2.6, (CORNICE + 0.45, CORNICE + 1.2), "render"), (-5, (CORNICE + 1.2, ROOF), "roof edge"),
    ):
        b.box((-out, LONG + out), up, (-DEEP, out), of(material))
    for i in range(int((LONG - 0.3) / 0.95)):
        x = 0.3 + i * 0.95
        b.box((x, x + 0.45), (CORNICE - 0.62, CORNICE - 0.3), (-0.3, 0.45), of("render"))
    for i in range(4 * COLUMNS):
        x = 0.8 + i * (LONG - 1.6) / (4 * COLUMNS - 1)
        b.box((x - 0.12, x + 0.12), (CORNICE + 0.45, CORNICE + 0.52), (0.2, 0.55), of("render"))


def build_hall(b: Blocks) -> None:
    """The tall hall behind: windows in three panes between slim piers, a cornice, and a low gable between two blocks."""
    left, right, front = 15, LONG + 2, -26
    b.box((left, right), (ROOF - 2, HALL - 8.4), (-46, front), of("render"))
    b.box((left, right), (HALL - 0.2, HALL), (-46, front), of("render"))
    b.box((left, right), (HALL - 8.4, HALL), (-46, front - 3), of("dark room"))
    b.box((left - 0.7, right + 0.7), (HALL, HALL + 0.9), (-46.7, front + 0.7), of("render"))
    b.box((left, right), (HALL + 0.9, HALL + 2.1), (-46, front), of("render"))
    for x in (left - 0.2, right - 4):
        b.box((x, x + 4.2), (HALL + 0.9, HALL + 2.8), (-46, front + 0.25), of("render"))
    bays = 7
    bay = (right - left - 2) / bays
    b.box((left, left + 1.3), (HALL - 8.4, HALL), (-46, front), of("render"))
    b.box((right - 1.3, right), (HALL - 8.4, HALL), (-46, front), of("render"))
    for i in range(bays + 1):
        x = left + 1 + i * bay
        b.box((x - 0.5, x + 0.5), (HALL - 8.4, HALL), (-28, front), of("render"))
        b.box((x - 0.28, x + 0.28), (ROOF - 1, HALL), (front, front + 0.5), of("render"))
        if i == bays:
            break
        for pane in range(3):
            low = HALL - 7.8 + pane * 2.5
            window(b, (x + 0.5, x + bay - 0.5), (low, low + 2.15), front - 0.4, panes=3, frame="brown frame", blinds=0.2)
            b.box((x + 0.5, x + bay - 0.5), (low - 0.35, low), (front - 0.6, front - 0.1), of("render"))


# A man with a raised arm on a rearing horse: joints in metres (along, across, up) with how thick it is there, and which joint each hangs on.
HORSEMAN = [
    ((0.55, 0, 1.75), 0.46, None), ((0.0, 0, 2.05), 0.42, 0), ((-0.6, 0, 2.35), 0.44, 1),
    ((-0.95, 0, 2.95), 0.27, 2), ((-1.2, 0, 3.4), 0.19, 3), ((-1.55, 0, 3.3), 0.16, 4), ((-1.85, 0, 3.05), 0.1, 5),
    ((0.75, 0.22, 1.15), 0.26, 0), ((0.45, 0.24, 0.6), 0.13, 7), ((0.75, 0.24, 0.05), 0.09, 8),
    ((0.85, -0.22, 1.15), 0.26, 0), ((0.7, -0.24, 0.6), 0.13, 10), ((1.0, -0.24, 0.05), 0.09, 11),
    ((-1.05, 0.2, 2.15), 0.15, 2), ((-1.4, 0.2, 2.35), 0.1, 13), ((-1.5, 0.2, 1.9), 0.08, 14),
    ((-1.15, -0.2, 1.9), 0.15, 2), ((-1.5, -0.2, 1.7), 0.1, 16), ((-1.4, -0.2, 1.3), 0.08, 17),
    ((1.0, 0, 1.9), 0.14, 0), ((1.3, 0, 1.4), 0.12, 19), ((1.35, 0, 0.8), 0.06, 20),
    ((0.0, 0, 2.6), 0.24, 1), ((0.02, 0, 3.15), 0.27, 22), ((-0.02, 0, 3.5), 0.1, 23), ((-0.06, 0, 3.72), 0.16, 24),
    ((-0.1, 0.32, 3.3), 0.11, 23), ((-0.45, 0.4, 3.6), 0.09, 26), ((-0.75, 0.4, 4.05), 0.07, 27),
    ((-0.05, -0.32, 3.2), 0.11, 23), ((-0.35, -0.3, 2.85), 0.08, 29),
    ((-0.2, 0.42, 2.35), 0.15, 22), ((-0.35, 0.5, 1.8), 0.1, 31), ((-0.2, -0.42, 2.35), 0.15, 22), ((-0.35, -0.5, 1.8), 0.1, 33),
]


def build_horseman(collection, frame: Matrix) -> None:
    mesh = bpy.data.meshes.new("horseman")
    mesh.from_pydata([Vector(at) for at, _, _ in HORSEMAN], [(i, on) for i, (_, _, on) in enumerate(HORSEMAN) if on is not None], [])
    cast = bpy.data.objects.new("horseman", mesh)
    cast.matrix_world = frame
    collection.objects.link(cast)
    skin = cast.modifiers.new("skin", "SKIN")
    skin.use_smooth_shade = True
    for vertex, (_, thick, _) in zip(mesh.skin_vertices[0].data, HORSEMAN):
        vertex.radius = (thick, thick * 0.85)
    mesh.skin_vertices[0].data[0].use_root = True
    cast.modifiers.new("round", "SUBSURF").render_levels = 2
    mesh.materials.append(of("bronze"))
    foot = Blocks("horseman's foot", frame, collection)
    foot.box((-1.5, 1.5), (-0.65, 0.05), (-0.8, 0.8), of("render")).finish()
