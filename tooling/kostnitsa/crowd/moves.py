"""What people on the square do: sit on the edge, stand and talk, walk, and start when somebody goes down. Every move is a function of how far it has got, from 0 to 1, and a loop ends as it began."""
import math

from mathutils import Vector

from .bones import SIDES, Bones, Pose, Reach

FORWARD, UP = Vector((0, -1, 0)), Vector((0, 0, 1))
OUT = {"L": Vector((1, 0, 0)), "R": Vector((-1, 0, 0))}
# An ankle over the ground, and how far one that walks goes with both feet, in metres.
ANKLE, STRIDE = 0.085, 1.25
# How high the hips of somebody are who sits, and how much of a round back is in the hips, in degrees.
SEAT, SLUMP = 0.1, -16


def wave(share: float, times: int = 1, late: float = 0) -> float:
    return math.sin(math.tau * (share * times + late))


def eased(share: float) -> float:
    share = min(max(share, 0), 1)
    return share * share * (3 - 2 * share)


def breathe(share: float) -> float:
    return wave(share, 3) * 0.9


def shoulder(bones: Bones, side: str, pose: Pose) -> Vector:
    return bones.joints(pose)[f"upperarm01.{side}"]


def sit(bones: Bones, share: float, arms: str, late: float, towards: float, startled: float = 0, round_: float = 0) -> Pose:
    """
    On an edge with the legs over it and a round back. Now and then they turn to whoever sits `towards` that side, in degrees. Startled, they look
    `round_` over that shoulder at who has gone down.
    """
    root, hip = bones.at("root"), bones.at("upperleg01.L")
    much = eased(startled)
    turned = eased((wave(share, 1, late) + 0.55) / 0.8) * (1 - much)
    lean = {"lap": 44, "phone": 36, "propped": 6, "talking": 30}[arms]
    pose = Pose(
        hips=Vector((0.012 * wave(share, 1, late), 0, SEAT - hip.z)), pelvis=(SLUMP, 0, towards * 0.1),
        trunk=(lean + breathe(share) + 2 * wave(share, 1, late + 0.3) - 16 * much, 4 * math.copysign(1, towards) if arms == "propped" else 0, towards * 0.22 * turned + round_ * 0.42 * much),
        head=((34 if arms == "phone" else -6) * (1 - much) + 4 * wave(share, 2, late), 3 * wave(share, 1, late + 0.6), towards * 0.8 * turned + round_ * 0.6 * much),
    )
    for side in SIDES:
        out = OUT[side]
        swing = 0.04 * wave(share, 2, late + (0.5 if side == "L" else 0))
        pose.legs[side] = Reach(Vector((out.x * 0.14, root.y - 0.42 + swing, -0.34)), FORWARD + UP * 0.4 + out * 0.25)
        pose.feet[side] = (-14, 10)
    for side in SIDES:
        pose.arms[side], pose.hands[side] = held(pose, bones, arms, side, share, late)
    if much:
        start(pose, bones, much, hands=("R",) if arms == "propped" else SIDES)
    return pose


def held(pose: Pose, bones: Bones, arms: str, side: str, share: float, late: float) -> tuple[Reach, Vector]:
    """Where a hand is of somebody who sits, and which way its fingers point."""
    root, out = bones.at("root"), OUT[side]
    knees = Vector((0, root.y - 0.36, SEAT + 0.12))
    if arms == "propped" and side == "L":
        return Reach(Vector((0.33, root.y + 0.17, 0.05)), -FORWARD + out * 0.4), Vector((0.5, 0.8, -0.1))
    if arms == "phone":
        return Reach(knees + Vector((out.x * 0.04, 0.02 + 0.006 * wave(share, 3, late), 0.13)), out - UP * 0.5), Vector((-out.x * 0.5, -0.6, 0.5))
    if arms == "talking" and side == "R":
        speaks = eased(wave(share, 1, late + 0.1) * 1.4)
        up = Vector((-0.16 + 0.05 * wave(share, 4), -0.06, 0.2 + 0.05 * wave(share, 5, late))) * speaks
        return Reach(knees + Vector((-0.08, 0, 0.03)) + up, out - UP * 0.5), Vector((0.2, -0.8, 0.4 * speaks - 0.1))
    return Reach(knees + Vector((out.x * 0.05, -0.04, 0.02 + 0.006 * wave(share, 2, late))), out + UP * 0.1), Vector((-out.x * 0.7, -0.6, -0.4))


def stand(bones: Bones, share: float, arms: str, late: float, startled: float = 0) -> Pose:
    """All the weight on one leg, the other knee loose, and the shoulders hanging the other way from the hips."""
    much = eased(startled)
    rests = 0.75 + 0.25 * wave(share, 1, late)
    pose = Pose(
        hips=Vector((0.055 * rests, 0, -0.018)), pelvis=(-5, 5 * rests, 4),
        trunk=(11 + breathe(share), -7 * rests, -5 + 4 * wave(share, 1, late + 0.4) * (1 - much)), head=(2 * (1 - much) + 5 * wave(share, 2, late), 3 * wave(share, 1, late + 0.3), 10 * wave(share, 1, late + 0.1) * (1 - much)),
    )
    ankle = bones.at("foot.L").z
    pose.legs = {"L": Reach(Vector((0.1, 0.04, ankle)), FORWARD + OUT["L"] * 0.2), "R": Reach(Vector((-0.2, -0.13, ankle)), FORWARD + OUT["R"] * 0.7)}
    pose.feet = {"L": (0, 12), "R": (0, 34)}
    for side in SIDES:
        out, hip = OUT[side], Vector((OUT[side].x * 0.2, -0.05, bones.at("root").z - 0.02)) + pose.hips
        if arms == "talking" and side == "R":
            speaks = eased(wave(share, 1, late) * 1.4)
            pose.arms[side] = Reach(hip + Vector((0.1 * speaks, -0.1 - 0.16 * speaks, 0.02 + 0.2 * speaks + 0.05 * wave(share, 5) * speaks)), -FORWARD + out * 0.6)
            pose.hands[side] = Vector((0.4, -0.7, 0.3 * speaks - 0.6 * (1 - speaks)))
        else:
            # Hands in the pockets.
            pose.arms[side] = Reach(hip + Vector((0, -0.03, 0)), -FORWARD + out * 0.9)
            pose.hands[side] = Vector((-out.x * 0.3, -0.35, -1))
    if much:
        start(pose, bones, much, SIDES)
    return pose


def start(pose: Pose, bones: Bones, much: float, hands) -> None:
    """Somebody has gone down, and hands go to the back of the head."""
    joints = bones.joints(pose)
    head, neck = joints["head"], joints["neck01"]
    up = (head - neck).normalized()
    for side in hands:
        out, was = OUT[side], pose.arms[side]
        here = joints[f"upperarm01.{side}"]
        across = (here - neck).normalized()
        top = head + up * 0.11 + across * 0.085
        # A hand goes up beside the body, not through it.
        passing = here + across * 0.3 + Vector((0, -0.12, 0.05))
        to = was.to * (1 - much) ** 2 + passing * 2 * much * (1 - much) + top * much**2
        pose.arms[side] = Reach(to, was.bent.normalized().lerp((across + UP * 0.25).normalized(), much))
        pose.hands[side] = pose.hands[side].normalized().lerp(-across + up * 0.5, much)


def walk(bones: Bones, share: float, arms: str, late: float) -> Pose:
    """One stride of each foot, on the spot."""
    p = (share + late) % 1
    root = bones.at("root")
    pose = Pose(hips=Vector((0.018 * wave(p, 1, 0.05), 0, -0.035 - 0.018 * math.cos(math.tau * (2 * p - 0.06)))), pelvis=(2, 2.2 * wave(p, 1, 0.05), 6 * math.cos(math.tau * p)), trunk=(6, -2 * wave(p, 1, 0.05), -11 * math.cos(math.tau * p)), head=(5, 0, 5 * math.cos(math.tau * p)))
    for side, behind in (("L", 0.0), ("R", 0.5)):
        out = OUT[side]
        at, lift, toes = step((p + behind) % 1)
        pose.legs[side] = Reach(Vector((out.x * 0.075, root.y + at, ANKLE + lift)), FORWARD + out * 0.12)
        pose.feet[side] = (toes, 6)
        swing = -math.cos(math.tau * (p + behind))
        here = shoulder(bones, side, pose)
        loose = Reach(here + out * 0.07 + Vector((0, -0.04 - 0.21 * swing, -0.525 + 0.05 * abs(swing) + 0.03 * max(swing, 0))), -FORWARD + out * 0.25)
        strap = Reach(here + Vector((-out.x * 0.03, -0.18, -0.24)), -UP + out * 0.4)
        pose.arms[side] = strap if arms == "strap" and side == "R" else loose
    return pose


def step(p: float) -> tuple[float, float, float]:
    """Where an ankle is on the way, how high it is lifted, and how far the toes are up in degrees. It is on the ground for 0.62 of the time, from its heel to its toes."""
    half, stands = STRIDE / 2 * 0.62, 0.62
    if p < stands:
        q = p / stands
        off = eased((q - 0.62) / 0.38)
        return -half + 2 * half * q, 0.10 * off, 18 * (1 - eased(q / 0.2)) - 38 * off
    q = (p - stands) / (1 - stands)
    return half - 2 * half * eased(q), 0.10 * (1 - eased(q / 0.7)) + 0.07 * math.sin(math.pi * q), -38 * (1 - eased(q / 0.55)) + 18 * eased((q - 0.5) / 0.5)
