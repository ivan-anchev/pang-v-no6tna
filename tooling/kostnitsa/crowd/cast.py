"""Who is on the square, where, and what they do there. In Blender's metres: x to the right, y ahead and z up from the floor of the fight."""
from dataclasses import dataclass

from square.layout import GROUND, PLATFORM

from . import moves
from .bones import Bones, Pose

# Somebody who sits on the far edge of the platform has their hips this far from it.
FAR_EDGE = PLATFORM["back"] - 0.2
# Far enough off that walkers pass in front of every tree.
AVENUE = 41.0
# In front of the hall on the right.
FURTHER = 56.0


@dataclass(frozen=True)
class Garment:
    """`name` is MakeHuman's. `roomy` is how much further from the skin it is cut, in metres, and 0 for what doesn't hang, such as shoes. `stiff` is how hard it folds, and what is `under` has the rest fall over it."""

    name: str
    colour: int
    roomy: float = 0.0
    stiff: float = 1.0
    under: bool = False


def hoodie(colour: int) -> Garment:
    return Garment("elvs_hooded_sweat_jacket1", colour, 0.028, 1.1)


def jacket(colour: int) -> Garment:
    return Garment("elvs_male_shirt_untucked_bd1", colour, 0.04, 0.9)


def trousers(colour: int, name="mindfront_male_trousers_1") -> Garment:
    return Garment(name, colour, 0.016, 1.3, under=True)


def shoes(colour: int, name="shoes01") -> Garment:
    return Garment(name, colour)


def cap(colour: int, name="mindfront_patrol_cap") -> Garment:
    return Garment(name, colour)


JEANS, WASHED, BLACK, KHAKI = 0x343A47, 0x4A525E, 0x25262A, 0x4B4538


@dataclass(frozen=True)
class Person:
    """`skin` and `hair` are names in MakeHuman's assets, and the numbers its sliders, from 0 to 1. A higher `gender` is more of a man. `rucksack` is the colour of one on their back."""

    name: str
    gender: float
    age: float
    weight: float
    height: float
    skin: str
    hair: str
    hair_colour: int
    wears: tuple[Garment, ...]
    muscle: float = 0.5
    rucksack: int | None = None


@dataclass(frozen=True)
class Part:
    """
    What a person does: a loop of `frames` pictures that takes so many `seconds`, `late` in it by a share. Where they are startled, `startled` more pictures
    follow of how that begins, `delay` seconds after somebody goes down. `turned` is how far round they stand, in degrees: 0 faces us, 90 looks to our right.
    """

    person: Person
    at: tuple[float, float, float]
    turned: float
    move: str
    arms: str
    late: float
    seconds: float
    frames: int = 16
    startled: int = 0
    delay: float = 0.0
    # Of whoever sits beside them, and over which shoulder they look at the fight, both in degrees to their left.
    towards: float = 0.0
    round_: float = 0.0

    def pose(self, bones: Bones, moment: float) -> Pose:
        """Pictures after the loop start from how it begins."""
        looped = moment <= self.frames - 1 or not self.startled
        share = moment / self.frames if looped else 0
        much = 0 if looped else (moment - self.frames + 1) / self.startled
        if self.move == "sit":
            return moves.sit(bones, share, self.arms, self.late, self.towards, much, self.round_)
        if self.move == "stand":
            return moves.stand(bones, share, self.arms, self.late, much)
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
    # Bags that somebody has put down: where, how far round, and in which colour.
    bags: tuple[tuple[float, float, float, int], ...] = ()

    @property
    def moments(self) -> int:
        return self.parts[0].frames + self.parts[0].startled


MAN, WOMAN = 1.0, 0.0


def on_the_edge(name: str, at: float, left: float, right: float, parts: tuple[Part, ...], bags=()) -> Picture:
    return Picture(name, parts, at, FAR_EDGE - 0.35, 0.0, left, right, 1.2, 110, bags=bags)


def strolling(name: str, sets_off: float, *parts: Part) -> Picture:
    """Along the avenue to the right, and round again once they are out of sight."""
    return Picture(name, parts, 0.0, AVENUE - 0.5, GROUND, -0.75, 1.0, 1.95, 50, moves.STRIDE / parts[0].seconds, 100.0, sets_off)


# The furthest first, as they are painted over each other.
CAST = (
    Picture("two who talk", (
        Part(Person("with a rucksack", MAN, 0.5, 0.5, 0.58, "young_caucasian_male", "short02", 0x1C1713, (jacket(0x30343B), trousers(JEANS), shoes(BLACK)), rucksack=0x4A3B2C),
             (25.9, FURTHER, GROUND), 118, "stand", "pockets", 0.1, 11.0, startled=8, delay=0.35),
        Part(Person("who tells it", WOMAN, 0.52, 0.5, 0.52, "young_caucasian_female2", "bob01", 0x2B1D15, (jacket(0x57493C), trousers(BLACK), shoes(BLACK))),
             (26.75, FURTHER + 0.15, GROUND), -92, "stand", "talking", 0.5, 11.0, startled=8, delay=0.35),
    ), 26.3, FURTHER - 0.4, GROUND, -1.0, 1.0, 2.0, 45),
    strolling("couple on a walk", 24.0,
        Part(Person("in a dark jacket", MAN, 0.6, 0.6, 0.58, "middleage_caucasian_male", "short01", 0x2A2522, (jacket(0x2C3230), trousers(KHAKI), shoes(BLACK))), (-0.1, AVENUE + 0.5, GROUND), 90, "walk", "loose", 0.0, 1.06, 24),
        Part(Person("in brown", WOMAN, 0.58, 0.52, 0.5, "middleage_caucasian_female", "bob01", 0x2A1A14, (jacket(0x54403A), trousers(BLACK), shoes(BLACK))), (0.3, AVENUE, GROUND), 90, "walk", "strap", 0.13, 1.06, 24)),
    strolling("passer-by", 88.0, Part(Person("in black", MAN, 0.5, 0.45, 0.6, "young_caucasian_male2", "short02", 0x1A1512, (hoodie(0x222327), trousers(JEANS), shoes(BLACK)), rucksack=0x2F3A33), (0, AVENUE, GROUND), 90, "walk", "loose", 0.4, 0.98, 24)),
    on_the_edge("two on the edge", -5.85, -1.0, 1.0, (
        Part(Person("in a hoodie", MAN, 0.5, 0.55, 0.55, "young_caucasian_male", "short02", 0x1C1713, (hoodie(0x3A404C), trousers(JEANS), shoes(BLACK))),
             (-6.3, FAR_EDGE, 0), 192, "sit", "lap", 0.3, 13.0, startled=8, delay=0.3, towards=-50, round_=-75),
        Part(Person("in a jacket", MAN, 0.58, 0.66, 0.5, "middleage_caucasian_male", "short04", 0x2A211A, (jacket(0x4E4B38), trousers(BLACK), shoes(BLACK), cap(0x23262B)), 0.55),
             (-5.4, FAR_EDGE, 0), 158, "sit", "talking", 0.62, 13.0, startled=8, delay=0.12, towards=48, round_=80),
    )),
    on_the_edge("one with a phone", 5.6, -0.8, 0.95, (
        Part(Person("in grey", MAN, 0.47, 0.45, 0.52, "young_caucasian_male2", "short01", 0x17130F, (hoodie(0x44464B), trousers(WASHED), shoes(KHAKI))),
             (5.5, FAR_EDGE, 0), 150, "sit", "phone", 0.2, 10.7, startled=8, delay=0.4, towards=20, round_=70),
    ), bags=((6.12, FAR_EDGE - 0.1, 162, 0x26282C),)),
    on_the_edge("one who leans back", 10.7, -0.7, 0.8, (
        Part(Person("in blue", WOMAN, 0.5, 0.5, 0.48, "young_caucasian_female", "ponytail01", 0x2E2018, (hoodie(0x3B4250), trousers(BLACK), shoes(BLACK))),
             (10.7, FAR_EDGE, 0), 166, "sit", "propped", 0.0, 12.1, startled=8, delay=0.22, towards=30, round_=70),
    )),
)
