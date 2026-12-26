"""What people on the square do: stand, sit, walk, and start when somebody goes down. Every move is a function of how far it has got, from 0 to 1, and a loop ends as it began."""
import math

from mathutils import Vector

from .bones import SIDES, Bones, Pose, Reach

FORWARD, UP = Vector((0, -1, 0)), Vector((0, 0, 1))
OUT = {"L": Vector((1, 0, 0)), "R": Vector((-1, 0, 0))}
# An ankle over the ground, and how far one that walks goes with both feet, in metres.
ANKLE, STRIDE = 0.085, 1.25


def wave(share: float, times: int = 1, late: float = 0) -> float:
    return math.sin(math.tau * (share * times + late))


def eased(share: float) -> float:
    share = min(max(share, 0), 1)
    return share * share * (3 - 2 * share)


def breathe(share: float) -> float:
    return wave(share, 3) * 0.9


def stand(bones: Bones, share: float, arms: str, late: float, startled: float = 0, shock: str = "") -> Pose:
    """Weight goes from one leg to the other, and the head looks about a little."""
    sway = wave(share, 1, late)
    hips = Vector((0.028 * sway, 0.0, -0.004 - 0.004 * abs(sway)))
    pose = Pose(hips=hips, pelvis=(0, 1.6 * sway, 3 * wave(share, 1, late + 0.2)), trunk=(3 + breathe(share), -2.6 * sway, -2 * wave(share, 1, late + 0.2)), head=(4 + 2 * wave(share, 2, late), 1.5 * sway, 7 * wave(share, 1, late + 0.4)))
    for side in SIDES:
        ankle = bones.at(f"foot.{side}")
        at = Vector((OUT[side].x * 0.13, -0.03 if side == "L" else 0.05, ankle.z))
        pose.legs[side] = Reach(at, FORWARD + OUT[side] * 0.25)
        pose.feet[side] = (0, 16)
    hold(pose, bones, arms, share, late)
    if shock:
        startle(pose, bones, eased(startled), shock)
    return pose


def shoulder(bones: Bones, side: str, pose: Pose) -> Vector:
    """About where a shoulder is once the trunk leans."""
    lean = math.radians(pose.pelvis[0] + pose.trunk[0] * 0.7)
    rest, hip = bones.at(f"upperarm01.{side}"), bones.at("root")
    up = rest.z - hip.z
    return Vector((rest.x, hip.y + (rest.y - hip.y) - math.sin(lean) * up, hip.z + math.cos(lean) * up)) + pose.hips


def hold(pose: Pose, bones: Bones, arms: str, share: float, late: float) -> None:
    drift = 0.012 * wave(share, 2, late + 0.1)
    for side in SIDES:
        here, out = shoulder(bones, side, pose), OUT[side]
        hanging = Reach(here + out * 0.09 + Vector((0, -0.06 + drift, -0.53)), -FORWARD + out * 0.5)
        hip = Reach(Vector((out.x * 0.19, 0.0, bones.at("root").z + 0.06)) + pose.hips, out - FORWARD * 0.6)
        front = Reach(Vector((out.x * 0.035, -0.23 + drift, bones.at("root").z - 0.03)) + pose.hips, out - FORWARD * 0.4)
        phone = Reach(here + Vector((-out.x * 0.12, -0.27 + drift, -0.2)), -UP + out * 0.4)
        pose.arms[side] = {"hanging": hanging, "hips": hip, "front": front, "phone": phone if side == "R" else hanging, "one hip": hip if side == "L" else hanging}[arms]
        if arms == "hips" or (arms == "one hip" and side == "L"):
            pose.hands[side] = Vector((-out.x * 0.7, -0.6, -0.4))
        elif arms == "front":
            pose.hands[side] = Vector((-out.x * 0.7, -0.2, -0.7))
        elif arms == "phone" and side == "R":
            pose.hands[side] = Vector((-out.x * 0.4, -0.6, 0.6))
            pose.curl = 38


def startle(pose: Pose, bones: Bones, much: float, shock: str) -> None:
    """Somebody has gone down: hands go to the head, to the mouth, to both cheeks or into the air."""
    if shock == "up":
        pose.trunk = (pose.trunk[0] + 2 * much, pose.trunk[1], pose.trunk[2])
        pose.hips = pose.hips + Vector((0, -0.03, 0.012)) * much
    else:
        pose.trunk = (pose.trunk[0] - 7 * much, pose.trunk[1], pose.trunk[2] + 3 * much)
        pose.hips = pose.hips + Vector((0, 0.035, -0.01)) * much
    pose.head = (pose.head[0] + (6 if shock in ("mouth", "cheeks") else -5) * much, pose.head[1], pose.head[2] * (1 - much))
    for side in SIDES:
        here, out = shoulder(bones, side, pose), OUT[side]
        top = {"head": here + Vector((-out.x * 0.06, -0.02, 0.32)), "up": here + Vector((out.x * 0.14, -0.14, 0.42)), "mouth": here + Vector((-out.x * 0.13, -0.17, 0.02)), "cheeks": here + Vector((-out.x * 0.09, -0.15, 0.05))}[shock]
        if shock == "mouth" and side == "L":
            continue
        held = pose.arms[side]
        # A hand goes up in front of the body, not through it.
        passing = here + out * 0.12 + Vector((0, -0.36, -0.12))
        to = held.to * (1 - much) ** 2 + passing * 2 * much * (1 - much) + top * much**2
        elbow = {"head": out + FORWARD * 0.5, "up": out - UP * 0.4 + FORWARD * 0.2, "mouth": -UP + out * 0.35, "cheeks": -UP + out * 0.5}[shock]
        pose.arms[side] = Reach(to, held.bent.normalized().lerp(elbow.normalized(), much))
        fingers = {"head": Vector((-out.x * 0.75, 0.25, 0.6)), "up": Vector((0, -0.15, 1)), "mouth": Vector((-out.x * 0.55, 0.1, 0.85)), "cheeks": Vector((-out.x * 0.25, 0.1, 0.95))}[shock]
        pose.hands[side] = (pose.hands[side] if side in pose.hands else (held.to - here)).normalized().lerp(fingers, much)
    pose.curl = pose.curl * (1 - much) + (60 if shock == "up" else 18) * much


def sit(bones: Bones, share: float, arms: str, late: float, seat: float, startled: float = 0, shock: str = "") -> Pose:
    """On something as low as a kerb, `seat` metres high, knees up."""
    root, hip = bones.at("root"), bones.at("upperleg01.L")
    much = eased(startled)
    leaning = arms == "back"
    lean = (-16 if leaning else 20) + 1.2 * wave(share, 1, late) + (6 if leaning else -14) * much
    pose = Pose(hips=Vector((0.008 * wave(share, 1, late), 0, seat + 0.1 - hip.z)), pelvis=(-14 if leaning else 4, 0, 1.5 * wave(share, 1, late)), trunk=(lean, 1.5 * wave(share, 1, late + 0.3), 2 * wave(share, 1, late + 0.5)))
    pose.trunk = (pose.trunk[0] + breathe(share), *pose.trunk[1:])
    pose.head = (-lean * 0.55 + 3 * wave(share, 2, late), 0, 9 * wave(share, 1, late + 0.15) * (1 - much))
    ahead = 0.82 if leaning else 0.6
    for side in SIDES:
        out = OUT[side]
        at = Vector((out.x * (0.12 if leaning else 0.1), root.y - ahead - (0.09 if side == "L" else 0), ANKLE))
        pose.legs[side] = Reach(at, UP + out * (0.35 if leaning else 0.08))
        pose.feet[side] = (12 if leaning else 0, 14)
        # Hands folded in front of the shins.
        rests = Reach(Vector((out.x * 0.05, root.y - 0.56 + 0.01 * wave(share, 2, late), seat + 0.27)), out - UP * 0.6)
        behind = Reach(Vector((out.x * 0.27, root.y + 0.27, seat + 0.075)), -FORWARD + out * 0.4)
        pose.arms[side] = behind if leaning else rests
        pose.hands[side] = Vector((out.x * 0.5, 0.8, -0.12)) if leaning else Vector((-out.x * 0.9, -0.3, -0.2))
    if leaning:
        # The palms lie flat on the stone.
        pose.curl = 3
    if shock:
        startle(pose, bones, much, shock)
    return pose


def dangle(bones: Bones, share: float, arms: str, late: float, towards: float) -> Pose:
    """On an edge with the legs over it. Now and then they turn to whoever sits `towards` that side, in degrees."""
    root, hip = bones.at("root"), bones.at("upperleg01.L")
    turned = eased((wave(share, 1, late) + 0.25) / 0.7)
    lean = 14 + 1.5 * wave(share, 1, late + 0.3)
    pose = Pose(hips=Vector((0.01 * wave(share, 1, late), 0, 0.1 - hip.z)), pelvis=(-6, 0, 0), trunk=(lean + breathe(share), 0, towards * 0.16 * turned), head=(-4 + 4 * wave(share, 2, late), 0, towards * turned))
    for side in SIDES:
        out = OUT[side]
        swing = 0.05 * wave(share, 2, late + (0.5 if side == "L" else 0))
        pose.legs[side] = Reach(Vector((out.x * 0.12, root.y - 0.44 + swing, -0.36)), FORWARD + UP * 0.4)
        pose.feet[side] = (-14, 8)
        beside = Reach(Vector((out.x * 0.29, root.y - 0.03, 0.05)), -FORWARD + out * 0.7)
        lap = Reach(Vector((out.x * 0.06, root.y - 0.33, 0.2)), out - UP * 0.4)
        pose.arms[side] = beside if arms == "beside" else lap
        pose.hands[side] = Vector((out.x * 0.35, -0.9, -0.35)) if arms == "beside" else Vector((-out.x * 0.8, -0.6, 0))
    return pose


def walk(bones: Bones, share: float, arms: str, late: float) -> Pose:
    """One stride of each foot, on the spot."""
    p = (share + late) % 1
    root = bones.at("root")
    pose = Pose(hips=Vector((0.018 * wave(p, 1, 0.05), 0, -0.035 - 0.018 * math.cos(math.tau * (2 * p - 0.06)))), pelvis=(2, 2.2 * wave(p, 1, 0.05), 6 * math.cos(math.tau * p)), trunk=(3, -2 * wave(p, 1, 0.05), -11 * math.cos(math.tau * p)), head=(1, 0, 5 * math.cos(math.tau * p)))
    for side, behind in (("L", 0.0), ("R", 0.5)):
        out = OUT[side]
        at, lift, toes = step((p + behind) % 1)
        pose.legs[side] = Reach(Vector((out.x * 0.075, root.y + at, ANKLE + lift)), FORWARD + out * 0.12)
        pose.feet[side] = (toes, 6)
        swing = -math.cos(math.tau * (p + behind))
        here = shoulder(bones, side, pose)
        loose = Reach(here + out * 0.07 + Vector((0, -0.04 - 0.21 * swing, -0.525 + 0.05 * abs(swing) + 0.03 * max(swing, 0))), -FORWARD + out * 0.25)
        bag = Reach(here + Vector((-out.x * 0.03, -0.18, -0.24)), -UP + out * 0.4)
        pose.arms[side] = bag if arms == "bag" and side == "R" else loose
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
