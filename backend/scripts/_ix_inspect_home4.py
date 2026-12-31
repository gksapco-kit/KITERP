import json
import re
import urllib.request

u = "https://kiterp.com/api/v1/public/sites/036544ab-8c3d-4cd7-942e-eee4e531e211/pages/home"
raw = urllib.request.urlopen(u, timeout=60).read()
d = json.loads(raw)
html = (((d.get("blocks") or [{}])[0].get("props") or {}).get("html") or "")

scripts = re.findall(r"<script[^>]*src=\"([^\"]+)\"", html)
print("SCRIPTS", len(scripts))
for s in scripts:
    print(s)

print("\nINLINE SCRIPT COUNT", html.count("<script"))
print("elementor-frontend", "elementor-frontend" in html)
print("swiper.bundle", "swiper" in html.lower() and "js" in html.lower())
print("Learn More variants")
for pat in ["Learn More", "LEARN MORE", "learn more", "Learn more"]:
    print(pat, html.count(pat))

# n-carousel widget settings snippet
idx = html.find("elementor-widget-n-carousel")
print("\nCAROUSEL SNIP")
print(html[idx : idx + 1200])

# body class wrapper
m = re.search(r'class="home page-template[^"]+"', html)
print("\nBODY CLASS", m.group(0) if m else None)
