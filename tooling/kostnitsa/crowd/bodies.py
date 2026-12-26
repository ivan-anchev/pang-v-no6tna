"""Makes up the people on the square from sliders, in the clothes and with the hair that come with MakeHuman. Nobody is modelled on anybody."""
import bpy
import numpy
from bl_ext.user_default.mpfb.services import HumanService
from square.materials import linear

from .cast import Person


def make(person: Person) -> tuple[bpy.types.Object, bpy.types.Object]:
    """The person's body and bones, standing on the ground with their arms out, looking down -y."""
    file = lambda name, suffix="mhclo": f"{name}/{name}.{suffix}"
    settings = HumanService.get_default_deserialization_settings() | {"subdiv_levels": 0}
    body = HumanService.deserialize_from_dict({
        "name": person.name,
        "phenotype": {
            "gender": person.gender, "age": person.age, "muscle": person.muscle, "weight": person.weight, "proportions": person.proportions, "height": person.height,
            "cupsize": 0.45, "firmness": 0.55, "race": {"asian": 0.0, "caucasian": 1.0, "african": 0.0},
        },
        "rig": "default", "eyes": file("low-poly"), "eyebrows": file("eyebrow001"), "eyelashes": file("eyelashes01"), "tongue": "", "teeth": "",
        "hair": file(person.hair), "proxy": "", "targets": [], "clothes": [file(person.clothes), file(person.shoes)],
        "skin_mhmat": file(person.skin, "mhmat"), "skin_material_type": "MAKESKIN", "eyes_material_type": "MAKESKIN",
        "skin_material_settings": {}, "eyes_material_settings": {}, "expressions": [],
    }, settings)
    bones = body.parent
    for part in bones.children_recursive:
        if person.clothes in part.name:
            dye(part, person)
        elif person.hair in part.name and person.hair_dyed is not None:
            dye_hair(part, person.hair_dyed)
    return body, bones


def coats(part: bpy.types.Object):
    for slot in part.material_slots:
        tree = slot.material.node_tree
        coat = next(node for node in tree.nodes if node.type == "BSDF_PRINCIPLED").inputs["Base Color"]
        yield tree, coat, coat.links[0].from_socket


def dye(part: bpy.types.Object, person: Person) -> None:
    """The shirts come with a print on them, so one that is dyed is made plain. Trousers keep their seams and where they are worn."""
    for tree, _, _ in coats(part):
        picture = next(node for node in tree.nodes if node.type == "TEX_IMAGE" and "diffuse" in node.image.name)
        wide, high = picture.image.size
        pixels = numpy.empty(wide * high * 4, "f")
        picture.image.pixels.foreach_get(pixels)
        pixels = pixels.reshape(high, wide, 4)
        # Each of these outfits has its shirt along the top of the picture and its sleeves on the right.
        down, right = 1 - (numpy.arange(high) + 0.5)[:, None] / high, (numpy.arange(wide) + 0.5)[None] / wide
        is_shirt = (down < 0.41) | ((right > 0.74) & (down > 0.57))
        parts = ((person.shirt, is_shirt, 0.0), (person.trousers, ~is_shirt, 0.75))
        for colour, where, kept in parts:
            if colour is None:
                continue
            light = pixels[:, :, :3] @ numpy.array([0.2126, 0.7152, 0.0722], "f")
            varied = 1 + kept * (light / 0.33 - 1)
            pixels[:, :, :3] = numpy.where(where[:, :, None], numpy.clip(numpy.array([colour >> 16, colour >> 8 & 255, colour & 255], "f") / 255 * varied[:, :, None], 0, 1), pixels[:, :, :3])
        dyed = bpy.data.images.new(f"{person.name} clothes", wide, high)
        dyed.pixels.foreach_set(pixels.ravel())
        picture.image = dyed


def dye_hair(part: bpy.types.Object, colour: int) -> None:
    for tree, coat, source in coats(part):
        dyeing = tree.nodes.new("ShaderNodeMixRGB")
        dyeing.inputs[0].default_value, dyeing.inputs[2].default_value = 0.8, (*linear(colour), 1)
        tree.links.new(source, dyeing.inputs[1])
        tree.links.new(dyeing.outputs[0], coat)
