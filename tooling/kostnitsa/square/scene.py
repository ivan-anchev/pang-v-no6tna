"""Puts the square up in Blender, and lights it as the game does."""
import math
import pathlib
import sys
import time

import bpy

from . import culture, floor, ground, hills, lawns, litter, materials, memorial, neighbours, street, town_hall, trees, weeds
from .layout import SUN, SUN_COLOUR, SUNLIGHT

# How strong the sky is beside the sun, which has the strength it has in the game.
SKYLIGHT = 0.12
# How much of its blue the sky's light keeps.
SKY_BLUE = 0.42


def build(scans: pathlib.Path, parts=("memorial", "town", "trees", "hills", "ground", "paving", "weeds")) -> dict[str, bpy.types.Collection]:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    materials.use_scans(scans)
    makers = {
        "memorial": (memorial.build, floor.build), "town": (town_hall.build, neighbours.build), "culture": (culture.build,), "street": (lawns.build_grass,), "posts": (street.build,),
        "trees": (trees.build,), "hills": (hills.build,), "ground": (ground.build, lawns.build), "paving": (ground.build_tile,), "weeds": (weeds.build, litter.build),
    }
    made = {}
    for name, builders in makers.items():
        if name not in parts and not (name in ("culture", "street", "posts") and "town" in parts):
            continue
        made[name] = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(made[name])
        for each in builders:
            began = time.time()
            each(made[name])
            print(f"{each.__module__.split('.')[-1]}: {time.time() - began:.1f} s", flush=True)
    light()
    return made


def light() -> None:
    scene = bpy.context.scene
    lamp = bpy.data.lights.new("sun", "SUN")
    lamp.energy, lamp.color, lamp.angle = SUNLIGHT, SUN_COLOUR, math.radians(0.53)
    sun = bpy.data.objects.new("sun", lamp)
    sun.rotation_euler = SUN.to_track_quat("Z", "Y").to_euler()
    scene.collection.objects.link(sun)
    world = bpy.data.worlds.new("sky")
    scene.world = world
    world.use_nodes = True
    tree = world.node_tree
    sky = tree.nodes.new("ShaderNodeTexSky")
    sky.sky_type = "MULTIPLE_SCATTERING"
    sky.sun_disc = False
    sky.sun_elevation = math.asin(SUN.z)
    sky.sun_rotation = math.atan2(SUN.x, SUN.y)
    sky.altitude, sky.air_density, sky.aerosol_density, sky.ozone_density = 600, 1.0, 0.25, 3.0
    background = next(node for node in tree.nodes if node.type == "BACKGROUND")
    background.inputs["Strength"].default_value = SKYLIGHT
    # Whatever took the photo made its shade nearly grey, so the sky lights things with less blue than it has.
    paler = tree.nodes.new("ShaderNodeHueSaturation")
    paler.inputs["Saturation"].default_value = SKY_BLUE
    tree.links.new(sky.outputs[0], paler.inputs["Color"])
    tree.links.new(paler.outputs[0], background.inputs["Color"])


def use_cycles(samples: int, *, gpu=True, threads=4) -> None:
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    settings = bpy.context.preferences.addons["cycles"].preferences
    # A rented machine has no graphics card, and nobody else is at work on it.
    on_card = gpu and sys.platform == "darwin"
    if on_card:
        settings.compute_device_type = "METAL"
        settings.get_devices()
        for device in settings.devices:
            device.use = device.type == "METAL"
    cycles = scene.cycles
    cycles.device = "GPU" if on_card else "CPU"
    if sys.platform == "darwin":
        scene.render.threads_mode, scene.render.threads = "FIXED", threads
    cycles.samples, cycles.use_adaptive_sampling, cycles.adaptive_threshold = samples, True, 0.015
    cycles.use_denoising, cycles.denoiser, cycles.denoising_use_gpu = True, "OPENIMAGEDENOISE", True
    cycles.max_bounces, cycles.diffuse_bounces, cycles.glossy_bounces, cycles.transparent_max_bounces = 8, 4, 4, 16
    cycles.sample_clamp_indirect = 6
    scene.render.use_persistent_data = True
    scene.view_settings.view_transform = "Raw"
    scene.render.image_settings.file_format = "OPEN_EXR"
    scene.render.image_settings.color_depth = "16"
