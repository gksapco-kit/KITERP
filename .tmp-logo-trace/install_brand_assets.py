import os
import shutil
import subprocess
import time
from PIL import Image

SRC = r"D:\Infocomex\Logos\final kit erp logos\branding"
ROOT = r"D:\Infocomex\workSpace_KITERP\KITERP"
TMP = os.path.join(ROOT, ".tmp-logo-trace")
CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"

WEB_PUBLIC = [
    os.path.join(ROOT, "vendor-web", "public"),
    os.path.join(ROOT, "storefront-web", "public"),
    os.path.join(ROOT, "frontend", "public"),
]
MOBILE = os.path.join(ROOT, "mobile", "assets")


def read(path):
    with open(path, "r", encoding="utf-8") as f:
        return f.read()


def write(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        f.write(text)


def on_dark(svg):
    return svg.replace('fill="#111820"', 'fill="#FFFFFF"')


def square_favicon_svg(mark_svg):
    # Keep the traced mark, but place it in a square canvas with padding.
    inner = mark_svg
    start = inner.find("<svg")
    inner = inner[start:]
    inner = inner.replace(
        'viewBox="0 0 1414.00 1128.00" width="177" height="141"',
        'x="70" y="180" width="860" height="686"',
        1,
    )
    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" role="img" aria-label="KITERP">\n'
        f"  {inner}\n"
        "</svg>\n"
    )


def render_svg(svg_path, png_path, width, height, transparent=True):
    html_path = os.path.join(TMP, os.path.basename(png_path) + ".html")
    svg_url = "file:///" + svg_path.replace("\\", "/")
    bg = "transparent" if transparent else "#FFFFFF"
    html = f"""<!DOCTYPE html>
<html><head><meta charset="utf-8" />
<style>
html, body {{ margin:0; padding:0; width:{width}px; height:{height}px; background:{bg}; overflow:hidden; }}
img {{ display:block; width:{width}px; height:{height}px; }}
</style></head>
<body><img src="{svg_url}" alt="" /></body></html>
"""
    write(html_path, html)
    cmd = [
        CHROME, "--headless", "--disable-gpu", "--hide-scrollbars",
        "--force-device-scale-factor=1",
        f"--window-size={width},{height}",
        f"--screenshot={png_path}",
        "file:///" + html_path.replace("\\", "/"),
    ]
    if transparent:
        cmd.insert(-2, "--default-background-color=00000000")
    subprocess.run(cmd, check=True)
    for _ in range(20):
        if os.path.exists(png_path) and os.path.getsize(png_path) > 0:
            break
        time.sleep(0.2)
    im = Image.open(png_path)
    if im.size != (width, height):
        im = im.crop((0, 0, width, height))
        im.save(png_path)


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


def main():
    os.makedirs(TMP, exist_ok=True)
    logo_svg = read(os.path.join(SRC, "kiterp-logo.svg"))
    mark_svg = read(os.path.join(SRC, "kiterp-mark.svg"))
    logo_dark = on_dark(logo_svg)
    mark_dark = on_dark(mark_svg)
    favicon_svg = square_favicon_svg(mark_svg)

    work = os.path.join(TMP, "brand-out")
    os.makedirs(work, exist_ok=True)
    write(os.path.join(work, "kiterp-logo.svg"), logo_svg)
    write(os.path.join(work, "kiterp-logo-on-dark.svg"), logo_dark)
    write(os.path.join(work, "kiterp-mark.svg"), mark_svg)
    write(os.path.join(work, "kiterp-mark-on-dark.svg"), mark_dark)
    write(os.path.join(work, "favicon.svg"), favicon_svg)

    render_svg(os.path.join(work, "kiterp-logo.svg"), os.path.join(work, "kiterp-logo.png"), 1754, 280, True)
    render_svg(os.path.join(work, "kiterp-logo-on-dark.svg"), os.path.join(work, "kiterp-logo-on-dark.png"), 1754, 280, True)
    render_svg(os.path.join(work, "kiterp-mark.svg"), os.path.join(work, "kiterp-mark.png"), 708, 564, True)
    render_svg(os.path.join(work, "kiterp-mark-on-dark.svg"), os.path.join(work, "kiterp-mark-on-dark.png"), 708, 564, True)
    render_svg(os.path.join(work, "favicon.svg"), os.path.join(work, "favicon-src.png"), 512, 512, True)

    favicon_src = os.path.join(work, "favicon-src.png")
    for size, name in [(32, "favicon-32.png"), (64, "favicon-64.png"), (192, "favicon-192.png"), (512, "favicon.png")]:
        fit_on_square(favicon_src, size, 0.08).save(os.path.join(work, name))

    # App icon: white tile so the navy K stays visible on home screens.
    fit_on_square(os.path.join(work, "kiterp-mark.png"), 1024, 0.16, (255, 255, 255, 255)).save(os.path.join(work, "icon.png"))
    fit_on_square(os.path.join(work, "kiterp-mark.png"), 1024, 0.22, None).save(os.path.join(work, "adaptive-icon.png"))
    splash = Image.new("RGBA", (1284, 2778), (255, 255, 255, 255))
    logo = Image.open(os.path.join(work, "kiterp-logo.png")).convert("RGBA")
    target_w = 860
    target_h = int(logo.height * target_w / logo.width)
    logo = logo.resize((target_w, target_h), Image.Resampling.LANCZOS)
    splash.alpha_composite(logo, ((1284 - target_w) // 2, (2778 - target_h) // 2))
    splash.save(os.path.join(work, "splash.png"))
    fit_on_square(os.path.join(work, "kiterp-mark.png"), 48, 0.08, (255, 255, 255, 255)).save(os.path.join(work, "mobile-favicon.png"))

    files = [
        "kiterp-logo.svg", "kiterp-logo.png",
        "kiterp-logo-on-dark.svg", "kiterp-logo-on-dark.png",
        "kiterp-mark.svg", "kiterp-mark.png",
        "kiterp-mark-on-dark.svg", "kiterp-mark-on-dark.png",
        "favicon.svg", "favicon.png", "favicon-32.png", "favicon-64.png", "favicon-192.png",
    ]
    for dest in WEB_PUBLIC:
        os.makedirs(dest, exist_ok=True)
        for name in files:
            shutil.copy2(os.path.join(work, name), os.path.join(dest, name))
        print("copied web assets to", dest)

    shutil.copy2(os.path.join(work, "kiterp-mark.png"), os.path.join(ROOT, "vendor-web", "public", "kiterp-logo-source.png"))

    os.makedirs(MOBILE, exist_ok=True)
    shutil.copy2(os.path.join(work, "icon.png"), os.path.join(MOBILE, "icon.png"))
    shutil.copy2(os.path.join(work, "adaptive-icon.png"), os.path.join(MOBILE, "adaptive-icon.png"))
    shutil.copy2(os.path.join(work, "splash.png"), os.path.join(MOBILE, "splash.png"))
    shutil.copy2(os.path.join(work, "mobile-favicon.png"), os.path.join(MOBILE, "favicon.png"))
    print("copied mobile assets")


if __name__ == "__main__":
    main()
