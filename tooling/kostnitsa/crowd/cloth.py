"""Hangs clothes on people. MakeHuman's fit like a second skin, so they are cut wider here, and Blender lets them fall over whoever moves in them."""
from collections.abc import Callable
from dataclasses import dataclass, field

import bmesh
import bpy
from mathutils import Vector

from .bones import Bones, Pose

# Frames in which somebody gets from how they were made up into their first pose, then holds still until the cloth does too, and frames from one moment to the next.
DRESSES, SETTLES, STEPS = 30, 20, 5
# Corners a garment has at least. With fewer it makes no folds.
FINE = 1700
# A piece with fewer corners than this is a button, a belt loop or the end of a zip.
SMALL = 150
# How far cloth stays off the skin, in metres.
OFF = 0.004
# How much a sleeve is held by the arm in it, from 0 to 1. Without that a fast arm leaves it behind.
SLEEVE = 0.15


@dataclass
class Dressed:
    """Somebody with all they wear. `seen` is what never needs to fall: skin, hair, shoes and what they carry."""

    rig: bpy.types.Object
    bones: Bones
    seen: list[bpy.types.Object]
    hanging: list[bpy.types.Object] = field(default_factory=list)


class Wardrobe:
    """What everybody on one picture wears, which falls as they all move."""

    def __init__(self, people: list[Dressed], pose_at: Callable[[Dressed, float], Pose]):
        self.people, self.pose_at = people, pose_at
        self.frame = 0
        self.fallen: list[bpy.types.Object] = []

    def dress(self, loop: int) -> None:
        """From how they were made up, with their arms out, into how they begin, and once through a `loop` of so many moments, so that their clothes hang as they do whenever it starts over."""
        for i in range(DRESSES + SETTLES):
            self.move(0, min(1, (i + 1) / DRESSES))
        for i in range((loop - 1) * STEPS):
            self.move((i + 1) / STEPS)
        for _ in range(STEPS):
            self.move(0)
        self.keep()

    def go_on(self, moment: int) -> None:
        """From the moment before to this one."""
        for i in range(STEPS):
            self.move(moment - 1 + (i + 1) / STEPS)
        self.keep()

    def move(self, moment: float, share: float = 1) -> None:
        self.frame += 1
        for person in self.people:
            person.bones.take(self.pose_at(person, moment), share)
        bpy.context.scene.frame_set(self.frame)

    def keep(self) -> None:
        """What is filmed is how the cloth hangs now, as a thing of its own: the renderer would let it fall anew."""
        self.clear()
        now = bpy.context.evaluated_depsgraph_get()
        for garment in (each for person in self.people for each in person.hanging):
            hangs = garment.evaluated_get(now)
            thing = bpy.data.objects.new(f"{garment.name} now", bpy.data.meshes.new_from_object(hangs, depsgraph=now))
            thing.matrix_world = hangs.matrix_world
            round_off = thing.modifiers.new("round off", "SUBSURF")
            round_off.levels = round_off.render_levels = 1
            bpy.context.scene.collection.objects.link(thing)
            self.fallen.append(thing)

    def clear(self) -> None:
        for mesh in [each.data for each in self.fallen]:
            bpy.data.meshes.remove(mesh)
        self.fallen = []


def hang(garment: bpy.types.Object, rig: bpy.types.Object, skin: bpy.types.Object, roomy: float, stiff: float, under: bool) -> None:
    """`roomy` is how much further from the skin it is cut, in metres, and `stiff` how hard it folds: 1 for a shirt. Others fall over what is `under` them."""
    leave_out_small(garment)
    held = held_at_its_ends(garment, rig)
    cut_wider(garment, roomy, held)
    cloth = garment.modifiers.new("cloth", "CLOTH")
    settings = cloth.settings
    settings.quality, settings.mass = 5, 0.25 + 0.1 * stiff
    settings.tension_stiffness = settings.compression_stiffness = settings.shear_stiffness = 14 * stiff
    settings.bending_stiffness, settings.air_damping = 0.35 * stiff**2, 1.5
    settings.vertex_group_mass, settings.pin_stiffness = held, 1
    cloth.collision_settings.distance_min, cloth.collision_settings.collision_quality = OFF, 3
    # It need not watch out for what others beside them wear.
    cloth.collision_settings.collection = solids_of(skin)
    cloth.point_cache.frame_start, cloth.point_cache.frame_end = 1, 1000
    if under:
        make_solid(garment)
        solids_of(skin).objects.link(garment)
    garment.hide_render = True


def whole(body: bpy.types.Object) -> bpy.types.Object:
    """Cloth falls on all of a body, though what is under clothes is left out of the one that is seen."""
    skin = body.copy()
    skin.data = body.data.copy()
    skin.name = f"{body.name} skin"
    bpy.context.scene.collection.objects.link(skin)
    skin.hide_render = True
    for each in [each for each in skin.modifiers if each.type == "MASK" and each.vertex_group.startswith("Delete")]:
        skin.modifiers.remove(each)
    make_solid(skin)
    solids_of(skin).objects.link(skin)
    return skin


def solids_of(skin: bpy.types.Object) -> bpy.types.Collection:
    """What the clothes of whoever has that skin fall on."""
    name = f"{skin.name} solids"
    return bpy.data.collections.get(name) or bpy.data.collections.new(name)


def make_solid(thing: bpy.types.Object) -> None:
    thing.modifiers.new("collision", "COLLISION")
    thing.collision.thickness_outer, thing.collision.cloth_friction, thing.collision.damping = OFF, 12, 0.6


def leave_out_small(garment: bpy.types.Object) -> None:
    """Nothing sews them on, so they would fall to the ground, and from here nobody sees that they are missing."""
    made = bmesh.new()
    made.from_mesh(garment.data)
    left = set(made.verts)
    while left:
        piece = joined_to(left.pop())
        left -= piece
        if len(piece) < SMALL:
            bmesh.ops.delete(made, geom=list(piece), context="VERTS")
    made.to_mesh(garment.data)
    made.free()


def joined_to(corner: bmesh.types.BMVert) -> set[bmesh.types.BMVert]:
    piece, ends = {corner}, {corner}
    while ends:
        ends = {edge.other_vert(end) for end in ends for edge in end.link_edges} - piece
        piece |= ends
    return piece


def cut_wider(garment: bpy.types.Object, roomy: float, held: str) -> None:
    """But where it is held."""
    made = bmesh.new()
    made.from_mesh(garment.data)
    while len(made.verts) < FINE:
        bmesh.ops.subdivide_edges(made, edges=made.edges, cuts=1, use_grid_fill=True, smooth=0.4)
    made.normal_update()
    groups, which = made.verts.layers.deform.active, garment.vertex_groups[held].index
    for corner, way in [(corner, corner.normal.copy()) for corner in made.verts]:
        corner.co += way * roomy * (1 - 0.8 * corner[groups].get(which, 0))
    made.to_mesh(garment.data)
    made.free()
    garment.data.shade_smooth()


def held_at_its_ends(garment: bpy.types.Object, rig: bpy.types.Object, deep=0.05) -> str:
    """A collar, a waistband and cuffs stay where they are on the body, and sleeves go along with the arms."""
    corners = garment.data.vertices
    ways = [(Vector((0, 0, 1)), Vector((0, 0, 0)), 0.0)]
    for side in "LR":
        shoulder, elbow, wrist = (rig.data.bones[f"{bone}.{side}"].head_local for bone in ("upperarm01", "lowerarm01", "wrist"))
        ways.append(((wrist - shoulder).normalized(), shoulder, (elbow - shoulder).length * 1.3))
    held = garment.vertex_groups.new(name="held")
    how_much = [0.0] * len(corners)
    for way, start, least in ways:
        reaches = [(corner.co - start).dot(way) if not least or (corner.co - start).cross(way).length < 0.2 else 0.0 for corner in corners]
        end = max(reaches)
        # Something without sleeves has no cuffs.
        if end > least:
            along = SLEEVE if least else 0
            how_much = [max(much, along if reach > 0 else 0, min(1, max(0, 1 - (end - reach) / deep))) for much, reach in zip(how_much, reaches)]
    for corner, much in zip(corners, how_much):
        held.add([corner.index], much, "REPLACE")
    return held.name
