"""What is photographed for the game, and from where. The game reads the same numbers from `taken.json`."""
import math
from dataclasses import asdict, dataclass

from .layout import CAMERA, COPING, GROUND, PLATFORM, SUN, SUN_COLOUR, SUNLIGHT, spot
from .street import FLAGGED, POLE_TOP

LAYERS = ("close", "trees", "town", "far")
# Nearer trees and lamps than this move against the ones behind them as the camera glides.
CLOSE = 70


@dataclass(frozen=True)
class Region:
    """A part of the round view, from one compass direction to another, in radians from ahead and up from level. `dense` is how many pixels a radian gets."""

    name: str
    towards: float
    either_side: float
    lowest: float
    highest: float
    dense: int

    @property
    def size(self) -> tuple[int, int]:
        return round(2 * self.either_side * self.dense), round((self.highest - self.lowest) * self.dense)


REGIONS = (
    Region("ahead", 0.0, math.radians(52), math.radians(-6), math.radians(36), 2600),
    Region("around", math.pi, math.radians(129), math.radians(-14), math.radians(28), 1000),
)


@dataclass(frozen=True)
class Sheet:
    """A part of the ground photographed from straight above: from where to where along x and y in metres, and how wide the picture is in pixels."""

    name: str
    left: float
    right: float
    front: float
    back: float
    wide: int

    @property
    def size(self) -> tuple[int, int]:
        return self.wide, round(self.wide * (self.back - self.front) / (self.right - self.left))


GROUND_SHEET = Sheet("ground", -110, 110, -55, 150, 4096)
FLOOR_SHEETS = (
    Sheet("floor-near", -10, 10, PLATFORM["front"], PLATFORM["front"] + 5, 8192),
    Sheet("floor-all", PLATFORM["left"], PLATFORM["right"], PLATFORM["front"], PLATFORM["back"], 4096),
)

# The light that falls on the floor, which changes much more slowly than the stone does.
FLOOR_LIGHT = Sheet("floor-light", PLATFORM["left"], PLATFORM["right"], PLATFORM["front"], PLATFORM["back"], 1536)
# The stones the game draws in full, and how many pixels to a side the picture of all their faces has.
STONES = {"monument": 4096, "inner block": 1024, "steps": 4096}
# The plants it draws, each kind with the pictures of its leaves.
PLANTS = {"grass": "grass_medium_01", "dandelions": "dandelion_01"}
# What lies about on the platform, in its own colours.
LITTER = "litter"
# What stands about on the square and is too thin for a picture. It has the light on it in the colours of its corners.
POSTS = "posts"
# What share of the light that pale grey throws back, on which the light on the stones is taken.
WHITE_STONE = 0.4
# The scans that give the stone its grain when one is close to it: the crystals in it, and how roughly it was cut, which repeats twice as often.
CRYSTALS, GRAIN, GRAIN_METRES = "Granite002B", "rough_concrete", 0.7
# How much of the difference between one crystal and the next is left after sixty years of weather.
CRYSTALS_SHOW = 0.6

# The clear sky as the photo has it, by how high up one looks, in degrees.
SKY = (
    (-5, (0.336, 0.637, 1.407)), (0, (0.293, 0.623, 1.650)), (5, (0.231, 0.537, 1.565)), (12, (0.168, 0.421, 1.352)), (17, (0.127, 0.311, 1.060)),
    (27, (0.092, 0.233, 0.774)), (36, (0.079, 0.189, 0.648)), (44, (0.071, 0.172, 0.605)), (90, (0.051, 0.120, 0.365)),
)
SKY_ROWS = 512


def manifest() -> dict:
    return {
        "centre": list(CAMERA), "ground": GROUND, "flags": {"poles": [list(spot(at, POLE_TOP)) for at in FLAGGED]}, "sun": {"towards": list(SUN), "strength": SUNLIGHT, "colour": list(SUN_COLOUR)}, "layers": list(LAYERS),
        "regions": [asdict(region) for region in REGIONS], "sheets": [asdict(sheet) for sheet in (GROUND_SHEET, *FLOOR_SHEETS, FLOOR_LIGHT)], "grain": GRAIN_METRES, "platform": PLATFORM, "coping": COPING,
    }
