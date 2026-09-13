import struct
from PIL import Image, ImageDraw

def make_sparkle(size):
    S = size * 8  # supersample for smooth star, then downscale
    img = Image.new('RGB', (S, S))
    px = img.load()
    # gradient background: top-left dark purple -> bottom-right vivid blue
    tl = (26, 6, 74)      # dark purple
    br = (58, 26, 235)    # vivid blue
    for y in range(S):
        for x in range(S):
            t = (x + y) / (2 * (S - 1))
            r = int(tl[0] + (br[0] - tl[0]) * t)
            g = int(tl[1] + (br[1] - tl[1]) * t)
            b = int(tl[2] + (br[2] - tl[2]) * t)
            px[x, y] = (r, g, b)
    d = ImageDraw.Draw(img)
    cx = cy = S / 2
    R = S * 0.40   # tip radius
    r = S * 0.11   # inner radius (small -> concave, sharp 4-point sparkle)
    pts = []
    import math
    for i in range(8):
        ang = math.pi / 2 * i / 2  # 0,45,90,... deg
        rad = R if i % 2 == 0 else r
        a = -math.pi / 2 + i * (math.pi / 4)
        pts.append((cx + rad * math.cos(a), cy + rad * math.sin(a)))
    d.polygon(pts, fill=(255, 255, 255))
    img = img.resize((size, size), Image.LANCZOS)
    return img

def build_ico_image(rgb):
    w, h = rgb.size
    p = rgb.quantize(colors=16, method=Image.MEDIANCUT)
    pal = p.getpalette()[:16 * 3]
    while len(pal) < 16 * 3:
        pal += [0, 0, 0]
    idx = p.load()
    out = bytearray()
    # BITMAPINFOHEADER (biHeight = 2*h for icons)
    out += struct.pack('<IiiHHIIiiII', 40, w, h * 2, 1, 4, 0, 0, 0, 0, 0, 0)
    # palette: 16 * BGRA
    for i in range(16):
        R, G, B = pal[i * 3], pal[i * 3 + 1], pal[i * 3 + 2]
        out += struct.pack('<BBBB', B, G, R, 0)
    # XOR 4bpp, bottom-up, rows padded to 4 bytes
    row_bytes = ((w * 4 + 31) // 32) * 4
    for y in range(h - 1, -1, -1):
        row = bytearray(row_bytes)
        for x in range(w):
            v = idx[x, y] & 0x0F
            if x % 2 == 0:
                row[x // 2] |= v << 4
            else:
                row[x // 2] |= v
        out += row
    # AND mask 1bpp all-zero (fully opaque), bottom-up, padded to 4 bytes
    mask_row = ((w + 31) // 32) * 4
    out += bytes(mask_row * h)
    return bytes(out)

# 32x32 -> 744 bytes, 16x16 -> 296 bytes
data32 = build_ico_image(make_sparkle(32))
data16 = build_ico_image(make_sparkle(16))
print("len32", len(data32), "expected 744")
print("len16", len(data16), "expected 296")
assert len(data32) == 744, len(data32)
assert len(data16) == 296, len(data16)

# patch clean stub in place at the RT_ICON file offsets
buf = bytearray(open('7zSD.sfx.bak', 'rb').read())
OFF32, OFF16 = 0x1e0d0, 0x1e3b8
buf[OFF32:OFF32 + 744] = data32
buf[OFF16:OFF16 + 296] = data16
open('7zSD.sfx', 'wb').write(buf)
print("patched 7zSD.sfx size", len(buf))
