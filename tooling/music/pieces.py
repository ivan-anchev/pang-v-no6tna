"""The music of the game: whose it is, and which stretches of it go round. Times are in seconds."""

# What `separate.py` makes out of a recording: `beat` is its drums and its bass, and `tune` everything over them.
LAYERS = {'beat': ('drums', 'bass'), 'tune': ('other', 'vocals')}
WHOLE = {'whole': ('drums', 'bass', 'other', 'vocals')}

TURKU = {'author': 'Turku, Nomads of the Silk Road', 'album': 'Alleys of Istanbul', 'licence': 'CC BY 4.0', 'terms': 'https://creativecommons.org/licenses/by/4.0/'}
AT = 'https://freemusicarchive.org/music/Turku_Nomads_of_the_Silk_Road/Alleys_of_Istanbul'

RECORDINGS = {
    'rampi-rampi': {**TURKU, 'title': 'Rampi Rampi', 'source': f'{AT}/05_-Rampi_Rampi'},
    'uskudara-gideriken': {**TURKU, 'title': 'Uskudara Gideriken', 'source': f'{AT}/01_-Uskudara_Gideriken/'},
}

# Each starts on a beat and lasts whole bars, to where the recording comes back to the same thing. `level` is in LUFS.
LOOPS = {
    'title': dict(of='uskudara-gideriken', start=91.83, lasts=56.703, layers=WHOLE, level=-19),
    'fight': dict(of='rampi-rampi', start=111.36, lasts=56.959, layers=LAYERS, level=-18),
    'match-point': dict(of='rampi-rampi', start=177.96, lasts=43.375, layers=LAYERS, level=-17),
}
