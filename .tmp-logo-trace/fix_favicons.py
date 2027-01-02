import os
import shutil
from PIL import Image

ROOT = r"D:\Infocomex\workSpace_KITERP\KITERP"
WORK = os.path.join(ROOT, ".tmp-logo-trace", "brand-out")
MARK = os.path.join(WORK, "kiterp-mark.png")
WEB_PUBLIC = [
    os.path.join(ROOT, "vendor-web", "public"),
    os.path.join(ROOT, "storefront-web", "public"),
    os.path.join(ROOT, "frontend", "public"),
]


def fit_on_square(src_path, size, pad_ratio, bg=None):
    src = Image.open(src_path).convert("RGBA")
    canvas = Image.new("RGBA", (size, size), bg if bg else (0, 0, 0, 0))
    max_w = int(size * (1 - pad_ratio * 2))
    max_h = int(size * (1 - pad_ratio * 2))
    scale = min(max_w / src.width, max_h / src.height)
    new_size = (max(1, int(src.width * scale)), max(1, int(src.height * scale)))
    fitted = src.resize(new_size, Image.Resampling.LANCZOS)
    x = (size - fitted.width) // 2
    y = (size - fitted.height) // 2
    canvas.alpha_composite(fitted, (x, y))
    return canvas


favicon_svg = """<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" role="img" aria-label="KITERP">
  <image href="kiterp-mark.svg" x="80" y="170" width="840" height="670" />
</svg>
"""

# Inline the mark so the favicon stays a single file.
with open(os.path.join(WORK, "kiterp-mark.svg"), "r", encoding="utf-8") as f:
    mark = f.read()
start = mark.find("<svg")
inner = mark[start:]
inner = inner.replace(
    'viewBox="0 0 1414.00 1128.00" width="177" height="141"',
    'viewBox="0 0 1414.00 1128.00" x="80" y="170" width="840" height="670"',
    1,
)
favicon_svg = (
    '<?xml version="1.0" encoding="UTF-8"?>\n'
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" role="img" aria-label="KITERP">\n'
    f"{inner}\n"
    "</svg>\n"
)

with open(os.path.join(WORK, "favicon.svg"), "w", encoding="utf-8") as f:
    f.write(favicon_svg)

for size, name in [(32, "favicon-32.png"), (64, "favicon-64.png"), (192, "favicon-192.png"), (512, "favicon.png")]:
    fit_on_square(MARK, size, 0.10).save(os.path.join(WORK, name))

for dest in WEB_PUBLIC:
    for name in ["favicon.svg", "favicon.png", "favicon-32.png", "favicon-64.png", "favicon-192.png"]:
        shutil.copy2(os.path.join(WORK, name), os.path.join(dest, name))
    print("updated favicons in", dest)
