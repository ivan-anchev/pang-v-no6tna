"""Whose recordings the sounds are cut from, and where they are. All are CC0."""
import json
from pathlib import Path

RECORDINGS = json.loads((Path(__file__).parent / 'recordings.json').read_text())
FREESOUND = 'https://huggingface.co/datasets/Fhrozen/FSD50k/resolve/main/clips'


def address_of(name):
    """They come from FSD50K, a published selection of Freesound that needs no account. Its split says in which half of it one is."""
    return f"{FREESOUND}/{RECORDINGS[name]['split']}/{name}.wav"


def credit_of(name):
    """What to write down of whoever made it, and what else is known of where it is."""
    return {key: value for key, value in RECORDINGS[name].items() if key != 'split'}
