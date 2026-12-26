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
bpy.ops.preferences.addon_enable(module="bl_ext.blender_org.mpfb")
from bl_ext.blender_org.mpfb.services import LocationService  # noqa: E402
from crowd.bodies import make  # noqa: E402
from crowd.carried import put_down, rucksack  # noqa: E402
from crowd.cast import CAST, Picture  # noqa: E402
from crowd.cloth import Wardrobe  # noqa: E402
from crowd.sheet import ground_of, seen_from_above  # noqa: E402
from fetch import WARDROBES  # noqa: E402
from square.layout import CAMERA, GROUND, PLATFORM  # noqa: E402
from square.scene import light, use_cycles  # noqa: E402

SAMPLES, SHADOW_SAMPLES = 48, 64
# What the stone they are on throws back.
STONE = (0.27, 0.25, 0.21, 1)
# How many degrees further to the right the sun is for the people themselves. Where it is, it is so nearly behind us that somebody round has no shaded side.
FROM_THE_SIDE = 30
# From there it falls on their backs less squarely, which this makes up for.
SUN_GAINS = 1.25
# The game's stone is this much darker in the shade than the sky here would leave them.
SKY_KEEPS = 0.4


def film(picture: Picture, into: pathlib.Path, moments=None) -> None:
    """All its moments, or only some."""
    people = [make(part.person) for part in picture.parts]
    for part, person in zip(picture.parts, people):
        person.rig.matrix_world = Matrix.Translation(part.at) @ Matrix.Rotation(math.radians(part.turned), 4, "Z") @ person.rig.matrix_world
    part_of = {id(person): part for part, person in zip(picture.parts, people)}
    wardrobe = Wardrobe(people, lambda person, moment: part_of[id(person)].pose(person.bones, moment))
    seen = [each for person in people for each in person.seen]
    for x, y, turned, colour in picture.bags:
        seen.append(rucksack(colour))
        put_down(seen[-1], Vector((x, y, picture.floor)), turned)
    stone = lay_stone(picture)
    for moment in range(picture.moments):
        wardrobe.go_on(moment) if moment else wardrobe.dress(picture.parts[0].frames)
        if moments is None or moment in moments:
            show(seen + wardrobe.fallen, stone, only_shadow=False)
            turn_sun(FROM_THE_SIDE)
            look_at(picture)
            take(into / f"{picture.name}-person-{moment:02d}.exr", SAMPLES)
            turn_sun(-FROM_THE_SIDE)
        if moment == 0:
            show(seen + wardrobe.fallen, stone, only_shadow=True)
            look_down_at(picture)
            take(into / f"{picture.name}-shadow.exr", SHADOW_SAMPLES)
    wardrobe.clear()
    for each in [each for each in bpy.data.objects if each.type != "LIGHT"]:
        bpy.data.objects.remove(each)


def show(bodies, stone, only_shadow: bool) -> None:
    for each in bodies:
        each.visible_camera = not only_shadow
    for each in stone:
        # It hides whatever part of them is inside it.
        each.is_holdout, each.is_shadow_catcher = not only_shadow, only_shadow


def light_people() -> None:
    light()
    sky = next(node for node in bpy.context.scene.world.node_tree.nodes if node.type == "BACKGROUND")
    sky.inputs["Strength"].default_value *= SKY_KEEPS
    bpy.data.objects["sun"].data.energy *= SUN_GAINS


def turn_sun(degrees: float) -> None:
    sun = bpy.data.objects["sun"]
    sun.rotation_euler = (Matrix.Rotation(math.radians(degrees), 4, "Z") @ sun.matrix_world).to_euler()
    bpy.context.view_layer.update()


def take(path: pathlib.Path, samples: int) -> None:
    render = bpy.context.scene.render
    bpy.context.scene.cycles.samples = samples
    render.filepath, render.film_transparent = str(path), True
    bpy.ops.render.render(write_still=True)


def add_camera() -> bpy.types.Camera:
    scene = bpy.context.scene
    camera = bpy.data.cameras.new("camera")
    scene.camera = bpy.data.objects.new("camera", camera)
    scene.collection.objects.link(scene.camera)
    camera.sensor_fit, camera.sensor_width, camera.clip_end = "AUTO", 36, 1000
    return camera


def look_at(picture: Picture) -> None:
    """From where the game looks at the square, level, with the picture's edges where it hangs."""
    scene, camera = bpy.context.scene, add_camera()
    scene.camera.location, scene.camera.rotation_euler = CAMERA, (math.radians(90), 0, 0)
    away = picture.ahead - CAMERA.y
    wide = picture.right - picture.left
    scene.render.resolution_x, scene.render.resolution_y = round(wide * picture.dense), round(picture.high * picture.dense)
    longest = max(wide, picture.high)
    camera.lens = 36 * away / longest
    camera.shift_x = (picture.at + (picture.left + picture.right) / 2 - CAMERA.x) / longest
    camera.shift_y = (picture.floor + picture.high / 2 - CAMERA.z) / longest


def look_down_at(picture: Picture) -> None:
    """At the ground they are on, from straight above."""
    scene, camera = bpy.context.scene, add_camera()
    ground = ground_of(picture)
    camera.type, camera.ortho_scale = "ORTHO", max(ground.wide, ground.deep)
    scene.camera.location = (ground.left + ground.wide / 2, ground.near + ground.deep / 2, picture.floor + 20)
    scene.render.resolution_x, scene.render.resolution_y = seen_from_above(picture)


def lay_stone(picture: Picture) -> list[bpy.types.Object]:
    """What they stand and sit on. It throws light back at them and takes their shadow, but is never seen itself."""
    material = bpy.data.materials.new("stone")
    material.use_nodes = True
    coat = next(node for node in material.node_tree.nodes if node.type == "BSDF_PRINCIPLED")
    coat.inputs["Base Color"].default_value, coat.inputs["Roughness"].default_value = STONE, 0.95
    laid = [box("ground", Matrix.Translation((0, 0, GROUND)), (-200, 200), (0 if picture.floor < 0 else PLATFORM["back"], 200), (-1, 0))]
    if picture.floor == 0:
        laid.append(box("platform", Matrix(), (PLATFORM["left"], PLATFORM["right"]), (PLATFORM["front"], PLATFORM["back"]), (GROUND, 0)))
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
    theirs = pathlib.Path(LocationService.get_user_data())
    for each in WARDROBES:
        zipfile.ZipFile(scans / pathlib.Path(each).name).extractall(theirs)
    light_people()
    use_cycles(SAMPLES)
    for each in CAST:
        if not given[2:] or each.name in given[2:]:
            film(each, target)
            print(f"filmed {each.name}", flush=True)
