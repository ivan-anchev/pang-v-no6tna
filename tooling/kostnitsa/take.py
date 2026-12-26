"""
Photographs the square for the game: `blender -b square.blend -P take.py -- <folder> [layers] [ground] [floor] [probe] [stones] [plants] [posts] [--samples=128] [--scale=1]`.
Each picture ends up in the folder in linear light, for `pack.py` to make files of that the game loads.
"""
import math
import pathlib
import sys
import time
from contextlib import contextmanager
from dataclasses import replace

import bpy
import numpy
from mathutils import Vector

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from square import scene as lighting  # noqa: E402
from square.layout import CAMERA, spot  # noqa: E402
from square.trees import BEHIND_THE_BUSH  # noqa: E402
from square.views import CLOSE, FLOOR_LIGHT, FLOOR_SHEETS, GROUND_SHEET, LAYERS, LITTER, PAVING_TILE, PLANTS, POSTS, REGIONS, STONES, WHITE_STONE, Region, Sheet  # noqa: E402

given = sys.argv[sys.argv.index("--") + 1:]
options = dict(each[2:].split("=", 1) for each in given if each.startswith("--"))
folder, *wanted = [each for each in given if not each.startswith("--")]
folder = pathlib.Path(folder)
folder.mkdir(parents=True, exist_ok=True)
SCALE = float(options.get("scale", 1))
SAMPLES = int(options.get("samples", 128))
CHEST = Vector((0, 0, 1.25))
FLOOR_STONES = ("floor", "steps", "mortar")

scene = bpy.context.scene
collections = {each.name: each for each in scene.collection.children}


def layer_of(thing: bpy.types.Object, collection: str) -> str | None:
    """Which layer something is photographed on. The game draws the monument, the platform and the ground itself."""
    if collection in ("trees", "street"):
        middle = sum((thing.matrix_world @ Vector(corner) for corner in thing.bound_box), Vector()) / 8
        # On one layer with the bush, what lies between them would be stretched as the camera moves.
        if (middle - spot(BEHIND_THE_BUSH)).xy.length < 3:
            return "trees"
        return "close" if (middle - CAMERA).xy.length < CLOSE else "trees"
    # It stands behind the edge of the roof, and would bend towards that.
    if thing.name.startswith("mast"):
        return "far"
    # They stand in front of the taller hall, and the game shows more of that as the camera moves.
    if thing.name.startswith("horseman"):
        return "town"
    return {"town": "town", "culture": "far", "hills": "far"}.get(collection)


def show(shown) -> None:
    """Has the camera see only that. Everything else still throws its shadow and its light."""
    for name, collection in collections.items():
        for thing in collection.objects:
            thing.visible_camera = shown(thing, name)


def add_camera(kind: str) -> bpy.types.Object:
    lens = bpy.data.cameras.new(kind)
    lens.type, lens.clip_start, lens.clip_end = kind, 0.01, 4000
    camera = bpy.data.objects.new(kind, lens)
    scene.collection.objects.link(camera)
    scene.camera = camera
    return camera


def take(name: str, size: tuple[int, int], passes=()) -> None:
    began = time.time()
    scene.render.resolution_x, scene.render.resolution_y = (max(8, round(side * SCALE)) for side in size)
    layer = scene.view_layers[0]
    for each in ("z", "normal", "diffuse_color"):
        setattr(layer, f"use_pass_{each}", each in passes)
    scene.render.image_settings.media_type = "MULTI_LAYER_IMAGE"
    scene.render.image_settings.file_format = "OPEN_EXR_MULTILAYER"
    scene.render.image_settings.color_depth = "32" if "z" in passes else "16"
    scene.render.filepath = str(folder / f"{name}.exr")
    bpy.ops.render.render(write_still=True)
    print(f"took {name} at {scene.render.resolution_x}x{scene.render.resolution_y} in {time.time() - began:.0f} s", flush=True)


def stand_round(camera: bpy.types.Object, at: Vector, region: Region | None = None) -> None:
    """Has a round camera look from `at`, all round or at one region."""
    lens = camera.data
    lens.panorama_type = "EQUIRECTANGULAR"
    camera.location = at
    camera.rotation_euler = (math.pi / 2, 0, -(region.towards if region else 0))
    if region:
        half = region.either_side + region.spare
        lens.longitude_min, lens.longitude_max, lens.latitude_min, lens.latitude_max = -half, half, region.lowest, region.highest


def take_layers() -> None:
    scene.render.film_transparent = True
    # A window is as far off as its glass, not as the room behind it.
    scene.view_layers[0].pass_alpha_threshold = 0
    camera = add_camera("PANO")
    for region in REGIONS:
        stand_round(camera, CAMERA, region)
        for layer in options["layers"].split(",") if "layers" in options else LAYERS:
            show(lambda thing, name: layer_of(thing, name) == layer)
            take(f"{region.name}-{layer}", region.size, ("z",))


def take_from_above(sheet: Sheet, passes=()) -> None:
    camera = add_camera("ORTHO")
    camera.data.clip_end = 400
    camera.location = ((sheet.left + sheet.right) / 2, (sheet.front + sheet.back) / 2, 200)
    camera.data.ortho_scale = max(sheet.right - sheet.left, sheet.back - sheet.front)
    take(sheet.name, sheet.size, passes)


def take_ground() -> None:
    scene.render.film_transparent = False
    show(lambda _, name: name == "ground")
    take_from_above(GROUND_SHEET)
    show(lambda _, name: name == "paving")
    take_from_above(PAVING_TILE)


def take_floor() -> None:
    """Its own colour and which way it faces: the game lights it, as the men's shadows fall on it."""
    scene.render.film_transparent = False
    show(lambda _, name: name == "memorial")
    for thing in collections["memorial"].objects:
        thing.hide_render = thing.name not in FLOOR_STONES
    # No light is wanted of these, so few looks at each pixel will do.
    scene.cycles.samples = 24
    for sheet in FLOOR_SHEETS:
        take_from_above(sheet, ("normal", "diffuse_color"))
    scene.cycles.samples = SAMPLES
    for thing in collections["memorial"].objects:
        thing.hide_render = False
    take_light_on_floor()


def take_light_on_floor() -> None:
    """What falls on the floor, as if all of it were one pale grey: the light of the sun alone, and all of it."""
    show(lambda thing, _: thing.name in FLOOR_STONES)
    stones = [bpy.data.objects[name].data.materials for name in FLOOR_STONES]
    own, white = [each[0] for each in stones], make_white()
    for each in stones:
        each[0] = white
    take_from_above(FLOOR_LIGHT)
    with only_sun():
        take_from_above(replace(FLOOR_LIGHT, name="floor-sun"))
    for each, material in zip(stones, own):
        each[0] = material


@contextmanager
def only_sun():
    """Turns off the sky, and all light but what comes straight from the sun."""
    sky, bounces = scene.world.node_tree.nodes["Background"].inputs["Strength"], scene.cycles.max_bounces
    skylight, sky.default_value, scene.cycles.max_bounces = sky.default_value, 0, 0
    yield
    sky.default_value, scene.cycles.max_bounces = skylight, bounces


def take_probe() -> None:
    """The light from all round that reaches a man's chest, but for the sun itself."""
    scene.render.film_transparent = False
    show(lambda *_: True)
    stand_round(add_camera("PANO"), CHEST)
    take("probe", (1024, 512))


def take_stones() -> None:
    """
    For the stones the game draws itself: their shapes, their own colour, the light that reaches them from the sky and off other things, and how
    much of the sun does. Light is baked onto white, so that it holds for any colour.
    """
    scene.cycles.use_denoising = False
    # Else the first bake finds everything as hidden as it was from the camera before.
    scene.render.use_persistent_data = False
    scene.render.bake.margin = 6
    sun, white = bpy.data.objects["sun"], make_white()
    show(lambda *_: True)
    for name, side in STONES.items():
        thing = bpy.data.objects[name]
        keep_shape(thing, ("metres", "light"))
        bpy.ops.object.select_all(action="DESELECT")
        thing.select_set(True)
        bpy.context.view_layer.objects.active = thing
        thing.data.uv_layers.active = thing.data.uv_layers["light"]
        own = thing.data.materials[0]
        bake(thing, own, f"{name}-colour", side, {"COLOR"}, 24)
        thing.data.materials[0] = white
        bake(thing, white, f"{name}-indirect", side // 2, {"INDIRECT"}, SAMPLES * 4)
        sun.hide_render = True
        bake(thing, white, f"{name}-sky", side // 2, {"DIRECT"}, SAMPLES * 4)
        sun.hide_render = False
        with only_sun():
            bake(thing, white, f"{name}-sun", side // 2, {"DIRECT"}, SAMPLES)
        thing.data.materials[0] = own


def take_plants() -> None:
    for name in PLANTS:
        keep_shape(bpy.data.objects[name], ("leaf",))
    keep_shape(bpy.data.objects[LITTER], (), ("own",))


def take_posts() -> None:
    """Their shape, with all the light they throw at the side camera in the colours of their corners."""
    show(lambda *_: True)
    scene.render.use_persistent_data = False
    stand_round(add_camera("PANO"), CAMERA)
    posts = bpy.data.objects[POSTS]
    light = posts.data.color_attributes.new("light", "FLOAT_COLOR", "CORNER")
    posts.data.color_attributes.active_color = light
    bpy.ops.object.select_all(action="DESELECT")
    posts.select_set(True)
    bpy.context.view_layer.objects.active = posts
    scene.render.bake.target, scene.render.bake.view_from = "VERTEX_COLORS", "ACTIVE_CAMERA"
    scene.cycles.samples = SAMPLES * 4
    bpy.ops.object.bake(type="COMBINED")
    keep_shape(posts, (), ("light",))


def make_white() -> bpy.types.Material:
    white = bpy.data.materials.new("white")
    white.use_nodes = True
    shader = white.node_tree.nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value = (WHITE_STONE, WHITE_STONE, WHITE_STONE, 1)
    shader.inputs["Specular IOR Level"].default_value = 0
    return white


def keep_shape(thing: bpy.types.Object, places: tuple[str, ...], colours: tuple[str, ...] = ()) -> None:
    """Its corners, each with which way it faces there, where it is in the pictures that `places` are for, and its `colours`."""
    mesh = thing.data
    several = lambda many, wide, kind, path, of: (values := numpy.empty(many * wide, kind), of.foreach_get(path, values))[0].reshape(many, wide)
    mesh.calc_loop_triangles()
    corners = several(len(mesh.loops), 1, "i", "vertex_index", mesh.loops)[:, 0]
    # Faces that share a corner have the same place for it in every picture, so any of them will do.
    _, first = numpy.unique(corners, return_index=True)
    of_corners = {name: several(len(corners), 2, "f", "uv", mesh.uv_layers[name].data)[first] for name in places} | {name: several(len(corners), 4, "f", "color", mesh.color_attributes[name].data)[first] for name in colours}
    normals = several(len(corners), 3, "f", "vector", mesh.corner_normals)[first]
    points = several(len(mesh.vertices), 3, "f", "co", mesh.vertices) @ numpy.array(thing.matrix_world.to_3x3()).T + numpy.array(thing.matrix_world.translation)
    triangles = several(len(mesh.loop_triangles), 3, "i", "vertices", mesh.loop_triangles)
    numpy.savez(folder / f"{thing.name}-shape.npz", points=points, normals=normals, triangles=triangles, **of_corners)
    print(f"kept the shape of {thing.name}: {len(points)} corners, {len(triangles)} triangles", flush=True)


def bake(thing, material, name: str, side: int, what: set[str], samples: int) -> None:
    began = time.time()
    side = max(64, round(side * SCALE))
    picture = bpy.data.images.new(name, side, side, float_buffer=True)
    picture.colorspace_settings.name = "Non-Color"
    node = material.node_tree.nodes.new("ShaderNodeTexImage")
    node.image = picture
    material.node_tree.nodes.active = node
    scene.cycles.samples = samples
    bpy.ops.object.bake(type="DIFFUSE", pass_filter=what)
    material.node_tree.nodes.remove(node)
    pixels = numpy.empty(side * side * 4, "f")
    picture.pixels.foreach_get(pixels)
    numpy.save(folder / f"{name}.npy", pixels.reshape(side, side, 4)[::-1].astype("e"))
    print(f"baked {name} at {side} in {time.time() - began:.0f} s", flush=True)


lighting.use_cycles(SAMPLES)
for name, step in {"layers": take_layers, "ground": take_ground, "floor": take_floor, "probe": take_probe, "stones": take_stones, "plants": take_plants, "posts": take_posts}.items():
    if name in wanted:
        step()
