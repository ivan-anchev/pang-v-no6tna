"""Cuts every sound of the game from the recordings it is made of, and writes down whose they are.

    python3 tooling/sounds/cut.py            # needs numpy, scipy and soundfile
    python3 tooling/sounds/cut.py hit- step  # only the takes whose names start so

The recordings are fetched once into tooling/sounds/recordings, which isn't kept in the repository. What comes out is
src/sound/takes/*.flac, a few takes of each sound, and sources.json beside them. `takes.py` says what goes into each.
"""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import butter, resample_poly, sosfiltfilt

from takes import TAKES
from recordings import address_of, credit_of

HERE = Path(__file__).parent
KEPT = HERE / 'recordings'
OUT = HERE.parent.parent / 'src/sound/takes'
RATE = 44100
CC0 = 'https://creativecommons.org/publicdomain/zero/1.0/'


def recording(name):
    """One recording as it was made: one channel, at the rate everything here has."""
    file = KEPT / f'{name}.wav'
    if not file.exists():
        KEPT.mkdir(exist_ok=True)
        subprocess.run(['curl', '-sfL', '-A', 'asset-fetch/1.0', '-o', file, address_of(name)], check=True)
    sound, rate = sf.read(file)
    sound = sound.mean(axis=1) if sound.ndim > 1 else sound
    return sound if rate == RATE else resample_poly(sound, RATE, rate)


def filtered(sound, kind, corner):
    return sosfiltfilt(butter(2, corner, kind, fs=RATE, output='sos'), sound)


def at_pitch(sound, pitch):
    """Played faster and higher, or slower and lower, as a tape would."""
    at = np.arange(0, len(sound) - 1, pitch)
    return np.interp(at, np.arange(len(sound)), sound)


def faded(sound, fade_in, fade_out):
    sound = sound.copy()
    n, m = max(1, int(fade_in * RATE)), max(1, min(len(sound), int(fade_out * RATE)))
    sound[:n] *= np.linspace(0, 1, n)
    sound[-m:] *= np.cos(np.linspace(0, np.pi / 2, m)) ** 2
    return sound


def layer(of, start, lasts, level=0, above=None, below=None, pitch=1, late=0, fade_in=0.002, fade_out=None):
    """A piece of a recording, `level` decibels loud at its peak, set `late` seconds into the take."""
    whole = recording(of)
    # Filters ring at a hard edge, so they see a little more on both sides than is kept.
    margin = int(0.05 * RATE)
    first = int(start * RATE)
    padded = np.pad(whole, margin)[first:first + int(lasts * RATE) + 2 * margin]
    if above:
        padded = filtered(padded, 'highpass', above)
    if below:
        padded = filtered(padded, 'lowpass', below)
    piece = at_pitch(padded[margin:-margin], pitch)
    piece = faded(piece, fade_in, (lasts / pitch) * 0.6 if fade_out is None else fade_out)
    piece *= 10 ** (level / 20) / np.abs(piece).max()
    return np.concatenate([np.zeros(int(late * RATE)), piece])


def looped(sound, overlap):
    """Has the end run into the start, so that it can go round for ever."""
    n = int(overlap * RATE)
    up = np.sin(np.linspace(0, np.pi / 2, n))
    body = sound[n:].copy()
    body[-n:] = body[-n:] * up[::-1] + sound[:n] * up
    return body


def at_once(sound, lead=0.008):
    """Without what is too quiet to be heard before it: a sound is late by as much as it takes to begin."""
    begins = np.argmax(np.abs(sound) > 0.1 * np.abs(sound).max())
    return faded(sound[max(0, begins - int(lead * RATE)):], 0.004, 0.001)


def cut(name, take):
    layers = [layer(**each) for each in take['layers']]
    sound = np.zeros(max(map(len, layers)))
    for each in layers:
        sound[:len(each)] += each
    if 'loops' in take:
        sound = looped(sound, take['loops'])
    else:
        sound = at_once(sound)
    sound = np.tanh(sound * take.get('drive', 1))
    sound *= 10 ** (take['peak'] / 20) / np.abs(sound).max()
    sf.write(OUT / f'{name}.flac', sound, RATE, subtype='PCM_16')
    return sorted({each['of'] for each in take['layers']})


def main(wanted):
    OUT.mkdir(parents=True, exist_ok=True)
    listed = OUT / 'sources.json'
    sources = json.loads(listed.read_text()) if listed.exists() else {}
    for name, take in TAKES.items():
        if wanted and not name.startswith(tuple(wanted)):
            continue
        sources[name] = [{**credit_of(each), 'licence': 'CC0 1.0', 'terms': CC0} for each in cut(name, take)]
    for gone in set(sources) - set(TAKES):
        del sources[gone]
    for file in OUT.glob('*.flac'):
        if file.stem not in TAKES:
            file.unlink()
    listed.write_text(json.dumps(dict(sorted(sources.items())), indent=1, ensure_ascii=False) + '\n')
    print(f'{len(sources)} takes, {sum(file.stat().st_size for file in OUT.glob("*.flac")) / 1e6:.1f} MB')


if __name__ == '__main__':
    main(sys.argv[1:])
