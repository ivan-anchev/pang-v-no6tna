"""Cuts the loops of the music out of the recordings they are made of, and writes down whose they are.

    python3 tooling/music/cut.py            # needs numpy, scipy, soundfile and ffmpeg
    python3 tooling/music/cut.py other-pieces.py some/folder

Each layer of a loop is one file in src/sound/music. It has a little of its own end before it and of its own start after it, so
that it can go round exactly, whatever a browser does at the ends of a file: `loops.json` says from where to where. `separate.py` comes first.
"""
import importlib.util
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import butter, resample_poly, sosfilt, sosfiltfilt

HERE = Path(__file__).parent
KEPT = HERE / 'recordings'
OUT = HERE.parent.parent / 'src/sound/music'
RATE = 48000
# How much of the other end each end of a file has, how long both ends are run into each other for, and how far off the end may be from where it was said to be.
SPARE, BLEND, LOOKS = 0.1, 0.035, 0.04


def part(of, name):
    sound, rate = sf.read(KEPT / of / f'{name}.wav')
    return resample_poly(sound, 160, 147) if rate == 44100 else sound


def onsets(sound):
    """How suddenly it gets louder, every millisecond."""
    step = RATE // 1000
    high = sosfiltfilt(butter(2, [200, 9000], 'band', fs=RATE, output='sos'), sound.mean(axis=1))
    level = np.sqrt(np.convolve(high ** 2, np.ones(step * 4) / (step * 4), 'same')[::step])
    return np.maximum(0, np.diff(np.log(level + 1e-3), prepend=0))


def exact(sound, start, lasts):
    """Moves the start to just before a beat, and the end to where the same beat comes round again, to the millisecond."""
    beats = onsets(sound)
    near = int(start * 1000)
    begins = near - 120 + int(np.argmax(beats[near - 120:near + 120])) - 8
    first = beats[begins - 2000:begins + 2500]
    shifts = range(-int(LOOKS * 1000), int(LOOKS * 1000) + 1)
    comes = int(lasts * 1000)
    alike = [float(np.dot(first, beats[begins + comes + by - 2000:][:len(first)])) for by in shifts]
    return begins / 1000, (comes + shifts[int(np.argmax(alike))]) / 1000


def loudness(sound):
    """In LUFS, as loudspeakers are heard."""
    weighted = sosfilt(butter(2, 60, 'high', fs=RATE, output='sos'), sound, axis=0)
    weighted = weighted + 0.58 * sosfilt(butter(1, 1700, 'high', fs=RATE, output='sos'), weighted, axis=0)
    blocks = np.array([(weighted[i:i + int(0.4 * RATE)] ** 2).mean(axis=0).sum() for i in range(0, len(weighted), int(0.1 * RATE))])
    loud = blocks[blocks > 1e-7]
    return -0.691 + 10 * np.log10(loud[loud > loud.mean() * 0.1].mean())


def looped(sound, start, lasts):
    """One time round, whose last moments turn into those before its start, with some of either end beyond."""
    first, long, blend, spare = (int(round(seconds * RATE)) for seconds in (start, lasts, BLEND, SPARE))
    once = sound[first:first + long].copy()
    up = np.sin(np.linspace(0, np.pi / 2, blend))[:, None]
    once[-blend:] = once[-blend:] * up[::-1] + sound[first - blend:first] * up
    return np.concatenate([once[-spare:], once, once[:spare]])


def cut(name, loop, recordings, out):
    parts = {each: part(loop['of'], each) for each in ('drums', 'bass', 'other', 'vocals')}
    start, lasts = exact(sum(parts.values()), loop['start'], loop['lasts'])
    layers = {layer: looped(sum(parts[each] for each in of), start, lasts) for layer, of in loop['layers'].items()}
    gain = 10 ** ((loop['level'] - loudness(sum(layers.values()))) / 20)
    for layer, sound in layers.items():
        wav = out / f'{name}-{layer}.wav'
        sf.write(wav, sound * gain, RATE, subtype='FLOAT')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-c:a', 'libopus', '-b:a', '112k', '-map_metadata', '-1', out / f'{name}-{layer}.ogg'], check=True)
        wav.unlink()
    peak = np.abs(sum(layers.values()) * gain).max()
    print(f'{name}: from {start:.3f} for {lasts:.3f} s, peak {20 * np.log10(peak):.1f} dB')
    return {'from': SPARE, 'to': round(SPARE + lasts, 4), 'layers': list(layers), **recordings[loop['of']], 'changes': 'Cut to a loop, and taken apart into its beat and its tune.' if len(layers) > 1 else 'Cut to a loop.'}


def main(pieces=HERE / 'pieces.py', out=OUT):
    spec = importlib.util.spec_from_file_location('pieces', pieces)
    told = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(told)
    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    for old in out.glob('*.ogg'):
        old.unlink()
    loops = {name: cut(name, loop, told.RECORDINGS, out) for name, loop in told.LOOPS.items()}
    (out / 'loops.json').write_text(json.dumps(loops, indent=1, ensure_ascii=False) + '\n')
    print(f'{sum(file.stat().st_size for file in out.glob("*.ogg")) / 1e6:.1f} MB')


if __name__ == '__main__':
    main(*sys.argv[1:])
