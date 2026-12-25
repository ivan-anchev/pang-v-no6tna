"""Develops a picture in linear light the way the game's `film.ts` does, to look at: `blender -b -P develop.py -- <in.exr> <out.png>`."""
import sys

import numpy
import OpenImageIO as oiio


def developed(light):
    """Colours for the screen, from 0 to 1."""
    v = light * 0.85
    v = v * 0.94 + 0.06 * (v @ numpy.array([0.2126, 0.7152, 0.0722]))[:, :, None]
    v = numpy.clip(v * (2.51 * v + 0.03) / (v * (2.43 * v + 0.59) + 0.14), 0, 1)
    return numpy.where(v <= 0.0031308, v * 12.92, 1.055 * v ** (1 / 2.4) - 0.055)


def write(v, target):
    picture = oiio.ImageBuf(oiio.ImageSpec(v.shape[1], v.shape[0], 3, oiio.UINT8))
    picture.set_pixels(oiio.ROI(), v.astype("f"))
    picture.write(str(target))


if __name__ == "__main__":
    source, target = sys.argv[sys.argv.index("--") + 1:][:2]
    write(developed(oiio.ImageBuf(source).get_pixels(oiio.FLOAT)[:, :, :3]), target)
