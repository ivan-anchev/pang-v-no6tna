"""What each take is made of. Times are in seconds, levels in decibels, and filters in hertz. See `layer` in cut.py.

A blow on film is never one recording: it is skin or cloth on top, a knuckle in the middle and weight underneath. So are these.
"""
SLAPS = [4.09, 9.52, 10.29, 11.10, 13.48, 15.59, 17.22, 18.46, 19.83]
FISTS = [4.86, 8.34, 10.82, 13.18, 15.56]
DOORS = [2.81, 5.41, 8.10, 10.84, 14.28]
RUBS = [0.10, 0.55, 1.00, 1.45, 1.90]
THUMPS = [('164582', 0.20), ('164583', 0.06), ('164584', 0.15), ('164585', 0.09)]

TAKES = {}


def add(name, peak, takes, **rest):
    for number, layers in enumerate(takes, 1):
        TAKES[f'{name}-{number}'] = {'peak': peak, 'layers': layers, **rest}


def slap(i, lasts, level, **how):
    return dict(of='326954', start=SLAPS[i % len(SLAPS)], lasts=lasts, level=level, **how)


def fist(i, lasts, level, **how):
    return dict(of='413292', start=FISTS[i % len(FISTS)], lasts=lasts, level=level, **how)


def weight(i, lasts, level, **how):
    return dict(of='251424', start=DOORS[i % len(DOORS)], lasts=lasts, level=level, **how)


def thump(i, lasts, level, **how):
    of, start = THUMPS[i % len(THUMPS)]
    return dict(of=of, start=start, lasts=lasts, level=level, **how)


def cloth(i, lasts, level, **how):
    return dict(of='14186', start=RUBS[i % len(RUBS)], lasts=lasts, level=level, fade_in=0.012, **how)


# Blows, by where they land and how hard.
add('face-light', -5, [[slap(i, 0.09, -3, above=350, below=5200), fist(i, 0.10, -4, below=420), dict(of='395356', start=0.03, lasts=0.12, level=-9, below=2600, pitch=1 + 0.05 * i)] for i in range(5)])
add('face-heavy', -2, [[slap(i + 4, 0.13, -4, above=220, below=4200, pitch=0.8), weight(i, 0.17, -2, below=480), dict(of='209393', start=0.23, lasts=0.16, level=-6, below=3200, pitch=0.86 + 0.05 * i), dict(of='207824', start=0.12, lasts=0.24, level=-6, below=160, pitch=1.2)] for i in range(5)], drive=1.5)
add('body-light', -6, [[thump(i, 0.18, -2, below=900, pitch=1.15), slap(i + 2, 0.12, -10, above=200, below=1700, pitch=0.62), cloth(i, 0.16, -13, above=500, below=6000)] for i in range(4)])
add('body-heavy', -2, [[slap(i + 2, 0.12, -6, above=350, below=3400, pitch=0.72), weight(i, 0.2, -2, below=620, pitch=0.9), dict(of='395357', start=0.07, lasts=0.2, level=-7, below=1600, pitch=0.8 + 0.05 * i), cloth(i, 0.28, -14, above=400, below=5000), dict(of='133282', start=0.09, lasts=0.24, level=-6, below=520)] for i in range(5)], drive=1.4)
add('legs-light', -7, [[slap(i + 1, 0.11, -4, above=180, below=3000, pitch=0.86), thump(i, 0.14, -4, below=600, pitch=1.3)] for i in range(4)])
add('legs-heavy', -3, [[slap(i + 5, 0.15, -4, above=140, below=2700, pitch=0.7), weight(i, 0.17, -3, below=520), cloth(i, 0.2, -16, above=500, below=6000)] for i in range(4)], drive=1.3)
# On a guard it is forearm and sleeve, duller than any hit, with no smack to it, and over sooner.
add('guard-light', -11, [[slap(i + 3, 0.06, -10, above=160, below=950, pitch=0.7), fist(i, 0.07, -3, below=300), cloth(i, 0.09, -12, above=400, below=2800)] for i in range(4)])
add('guard-heavy', -7.5, [[slap(i + 6, 0.08, -12, above=140, below=850, pitch=0.62), weight(i, 0.1, -3, below=300, pitch=1.1), cloth(i, 0.13, -13, above=400, below=2600)] for i in range(4)])
# The one that ends it goes on for longer, underneath.
add('last-blow', -1, [[slap(i, 0.16, -4, above=200, below=4600, pitch=0.74), weight(i, 0.22, -2, below=520, pitch=0.8), dict(of='71274', start=0.10, lasts=0.45, level=-5, below=700, pitch=0.7), dict(of='207824', start=0.12, lasts=0.34, level=-3, below=120, pitch=0.9)] for i in range(3)], drive=1.6)

# A limb through the air.
add('swing-light', -15, [[dict(of=of, start=start, lasts=0.22, level=0, above=140, below=5000, fade_in=0.03)] for of, start in [('395342', 0.04), ('395341', 0.02), ('395339', 0.02), ('395353', 0.01), ('395352', 0.01), ('395368', 0.02)]])
add('swing-heavy', -13, [[dict(of=of, start=start, lasts=0.27, level=0, above=260, below=4200, pitch=0.9, fade_in=0.05)] for of, start in [('60002', 0.01), ('60013', 0.01), ('60009', 0.01), ('353048', 0.0), ('59994', 0.01)]])
add('swing-leg', -11, [[dict(of=of, start=start, lasts=0.27, level=0, above=200, below=3200, pitch=0.75, fade_in=0.05), cloth(i, 0.35, -13, above=300, below=4000)] for i, (of, start) in enumerate([('60003', 0.01), ('60007', 0.01), ('60009', 0.01), ('60022', 0.54)])])
add('cloth', -20, [[cloth(i, 0.34, 0, above=350, below=6500)] for i in range(5)])

# What only one of them has. A shoulder takes all the wool of his jacket along, and little air for its size, and a knee is over as soon as it is up.
WOOL = [('381656', 23.42), ('97171', 12.9), ('381656', 12.38)]
add('swing-shoulder', -12, [[dict(of=of, start=0.01, lasts=0.24, level=0, above=90, below=1100, pitch=0.55, fade_in=0.015), dict(of=rubs, start=start, lasts=0.26, level=-3, above=280, below=2800, pitch=0.8, fade_in=0.02, fade_out=0.16)] for of, (rubs, start) in zip(['60003', '60007', '60009'], WOOL)])
add('swing-knee', -13, [[dict(of=of, start=0.01, lasts=0.15, level=0, above=250, below=3600, fade_in=0.02), dict(of='60380', start=start, lasts=0.15, level=-6, above=600, below=7000, pitch=1.1, fade_in=0.01, fade_out=0.09)] for of, start in [('60002', 3.1), ('60013', 2.6), ('60009', 5.64)]])
# His shoulder in somebody's belly: broad and dull, two men's weight and two men's clothes, and no skin anywhere in it.
add('ram', -1.8, [[weight(i, 0.24, -2, above=70, below=700, pitch=0.9), dict(of='133282', start=0.09, lasts=0.26, level=-6, below=620, pitch=0.85), thump(i, 0.2, -1, above=140, below=2200, pitch=0.95), fist(i, 0.08, -4, above=300, below=2400, pitch=0.8), dict(of=rubs, start=start, lasts=0.26, level=-9, above=350, below=3200, pitch=0.85, fade_in=0.008, fade_out=0.18), dict(of='207824', start=0.12, lasts=0.28, level=-14, below=140)] for i, (rubs, start) in enumerate(WOOL)], drive=1.4)

# A blow with smoke on it: the same air, slower and much lower, and a breath let go in it. And under the blow itself, where it lands, all the way down, with the smoke bursting out over it.
add('rush', -10, [[dict(of=of, start=start, lasts=0.3, level=0, above=55, below=520, pitch=0.45, fade_in=0.09), dict(of='318090', start=0.85 + 0.12 * i, lasts=0.5, level=-15, above=250, below=2200, pitch=0.9, fade_in=0.12, fade_out=0.3)] for i, (of, start) in enumerate([('60003', 0.01), ('60007', 0.01), ('60009', 0.01)])])
add('smoke-burst', -5, [[weight(i, 0.24, 0, above=70, below=480, pitch=0.66), dict(of='207824', start=0.12, lasts=0.3, level=-10, below=120, pitch=0.8), dict(of='71274', start=0.10, lasts=0.4, level=-5, above=70, below=600, pitch=0.6), dict(of=of, start=start, lasts=0.5, level=-9, above=350, below=5000, late=0.03, fade_in=0.01, fade_out=0.42)] for i, (of, start) in enumerate([('318081', 1.7), ('318083', 2.1), ('340984', 0.32)])], drive=1.3)

# A throw. A hand closes on what he wears: the wool of a jacket is thick and dull, the cotton of a shirt thin and dry, and there is hardly a hand in it.
add('grab-xiao-pang', -11, [[dict(of=of, start=start, lasts=0.13, level=0, above=380, below=2600, pitch=0.85, fade_in=0.004, fade_out=0.09), fist(i, 0.05, -10, below=340, pitch=1.1)] for i, (of, start) in enumerate([('60380', 2.59), ('60380', 3.46), ('60380', 6.06), ('60381', 2.62)])])
add('grab-no6tna', -13, [[dict(of=of, start=start, lasts=0.1, level=0, above=650, below=8500, pitch=1.12, fade_in=0.003, fade_out=0.07), fist(i + 2, 0.04, -13, below=420, pitch=1.4)] for i, (of, start) in enumerate([('60380', 5.64), ('60380', 2.60), ('60381', 3.26), ('60381', 2.62)])])
# He shoves the hold off: soles that scuff and sleeves that slide, and no knock anywhere in it.
add('shove-off', -13, [[dict(of='273384', start=start, lasts=0.24, level=0, above=320, below=7000, fade_in=0.012, fade_out=0.16, late=0.03), dict(of=of, start=at, lasts=0.22, level=-3, above=300, below=4500, pitch=0.9, fade_in=0.015, fade_out=0.15), thump(i, 0.09, -11, below=420, pitch=1.3)] for i, (start, of, at) in enumerate([(5.64, '381656', 23.42), (1.9, '60380', 3.1), (8.05, '381656', 12.38), (4.22, '97171', 12.9)])])
# His back on stone, all of him at once: the slap of it, the bulk, and what the ground makes of that. Xiao Pang is a good third heavier, and goes deeper.
FLAT = [('389665', 0.515), ('187136', 0.345), ('346692', 0.46)]


def flat(name, peak, pitch, below, sub):
    add(name, peak, [[dict(of=of, start=start, lasts=0.32, level=0, below=below, pitch=pitch), dict(of='187136', start=0.345, lasts=0.12, level=-4, above=600, below=below * 1.6), weight(i, 0.24, -5, below=420, pitch=pitch * 0.85), dict(of='207824', start=0.12, lasts=0.34, level=sub, below=140, pitch=pitch), cloth(i, 0.35, -17, above=400, below=5000)] for i, (of, start) in enumerate(FLAT)], drive=1.5)


flat('slam-xiao-pang', -1, 0.76, 2400, -6)
flat('slam-no6tna', -2.5, 1.02, 3000, -8)

# One man thrown up out of the picture: all the air his clothes can hold, and it goes away with him.
add('hurl', -7, [[dict(of=of, start=0.01, lasts=0.3, level=0, above=130, below=3000, pitch=0.62, fade_in=0.03, fade_out=0.3), dict(of=then, start=0.01, lasts=0.3, level=-7, above=600, below=5200, pitch=0.5, late=0.15, fade_in=0.08, fade_out=0.42), dict(of='381656', start=23.42, lasts=0.26, level=-8, above=300, below=3600, pitch=0.8, fade_in=0.02, fade_out=0.2)] for of, then in [('60003', '60007'), ('60007', '60009'), ('60009', '60003')]])
# One man swung round once: it comes past, and is gone again.
add('whirl', -8, [[dict(of=of, start=0.01, lasts=0.29, level=0, above=90, below=1900, pitch=0.42, fade_in=0.3, fade_out=0.36), dict(of=rubs, start=start, lasts=0.4, level=-9, above=260, below=2600, pitch=0.62, fade_in=0.25, fade_out=0.3)] for of, (rubs, start) in zip(['60007', '60003', '60009'], WOOL)])
# He is stopped in the air by a belly. It gives a long way: no smack to it, and nothing else in the game is as deep or as wide.
add('belly', -0.5, [[weight(i, 0.34, 0, above=70, below=620, pitch=0.72), dict(of='71274', start=0.10, lasts=0.5, level=1, above=90, below=900, pitch=0.68), dict(of='133282', start=0.09, lasts=0.3, level=-3, below=800, pitch=0.7), thump(i, 0.26, 2, above=130, below=1500, pitch=0.75), dict(of=rubs, start=start, lasts=0.3, level=-13, above=300, below=2400, pitch=0.75, fade_in=0.01, fade_out=0.24), dict(of='207824', start=0.12, lasts=0.42, level=-8, below=120, pitch=0.8)] for i, (rubs, start) in enumerate(WOOL)], drive=2.6)
# A back that slides over the paving, for as long as it does: cloth, always somewhere in the middle of a stroke, and the grain of the stone under it.
TAKES['scrape'] = {'peak': -12, 'loops': 0.7, 'drive': 5, 'layers': [*[dict(of='411533', start=start, lasts=3.0, level=level, above=350, below=5200, pitch=0.8, fade_in=0.001, fade_out=0.001) for start, level in [(1.0, 0), (1.45, -1), (2.2, -1)]], dict(of='390858', start=0.35, lasts=1.35, level=-5, above=220, below=2600, pitch=0.36, fade_in=0.001, fade_out=0.001)]}

# Trainers on paving. Xiao Pang's come down with more on them.
add('step-no6tna', -14, [[dict(of='273113', start=start - 0.01, lasts=0.2, level=0, above=90, below=8000)] for start in [4.74, 7.85, 9.40, 11.77, 13.37, 15.73]])
add('step-xiao-pang', -13, [[dict(of='273108', start=start - 0.01, lasts=0.2, level=0, above=70, below=6000, pitch=0.88), thump(i, 0.12, -9, below=260)] for i, start in enumerate([2.63, 3.47, 8.95, 11.85, 13.48, 14.35])])
add('push-off', -14, [[dict(of=of, start=0.03, lasts=0.3, level=0, above=100, below=6000, pitch=1.1), cloth(i, 0.3, -9, above=400, below=6000)] for i, of in enumerate(['32635', '32642', '32643'])])
add('landing', -7, [[dict(of='273110', start=start - 0.01, lasts=0.16, level=-3, above=80, below=6500, pitch=0.9), dict(of='273110', start=start + 0.4, lasts=0.16, level=-6, above=80, below=6500, late=0.022), thump(i, 0.24, -3, below=420, pitch=0.95), cloth(i, 0.3, -15, above=400, below=6000)] for i, start in enumerate([8.93, 9.34, 14.94, 17.37])])
add('fall-body', -3, [[dict(of=of, start=start, lasts=0.42, level=0, below=2600, pitch=0.92), dict(of='207824', start=0.12, lasts=0.26, level=-7, below=150), cloth(i, 0.4, -14, above=400, below=5500)] for i, (of, start) in enumerate([('346692', 0.46), ('346693', 0.78), ('346694', 0.46), ('346695', 0.61)])], drive=1.3)
add('fall-limb', -10, [[thump(i, 0.2, 0, above=60, below=1800, pitch=1.25), slap(i, 0.08, -13, above=300, below=2200, pitch=0.7), cloth(i, 0.22, -14, above=500, below=6000)] for i in range(4)])


# Voices: one man each, whose name nobody here knows.
def voice(name, peak, of, spots, **how):
    add(name, peak, [[dict(of=of, start=max(0, start - 0.02), lasts=lasts + 0.09, level=0, above=80, fade_in=0.008, fade_out=0.07, **how)] for start, lasts in spots])


voice('effort-xiao-pang', -9, '218895', [(2.66, 0.25), (6.98, 0.27), (9.78, 0.29), (11.18, 0.16), (12.55, 0.225)], pitch=0.94)
# One he takes on his way in and doesn't stop for: short, low, and through his teeth.
voice('grunt-xiao-pang', -9.5, '218895', [(9.78, 0.15), (2.66, 0.14), (6.98, 0.15)], pitch=0.82, below=1700)
# He goes round and round, and it goes on. Each groan is there in full, as the next cuts it short.
add('groan-xiao-pang', -9, [[dict(of='166124', start=start, lasts=lasts, level=0, above=90, below=4200, pitch=0.88, fade_in=0.05, fade_out=0.2)] for start, lasts in [(0.45, 0.75), (1.15, 0.7), (2.25, 0.6)]])
voice('pain-xiao-pang', -7, '218895', [(0.02, 0.435), (1.23, 0.335), (4.21, 0.29), (5.81, 0.315), (8.36, 0.33)], pitch=0.94)
voice('out-xiao-pang', -5, '218894', [(10.60, 0.585), (6.17, 0.515), (4.09, 0.375)], pitch=0.82)
voice('effort-no6tna', -7, '427972', [(2.01, 0.205), (4.45, 0.12), (5.68, 0.175), (11.74, 0.20), (13.03, 0.19), (15.37, 0.215)])
# He comes back down from a long way up: far off at first, and then right here.
add('yell-no6tna', -6, [[dict(of='249791', start=start, lasts=0.5, level=0, above=250, below=6500, pitch=0.95, late=0.02, fade_in=0.36, fade_out=0.08), dict(of='249791', start=start, lasts=0.4, level=-13, above=350, below=1500, pitch=0.95, fade_in=0.03, fade_out=0.2)] for start in [0.45, 0.62, 0.8]])
voice('pain-no6tna', -7, '427972', [(0.60, 0.26), (3.27, 0.245), (6.86, 0.32), (9.25, 0.29), (10.40, 0.32), (14.25, 0.285)])
voice('out-no6tna', -5, '396799', [(0.02, 0.99), (1.20, 0.56)], below=6000)
TAKES['out-no6tna-3'] = {'peak': -5, 'layers': [dict(of='427972', start=6.84, lasts=0.42, level=0, above=80, pitch=0.8, fade_in=0.008, fade_out=0.12)]}
add('laugh-xiao-pang', -9, [[dict(of=of, start=start, lasts=lasts, level=0, above=80, fade_in=0.02, fade_out=0.1, pitch=0.96)] for of, start, lasts in [('154504', 0.06, 1.2), ('154580', 0.13, 1.18), ('154507', 0.07, 2.0)]])
add('laugh-no6tna', -9, [[dict(of=of, start=start, lasts=lasts, level=0, above=140, fade_in=0.02, fade_out=0.12)] for of, start, lasts in [('382906', 0.02, 2.36), ('119459', 0.08, 2.1), ('119459', 2.86, 2.1)]])
add('breath-xiao-pang', -19, [[dict(of=of, start=start, lasts=lasts, level=0, above=250, below=6000, pitch=0.92, fade_in=0.04)] for of, start, lasts in [('317478', 0.05, 0.4), ('317478', 2.50, 0.42), ('317439', 1.37, 0.32)]])
add('breath-no6tna', -20, [[dict(of='317477', start=start, lasts=lasts, level=0, above=350, below=7000, fade_in=0.04)] for start, lasts in [(4.17, 0.42), (3.00, 0.5), (5.28, 0.45)]])
# A small breath that a hand on his chest gets out of him, and all the air he has as he lands on his back, with only a little voice in it.
add('huff-xiao-pang', -19, [[dict(of=of, start=start, lasts=lasts, level=0, above=150, below=4200, pitch=0.9, fade_in=0.015, fade_out=lasts * 0.6)] for of, start, lasts in [('340985', 0.09, 0.2), ('363629', 1.34, 0.2), ('409853', 0.03, 0.2)]])
add('huff-no6tna', -20, [[dict(of=of, start=start, lasts=lasts, level=0, above=280, below=6500, pitch=1.12, fade_in=0.015, fade_out=lasts * 0.6)] for of, start, lasts in [('340984', 0.31, 0.22), ('409793', 0.1, 0.22), ('318083', 2.1, 0.22)]])
add('winded-xiao-pang', -8, [[dict(of='218895', start=start, lasts=0.2, level=-3, above=80, below=1900, pitch=0.84, fade_in=0.006, fade_out=0.14), dict(of=of, start=at, lasts=0.42, level=0, above=170, below=3800, pitch=0.92, late=0.02, fade_in=0.01, fade_out=0.36)] for start, of, at in [(4.2, '340985', 0.1), (1.22, '318090', 0.82), (8.35, '363629', 0.06)]])
add('winded-no6tna', -8.5, [[dict(of='427972', start=start, lasts=0.17, level=-3, above=100, below=2400, pitch=0.94, fade_in=0.006, fade_out=0.12), dict(of=of, start=at, lasts=0.38, level=0, above=260, below=5500, pitch=1.08, late=0.02, fade_in=0.01, fade_out=0.32)] for start, of, at in [(3.26, '340984', 0.33), (0.59, '318083', 2.08), (9.24, '318081', 1.69)]])

# A smoke.
add('click-xiao-pang', -21, [[dict(of='317851', start=start, lasts=0.1, level=0, above=500, fade_in=0.001), dict(of='317851', start=start + 0.17, lasts=0.08, level=-5, above=500, fade_in=0.001, late=0.07)] for start in [0.055, 1.055, 4.505]])
add('draw-xiao-pang', -24, [[dict(of=of, start=start, lasts=lasts, level=0, above=500, below=7000, fade_in=0.05, fade_out=0.12)] for of, start, lasts in [('333564', 0.1, 0.5), ('273979', 0.3, 0.5), ('394732', 0.1, 0.5)]])
add('draw-no6tna', -17, [[dict(of='265361', start=start, lasts=0.62, level=0, above=700, fade_in=0.05, fade_out=0.2), dict(of='326107', start=2.35 + i, lasts=0.6, level=-9, above=900, fade_in=0.05, fade_out=0.2)] for i, start in enumerate([1.3, 1.8, 2.35])])
add('smoke-xiao-pang', -19, [[dict(of=of, start=start, lasts=lasts, level=0, above=220, below=5500, fade_in=0.05, fade_out=0.45, pitch=1.25)] for of, start, lasts in [('318090', 0.81, 1.15), ('398944', 0.12, 1.2), ('318088', 0.12, 1.0)]])
add('smoke-no6tna', -19, [[dict(of=of, start=start, lasts=lasts, level=0, above=300, below=7500, fade_in=0.04, fade_out=0.35)] for of, start, lasts in [('340984', 0.30, 0.6), ('318081', 1.67, 0.8), ('318083', 2.06, 0.88)]])

# What tells everybody how the match stands: the bell of the tower strikes the rounds, and one deep blow on a big drum starts the fight and ends it.
add('call-round', -9, [[dict(of='57070', start=1.06, lasts=2.4, level=0, above=170, below=6000, pitch=0.9, fade_in=0.002, fade_out=1.9)]])
add('call-fight', -4, [[dict(of='373919', start=0, lasts=1.0, level=-2, above=70, below=700, pitch=0.7, fade_out=0.9), dict(of='73010', start=0.02, lasts=0.3, level=-4, above=60, below=1200, pitch=0.9), dict(of='207824', start=0.12, lasts=0.4, level=-9, above=45, below=140)]], drive=1.3)
add('call-knock-out', -3, [[dict(of='373919', start=0, lasts=1.7, level=-2, above=80, below=560, pitch=0.55, fade_out=1.6), dict(of='73010', start=0.02, lasts=0.4, level=-4, above=65, below=1000, pitch=0.72), dict(of='207824', start=0.12, lasts=0.5, level=-7, above=50, below=130, pitch=0.85)]], drive=1.4)

# The square. The two beds go round for ever.
TAKES['air'] = {'peak': -14, 'loops': 2.5, 'layers': [dict(of='405140', start=0, lasts=19.4, above=180, below=9000, fade_in=0, fade_out=0.001)]}
TAKES['town'] = {'peak': -14, 'loops': 3, 'layers': [dict(of='263523', start=0, lasts=24.3, level=0, above=70, below=1500, fade_in=0, fade_out=0.001), dict(of='387964', start=0, lasts=24.3, level=-5, above=1800, fade_in=0, fade_out=0.001)]}
add('bird', -20, [[dict(of=of, start=start, lasts=lasts, level=0, above=1100, fade_in=0.03, fade_out=0.3)] for of, start, lasts in [('189540', 0.03, 1.9), ('189551', 0.03, 2.2), ('189541', 0.0, 2.8), ('189536', 0.0, 1.6), ('410959', 0.25, 1.8), ('410959', 4.7, 2.4)]])
add('bell', -13, [[dict(of=of, start=start, lasts=lasts, level=0, above=150, below=3400, fade_in=0.004, fade_out=lasts * 0.8, pitch=pitch)] for of, start, lasts, pitch in [('57070', 1.05, 3.4, 0.8), ('57070', 1.05, 3.4, 0.79), ('57070', 1.05, 3.4, 0.805)]])

# One of them is off to the pillar. It is behind them, so none of this is loud: a stream on stone, a last few drops of it, what a relief that was, and his flies.
def stream(start, lasts, level=0, late=0, **fades):
    return [dict(of='395245', start=start, lasts=lasts, level=level, above=700, below=9000, late=late, **fades), dict(of='238300', start=start + 3.5, lasts=lasts, level=level - 3, above=900, below=8000, late=late, **fades), dict(of='398960', start=start + 6, lasts=lasts, level=level - 9, above=1200, below=7000, late=late, **fades)]


TAKES['stream'] = {'peak': -10, 'loops': 0.5, 'drive': 2, 'layers': stream(1.0, 2.8, fade_in=0.001, fade_out=0.001)}
TAKES['last-drops'] = {'peak': -13, 'layers': [each for start, lasts, level, late in [(1.2, 0.13, 0, 0.09), (2.1, 0.1, -4, 0.27), (2.9, 0.06, -8, 0.42)] for each in stream(start, lasts, level, late, fade_in=0.015, fade_out=0.05)]}
TAKES['sigh-xiao-pang'] = {'peak': -11, 'layers': [dict(of='114725', start=0.86, lasts=2.2, level=0, above=95, below=5500, pitch=0.93, fade_in=0.03, fade_out=0.9)]}
TAKES['sigh-no6tna'] = {'peak': -11, 'layers': [dict(of='334061', start=0.08, lasts=1.75, level=0, above=130, below=7000, pitch=1.05, fade_in=0.03, fade_out=0.6)]}
TAKES['zip'] = {'peak': -12, 'layers': [dict(of='427903', start=1.68, lasts=0.27, level=0, above=600, below=9000, fade_in=0.01, fade_out=0.04)]}
# The lettering of the secret, as dead serious as a film's: a letter is stamped down, low and dry, and a dot is the smallest tick.
add('stamp', -5, [[weight(i, 0.16, 0, above=85, below=700, pitch=0.8), dict(of='389665', start=0.0, lasts=0.12, level=-2, above=90, below=1400, pitch=0.8), thump(i, 0.12, -3, above=110, below=1600, pitch=0.85), dict(of='207824', start=0.12, lasts=0.2, level=-9, above=55, below=120), fist(i, 0.04, -7, above=500, below=2600, pitch=0.8)] for i in range(3)], drive=1.3)
add('tick', -24, [[dict(of='317851', start=start, lasts=0.03, level=0, above=900, below=5000, fade_in=0.001)] for start in [0.055, 1.055, 4.505]])
