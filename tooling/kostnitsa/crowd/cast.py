"""Who is on the square, where, and what they do there. In Blender's metres: x to the right, y ahead and z up from the floor of the fight."""
from dataclasses import dataclass

from square.layout import GROUND

from . import moves
from .bones import Bones, Pose

# The monument stands on a slab that is this high, and its front edge runs from here to here.
SLAB = 0.13
SLAB_FRONT = ((0.0, 9.94), (3.09, 9.03))
# The far edge of the platform, where one sits with one's legs over it.
FAR_EDGE = 14.66
# Far enough off that walkers pass in front of every tree.
AVENUE = 41.0


@dataclass(frozen=True)
class Person:
    """`skin`, `hair`, `clothes` and `shoes` are names in MakeHuman's own assets, and the numbers its sliders, from 0 to 1. A higher `gender` is more of a man."""

    name: str
    gender: float
    age: float
    weight: float
    muscle: float
    height: float
    skin: str
    hair: str
    clothes: str
    shoes: str
    proportions: float = 0.5
    # The colours of a plain shirt and of the trousers, where they aren't as they come.
    shirt: int | None = None
    trousers: int | None = None
    # The same for the hair.
    hair_dyed: int | None = None


@dataclass(frozen=True)
class Part:
    """
    What a person does: a loop of `frames` pictures that takes so many `seconds`, `late` in it by a share. Where they are startled, `startled` more pictures
    follow of how that begins, `delay` seconds after somebody goes down. `turned` is how far round they stand, in degrees: 0 faces us.
    """

    person: Person
    at: tuple[float, float, float]
    turned: float
    move: str
    arms: str
    late: float
    seconds: float
    frames: int = 16
    shock: str = ""
    startled: int = 0
    delay: float = 0.0
    # Of whoever sits beside them, in degrees.
    towards: float = 0.0

    def pose(self, bones: Bones, frame: int) -> Pose:
        """Pictures after the loop start from how it begins."""
        looped = frame < self.frames
        share = frame / self.frames if looped else 0
        much = 0 if looped else (frame - self.frames + 1) / self.startled
        if self.move == "stand":
            return moves.stand(bones, share, self.arms, self.late, much, self.shock)
        if self.move == "sit":
            return moves.sit(bones, share, self.arms, self.late, SLAB, much, self.shock)
        if self.move == "dangle":
            return moves.dangle(bones, share, self.arms, self.late, self.towards)
        return moves.walk(bones, share, self.arms, self.late)


@dataclass(frozen=True)
class Picture:
    """What is on one picture: one person, or a few who go together. It hangs upright `ahead` metres along y, and reaches from `left` to `right` round `at` and `high` metres up from `floor`."""

    name: str
    parts: tuple[Part, ...]
    at: float
    ahead: float
    floor: float
    left: float
    right: float
    high: float
    # Pixels to a metre.
    dense: int
    # How fast it goes along x in metres a second, how far it goes before it starts over, and how far along it is to begin with.
    speed: float = 0.0
    reach: float = 0.0
    sets_off: float = 0.0

    @property
    def moments(self) -> int:
        return self.parts[0].frames + self.parts[0].startled


def on_slab(x: float) -> float:
    (left, near), (right, far) = SLAB_FRONT
    return near + (far - near) * (x - left) / (right - left)


MAN, WOMAN = 1.0, 0.0


def standing(part: Part) -> Picture:
    x, y, _ = part.at
    return Picture(part.person.name, (part,), x, y - 0.3, 0.0, -1.2, 0.62, 2.28 if part.shock == "up" else 2.0, 110)


def sitting(part: Part) -> Picture:
    x, y, _ = part.at
    return Picture(part.person.name, (part,), x, y - 0.75, 0.0, -0.95, 0.62, 1.42 if part.shock == "up" else 1.22, 120)


def strolling(name: str, sets_off: float, *parts: Part) -> Picture:
    """Along the avenue to the right, and round again once they are out of sight."""
    return Picture(name, parts, 0.0, AVENUE - 0.5, GROUND, -0.75, 1.0, 1.95, 44, moves.STRIDE / parts[0].seconds, 100.0, sets_off)


CAST = (
    standing(Part(Person("onlooker in cream", MAN, 0.66, 0.68, 0.5, 0.55, "middleage_caucasian_male", "short02", "male_casualsuit06", "shoes01", shirt=0xCFC8B4, trousers=0x706A5E),
                  (-4.1, 13.1, 0), -14, "stand", "hanging", 0.1, 11.0, shock="head", startled=12, delay=0.25)),
    standing(Part(Person("onlooker in ochre", WOMAN, 0.5, 0.5, 0.45, 0.5, "young_caucasian_female", "ponytail01", "female_casualsuit01", "shoes02", shirt=0x8C7350),
                  (7.0, 12.7, 0), 17, "stand", "front", 0.4, 9.4, shock="mouth", startled=12, delay=0.12)),
    standing(Part(Person("onlooker in green", MAN, 0.5, 0.42, 0.6, 0.66, "young_caucasian_male2", "short01", "male_casualsuit04", "shoes04", shirt=0x4C5148, trousers=0x35373C),
                  (7.85, 12.95, 0), 24, "stand", "one hip", 0.7, 10.3, shock="up", startled=12, delay=0.4)),
    sitting(Part(Person("sitter in grey", MAN, 0.47, 0.5, 0.5, 0.55, "young_caucasian_male", "short04", "male_casualsuit02", "shoes06", shirt=0x8B8C8C),
                 (0.42, on_slab(0.42), 0), -14, "sit", "back", 0.2, 10.7, shock="mouth", startled=12, delay=0.3)),
    sitting(Part(Person("sitter in white", WOMAN, 0.48, 0.45, 0.45, 0.48, "young_caucasian_female2", "long01", "female_casualsuit01", "shoes05", shirt=0xD8D6CF, trousers=0x3A3E48),
                 (2.68, on_slab(2.68), 0), -8, "sit", "knees", 0.6, 9.1, shock="cheeks", startled=12, delay=0.18)),
    Picture("pair on the edge", (
        Part(Person("in stripes", MAN, 0.5, 0.55, 0.5, 0.55, "young_caucasian_male", "short02", "male_casualsuit03", "shoes01"), (-6.25, FAR_EDGE, 0), 180, "dangle", "lap", 0.3, 13.0, 24, towards=-32),
        Part(Person("in pale blue", WOMAN, 0.5, 0.48, 0.45, 0.45, "young_caucasian_female", "bob01", "female_casualsuit01", "shoes01", shirt=0x9DB4C4, hair_dyed=0x6B5139), (-5.5, FAR_EDGE, 0), 174, "dangle", "beside", 0.62, 13.0, 24, towards=34),
    ), -5.87, FAR_EDGE - 0.28, 0.0, -0.85, 0.85, 1.1, 110),
    Picture("old man on the edge", (
        Part(Person("in a blue shirt", MAN, 0.86, 0.62, 0.4, 0.45, "old_caucasian_male", "short04", "male_casualsuit01", "shoes02", hair_dyed=0xA9A7A2), (10.9, FAR_EDGE, 0), 176, "dangle", "beside", 0.0, 12.1, towards=25),
    ), 10.9, FAR_EDGE - 0.28, 0.0, -0.5, 0.5, 1.1, 110),
    strolling("couple on a walk", 24.0,
        Part(Person("in a jacket", MAN, 0.6, 0.6, 0.5, 0.58, "middleage_caucasian_male", "short01", "male_casualsuit05", "shoes01"), (-0.1, AVENUE + 0.5, GROUND), 90, "walk", "loose", 0.0, 1.06, 24),
        Part(Person("in red", WOMAN, 0.58, 0.52, 0.45, 0.5, "middleage_caucasian_female", "bob01", "female_casualsuit01", "shoes02", shirt=0x94403A), (0.3, AVENUE, GROUND), 90, "walk", "bag", 0.13, 1.06, 24)),
    strolling("passer-by", 88.0, Part(Person("in black", MAN, 0.5, 0.45, 0.55, 0.6, "young_caucasian_male2", "short02", "male_casualsuit06", "shoes03", shirt=0x2C2D30), (0, AVENUE, GROUND), 90, "walk", "loose", 0.4, 0.98, 24)),
)
