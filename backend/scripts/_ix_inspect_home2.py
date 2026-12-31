import json
import re
import urllib.request

u = "https://kiterp.com/api/v1/public/sites/036544ab-8c3d-4cd7-942e-eee4e531e211/pages/home"
raw = urllib.request.urlopen(u, timeout=60).read()
d = json.loads(raw)
html = (((d.get("blocks") or [{}])[0].get("props") or {}).get("html") or "")

# mobile header container
for pat in [
    "elementor-hidden-desktop",
    "elementor-hidden-tablet",
    "elementor-hidden-mobile",
    "e-n-menu-toggle",
    "swiper-wrapper",
    "swiper-slide",
    "elementor-background-slideshow",
    "background_slideshow",
    "elementor-background-overlay",
    "eael-adv-accordion",
    "LEARN MORE",
    "Rise with SAP",
    "RISE WITH SAP",
]:
    print(pat, html.lower().count(pat.lower()))

print("\n--- MOBILE HEADER ---")
idx = html.find("elementor-hidden-desktop")
print("idx", idx)
print(html[idx : idx + 1500] if idx >= 0 else "none")

print("\n--- RISE ---")
idx = html.upper().find("RISE WITH SAP")
print(html[max(0, idx - 400) : idx + 600])

print("\n--- SWIPER ---")
idx = html.find("swiper")
print(html[idx : idx + 800] if idx >= 0 else "none")

print("\n--- body class ---")
m = re.search(r"<body[^>]*>", html)
print(m.group(0) if m else "no body")
print("has html tag", "<html" in html[:500].lower())
print("head start", html[:300])
