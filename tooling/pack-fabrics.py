"""Packs scanned cloth into the textures the page loads: python3 tooling/pack-fabrics.py <folder>, where the folder holds
<scan>.jpg (colour) and <scan>_nor.jpg (normals) of each scan below. Red and green come out as how the cloth rises along the
picture's right and up, blue as how light it is against what is round it. Needs numpy, opencv-python and Pillow."""
import sys
import cv2
import numpy as np
from PIL import Image

SIZE = 2048
STEEPEST = 1.0
OUT = 'src/character/materials/fabrics'
# Which scans give each fabric its threads, and how much of whose light and dark it takes.
FABRICS = {
    'jersey': ('cotton_jersey', {'cotton_jersey': 1}),
    'twill': ('terlenka', {'terlenka': 1}),
    'cashmere': ('knitted_fleece', {'knitted_fleece': .45, 'caban': 1.1}),
}


def read(path):
    return cv2.resize(cv2.imread(path), (SIZE, SIZE), interpolation=cv2.INTER_AREA).astype(np.float32)


def slopes(folder, scan):
    normal = read(f'{folder}/{scan}_nor.jpg')[..., ::-1] / 127.5 - 1
    slope = -normal[..., :2] / np.maximum(normal[..., 2:], .2)
    return slope - slope.mean((0, 1))


def lightness(folder, scan):
    """Against the light and dark of what lies round it, so that no patch shows again and again where the picture repeats."""
    light = ((read(f'{folder}/{scan}.jpg') / 255) ** 2.2 * np.array([.0722, .7152, .2126], np.float32)).sum(-1)
    wide = np.tile(light, (3, 3))[SIZE // 2:-SIZE // 2, SIZE // 2:-SIZE // 2]
    round_it = cv2.GaussianBlur(cv2.resize(wide, None, fx=.125, fy=.125, interpolation=cv2.INTER_AREA), (0, 0), 18)
    return light / cv2.resize(round_it, None, fx=8, fy=8, interpolation=cv2.INTER_CUBIC)[SIZE // 2:-SIZE // 2, SIZE // 2:-SIZE // 2]


def pack(folder, threads, shades):
    slope = slopes(folder, threads)
    light = np.exp(sum(share * np.log(np.maximum(lightness(folder, scan), .05)) for scan, share in shades.items()))
    print(threads, 'slope', slope.std().round(3), 'light', light.std().round(3))
    return np.dstack([light / light.mean() / 2, slope[..., 1] / STEEPEST / 2 + .5, slope[..., 0] / STEEPEST / 2 + .5])


for name, (threads, shades) in FABRICS.items():
    picture = (np.clip(pack(sys.argv[1], threads, shades), 0, 1) * 255).round().astype(np.uint8)
    # Red, green and blue each say something else, so none may be kept coarser than the others.
    Image.fromarray(picture[..., ::-1]).save(f'{OUT}/{name}.avif', quality=70, speed=3, subsampling='4:4:4')
