import json
import re
import urllib.request

u = "https://kiterp.com/api/v1/public/sites/036544ab-8c3d-4cd7-942e-eee4e531e211/pages/home"
raw = urllib.request.urlopen(u, timeout=60).read()
d = json.loads(raw)
html = (((d.get("blocks") or [{}])[0].get("props") or {}).get("html") or "")
print("len", len(html))
pats = [
    "elementor-location-header",
    'data-elementor-type="header"',
    "elementor-sticky",
    "elementor-nav-menu",
    "hamburger",
    "e-n-menu",
    "elementor-slides",
    "swiper",
    "RISE WITH SAP",
    "LEARN MORE",
    "elementor-invisible",
    "elementor-section-height-full",
]
for pat in pats:
    print(pat, pat.lower() in html.lower())

idx = html.find("elementor-location-header")
if idx < 0:
    idx = html.find('data-elementor-type="header"')
print("header idx", idx)
print("SNIP", html[max(0, idx - 200) : idx + 900] if idx >= 0 else html[:800])
print("---LINKS---")
print("\n".join(re.findall(r"<link[^>]+>", html)[:25]))
print("---HEADER CLASS---")
print("\n".join(re.findall(r'class="[^"]*header[^"]*"', html, re.I)[:20]))
print("---FULL HEIGHT---")
print("\n".join(re.findall(r'class="[^"]*elementor-section-height[^"]*"', html)[:10]))
print("---SLIDES---")
m = re.search(r"elementor-slides.{0,400}", html)
print(m.group(0) if m else "no slides")
