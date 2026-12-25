"""Takes a recording apart into its drums, bass, voices and the rest, so that the game can bring the beat and the tune up by themselves.

    python3 tooling/music/separate.py rampi-rampi     # needs demucs, torch and soundfile

Put the recording at tooling/music/recordings/<name>.wav first, got from the page `pieces.py` names. What comes out is a folder of that name beside it. None of it is kept in the repository.
"""
import sys
from pathlib import Path

import soundfile as sf
import torch
from demucs.apply import apply_model
from demucs.pretrained import get_model

KEPT = Path(__file__).parent / 'recordings'


def separate(name, model, device):
    sound, rate = sf.read(KEPT / f'{name}.wav', dtype='float32')
    mix = torch.tensor(sound.T)
    middle, spread = mix.mean(), mix.std()
    with torch.no_grad():
        parts = apply_model(model, ((mix - middle) / spread)[None].to(device), split=True, overlap=0.25)[0].cpu() * spread + middle
    (KEPT / name).mkdir(exist_ok=True)
    for part, made in zip(model.sources, parts):
        sf.write(KEPT / name / f'{part}.wav', made.numpy().T, rate, subtype='FLOAT')


if __name__ == '__main__':
    model = get_model('htdemucs').eval()
    device = 'mps' if torch.backends.mps.is_available() else 'cpu'
    for name in sys.argv[1:]:
        separate(name, model.to(device), device)
