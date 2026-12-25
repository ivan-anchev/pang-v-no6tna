"""The materials the town is built of, each made once."""
from functools import cache

from .materials import glass, plain, stone


@cache
def of(name: str):
    return MAKERS[name]()


MAKERS = {
    # The town hall: pale artificial stone, streaked where rain runs off its ledges.
    "fins": lambda: stone("fins", "concrete_wall_008", 0xBDB7A8, 3.1, varied=0.07, streaks=0.8, dirt=0.7),
    "wall": lambda: stone("wall", "concrete_wall_009", 0xB3AB9A, 2.7, varied=0.07, streaks=0.55, dirt=0.5),
    "cladding": lambda: stone("cladding", "Travertine009", 0xB6B0A2, 2.4, varied=0.02, streaks=0.22, dirt=0.3, contrast=1.3, joints=(0.9, 0.45, 0.72)),
    "frieze": lambda: stone("frieze", "concrete_wall_007", 0xC0B7A3, 3.3, varied=0.05, streaks=0.8, dirt=0.4, joints=(1.87, 1.7, 0.6)),
    "raw concrete": lambda: stone("raw concrete", "concrete_wall_007", 0x7f7867, 2.6, varied=0.08, streaks=0.8, blotches=0.25),
    "rubble": lambda: stone("rubble", "exterior_wall_cladding", 0x9a8a70, 2.4, bump=0.03, varied=0.05, streaks=0.3),
    "roof edge": lambda: stone("roof edge", "concrete_wall_007", 0x68645a, 2.6, varied=0.05, streaks=0.7, blotches=0.3),
    # The house of culture and the white hall.
    "render": lambda: stone("render", "plastered_wall", 0xB1ADA1, 2.2, bump=0.003, varied=0.03, streaks=0.4),
    "render shade": lambda: stone("render shade", "plastered_wall", 0xA6987D, 2.2, bump=0.003, varied=0.03, streaks=0.4),
    "grey render": lambda: stone("grey render", "grey_plaster", 0xa19c90, 2.6, varied=0.04, streaks=0.5),
    "plinth": lambda: stone("plinth", "granular_concrete", 0x8b877d, 2.0, varied=0.05, streaks=0.4, joints=(1.2, 0.6, 0.6)),
    # Town houses.
    "ochre": lambda: stone("ochre", "plastered_wall", 0xc9a869, 2.2, bump=0.003, varied=0.02, streaks=0.4),
    "cream": lambda: stone("cream", "plastered_wall", 0xBFB091, 2.2, bump=0.003, varied=0.02, streaks=0.4),
    "rose": lambda: stone("rose", "plastered_wall", 0xc19a80, 2.2, bump=0.003, varied=0.02, streaks=0.4),
    "white": lambda: stone("white", "plastered_wall", 0xC1BCB1, 2.2, bump=0.003, varied=0.02, streaks=0.4),
    "tiles": lambda: stone("tiles", "clay_roof_tiles_02", 0x8d4f38, 2.6, bump=0.05, varied=0.05, streaks=0.5, blotches=0.35),
    # What is inside, behind the glass.
    "room": lambda: plain("room", 0xb9b1a0, 0.9, varied=0.25),
    "dark room": lambda: plain("dark room", 0x3a3833, 0.95, varied=0.3),
    "blind": lambda: plain("blind", 0xd9d5c8, 0.8, varied=0.12),
    "curtain": lambda: plain("curtain", 0xc7b998, 0.9, varied=0.3),
    "glass": lambda: glass("glass"),
    "green glass": lambda: glass("green glass", (0.3, 0.55, 0.36)),
    # Frames, metal and small things.
    "frame": lambda: plain("frame", 0xd9d7d0, 0.4, varied=0.1),
    "brown frame": lambda: plain("brown frame", 0x4a3a2e, 0.5, varied=0.1),
    "white box": lambda: plain("white box", 0xd4d2ca, 0.5, varied=0.12),
    "dark": lambda: plain("dark", 0x26272a, 0.7),
    "green": lambda: plain("green", 0x1d5e24, 0.55, varied=0.12),
    "steel": lambda: plain("steel", 0xb9bcc0, 0.38, 0.85),
    "painted steel": lambda: plain("painted steel", 0x9b9fa2, 0.5, varied=0.05),
    "mast": lambda: plain("mast", 0x3f3e3f, 0.6, varied=0.1),
    "pole": lambda: plain("pole", 0xd7d8d6, 0.4),
    "bronze": lambda: plain("bronze", 0x2c2b26, 0.45, 0.6),
    "copper": lambda: plain("copper", 0x7a3626, 0.5, 0.35, varied=0.25),
    "dial": lambda: plain("dial", 0x3b2a26, 0.7),
    "hands": lambda: plain("hands", 0xe9e6dc, 0.5),
    "globe": lambda: plain("globe", 0xe8e6dd, 0.25),
}
