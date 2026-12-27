"""
Makes the pictures that `pack.py` left in `<folder>/pictures`, as they came from Blender, small enough to download: `python3 tooling/kostnitsa/pictures.py <folder>/pictures <src/stage/kostnitsa/taken> [names]`.
It needs Pillow 11.3 or later, which Blender's own Python doesn't have.
"""
import concurrent.futures
import pathlib
import sys

from PIL import Image

# How good each is, from 0 to 100. Of most nobody could tell that it is compressed.
QUALITY = 80
# The slant of stone is so fine a noise that this is as near to it as twice the size would be.
QUALITIES = {"floor-near-facing": 70, "grain-normal": 70}
# At the same size WebP keeps more of the fine grain that these have.
AS_WEBP = {"floor-near-colour": 86, "floor-all-colour": 86, "floor-all-facing": 88, "grain-colour": 88, "monument-colour": 88, "steps-colour": 88}
# From 0, which takes for ever, to 10.
SPEED = 3
Image.MAX_IMAGE_PIXELS = None


def make(picture: pathlib.Path, into: pathlib.Path) -> None:
    name = picture.stem
    webp, avif = into / f"{name}.webp", into / f"{name}.avif"
    if name in AS_WEBP:
        Image.open(picture).save(webp, quality=AS_WEBP[name], method=6)
        avif.unlink(missing_ok=True)
    else:
        Image.open(picture).save(avif, quality=QUALITIES.get(name, QUALITY), speed=SPEED, max_threads=2)
        webp.unlink(missing_ok=True)
    print(f"made {name}")


pictures, taken = (pathlib.Path(each) for each in sys.argv[1:3])
wanted = [pictures / f"{name}.png" for name in sys.argv[3:]] or sorted(pictures.glob("*.png"))
with concurrent.futures.ThreadPoolExecutor(3) as at_once:
    list(at_once.map(lambda picture: make(picture, taken), wanted))
