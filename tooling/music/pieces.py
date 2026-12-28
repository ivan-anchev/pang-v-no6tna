"""The music of the game: whose it is, and which stretches of it go round. Times are in seconds."""

# What `separate.py` makes out of a recording: `beat` is its drums and its bass, and `tune` everything over them.
LAYERS = {'beat': ('drums', 'bass'), 'tune': ('other', 'vocals')}
WHOLE = {'whole': ('drums', 'bass', 'other', 'vocals')}

RECORDINGS = {
    'uskudara-gideriken': {
        'title': 'Uskudara Gideriken', 'author': 'Turku, Nomads of the Silk Road', 'album': 'Alleys of Istanbul',
        'licence': 'CC BY 4.0', 'terms': 'https://creativecommons.org/licenses/by/4.0/',
        'source': 'https://freemusicarchive.org/music/Turku_Nomads_of_the_Silk_Road/Alleys_of_Istanbul/01_-Uskudara_Gideriken/',
    },
    'octopussy': {
        'title': 'Octopussy', 'author': 'Juanitos', 'album': 'Exotica',
        'licence': 'CC BY 2.0 FR', 'terms': 'https://creativecommons.org/licenses/by/2.0/fr/',
        'source': 'https://freemusicarchive.org/music/Juanitos/Exotica/juanitos_-_01_-_octopussy/',
    },
}

# Each starts on a beat and lasts whole bars, to where the recording comes back to the same thing. `level` is in LUFS.
LOOPS = {
    'title': dict(of='uskudara-gideriken', start=91.83, lasts=56.703, layers=WHOLE, level=-19),
    'fight': dict(of='octopussy', start=23.31, lasts=39.938, layers=LAYERS, level=-18),
    'match-point': dict(of='octopussy', start=187.62, lasts=44.931, layers=LAYERS, level=-17),
}
