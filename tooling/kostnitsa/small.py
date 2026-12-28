"""
Packs numbers small without losing any, for `src/stage/kostnitsa/unpack.ts` to read.
Numbers that lie next to each other are much alike, but plain gzip only finds what is the same. So each block goes in as how much more every number is than an earlier one,
the first bytes of all of them, then the second ones and so on. Which bytes make up a number and which earlier one is most like it is tried out for every block.
"""
import gzip
import zlib

import numpy

# Bytes to a block, before its two that say how it was turned over. Corners, half floats and triangles all fit in without a rest.
BLOCK = 49152
# Bytes to a number, and how many numbers back the one is that it is told from. 0 is none.
WAYS = [(1, 0)] + [(wide, back) for wide in (1, 2, 4) for back in range(5) if (wide, back) != (1, 0)]


def small(whole: bytes) -> bytes:
    blocks = (whole[at:at + BLOCK] for at in range(0, len(whole), BLOCK))
    # Without a date in it, so that the same numbers make the same file.
    return gzip.compress(b"".join(map(turned_over, blocks)), 9, mtime=0)


def turned_over(block: bytes) -> bytes:
    """The block in whichever way packs best, after two bytes that say which."""
    return min((bytes(way) + in_differences(block, *way) for way in WAYS), key=lambda each: len(zlib.compress(each, 4)))


def in_differences(block: bytes, wide: int, back: int) -> bytes:
    whole = len(block) // wide * wide
    numbers = numpy.frombuffer(block[:whole], f"<u{wide}")
    if back:
        before = numpy.concatenate([numpy.zeros(back, numbers.dtype), numbers])[:len(numbers)]
        further = (numbers - before).view(f"<i{wide}")
        # Differences either way round 0 as small numbers: 0 -1 1 -2 2 and so on.
        numbers = ((further << 1) ^ (further >> (8 * wide - 1))).astype(f"<i{wide}")
    return numbers.view("u1").reshape(-1, wide).T.tobytes() + block[whole:]
