#!/usr/bin/env python3
"""Render SnagShot's toolbar icons to PNG.

No dependencies: shapes are inside/outside tests, supersampled for
antialiasing, and the PNG is encoded by hand with zlib.

    python3 tools/make-icons.py <outdir> [mark ...]

A yellow mark needs no container: it carries enough luminance to read on both
light and dark browser chrome, which frees the whole canvas for the glyph.
Marks that do want a ground declare one.
"""
import math
import struct
import sys
import zlib

ACCENT = (0xE2, 0x59, 0x0B)
INK = (0x1A, 0x1B, 0x1D)
BLACK = (0x12, 0x13, 0x15)
WHITE = (0xF7, 0xF7, 0xF8)
SIZES = (16, 32, 48, 128)
SAMPLES = 8  # per axis


# ---- shape helpers, in normalized 0..1 space -----------------------------

def round_box(x, y, cx, cy, hw, hh, r):
    qx = abs(x - cx) - (hw - r)
    qy = abs(y - cy) - (hh - r)
    return math.hypot(max(qx, 0.0), max(qy, 0.0)) + min(max(qx, qy), 0.0) - r


def segment(x, y, ax, ay, bx, by):
    pax, pay = x - ax, y - ay
    bax, bay = bx - ax, by - ay
    denom = bax * bax + bay * bay
    h = 0.0 if denom == 0 else max(0.0, min(1.0, (pax * bax + pay * bay) / denom))
    return math.hypot(pax - bax * h, pay - bay * h)


# ---- the marks -----------------------------------------------------------

def mark_bleed(x, y):
    """A: the arrow with no container, filling the canvas."""
    return (segment(x, y, 0.5, 0.10, 0.5, 0.60) < 0.105
            or segment(x, y, 0.19, 0.44, 0.5, 0.75) < 0.105
            or segment(x, y, 0.81, 0.44, 0.5, 0.75) < 0.105)


def mark_snag(x, y):
    """B: a heavy frame with a bite torn out of one corner."""
    ring = abs(round_box(x, y, 0.5, 0.5, 0.40, 0.40, 0.13)) < 0.125
    bite = math.hypot(x - 0.95, y - 0.95) < 0.32
    return ring and not bite


def mark_chevrons(x, y):
    """C: two stacked chevrons - pull it down."""
    def chev(cy):
        return (segment(x, y, 0.20, cy - 0.13, 0.5, cy + 0.13) < 0.098
                or segment(x, y, 0.80, cy - 0.13, 0.5, cy + 0.13) < 0.098)
    return chev(0.31) or chev(0.66)


def square_ground(x, y):
    return round_box(x, y, 0.5, 0.5, 0.47, 0.47, 0.21) < 0


def block_ground(x, y):
    # Full bleed, as the disc is. A rounded square keeps its corners, so it
    # carries a noticeably larger mark than a circle in the same box.
    return round_box(x, y, 0.5, 0.5, 0.5, 0.5, 0.23) < 0


# The pair spans a little over half the field. The stroke stays thick enough
# to survive 16px - 2.6 real pixels there - which is the floor that stops the
# glyph being shrunk further.
def block_chevron(cy):
    return chevron_at(cy, reach=0.225, drop=0.102, weight=0.080)


def circle_ground(x, y):
    # Full bleed. A disc already reads smaller than the rounded square it
    # replaces - it gives up the corners, about a fifth of the area - so it
    # takes every pixel of the rest.
    return math.hypot(x - 0.5, y - 0.5) < 0.5


# The corners a circle loses are where a wide chevron's arm-tips want to sit,
# so these are sized against the curve rather than against a bounding box.
# The furthest point - an upper arm-tip - reaches 0.435 of the 0.5 radius,
# leaving the stroke clear of the edge without looking inset.
def disc_chevron(cy):
    return chevron_at(cy, reach=0.275, drop=0.12, weight=0.092)


def chevron_at(cy, reach=0.30, drop=0.13, weight=0.098):
    """One chevron, as its own layer."""
    def fn(x, y):
        return (segment(x, y, 0.5 - reach, cy - drop, 0.5, cy + drop) < weight
                or segment(x, y, 0.5 + reach, cy - drop, 0.5, cy + drop) < weight)
    return fn


# Inset slightly and a touch lighter, so the pair sits clear of the field's
# rounded corners without crowding them.
def inset_chevron(cy):
    return chevron_at(cy, reach=0.26, drop=0.115, weight=0.088)


# A mark is an optional ground plus one or more coloured layers drawn over it.
# A yellow FIELD with the glyph knocked out in black reads on light and dark
# chrome alike: the field supplies visibility, the black supplies contrast.
MARKS = {
    "field-chev": dict(ground=square_ground, bg=ACCENT,
                       layers=[(mark_chevrons, INK)]),
    "field-arrow": dict(ground=square_ground, bg=ACCENT,
                        layers=[(mark_bleed, INK)]),
    # No container: two-tone chevrons instead.
    "duo-chev": dict(ground=None, bg=None,
                     layers=[(chevron_at(0.31), INK),
                             (chevron_at(0.66), ACCENT)]),
    # Black field carrying a white and a yellow chevron. The field gives the
    # black something to sit on, so both chevrons read on any chrome.
    "night-wy": dict(ground=square_ground, bg=BLACK,
                     layers=[(inset_chevron(0.34), WHITE),
                             (inset_chevron(0.645), ACCENT)]),
    "night-yw": dict(ground=square_ground, bg=BLACK,
                     layers=[(inset_chevron(0.34), ACCENT),
                             (inset_chevron(0.645), WHITE)]),
    # The shipped mark.
    "block": dict(ground=block_ground, bg=BLACK,
                  layers=[(block_chevron(0.372), WHITE),
                          (block_chevron(0.628), ACCENT)]),
    "disc": dict(ground=circle_ground, bg=BLACK,
                 layers=[(disc_chevron(0.345), WHITE),
                         (disc_chevron(0.65), ACCENT)]),
}


# ---- raster + encode -----------------------------------------------------

def render(mark, size):
    ground_fn, bg, layers = mark["ground"], mark["bg"], mark["layers"]
    rows = []
    step = 1.0 / (size * SAMPLES)
    half = step / 2
    total = SAMPLES * SAMPLES

    for py in range(size):
        row = bytearray()
        for px in range(size):
            g_hits = 0
            hits = [0] * len(layers)
            for sy in range(SAMPLES):
                y = (py * SAMPLES + sy) * step + half
                for sx in range(SAMPLES):
                    x = (px * SAMPLES + sx) * step + half
                    if ground_fn is not None and not ground_fn(x, y):
                        continue
                    g_hits += 1
                    for i, (fn, _) in enumerate(layers):
                        if fn(x, y):
                            hits[i] += 1
                            break  # first layer wins, drawn front to back

            if ground_fn is None:
                covered = sum(hits)
                if not covered:
                    row += b"\x00\x00\x00\x00"
                    continue
                # Blend the layers by their share of the covered samples.
                rgb = [0.0, 0.0, 0.0]
                for i, (_, colour) in enumerate(layers):
                    share = hits[i] / covered
                    for c in range(3):
                        rgb[c] += colour[c] * share
                row += bytes((*(round(v) for v in rgb), round(covered / total * 255)))
                continue

            if not g_hits:
                row += b"\x00\x00\x00\x00"
                continue
            rgb = [float(c) for c in bg]
            for i, (_, colour) in enumerate(layers):
                k = hits[i] / g_hits
                for c in range(3):
                    rgb[c] = rgb[c] * (1 - k) + colour[c] * k
            row += bytes((*(round(v) for v in rgb), round(g_hits / total * 255)))
        rows.append(bytes(row))
    return rows


def encode(rows, size):
    raw = b"".join(b"\x00" + r for r in rows)

    def chunk(tag, data):
        return (struct.pack(">I", len(data)) + tag + data
                + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF))

    return (b"\x89PNG\r\n\x1a\n"
            + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(raw, 9))
            + chunk(b"IEND", b""))


def magnify(rows, size, factor):
    """Nearest-neighbour blow-up, to inspect what the toolbar really draws."""
    out = []
    for row in rows:
        line = bytearray()
        for x in range(size):
            line += row[x * 4:x * 4 + 4] * factor
        out.extend([bytes(line)] * factor)
    return out


def main():
    outdir = sys.argv[1] if len(sys.argv) > 1 else "icons"
    wanted = sys.argv[2:] or list(MARKS)
    for name in wanted:
        mark = MARKS[name]
        for size in SIZES:
            rows = render(mark, size)
            with open(f"{outdir}/{name}-{size}.png", "wb") as fh:
                fh.write(encode(rows, size))
            if size == 16:
                big = magnify(rows, 16, 11)
                with open(f"{outdir}/zoom-{name}.png", "wb") as fh:
                    fh.write(encode(big, 16 * 11))
        print(f"  {name}")


if __name__ == "__main__":
    main()
