"""Puts up the whole square and keeps it: `blender -b -P build.py -- <scans> <square.blend>`."""
import pathlib
import sys
import time

import bpy

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from square import scene  # noqa: E402

scans, kept = (pathlib.Path(each) for each in sys.argv[sys.argv.index("--") + 1:][:2])
began = time.time()
scene.build(scans)
bpy.ops.wm.save_as_mainfile(filepath=str(kept), compress=False)
print(f"built in {time.time() - began:.0f} s: {len(bpy.data.objects)} objects")
