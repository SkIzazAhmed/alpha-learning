"""Generate the PWA icons. Run: python3 scripts/make-icons.py (needs Pillow)."""
import math
from PIL import Image, ImageDraw

BG = (0x12, 0x14, 0x2B, 255)
FG = (0x22, 0xD3, 0xEE, 255)
SS = 4  # supersample


def draw(size, content):
    """Sine wave drawn inside the central `content` fraction of the canvas."""
    n = size * SS
    img = Image.new("RGBA", (n, n), BG)
    d = ImageDraw.Draw(img)
    span = n * content
    x0 = (n - span) / 2
    amp = span * 0.22
    w = max(2, int(n * 0.05))
    pts = [
        (x0 + span * t / 200, n / 2 - amp * math.sin(2 * math.pi * 1.5 * t / 200))
        for t in range(201)
    ]
    d.line(pts, fill=FG, width=w, joint="curve")
    for x, y in (pts[0], pts[-1]):
        d.ellipse([x - w / 2, y - w / 2, x + w / 2, y + w / 2], fill=FG)
    return img.resize((size, size), Image.LANCZOS).convert("RGB")


draw(192, 0.8).save("public/icons/icon-192.png")
draw(512, 0.8).save("public/icons/icon-512.png")
draw(512, 0.6).save("public/icons/maskable-512.png")  # well inside the 80% safe zone
