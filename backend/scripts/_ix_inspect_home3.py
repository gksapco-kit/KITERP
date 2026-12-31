import json
import re
import urllib.request

u = "https://kiterp.com/api/v1/public/sites/036544ab-8c3d-4cd7-942e-eee4e531e211/pages/home"
raw = urllib.request.urlopen(u, timeout=60).read()
d = json.loads(raw)
html = (((d.get("blocks") or [{}])[0].get("props") or {}).get("html") or "")

idx = html.find("Unlock the full potential")
print("unlock idx", idx)
print(html[max(0, idx - 800) : idx + 500])
print("\n==== LEARN MORE BUTTON ====")
idx = html.find("LEARN MORE")
print(html[max(0, idx - 400) : idx + 250])
print("\n==== DATA TYPE PAGE ====")
idx = html.find('data-elementor-type="wp-page"')
if idx < 0:
    idx = html.find('data-elementor-type="page"')
print("page idx", idx)
print(html[idx : idx + 600] if idx >= 0 else "no page type")
print("\n==== elementor-element-9 first page section ====")
# find first widget heading after header
m = re.search(r'data-elementor-type="wp-post"|data-elementor-type="wp-page"|data-elementor-type="page"', html)
print("m", m.group(0) if m else None, m.start() if m else None)
print("\n==== HERO HEADING ====")
for m in re.finditer(r"elementor-heading-title[^<]*<[^>]+>([^<]+)", html):
    t = m.group(1).strip()
    if t:
        print(repr(t[:80]))
print("\n==== LOOP SLIDER ====")
for pat in ["elementor-slides-wrapper", "elementor-main-swiper", "eael-adv-slider", "elementor-widget-slides", "elementor-widget-image-carousel", "n-carousel", "e-n-carousel"]:
    print(pat, html.find(pat))
