"""What people on the square do: stand and watch, talk or wait, and start when somebody goes down. Every move is a function of how far it has got, from 0 to 1, and a loop ends as it began."""
import math
from dataclasses import dataclass

from mathutils import Vector

from .bones import SIDES, Bones, Pose, Reach

FORWARD, UP = Vector((0, -1, 0)), Vector((0, 0, 1))
OUT = {"L": Vector((1, 0, 0)), "R": Vector((-1, 0, 0))}


def wave(share: float, times: int = 1, late: float = 0) -> float:
    return math.sin(math.tau * (share * times + late))


def eased(share: float) -> float:
    share = min(max(share, 0), 1)
    return share * share * (3 - 2 * share)


def breathe(share: float) -> float:
    return wave(share, 3) * 0.9


@dataclass(frozen=True)
class Looks:
    """Where the fight is, and whoever they are with, in degrees to their left."""

    fight: float
    company: float


def stand(bones: Bones, share: float, arms: str, late: float, looks: Looks, starts: str, startled: float = 0) -> Pose:
    """
    All the weight on one leg, the other knee loose, and the shoulders hanging the other way from the hips. They watch the fight, and turn to whoever they
    are with now and then. Startled, they look at who has gone down, and their hands go where `starts` says.
    """
    much = eased(startled)
    rests = 0.75 + 0.25 * wave(share, 1, late)
    elsewhere = eased(0.5 + 0.75 * wave(share, 1, late)) * (1 - much) if looks.company else 0
    round_ = looks.fight + (looks.company - looks.fight) * elsewhere
    down = (30 if arms == "phone" else 2) * (1 - much)
    pose = Pose(
        hips=Vector((0.055 * rests, 0, -0.018)), pelvis=(-5, 5 * rests, 4),
        trunk=(11 + breathe(share) - 9 * much, -7 * rests, -5 + round_ * 0.3),
        head=(down + 4 * wave(share, 2, late), 3 * wave(share, 1, late + 0.3), round_ * (0.15 if arms == "phone" and not much else 0.62)),
    )
    ankle = bones.at("foot.L").z
    pose.legs = {"L": Reach(Vector((0.1, 0.04, ankle)), FORWARD + OUT["L"] * 0.2), "R": Reach(Vector((-0.2, -0.13, ankle)), FORWARD + OUT["R"] * 0.7)}
    pose.feet = {"L": (0, 12), "R": (0, 34)}
    for side in SIDES:
        pose.arms[side], pose.hands[side] = held(pose, bones, arms, side, share, late)
    if much:
        start(pose, bones, much, starts)
    return pose


def held(pose: Pose, bones: Bones, arms: str, side: str, share: float, late: float) -> tuple[Reach, Vector]:
    """Where a hand is until then, and which way its fingers point."""
    out = OUT[side]
    hip = Vector((out.x * 0.2, -0.05, bones.at("root").z - 0.02)) + pose.hips
    chest = bones.joints(pose)["spine01"]
    if arms == "talking" and side == "R":
        speaks = eased(wave(share, 1, late) * 1.4)
        to = hip + Vector((0.1 * speaks, -0.1 - 0.16 * speaks, 0.02 + 0.2 * speaks + 0.05 * wave(share, 5) * speaks))
        return Reach(to, -FORWARD + out * 0.6), Vector((0.4, -0.7, 0.3 * speaks - 0.6 * (1 - speaks)))
    if arms == "phone" and side == "R":
        return Reach(chest + Vector((-0.09, -0.34, -0.13 + 0.006 * wave(share, 3, late))), out * 0.7 - UP), Vector((0.35, -0.45, 0.8))
    if arms == "folded":
        # One forearm lies on the other.
        over = 1 if side == "R" else 0
        return Reach(chest + Vector((-out.x * 0.09, -0.24 - 0.05 * over, -0.2 + 0.03 * over)), out - UP * 0.8), Vector((-out.x, 0.25, 0.12))
    return Reach(hip + Vector((out.x * 0.09, 0.03, -0.12)), -FORWARD + out * 0.5), Vector((-out.x * 0.12, -0.2, -1))


def start(pose: Pose, bones: Bones, much: float, starts: str) -> None:
    """Somebody has gone down, and hands go onto the head or over the mouth."""
    joints = bones.joints(pose)
    head, neck, mouth = joints["head"], joints["neck01"], joints["oris01"]
    up = (head - neck).normalized()
    ahead = (joints["eye.L"] + joints["eye.R"]) / 2 - head
    ahead = (ahead - up * ahead.dot(up)).normalized()
    for side in {"head": SIDES, "one on the head": ("L",), "mouth": ("R",)}[starts]:
        out, was = OUT[side], pose.arms[side]
        here = joints[f"upperarm01.{side}"]
        across = (here - neck).normalized()
        if starts == "mouth":
            top, bent, fingers = mouth + ahead * 0.055 + across * 0.085 - up * 0.045, out * 0.5 - UP, -across + up * 0.45
            passing = here + ahead * 0.34 - UP * 0.16
        else:
            top, bent, fingers = head + up * 0.11 + across * 0.085 - ahead * 0.03, across + UP * 0.25, -across + up * 0.5
            # A hand goes up beside the body, not through it.
            passing = here + across * 0.3 + Vector((0, -0.12, 0.05))
        to = was.to * (1 - much) ** 2 + passing * 2 * much * (1 - much) + top * much**2
        pose.arms[side] = Reach(to, was.bent.normalized().lerp(bent.normalized(), much))
        pose.hands[side] = pose.hands[side].normalized().lerp(fingers.normalized(), much)
