"""
Films the people on the square, one picture for every moment of what they do, for `pack.py` to put side by side. The add-on MPFB 2 makes them up and
MakeHuman's own assets dress them: `blender -b -P people.py -- <scans> <pictures> [name ...]`.
"""
import math
import pathlib
import sys
import zipfile

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, str(pathlib.Path(__file__).parent))
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.preferences.addon_enable(module="bl_ext.user_default.mpfb")
from bl_ext.user_default.mpfb.services import LocationService  # noqa: E402
from crowd.bodies import make  # noqa: E402
from crowd.bones import Bones  # noqa: E402
from crowd.cast import CAST, SLAB, SLAB_FRONT, Picture  # noqa: E402
from fetch import WARDROBE  # noqa: E402
from square.layout import CAMERA, GROUND, PLATFORM  # noqa: E402
from square.scene import light, use_cycles  # noqa: E402

SAMPLES, SHADOW_SAMPLES = 40, 16
# What the stone they are on throws back.
STONE = (0.27, 0.25, 0.21, 1)


def film(picture: Picture, into: pathlib.Path, moments=None) -> None:
    """All its moments, or only some."""
    people = [(part, *make(part.person)) for part in picture.parts]
    skeletons = []
    for part, _, rig in people:
        rig.matrix_world = Matrix.Translation(part.at) @ Matrix.Rotation(math.radians(part.turned), 4, "Z") @ rig.matrix_world
        skeletons.append(Bones(rig))
    look_at(picture)
    stone = lay_stone(picture)
    bodies = [each for _, _, rig in people for each in rig.children_recursive]
    render = bpy.context.scene.render
    for frame in moments or range(picture.moments):
        for (part, *_), bones in zip(people, skeletons):
            bones.take(part.pose(bones, frame))
        for which, samples in (("person", SAMPLES), ("shadow", SHADOW_SAMPLES)):
            for each in bodies:
                each.visible_camera = which == "person"
            for each in stone:
                # It hides whatever part of them is inside it.
                each.is_holdout, each.is_shadow_catcher = which == "person", which == "shadow"
            bpy.context.scene.cycles.samples = samples
            render.filepath = str(into / f"{picture.name}-{which}-{frame:02d}.exr")
            bpy.ops.render.render(write_still=True)
    for each in (*bodies, *stone, *(rig for _, _, rig in people)):
        bpy.data.objects.remove(each)


def look_at(picture: Picture) -> None:
    """From where the game looks at the square, level, with the picture's edges where it hangs."""
    scene = bpy.context.scene
    camera = bpy.data.cameras.new("camera")
    scene.camera = bpy.data.objects.new("camera", camera)
    scene.collection.objects.link(scene.camera)
    scene.camera.location, scene.camera.rotation_euler = CAMERA, (math.radians(90), 0, 0)
    away = picture.ahead - CAMERA.y
    wide = picture.right - picture.left
    scene.render.resolution_x, scene.render.resolution_y = round(wide * picture.dense), round(picture.high * picture.dense)
    longest = max(wide, picture.high)
    camera.sensor_fit, camera.sensor_width = "AUTO", 36
    camera.lens = 36 * away / longest
    camera.shift_x = (picture.at + (picture.left + picture.right) / 2 - CAMERA.x) / longest
    camera.shift_y = (picture.floor + picture.high / 2 - CAMERA.z) / longest
    camera.clip_end = 1000
    scene.render.film_transparent = True


def lay_stone(picture: Picture) -> list[bpy.types.Object]:
    """What they stand and sit on. It throws light back at them and takes their shadow, but is never seen itself."""
    material = bpy.data.materials.new("stone")
    material.use_nodes = True
    coat = next(node for node in material.node_tree.nodes if node.type == "BSDF_PRINCIPLED")
    coat.inputs["Base Color"].default_value, coat.inputs["Roughness"].default_value = STONE, 0.95
    if picture.floor < 0:
        laid = [box("ground", Matrix.Translation((0, 0, GROUND)), (-200, 200), (0, 200), (-1, 0))]
    else:
        (left, near), (right, far) = SLAB_FRONT
        along = math.atan2(far - near, right - left)
        slab = Matrix.Translation((left, near, 0)) @ Matrix.Rotation(along, 4, "Z")
        laid = [
            box("platform", Matrix(), (PLATFORM["left"], PLATFORM["right"]), (PLATFORM["front"], PLATFORM["back"]), (GROUND, 0)),
            box("slab", slab, (0, 3.22), (0, 3.22), (0, SLAB)),
            *(box("pier", slab, (x, x + 0.6), (y, y + 0.6), (SLAB, 6)) for x in (0.65, 2.02) for y in (0.65, 2.02)),
        ]
    for each in laid:
        each.data.materials.append(material)
    return laid


def box(name: str, frame: Matrix, x, y, z) -> bpy.types.Object:
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([frame @ Vector((x[i & 1], y[i >> 1 & 1], z[i >> 2])) for i in range(8)], [], [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)])
    made = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(made)
    return made


if __name__ == "__main__":
    given = sys.argv[sys.argv.index("--") + 1:]
    scans, target = pathlib.Path(given[0]), pathlib.Path(given[1]).resolve() / "people"
    target.mkdir(parents=True, exist_ok=True)
    wardrobe = pathlib.Path(LocationService.get_user_data())
    if not (wardrobe / "clothes").exists():
        zipfile.ZipFile(scans / WARDROBE).extractall(wardrobe)
    light()
    use_cycles(SAMPLES)
    for each in CAST:
        if not given[2:] or each.name in given[2:]:
            film(each, target)
            print(f"filmed {each.name}", flush=True)
