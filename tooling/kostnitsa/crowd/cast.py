"""Who is on the square, where, and what they do there. In Blender's metres: x to the right and y ahead, on the platform that the fight is on."""
import math
from dataclasses import dataclass

from . import moves
from .bones import Bones, Pose

# They stand this far off, near the far edge of the platform. In a fight that edge hides the square behind it as far as the houses, and whoever is down there has no legs.
OFF = 13.3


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
    What a person does: a loop of `frames` pictures that takes so many `seconds`, `late` in it by a share. After that `startled` more pictures follow of
    how they start, `delay` seconds after somebody goes down, with their hands where `starts` says. `turned` is how far round they stand, in degrees: 0
    faces us, 90 looks to our right.
    """

    person: Person
    at: tuple[float, float]
    turned: float
    arms: str
    starts: str
    late: float
    seconds: float
    delay: float
    # Where whoever they are with is, from how they stand, in degrees to their left.
    towards: float = 0.0
    frames: int = 24
    startled: int = 8

    @property
    def fight(self) -> float:
        """Where the fight is, from how they stand, in degrees to their left."""
        x, y = self.at
        return math.degrees(math.atan2(-x, y)) - self.turned

    def pose(self, bones: Bones, moment: float) -> Pose:
        """Pictures after the loop start from how it begins."""
        looped = moment <= self.frames - 1
        share = moment / self.frames if looped else 0
        much = 0 if looped else (moment - self.frames + 1) / self.startled
        return moves.stand(bones, share, self.arms, self.late, moves.Looks(self.fight, self.towards), self.starts, much)


@dataclass(frozen=True)
class Picture:
    """What is on one picture: one person, or two who go together. It hangs upright `ahead` metres along y, and reaches from `left` to `right` round `at` and `high` metres up from the platform."""

    name: str
    parts: tuple[Part, ...]
    at: float
    left: float
    right: float
    # Bags that somebody has put down: where, how far round, and in which colour.
    bags: tuple[tuple[float, float, float, int], ...] = ()
    ahead: float = OFF - 0.2
    high: float = 1.95
    # Pixels to a metre.
    dense: int = 110

    @property
    def moments(self) -> int:
        return self.parts[0].frames + self.parts[0].startled


MAN, WOMAN = 1.0, 0.0

# Few enough, and calm enough, to leave the eye with the fight. They keep clear of the monument. The one with a phone stands where the secret's camera can keep him clear of both men: `onlookers.ts`.
CAST = (
    Picture("two who watch", (
        Part(Person("in a hoodie", MAN, 0.5, 0.55, 0.55, "young_caucasian_male", "short02", 0x1C1713, (hoodie(0x3A404C), trousers(JEANS), shoes(BLACK))),
             (-5.62, OFF), 48, "down", "head", 0.3, 13.0, 0.3, towards=42),
        Part(Person("in a jacket", MAN, 0.58, 0.66, 0.5, "middleage_caucasian_male", "short04", 0x2A211A, (jacket(0x4E4B38), trousers(BLACK), shoes(BLACK), cap(0x23262B)), 0.55),
             (-4.78, OFF + 0.1), -22, "talking", "mouth", 0.62, 13.0, 0.42, towards=-62),
    ), -5.2, -1.05, 1.05),
    Picture("one with a phone", (
        Part(Person("in grey", MAN, 0.47, 0.45, 0.52, "young_caucasian_male2", "short01", 0x17130F, (hoodie(0x44464B), trousers(WASHED), shoes(KHAKI))),
             (6.5, OFF), -4, "phone", "one on the head", 0.2, 10.7, 0.55),
    ), 6.5, -0.7, 0.8, bags=((6.94, OFF + 0.08, 172, 0x26282C),)),
    Picture("one who waits", (
        Part(Person("in blue", WOMAN, 0.5, 0.5, 0.48, "young_caucasian_female", "ponytail01", 0x2E2018, (hoodie(0x3B4250), trousers(BLACK), shoes(BLACK))),
             (9.6, OFF), -24, "folded", "mouth", 0.0, 12.1, 0.36),
    ), 9.6, -0.65, 0.65),
    Picture("two who talk", (
        Part(Person("with a rucksack", MAN, 0.5, 0.5, 0.58, "young_caucasian_male", "short02", 0x1C1713, (jacket(0x30343B), trousers(JEANS), shoes(BLACK)), rucksack=0x4A3B2C),
             (13.6, OFF), 16, "down", "head", 0.1, 11.0, 0.5, towards=70),
        Part(Person("who tells it", WOMAN, 0.52, 0.5, 0.52, "young_caucasian_female2", "bob01", 0x2B1D15, (jacket(0x57493C), trousers(BLACK), shoes(BLACK))),
             (14.44, OFF + 0.1), -66, "talking", "mouth", 0.5, 11.0, 0.38, towards=-24),
    ), 14.0, -1.05, 1.05),
)
