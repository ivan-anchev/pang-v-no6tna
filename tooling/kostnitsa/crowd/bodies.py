"""Makes up the people on the square from sliders, in clothes and with hair that others have made for MakeHuman. Nobody is modelled on anybody."""
import bpy
from bl_ext.blender_org.mpfb.services import HumanService
from square.materials import linear

from .bones import Bones
from .carried import rucksack
from .cast import Person
from .cloth import Dressed, hang, whole

# Their skin comes as pale as in a studio.
SKIN_KEEPS = 0.5
# The bones of what sleeves and trouser legs cover, and of the belly, which a hem leaves bare when the arms go up.
COVERED = ("upperarm", "lowerarm", "upperleg", "lowerleg", "root", "pelvis", "spine05", "spine04")


def make(person: Person) -> Dressed:
    """Somebody who stands on the ground with their arms out, looking down -y."""
    file = lambda name, suffix="mhclo": f"{name}/{name}.{suffix}"
    settings = HumanService.get_default_deserialization_settings() | {"subdiv_levels": 0}
    worn = {garment.name: garment for garment in person.wears}
    body = HumanService.deserialize_from_dict({
        "name": person.name,
        "phenotype": {
            "gender": person.gender, "age": person.age, "muscle": person.muscle, "weight": person.weight, "proportions": 0.5, "height": person.height,
            "cupsize": 0.45, "firmness": 0.55, "race": {"asian": 0.0, "caucasian": 1.0, "african": 0.0},
        },
        "rig": "default", "eyes": file("low-poly"), "eyebrows": file("eyebrow001"), "eyelashes": "", "tongue": "", "teeth": "",
        "hair": file(person.hair), "proxy": "", "targets": [], "clothes": [file(name) for name in worn],
        "skin_mhmat": file(person.skin, "mhmat"), "skin_material_type": "MAKESKIN", "eyes_material_type": "MAKESKIN",
        "skin_material_settings": {}, "eyes_material_settings": {}, "expressions": [],
    }, settings)
    rig = body.parent
    dressed = Dressed(rig, Bones(rig), [body])
    paint(body, (SKIN_KEEPS,) * 3)
    skin = whole(body)
    leave_out_covered(body, rig)
    for part in [part for part in rig.children_recursive if part is not body]:
        garment = worn.get(part.name.removeprefix(f"{person.name}."))
        if garment:
            weave(part, garment.colour)
        elif person.hair in part.name:
            paint(part, linear(person.hair_colour), 0.85)
        if garment and garment.roomy:
            hang(part, rig, skin, garment.roomy, garment.stiff, garment.under)
            dressed.hanging.append(part)
        else:
            dressed.seen.append(part)
    if person.rucksack is not None:
        dressed.seen.append(rucksack(person.rucksack, rig))
    # Only what cloth falls on has to be there while it does.
    for part in dressed.seen:
        part.hide_viewport = True
    return dressed


def leave_out_covered(body: bpy.types.Object, rig: bpy.types.Object) -> None:
    """An arm that is moved fast can end up outside its sleeve, and a belly under its hem, so the body that is seen has none there."""
    bones = {group.index: group.name for group in body.vertex_groups if group.name in rig.data.bones}
    moved_by = [max((each for each in corner.groups if each.group in bones), key=lambda each: each.weight, default=None) for corner in body.data.vertices]
    covered = body.vertex_groups.new(name="covered")
    covered.add([i for i, most in enumerate(moved_by) if most and bones[most.group].startswith(COVERED)], 1, "REPLACE")
    mask = body.modifiers.new("covered", "MASK")
    mask.vertex_group, mask.invert_vertex_group = covered.name, True


def coats(part: bpy.types.Object):
    for slot in part.material_slots:
        tree = slot.material.node_tree
        yield tree, next(node for node in tree.nodes if node.type == "BSDF_PRINCIPLED")


def paint(part: bpy.types.Object, colour, share: float | None = None) -> None:
    """Mixes a `share` of a colour into what a part has, or takes away from that what the colour lacks."""
    for tree, coat in coats(part):
        source = coat.inputs["Base Color"].links[0].from_socket
        paints = tree.nodes.new("ShaderNodeMixRGB")
        paints.blend_type = "MIX" if share else "MULTIPLY"
        paints.inputs[0].default_value, paints.inputs[2].default_value = share or 1, (*colour, 1)
        tree.links.new(source, paints.inputs[1])
        tree.links.new(paints.outputs[0], coat.inputs["Base Color"])
        coat.inputs["Roughness"].default_value = 0.7


def weave(part: bpy.types.Object, colour: int) -> None:
    """Plain cloth of one colour, a little worn, without the prints and the pale stripes that it may come with. Its seams stay, as they are in its relief."""
    if not part.material_slots:
        part.data.materials.append(bpy.data.materials.new("cloth"))
        part.data.materials[0].use_nodes = True
    for tree, coat in coats(part):
        worn = tree.nodes.new("ShaderNodeTexNoise")
        worn.inputs["Scale"].default_value, worn.inputs["Detail"].default_value = 7, 5
        mixed = tree.nodes.new("ShaderNodeMixRGB")
        own = linear(colour)
        mixed.inputs[1].default_value, mixed.inputs[2].default_value = (*(each * 0.7 for each in own), 1), (*(each * 1.35 for each in own), 1)
        tree.links.new(worn.outputs[0], mixed.inputs[0])
        tree.links.new(mixed.outputs[0], coat.inputs["Base Color"])
        coat.inputs["Roughness"].default_value, coat.inputs["Specular IOR Level"].default_value = 0.95, 0.2
