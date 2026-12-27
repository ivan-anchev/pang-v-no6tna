"""Cuts every sound of the game from the recordings it is made of, and writes down whose they are.

    python3 tooling/sounds/cut.py            # needs numpy, scipy and soundfile
    python3 tooling/sounds/cut.py hit- step  # only the sounds whose names start so

The recordings are fetched once into tooling/sounds/recordings, which isn't kept in the repository. What comes out is
src/sound/takes/*.flac, a few takes of each sound, and sources.json beside them. `takes.py` says what goes into each.
"""
import json
import re
import subprocess
import sys
from itertools import groupby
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
# The takes of one sound are chosen by chance, so none may stick out: how much of the way each is brought to how loud they are
# on the whole. The rest is left, as nobody hits or cries out twice alike. No peak goes over so many decibels below full.
EVENED = 0.8
CEILING = -1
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


def loudest(sound):
    """How loud its loudest twentieth of a second is, in decibels: that is how loud a short sound seems, and its peak isn't."""
    n = min(len(sound), RATE // 20)
    power = np.convolve(sound ** 2, np.ones(n) / n, 'valid')
    return 10 * np.log10(power.max())


def evened(takes):
    """All the takes of one sound, about as loud as each other."""
    loud = [loudest(sound) for sound in takes]
    wanted = [EVENED * (np.mean(loud) - each) for each in loud]
    room = [CEILING - 20 * np.log10(np.abs(sound).max()) for sound in takes]
    return [sound * 10 ** (min(more, max(0, left)) / 20) for sound, more, left in zip(takes, wanted, room)]


def cut(take):
    layers = [layer(**each) for each in take['layers']]
    sound = np.zeros(max(map(len, layers)))
    for each in layers:
        sound[:len(each)] += each
    if 'loops' in take:
        sound = looped(sound, take['loops'])
    else:
        sound = at_once(sound)
    sound = np.tanh(sound * take.get('drive', 1))
    return sound * 10 ** (take['peak'] / 20) / np.abs(sound).max()


def main(wanted):
    OUT.mkdir(parents=True, exist_ok=True)
    listed = OUT / 'sources.json'
    sources = json.loads(listed.read_text()) if listed.exists() else {}
    for sound, names in groupby(TAKES, lambda name: re.sub(r'-\d+$', '', name)):
        if wanted and not sound.startswith(tuple(wanted)):
            continue
        names = list(names)
        for name, take in zip(names, evened([cut(TAKES[name]) for name in names])):
            sf.write(OUT / f'{name}.flac', take, RATE, subtype='PCM_16')
            made_of = sorted({each['of'] for each in TAKES[name]['layers']})
            sources[name] = [{**credit_of(each), 'licence': 'CC0 1.0', 'terms': CC0} for each in made_of]
    for gone in set(sources) - set(TAKES):
        del sources[gone]
    for file in OUT.glob('*.flac'):
        if file.stem not in TAKES:
            file.unlink()
    listed.write_text(json.dumps(dict(sorted(sources.items())), indent=1, ensure_ascii=False) + '\n')
    print(f'{len(sources)} takes, {sum(file.stat().st_size for file in OUT.glob("*.flac")) / 1e6:.1f} MB')


if __name__ == '__main__':
    main(sys.argv[1:])
