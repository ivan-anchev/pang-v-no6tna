"""Whose recordings the sounds are cut from, and where they are. All are CC0."""
import hashlib
import json
from pathlib import Path
from urllib.parse import quote

RECORDINGS = json.loads((Path(__file__).parent / 'recordings.json').read_text())
FREESOUND = 'https://huggingface.co/datasets/Fhrozen/FSD50k/resolve/main/clips'
COMMONS = 'https://upload.wikimedia.org/wikipedia/commons'


def address_of(name):
    """Recordings from Freesound come from FSD50K, a published selection of them that needs no account. Its split says in which half of it one is."""
    recording = RECORDINGS[name]
    if 'split' in recording:
        return f"{FREESOUND}/{recording['split']}/{name}.wav"
    # Wikimedia Commons files things by the first digits of what their name hashes to. It refuses whoever asks for many in a row.
    file = f"{recording['title']}.wav"
    digits = hashlib.md5(file.encode()).hexdigest()
    return f'{COMMONS}/{digits[0]}/{digits[:2]}/{quote(file)}'


def credit_of(name):
    """What to write down of whoever made it."""
    return {key: RECORDINGS[name][key] for key in ('title', 'author', 'source')}
