"""
Looks at the square, or some of it, from anywhere: `blender -b -P look.py -- <scans> <out.exr> [--parts=town,trees] [--from=x,y,z] [--at=x,y,z] [--lens=34.5] [--size=960x540] [--samples=64]`.
Without a place to stand it is the game's side camera.
"""
import math
import pathlib
import sys
import time

import bpy
from mathutils import Vector

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from square import scene  # noqa: E402
from square.layout import CAMERA  # noqa: E402

given = sys.argv[sys.argv.index("--") + 1:]
options = dict(each[2:].split("=", 1) for each in given if each.startswith("--"))
scans, out = [pathlib.Path(each) for each in given if not each.startswith("--")]
vector = lambda text: Vector([float(part) for part in text.split(",")])

began = time.time()
scene.build(scans, tuple(options.get("parts", "memorial,town,trees,hills,ground").split(",")))
print(f"built in {time.time() - began:.0f} s")
scene.use_cycles(int(options.get("samples", 64)))
stands = vector(options["from"]) if "from" in options else CAMERA
looks = vector(options["at"]) if "at" in options else Vector((0, 0, 1.34))
eye = bpy.data.cameras.new("eye")
eye.sensor_fit, eye.angle, eye.clip_end = "VERTICAL", math.radians(float(options.get("lens", 34.5))), 3000
camera = bpy.data.objects.new("eye", eye)
camera.location, camera.rotation_euler = stands, (looks - stands).to_track_quat("-Z", "Y").to_euler()
view = bpy.context.scene
view.collection.objects.link(camera)
view.camera = camera
view.render.resolution_x, view.render.resolution_y = (int(part) for part in options.get("size", "960x540").split("x"))
view.render.filepath = str(out)
bpy.ops.render.render(write_still=True)
print(f"done in {time.time() - began:.0f} s")
