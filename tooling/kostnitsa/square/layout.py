"""
Where everything stands, as whoever took the reference photo saw it: metres to his right, up from his eyes, and ahead of him.
Measured from that photo, a second one from the northeast and the footprints on OpenStreetMap, which agree to a few centimetres
at the monument and about a metre at the town hall. In Blender x runs to his right, y ahead and z up from the floor of the fight;
the game has the same x, z up as its y, and y as its -z.
"""
import math
from mathutils import Matrix, Vector

# He would stand this far from the middle of the stage, towards the monument.
HE_STOOD = 2.5
# The top of the platform, which is the floor of the fight, up from his eyes.
PLATFORM_TOP = 0.03
# The square round the platform, from his eyes and from the floor of the fight.
PAVING = -1.52
GROUND = PAVING - PLATFORM_TOP

# The edges of the platform in metres, `back` and `front` along y. It really ends 2.8 metres in front of the monument. Here it runs
# 8.3 metres further towards us, so that the men stand on it and all of the monument fits into the picture behind them.
PLATFORM = {"left": -9.6, "right": 24.0, "back": 14.7, "front": -1.15}
# How wide the stones along its edge are, which are laid the other way from the floor inside them.
COPING = 0.5

# The game's side camera when both men are in the middle of the stage. Whatever is far off is photographed from there.
CAMERA = Vector((0, -5.6, 0.55))

# Over our left shoulder, as in the photo: just far enough round to leave the right side of the tower and the inner sides of the monument in the shade.
SUN_AZIMUTH, SUN_HEIGHT = math.radians(-33), math.radians(40)
SUN = Vector((math.sin(SUN_AZIMUTH) * math.cos(SUN_HEIGHT), -math.cos(SUN_AZIMUTH) * math.cos(SUN_HEIGHT), math.sin(SUN_HEIGHT)))
# As strong as the game's key light, which stands in for it on the men.
SUNLIGHT, SUN_COLOUR = 3.6, (1.0, 0.94, 0.86)


def spot(seen, up=PAVING):
    right, ahead = seen
    return Vector((right, HE_STOOD + ahead, up - PLATFORM_TOP))


def along(start, end) -> Matrix:
    """Stands something against the line from one spot to another: x runs along it to the right, y into it, away from us, and z up from his eyes."""
    origin, to = spot(start, 0), spot(end, 0)
    x = (to - origin).normalized()
    z = Vector((0, 0, 1))
    y = z.cross(x)
    return Matrix.Translation(origin) @ Matrix((x, y, z)).transposed().to_4x4()


def square_to(start) -> Matrix:
    """Stands something square to the monument, which is turned a little from where he looked."""
    turned = math.radians(16.5)
    return along(start, (start[0] + math.cos(turned), start[1] - math.sin(turned)))


def distance(a, b) -> float:
    return math.hypot(b[0] - a[0], b[1] - a[1])
