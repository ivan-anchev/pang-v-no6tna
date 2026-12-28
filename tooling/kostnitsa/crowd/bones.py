"""Puts a body into a pose. Everything is in metres from the spot a person stands on, who looks down -y with their left hand at +x."""
import math
from dataclasses import dataclass, field

from mathutils import Matrix, Quaternion, Vector

SIDES = ("L", "R")
FINGERS = [f"finger{finger}-{joint}" for finger in range(2, 6) for joint in range(1, 4)]
SPINE = ("spine05", "spine04", "spine03", "spine02", "spine01")
NECK = ("neck01", "neck02", "neck03", "head")


@dataclass
class Reach:
    """Where a hand or an ankle is, and which way the elbow or knee points."""

    to: Vector
    bent: Vector


@dataclass
class Pose:
    """`hips` is how far the body has moved, and the turns are in degrees: leaning forward, to its left, and turning to its left. `feet` are how far each toe is up and out."""

    hips: Vector = field(default_factory=Vector)
    pelvis: tuple[float, float, float] = (0, 0, 0)
    trunk: tuple[float, float, float] = (0, 0, 0)
    head: tuple[float, float, float] = (0, 0, 0)
    legs: dict[str, Reach] = field(default_factory=dict)
    feet: dict[str, tuple[float, float]] = field(default_factory=dict)
    arms: dict[str, Reach] = field(default_factory=dict)
    # Which way the fingers point, where the forearm doesn't say.
    hands: dict[str, Vector] = field(default_factory=dict)
    curl: float = 22


class Bones:
    def __init__(self, rig):
        self.rig = rig
        for each in rig.pose.bones:
            each.rotation_mode = "QUATERNION"
        self.rest = {bone.name: bone.matrix_local.copy() for bone in rig.data.bones}
        self.above = {bone.name: bone.parent.name if bone.parent else None for bone in rig.data.bones}
        # Arms come last, since where a hand goes depends on the rest.
        isArm = lambda bone: any(up.name.startswith("clavicle") for up in [bone, *bone.parent_recursive])
        inOrder = sorted(rig.data.bones, key=lambda bone: len(bone.parent_recursive))
        self.order = [bone.name for bone in inOrder if not isArm(bone)] + [bone.name for bone in inOrder if isArm(bone)]

    def at(self, name: str) -> Vector:
        """Where a joint is when the body stands with its arms out."""
        return self.rest[name].translation.copy()

    def take(self, pose: Pose, share: float = 1) -> None:
        """Takes a pose, or goes only a `share` of the way there from how it was made up."""
        now = self.turned_to(pose)
        for name in self.order:
            above = self.above[name]
            carried = now[above] @ self.rest[above].inverted() @ self.rest[name] if above else self.rest[name]
            self.rig.pose.bones[name].matrix_basis = Matrix().lerp(carried.inverted() @ now[name], share)

    def joints(self, pose: Pose) -> dict[str, Vector]:
        """Where every joint is in a pose."""
        return {name: each.translation.copy() for name, each in self.turned_to(pose).items()}

    def turned_to(self, pose: Pose) -> dict[str, Matrix]:
        now: dict[str, Matrix] = {}
        turns = {"root": turned(pose.pelvis)}
        turns |= {name: turned(each / len(SPINE) for each in pose.trunk) for name in SPINE}
        turns |= {name: turned(each / len(NECK) for each in pose.head) for name in NECK}
        for name in self.order:
            above = self.above[name]
            carried = now[above] @ self.rest[above].inverted() @ self.rest[name] if above else Matrix.Translation(pose.hips) @ self.rest[name]
            now[name] = self.turn(name, carried, turns.get(name) or self.reached(name, carried, now, pose))
        return now

    @staticmethod
    def turn(name: str, carried: Matrix, turn: Quaternion | None) -> Matrix:
        if not turn:
            return carried
        joint = Matrix.Translation(carried.translation)
        return joint @ turn.to_matrix().to_4x4() @ joint.inverted() @ carried

    def reached(self, name: str, carried: Matrix, now: dict[str, Matrix], pose: Pose) -> Quaternion | None:
        """How a bone of an arm or a leg turns to get its end to where the pose has it."""
        part, _, side = name.partition(".")
        sofar = lambda other: carried @ self.rest[name].inverted() @ self.at(f"{other}.{side}")
        for upper, lower, end, reaches in (("upperleg01", "lowerleg01", "foot", pose.legs), ("upperarm01", "lowerarm01", "wrist", pose.arms)):
            if side not in reaches or part not in (upper, lower):
                continue
            here, reach = carried.translation, reaches[side]
            if part == lower:
                return (sofar(end) - here).rotation_difference(reach.to - here)
            long = (self.at(f"{lower}.{side}") - self.at(f"{upper}.{side}")).length, (self.at(f"{end}.{side}") - self.at(f"{lower}.{side}")).length
            return (sofar(lower) - here).rotation_difference(bend(here, reach, *long) - here)
        if part == "foot" and side in pose.feet:
            up, out = pose.feet[side]
            wanted = Matrix.Rotation(math.radians(out if side == "L" else -out), 3, "Z") @ Matrix.Rotation(math.radians(-up), 3, "X") @ self.rest[name].to_3x3()
            return (wanted @ carried.to_3x3().inverted()).to_quaternion()
        if part == "wrist" and side in pose.hands:
            return (sofar("finger3-1") - carried.translation).rotation_difference(pose.hands[side])
        if part in FINGERS:
            return self.curled(name, side, carried, pose.curl)
        return None

    def curled(self, name: str, side: str, carried: Matrix, degrees: float) -> Quaternion:
        """Fingers bend towards the palm."""
        wrist = self.at(f"wrist.{side}")
        palm = (self.at(f"finger2-1.{side}") - wrist).cross(self.at(f"finger5-1.{side}") - wrist).normalized() * (-1 if side == "L" else 1)
        along = self.rest[name].col[1].to_3d()
        return Quaternion((carried.to_3x3() @ self.rest[name].to_3x3().inverted()) @ along.cross(palm), math.radians(degrees))


def turned(degrees) -> Quaternion:
    forward, aside, round_ = (math.radians(each) for each in degrees)
    return Quaternion((0, 0, 1), round_) @ Quaternion((0, 1, 0), aside) @ Quaternion((1, 0, 0), forward)


def bend(start: Vector, reach: Reach, upper: float, lower: float) -> Vector:
    """Where the elbow or knee goes for the end to get there, or as near as it can."""
    way = reach.to - start
    far = min(way.length, (upper + lower) * 0.998)
    along = (far**2 + upper**2 - lower**2) / (2 * far)
    ahead = way.normalized()
    out = (reach.bent - ahead * reach.bent.dot(ahead)).normalized()
    return start + ahead * along + out * math.sqrt(max(upper**2 - along**2, 0))
