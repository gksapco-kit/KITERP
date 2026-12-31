"""Replace the live InfocomX builder pages with the real Elementor pages.

Each page is the published infocomx.com document (styles, header, content,
footer) inside one full-width HTML embed. In-site links point at the KITERP
store so the menu stays on this site. Password comes from IX_PASS only.
"""
from __future__ import annotations

import base64
import gzip
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
from urllib.parse import urljoin, urlparse

API = os.environ.get("IX_API", "https://kiterp.com/api/v1")
LOGIN = os.environ.get("IX_LOGIN", "9703200341")
PASSWORD = os.environ.get("IX_PASS", "")
SLUG = os.environ.get("IX_SLUG", "infocomx-technologies")
SITE_ID = os.environ.get("IX_SITE_ID", "7f31d727-f6c4-40fc-93e9-27af39ae0b5f")
STORE = f"https://kiterp.com/{SLUG}"
SITEMAPS = (
    "https://infocomx.com/wp-sitemap-posts-page-1.xml",
    "https://infocomx.com/post-sitemap.xml",
)

FULL_BLEED_CSS = """
.builder-page { background: #ffffff !important; }
.builder-page .builder-block {
  padding-top: 0 !important;
  margin-top: 0 !important;
}
.builder-page-content section {
  max-width: none !important;
  width: 100% !important;
  padding-left: 0 !important;
  padding-right: 0 !important;
  margin-left: 0 !important;
  margin-right: 0 !important;
}
header.sticky.top-0 { display: none !important; }
footer.mt-auto { display: none !important; }
button.fixed.z-50.rounded-full { display: none !important; }
html, body {
  height: 100% !important;
  overflow: hidden !important;
}
#root, .builder-page, .builder-page-content, .builder-block {
  height: 100% !important;
  max-height: 100vh !important;
  overflow: hidden !important;
}
iframe {
  position: fixed !important;
  top: 0 !important;
  left: 0 !important;
  width: 100vw !important;
  height: 100vh !important;
  border: 0 !important;
  z-index: 5;
}
""".strip()


def http_json(method, path, token=None, body=None, timeout=180):
    data = None if body is None else json.dumps(body).encode("utf-8")
    headers = {"Accept": "application/json", "User-Agent": "InfocomX-builder"}
    if body is not None:
        headers["Content-Type"] = "application/json"
    if token:
        headers["Authorization"] = f"Bearer {token}"
    req = urllib.request.Request(API + path, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as response:
            raw = response.read().decode("utf-8", "replace")
            return response.status, json.loads(raw) if raw else None
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", "replace")
        raise SystemExit(f"{method} {path} -> {exc.code} {detail[:600]}") from exc


def fetch(url, timeout=60):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=timeout) as response:
        return response.read().decode("utf-8", "replace")


def login():
    if not PASSWORD:
        raise SystemExit("IX_PASS is not set")
    last = None
    for body in (
        {"login": LOGIN, "password": PASSWORD, "vendor_slug": SLUG},
        {"login": LOGIN, "password": PASSWORD},
    ):
        try:
            _status, data = http_json("POST", "/auth/login", body=body, timeout=40)
            if data and data.get("access_token"):
                return data["access_token"]
            last = data
        except SystemExit as exc:
            last = str(exc)
    raise SystemExit(f"Login failed: {last}")


def is_asset_path(path: str) -> bool:
    lower = path.lower()
    return lower.startswith((
        "/wp-content/",
        "/wp-includes/",
        "/wp-json/",
        "/wp-admin/",
        "/xmlrpc.php",
        "/feed",
        "/comments/",
    ))


def store_url(path: str) -> str:
    cleaned = path.split("?")[0].split("#")[0]
    suffix = path[len(cleaned):]
    if cleaned != "/" and cleaned.endswith("/"):
        cleaned = cleaned.rstrip("/")
    return f"{STORE}{cleaned}{suffix}"


def rewrite_links(html: str) -> str:
    def repl(match):
        path = match.group(1)
        if is_asset_path(path):
            return match.group(0)
        return f'href="{store_url(path)}"'

    html = re.sub(
        r'href="https?://infocomx\.com(/[^"]*)"',
        repl,
        html,
        flags=re.IGNORECASE,
    )
    html = re.sub(
        r"href='https?://infocomx\.com(/[^']*)'",
        lambda match: match.group(0) if is_asset_path(match.group(1)) else f"href='{store_url(match.group(1))}'",
        html,
        flags=re.IGNORECASE,
    )

    def repl_rel(match):
        path = match.group(2)
        if is_asset_path(path):
            return match.group(0)
        quote = match.group(1)
        return f"href={quote}{store_url(path)}{quote}"

    return re.sub(r'href=(["\'])(/(?!/)[^"\']*)\1', repl_rel, html)


CSS_CACHE: dict[str, str] = {}


def absolutize_css(css: str, base: str) -> str:
    def repl(match):
        raw = match.group(1).strip().strip("'\"")
        if not raw or raw.startswith(("data:", "http://", "https://", "#")):
            return match.group(0)
        return 'url("%s")' % urljoin(base, raw)
    return re.sub(r"url\(([^)]+)\)", repl, css)


def inline_stylesheets(page_html: str) -> str:
    hrefs = re.findall(
        r"<link[^>]+rel=[\"']stylesheet[\"'][^>]*>",
        page_html,
        flags=re.IGNORECASE,
    )
    blocks = []
    for tag in hrefs:
        href_match = re.search(r"href=[\"']([^\"']+)[\"']", tag, flags=re.IGNORECASE)
        if not href_match:
            continue
        href = href_match.group(1)
        if href in CSS_CACHE:
            blocks.append(CSS_CACHE[href])
            continue
        try:
            css = fetch(href)
        except Exception:
            blocks.append(tag)
            continue
        style = "<style>\n%s\n</style>" % absolutize_css(css, href)
        CSS_CACHE[href] = style
        blocks.append(style)
    return "\n".join(blocks)


KIT_DEST = {
    "KIT ERP": "https://kiterp.com/",
    "Website Builder": "https://kiterp.com/apps/website-management",
    "Sales & Commerce": "https://kiterp.com/apps/sales",
    "Inventory": "https://kiterp.com/apps/inventory",
    "Finance": "https://kiterp.com/apps/finance",
    "CRM": "https://kiterp.com/apps/crm",
    "HR": "https://kiterp.com/apps/hr",
}


def rewrite_kit_links(html: str) -> str:
    def repl(match):
        anchor = match.group(0)
        text = re.sub(r"<[^>]+>", " ", anchor)
        text = re.sub(r"\s+", " ", text).strip()
        dest = KIT_DEST.get(text)
        if not dest:
            return anchor
        return re.sub(r'href="https://kiterp\.com/?"', f'href="{dest}"', anchor, count=1)

    return re.sub(
        r'<a\b[^>]*href="https://kiterp\.com/?"[^>]*>[\s\S]*?</a>',
        repl,
        html,
    )


def linked_stylesheets(page_html: str) -> str:
    tags = re.findall(
        r"<link[^>]+rel=[\"']stylesheet[\"'][^>]*>",
        page_html,
        flags=re.IGNORECASE,
    )
    links = []
    for tag in tags:
        href_match = re.search(r"href=[\"']([^\"']+)[\"']", tag, flags=re.IGNORECASE)
        if not href_match:
            continue
        href = href_match.group(1)
        if href.startswith("//"):
            href = "https:" + href
        elif href.startswith("/"):
            href = "https://infocomx.com" + href
        links.append(f'<link rel="stylesheet" href="{href}">')
    return "\n".join(links)


def embed_document(page_url: str) -> tuple[str, str]:
    raw = fetch(page_url)
    title_match = re.search(r"<title>([^<]*)</title>", raw, re.IGNORECASE)
    title = re.sub(r"\s*[|–-]\s*InfocomX.*$", "", title_match.group(1)).strip() if title_match else "InfocomX"
    title = re.sub(r"&#\d+;|&[a-z]+;", " ", title).strip() or "InfocomX"
    body_match = re.search(r"<body([^>]*)>(.*)</body>", raw, re.IGNORECASE | re.DOTALL)
    if not body_match:
        raise RuntimeError(f"no body in {page_url}")
    attrs = body_match.group(1)
    if "elementor-kit-6" not in attrs:
        attrs = attrs + ' class="elementor-kit-6"'
    body = rewrite_kit_links(rewrite_links(body_match.group(2)))
    document = linked_stylesheets(raw) + f"\n<div{attrs}>\n" + body + "\n</div>\n" + MENU_HOVER + STAY_SCRIPT
    return title[:180], document


MENU_HOVER = r"""
<style>
.elementor-widget-n-menu .e-n-menu-content {
  left: 0 !important;
  right: 0 !important;
  width: 100% !important;
  z-index: 100000 !important;
}
.elementor-widget-n-menu .e-n-menu-content > .e-con.e-active {
  display: flex !important;
}
</style>
<script>
(function () {
  function bind() {
    document.querySelectorAll('.elementor-widget-n-menu').forEach(function (widget) {
      widget.querySelectorAll('.e-n-menu-title').forEach(function (title) {
        var order = (title.getAttribute('style') || '').match(/--n-menu-title-order:\s*(\d+)/);
        if (!order) return;
        var panel = null;
        widget.querySelectorAll('.e-n-menu-content > .e-con').forEach(function (node) {
          var found = (node.getAttribute('style') || '').match(/--n-menu-title-order:\s*(\d+)/);
          if (found && found[1] === order[1]) panel = node;
        });
        if (!panel || title.dataset.menuBound) return;
        title.dataset.menuBound = '1';
        var timer = null;
        function open() {
          clearTimeout(timer);
          widget.querySelectorAll('.e-n-menu-content > .e-con.e-active').forEach(function (node) {
            if (node !== panel) node.classList.remove('e-active');
          });
          panel.classList.add('e-active');
        }
        function closeSoon() {
          clearTimeout(timer);
          timer = setTimeout(function () { panel.classList.remove('e-active'); }, 280);
        }
        title.addEventListener('mouseenter', open);
        title.addEventListener('mouseleave', closeSoon);
        panel.addEventListener('mouseenter', open);
        panel.addEventListener('mouseleave', closeSoon);
      });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
})();
</script>
"""

# Menu clicks must not reload the KITERP store. A reload paints the catalog
# header and a blank page before the builder site arrives. Open the matching
# InfocomX page inside this frame instead.
STAY_SCRIPT = r"""
<script>
(function () {
  if (window.__stayInFrame) return;
  window.__stayInFrame = 1;
  var store = '/infocomx-technologies';
  document.addEventListener('click', function (event) {
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    var node = event.target;
    var anchor = node && node.closest ? node.closest('a[href]') : null;
    if (!anchor || anchor.getAttribute('target') === '_blank') return;
    var raw = anchor.getAttribute('href') || '';
    if (!raw || raw.charAt(0) === '#') return;
    var url;
    try { url = new URL(anchor.href, 'https://kiterp.com' + store + '/'); }
    catch (err) { return; }
    if (url.hostname !== 'kiterp.com') return;
    if (url.pathname === '/' || url.pathname.indexOf('/apps/') === 0) {
      event.preventDefault();
      event.stopPropagation();
      window.top.location.href = url.href;
      return;
    }
    if (url.pathname !== store && url.pathname.indexOf(store + '/') !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    window.top.location.href = url.href;
  }, true);

  function formUrl() {
    var path = '';
    try { path = new URL(document.baseURI).pathname; } catch (err) { return ''; }
    if (path.indexOf('/career') !== -1) return 'https://infocomx.com/career/';
    if (path.indexOf('/contact-us') !== -1) return 'https://infocomx.com/contact-us/';
    return '';
  }
  function coverRecaptcha() {
    var dest = formUrl();
    if (!dest) return;
    document.querySelectorAll('.g-recaptcha').forEach(function (box) {
      if (box.querySelector('[data-recaptcha-top]')) return;
      box.style.position = 'relative';
      var link = document.createElement('a');
      link.setAttribute('data-recaptcha-top', '1');
      link.href = dest;
      link.target = '_top';
      link.setAttribute('aria-label', "I'm not a robot");
      link.style.cssText = 'position:absolute;left:0;top:0;right:0;bottom:0;z-index:2147483647;display:block;';
      box.appendChild(link);
    });
  }
  window.__recaptchaTop = 1;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', coverRecaptcha);
  else coverRecaptcha();
  setTimeout(coverRecaptcha, 800);
})();
</script>
"""


def page_urls():
    found = []
    for sitemap in SITEMAPS:
        xml = fetch(sitemap)
        for loc in re.findall(r"<loc>([^<]+)</loc>", xml):
            if loc not in found:
                found.append(loc)
    return found


def slug_for(url: str) -> str:
    path = urlparse(url).path.strip("/")
    return path or "home"


def patch_stay_navigation(token, pages) -> int:
    updated = 0
    for page in pages:
        for block in page.get("blocks") or []:
            if block.get("block_type") != "html_embed":
                continue
            props = dict(block.get("props") or {})
            html = props.get("html") or ""
            if "__recaptchaTop" in html:
                print("already", page.get("slug"))
                continue
            marker = "if (window.__stayInFrame)"
            start = html.find(marker)
            if start != -1:
                script_start = html.rfind("<script>", 0, start)
                script_end = html.find("</script>", start)
                if script_start != -1 and script_end != -1:
                    html = html[:script_start] + STAY_SCRIPT.strip() + html[script_end + len("</script>"):]
                else:
                    html = html + STAY_SCRIPT
            else:
                html = html + STAY_SCRIPT
            props["html"] = html
            http_json(
                "PATCH",
                f"/vendors/me/websites/{SITE_ID}/pages/{page['id']}/blocks/{block['id']}",
                token=token,
                body={"props": props},
                timeout=180,
            )
            updated += 1
            print("nav", page.get("slug"), len(props["html"]))
            time.sleep(0.15)
    return updated


def compact_html(slug: str, homepage: bool) -> str:
    path = "/" if homepage or slug == "home" else f"/{slug.strip('/')}/"
    dest = "https://infocomx.com" + path
    return (
        "<style>"
        "html,body{margin:0;padding:0;height:100%;overflow:hidden;background:#fff}"
        "iframe{position:fixed;inset:0;width:100%;height:100%;border:0}"
        "</style>"
        '<iframe src="' + dest + '" title="InfocomX"></iframe>'
    )


PACK_MARK = "__ixPack"


def pack_html(html: str) -> str:
    packed = base64.b64encode(gzip.compress(html.encode("utf-8"), compresslevel=9)).decode("ascii")
    return (
        "<script>(function(){if(window." + PACK_MARK + ")return;window." + PACK_MARK + "=1;"
        "var b64=\"" + packed + "\";"
        "function show(doc){document.open();document.write(doc);document.close();}"
        "try{var bin=Uint8Array.from(atob(b64),function(c){return c.charCodeAt(0);});"
        "new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream(\"gzip\")))"
        ".text().then(show);}catch(err){}})();</script>"
    )


def publish_packed_pages(token, pages) -> int:
    updated = 0
    for page in pages:
        for block in page.get("blocks") or []:
            if block.get("block_type") != "html_embed":
                continue
            props = dict(block.get("props") or {})
            html = props.get("html") or ""
            if PACK_MARK in html or not html.strip():
                print("packed already", page.get("slug"))
                continue
            props["html"] = pack_html(html)
            http_json(
                "PATCH",
                f"/vendors/me/websites/{SITE_ID}/pages/{page['id']}/blocks/{block['id']}",
                token=token,
                body={"props": props},
                timeout=180,
            )
            updated += 1
            print("pack", page.get("slug"), len(html), "->", len(props["html"]))
            time.sleep(0.1)
    return updated


def publish_fast_pages(token, pages) -> int:
    updated = 0
    for page in pages:
        blocks = page.get("blocks") or []
        if not blocks:
            continue
        block = blocks[0]
        props = dict(block.get("props") or {})
        props["html"] = compact_html(page.get("slug") or "", bool(page.get("is_homepage")))
        props["layout"] = "wide"
        props["max_width"] = "full"
        http_json(
            "PATCH",
            f"/vendors/me/websites/{SITE_ID}/pages/{page['id']}/blocks/{block['id']}",
            token=token,
            body={"props": props},
            timeout=60,
        )
        updated += 1
        print("fast", page.get("slug"), len(props["html"]))
    return updated


def main():
    if "--fast-only" in sys.argv:
        token = login()
        print("logged in")
        _status, pages = http_json("GET", f"/vendors/me/websites/{SITE_ID}/pages", token=token, timeout=180)
        print("patched", publish_fast_pages(token, pages))
        return

    if "--nav-only" in sys.argv:
        token = login()
        print("logged in")
        _status, pages = http_json("GET", f"/vendors/me/websites/{SITE_ID}/pages", token=token, timeout=180)
        print("patched", patch_stay_navigation(token, pages))
        return

    if "--pack-only" in sys.argv:
        token = login()
        print("logged in")
        _status, pages = http_json("GET", f"/vendors/me/websites/{SITE_ID}/pages", token=token, timeout=180)
        print("patched", publish_packed_pages(token, pages))
        return

    only = None
    if "--only" in sys.argv:
        only = sys.argv[sys.argv.index("--only") + 1].strip("/")
    urls = page_urls()
    print("source pages", len(urls))
    token = login()
    print("logged in")
    _status, pages = http_json("GET", f"/vendors/me/websites/{SITE_ID}/pages", token=token, timeout=120)
    by_slug = {page["slug"]: page for page in pages}
    home = next((page for page in pages if page.get("is_homepage")), None)
    print("builder pages", len(pages), "homepage", home.get("slug") if home else None)

    http_json(
        "PATCH",
        f"/vendors/me/websites/{SITE_ID}",
        token=token,
        body={"style_config": {
            "custom_css": FULL_BLEED_CSS,
            "bg_color": "#ffffff",
            "text_color": "#1e293b",
            "font_heading": "Roboto",
            "font_body": "Roboto",
        }},
    )
    if "--style-only" in sys.argv:
        print("style updated")
        return

    wanted = {slug_for(url) for url in urls}
    for page in list(pages):
        if page.get("is_homepage") or page["slug"] in wanted:
            continue
        http_json("DELETE", f"/vendors/me/websites/{SITE_ID}/pages/{page['id']}", token=token)
        print("removed extra page", page["slug"])
        by_slug.pop(page["slug"], None)

    updated = 0
    for index, url in enumerate(urls, start=1):
        slug = slug_for(url)
        if only and slug != only and not (only == "home" and slug == "home"):
            continue
        title, document = embed_document(url)
        print(f"[{index}/{len(urls)}] {slug} html={len(document)}")
        page = by_slug.get(slug)
        if slug == "home" and home is not None:
            page = home
        if page is None:
            _status, page = http_json(
                "POST",
                f"/vendors/me/websites/{SITE_ID}/pages",
                token=token,
                body={
                    "title": title,
                    "slug": slug,
                    "page_type": "custom",
                    "is_homepage": slug == "home" and home is None,
                    "show_in_nav": False,
                    "is_published": True,
                    "sort_order": index,
                },
            )
            by_slug[page["slug"]] = page
            if page.get("is_homepage"):
                home = page
        for block in page.get("blocks") or []:
            http_json(
                "DELETE",
                f"/vendors/me/websites/{SITE_ID}/pages/{page['id']}/blocks/{block['id']}",
                token=token,
            )
        _status, created = http_json(
            "POST",
            f"/vendors/me/websites/{SITE_ID}/pages/{page['id']}/blocks",
            token=token,
            body={
                "block_type": "html_embed",
                "label": "Elementor page",
                "sort_order": 0,
                "props": {
                    "html": document,
                    "layout": "wide",
                    "max_width": "full",
                },
            },
            timeout=180,
        )
        page["blocks"] = [created]
        updated += 1
        time.sleep(0.2)
    print("updated", updated)


if __name__ == "__main__":
    main()
