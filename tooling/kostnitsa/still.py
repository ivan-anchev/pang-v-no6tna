"""
Renders what the page shows while the game gets ready: the square, with nobody in it, from where the first cut of the title film starts.
`blender -b <square.blend> -P still.py -- <out.png>`. `TOWER` in src/game/title/cuts.ts has the same place to stand and the same lens.
"""
import math
import pathlib
import sys
import tempfile

import bpy
import numpy
import OpenImageIO as oiio
from mathutils import Vector

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from develop import developed, write  # noqa: E402
from square import scene  # noqa: E402

# In Blender's space, whose y runs ahead and whose z runs up.
FROM, AT, LENS = Vector((-3.4, -1.6, 1.35)), Vector((-21.5, 60, 17)), 24
# As wide as the widest windows, so that a narrower one shows the middle of it.
SIZE = 2520, 1080


def sky():
    """What the game has where there is nothing else: a table from straight up to straight down, looked up along every line of sight."""
    table = numpy.fromfile(pathlib.Path(__file__).parents[2] / "src/stage/kostnitsa/taken/sky.bin", numpy.float16).reshape(512, 2, 4)[:, 0, :3].astype("f")
    ahead = numpy.array((AT - FROM).normalized())
    right = numpy.cross(ahead, (0, 0, 1))
    right /= numpy.linalg.norm(right)
    up = numpy.cross(right, ahead)
    half = math.tan(math.radians(LENS) / 2)
    x = (numpy.arange(SIZE[0]) + 0.5 - SIZE[0] / 2) / SIZE[1] * 2 * half
    y = (SIZE[1] / 2 - numpy.arange(SIZE[1]) - 0.5) / SIZE[1] * 2 * half
    way = ahead + x[None, :, None] * right + y[:, None, None] * up
    row = numpy.arccos(way[:, :, 2] / numpy.linalg.norm(way, axis=2)) / math.pi * 512 - 0.5
    return numpy.stack([numpy.interp(row, numpy.arange(512), table[:, each]) for each in range(3)], 2)


def graded(v):
    """The way `grade.ts` does, but for the grain, which moves."""
    light = (v @ numpy.array([0.2126, 0.7152, 0.0722]))[:, :, None]
    ramp = lambda least, most, x: (lambda t: t * t * (3 - 2 * t))(numpy.clip((x - least) / (most - least), 0, 1))
    v = light + (v - light) * 1.06
    warm = ramp(0.1, 0.75, light)
    v = v + (numpy.array([-0.008, -0.002, 0.012]) * (1 - warm) + numpy.array([0.012, 0.004, -0.012]) * warm) * ramp(0, 0.1, light)
    v = v * 0.92 + 0.08 * v * v * (3 - 2 * v)
    return numpy.clip(v, 0, 1)


eye = bpy.data.cameras.new("eye")
eye.sensor_fit, eye.angle, eye.clip_end = "VERTICAL", math.radians(LENS), 3000
camera = bpy.data.objects.new("eye", eye)
camera.location, camera.rotation_euler = FROM, (AT - FROM).to_track_quat("-Z", "Y").to_euler()
scene.use_cycles(96)
view = bpy.context.scene
view.collection.objects.link(camera)
view.camera = camera
view.render.resolution_x, view.render.resolution_y = SIZE
view.render.resolution_percentage = 100
view.render.film_transparent = True
view.render.image_settings.color_mode = "RGBA"
with tempfile.TemporaryDirectory() as folder:
    view.render.filepath = f"{folder}/still.exr"
    bpy.ops.render.render(write_still=True)
    light = oiio.ImageBuf(view.render.filepath).get_pixels(oiio.FLOAT)
picture = light[:, :, :3] + sky() * (1 - light[:, :, 3:4])
write(graded(developed(picture)), sys.argv[sys.argv.index("--") + 1])
