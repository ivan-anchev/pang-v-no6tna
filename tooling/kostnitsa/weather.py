"""What sixty years outdoors do to the colours of granite, put over the pictures Blender made of it."""
import numpy

# How much of the difference between one crystal and the next is left, and how wide round each pixel counts as the same stone, in metres.
CRYSTALS_LEFT, ROUND = 0.45, 0.012
# Dust and iron make all of it browner.
BROWNER = numpy.array([1.035, 0.99, 0.905])
# Where water stood and people trod: what is left of the colour there, and how wide such spots are, in metres.
STAINED = numpy.array([0.74, 0.68, 0.59])
SPOTS = (1.7, 0.45, 0.12)
# The lime that has come out of the mortar.
LIME = numpy.array([0.50, 0.465, 0.40])


def weathered(colour: numpy.ndarray, texel: float) -> numpy.ndarray:
    """Stone whose picture has pixels `texel` metres wide, in light from 0 to 1."""
    calm = smoothed(colour, ROUND / texel)
    return numpy.clip((calm + (colour - calm) * CRYSTALS_LEFT) * BROWNER, 0, 1)


def trodden(colour: numpy.ndarray, texel: float, lime: numpy.ndarray) -> numpy.ndarray:
    """The same for a floor seen from above: stained too, and pale where there is lime in its joints."""
    spots = [clouds(colour.shape[:2], wide / texel, i) for i, wide in enumerate(SPOTS)]
    stains = numpy.clip((spots[0] * 0.55 + spots[1] * 0.3 + spots[2] * 0.15 - 0.52) / 0.16, 0, 1)[:, :, None]
    stone = weathered(colour, texel) * (1 - stains * (1 - STAINED))
    # Here and there it has washed out again.
    kept = (0.15 + 0.75 * clouds(colour.shape[:2], 0.3 / texel, 9))[:, :, None]
    return stone + (LIME * (0.8 + 0.4 * spots[2][:, :, None]) - stone) * lime[:, :, None] * kept


def joints(colour: numpy.ndarray, rows: numpy.ndarray, wide: float) -> numpy.ndarray:
    """1 where there is mortar, which is `wide` pixels across. The slabs lie in `rows`, whose edges are that many pixels down, and mortar shows between two of them as a line without crystals."""
    light = colour.sum(2)
    mortar = numpy.zeros(light.shape)
    half = max(1, round(wide / 2))
    for top, bottom in zip(rows[:-1], rows[1:]):
        inside = light[max(0, round(top + wide)):max(0, round(bottom - wide))]
        if len(inside) < 20:
            continue
        rough = inside.std(0) / numpy.maximum(inside.mean(0), 1e-3)
        band = slice(max(0, round(top)), max(0, round(bottom)))
        mortar[band] = numpy.maximum(mortar[band], (rough < 0.6 * numpy.median(rough)) * 1.0)
    for each in rows:
        mortar[max(0, round(each) - half):max(0, round(each) + half)] = 1
    return smoothed(mortar, 1)


def clouds(shape: tuple[int, int], wide: float, which: int) -> numpy.ndarray:
    """Smooth noise from 0 to 1 whose spots are so many pixels wide."""
    high, across = (int(side / wide) + 3 for side in shape)
    corners = numpy.random.default_rng(which).random((high, across))
    down, right = numpy.arange(shape[0]) / wide, numpy.arange(shape[1]) / wide
    eased = lambda share: share * share * (3 - 2 * share)
    (top, below), (left, beside) = ((at.astype(int), eased(at % 1)) for at in (down, right))
    rows = corners[top] * (1 - below)[:, None] + corners[top + 1] * below[:, None]
    return rows[:, left] * (1 - beside) + rows[:, left + 1] * beside


def smoothed(field: numpy.ndarray, wide: float) -> numpy.ndarray:
    """Every pixel as the average of those round it, `wide` to either side, twice over."""
    reach = max(1, round(wide))
    for _ in range(2):
        for axis in (0, 1):
            padded = numpy.concatenate([numpy.take(field, [0], axis).repeat(reach + 1, axis), field, numpy.take(field, [-1], axis).repeat(reach, axis)], axis)
            total = padded.cumsum(axis, dtype="d")
            field = (numpy.take(total, range(2 * reach + 1, total.shape[axis]), axis) - numpy.take(total, range(total.shape[axis] - 2 * reach - 1), axis)) / (2 * reach + 1)
    return field
