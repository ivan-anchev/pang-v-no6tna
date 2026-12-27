"""What people carry about, made for this."""
import math

import bmesh
import bpy
from mathutils import Matrix, Vector
from mathutils.noise import noise
from square.materials import linear

WIDE, DEEP, HIGH = 0.29, 0.16, 0.44
# How far it is from the skin, with a jacket in between.
OFF = 0.035


def rucksack(colour: int, rig: bpy.types.Object | None = None) -> bpy.types.Object:
    """With a pocket in front and a handle on top. On somebody's back it goes along with that, and has straps over the shoulders."""
    made = bmesh.new()
    add_box(made, Vector((0, 0, HIGH / 2)), (WIDE, DEEP, HIGH))
    add_box(made, Vector((0, DEEP * 0.58, HIGH * 0.32)), (WIDE * 0.8, DEEP * 0.5, HIGH * 0.46))
    add_strap(made, [Vector((x, 0, HIGH + up)) for x, up in ((-0.04, -0.02), (-0.03, 0.03), (0.03, 0.03), (0.04, -0.02))], 0.02)
    if rig:
        neck = rig.data.bones["neck01"].head_local
        behind = neck.y + 0.1 + OFF + DEEP / 2
        bmesh.ops.translate(made, verts=made.verts, vec=Vector((0, behind, neck.z - 0.04 - HIGH)))
        for side in (1, -1):
            arm = rig.data.bones["upperarm01.L"].head_local
            over = Vector((side * abs(arm.x) * 0.62, arm.y, arm.z + 0.055))
            add_strap(made, [Vector((side * 0.08, behind - DEEP / 2, neck.z - 0.07)), over + Vector((0, 0.05, 0.0)), over + Vector((0, -0.06, -0.02)), over + Vector((side * 0.02, -0.12, -0.14)), over + Vector((side * 0.05, -0.06, -0.3)), Vector((side * 0.12, behind - DEEP / 2, neck.z - 0.42))], 0.05)
    thing = finished("rucksack", made, colour, rough=0.8)
    if rig:
        goes_with(thing, rig, "spine02")
    return thing


def phone(rig: bpy.types.Object) -> bpy.types.Object:
    """In the palm of the right hand."""
    wrist, first, third, last = (rig.data.bones[name].head_local for name in ("wrist.R", "finger2-1.R", "finger3-1.R", "finger5-1.R"))
    along, across = (third - wrist).normalized(), (first - last).normalized()
    palm = along.cross(across).normalized()
    # The arms are held out with the palms down.
    palm *= -math.copysign(1, palm.z)
    made = bmesh.new()
    bmesh.ops.create_cube(made, size=1)
    frame = Matrix((across, along, palm)).transposed().to_4x4()
    bmesh.ops.transform(made, verts=made.verts, matrix=Matrix.Translation(third + along * 0.02 + palm * 0.03) @ frame @ Matrix.Diagonal((0.074, 0.155, 0.01, 1)))
    thing = finished("phone", made, 0x101214, rough=0.25)
    goes_with(thing, rig, "wrist.R")
    return thing


def finished(name: str, made: bmesh.types.BMesh, colour: int, rough: float) -> bpy.types.Object:
    mesh = bpy.data.meshes.new(name)
    made.to_mesh(mesh)
    made.free()
    mesh.shade_smooth()
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    coat = next(node for node in material.node_tree.nodes if node.type == "BSDF_PRINCIPLED")
    coat.inputs["Base Color"].default_value, coat.inputs["Roughness"].default_value = (*linear(colour), 1), rough
    mesh.materials.append(material)
    thing = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(thing)
    return thing


def goes_with(thing: bpy.types.Object, rig: bpy.types.Object, bone: str) -> None:
    thing.parent = rig
    thing.vertex_groups.new(name=bone).add(range(len(thing.data.vertices)), 1, "REPLACE")
    thing.modifiers.new("Armature", "ARMATURE").object = rig


def add_box(made: bmesh.types.BMesh, middle: Vector, size) -> None:
    """A stuffed one, without edges."""
    box = bmesh.new()
    bmesh.ops.create_cube(box, size=2)
    bmesh.ops.subdivide_edges(box, edges=box.edges, cuts=11, use_grid_fill=True)
    for corner in box.verts:
        round_ = corner.co / sum(abs(each) ** 5 for each in corner.co) ** 0.2
        # What is in it hangs down, and pushes the cloth out here and there.
        round_.x *= 1 - 0.13 * (round_.z + 1)
        round_.y *= 1 - 0.18 * (round_.z + 1)
        corner.co = middle + Vector(each * side / 2 for each, side in zip(round_, size))
        corner.co += corner.co.normalized() * 0.022 * noise(corner.co * 9)
    alone = bpy.data.meshes.new("box")
    box.to_mesh(alone)
    box.free()
    made.from_mesh(alone)
    bpy.data.meshes.remove(alone)


def add_strap(made: bmesh.types.BMesh, points: list[Vector], wide: float) -> None:
    rows = []
    for i, at in enumerate(points):
        along = (points[min(i + 1, len(points) - 1)] - points[max(i - 1, 0)]).normalized()
        aside = Vector((1, 0, 0)) - along * along.x
        aside = (aside if aside.length > 0.2 else Vector((0, 1, 0))).normalized() * wide / 2
        thick = along.cross(aside).normalized() * 0.006
        rows.append([made.verts.new(at + a * aside + b * thick) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    for one, next_ in zip(rows, rows[1:]):
        for k in range(4):
            made.faces.new((one[k], one[(k + 1) % 4], next_[(k + 1) % 4], next_[k]))


def put_down(bag: bpy.types.Object, at: Vector, turned: float) -> None:
    """On the ground, leaning a little and sunk into itself."""
    bag.matrix_world = Matrix.Translation(at) @ Matrix.Rotation(math.radians(turned), 4, "Z") @ Matrix.Rotation(math.radians(20), 4, "X") @ Matrix.Rotation(math.radians(6), 4, "Y") @ Matrix.Diagonal((1, 1.1, 0.74, 1))
