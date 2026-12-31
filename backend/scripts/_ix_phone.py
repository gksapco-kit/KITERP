"""Match infocomx.com mobile layout on every InfocomX page.

Password comes from IX_PASS only.
"""
from __future__ import annotations

import base64
import gzip
import json
import os
import urllib.error
import urllib.request

API = "https://kiterp.com/api/v1"
PASSWORD = os.environ.get("IX_PASS", "")
LIVE_ID = "7f31d727-f6c4-40fc-93e9-27af39ae0b5f"
ARCHIVE_ID = "036544ab-8c3d-4cd7-942e-eee4e531e211"

HEAD_CSS = """<style id="ix-fast-css">
html,body,#root{background:#fff!important;margin:0!important;width:100%!important;height:100%!important;overflow:hidden!important}
header,#ix-boot,footer.mt-auto,button.fixed.z-50.rounded-full,iframe:not(#ix-fast-frame){display:none!important}
#ix-fast-frame{position:fixed!important;inset:0!important;width:100%!important;height:100%!important;border:0!important;z-index:2147483646!important;background:#fff}
</style>"""


def body_js(packed_home: str) -> str:
    return r"""<script>
(function () {
  if (window.__ixOverlay) return;
  window.__ixOverlay = 1;
  var archive = """ + json.dumps(ARCHIVE_ID) + r""";
  var store = "/infocomx-technologies";
  var HOME_GZ = """ + json.dumps(packed_home) + r""";
  var cache = {};
  var inflight = {};
  var overlay = null;
  var blobUrl = "";

  function slugFromPath(path) {
    var parts = String(path || "").split("/").filter(Boolean);
    var rest = parts[0] === "infocomx-technologies" ? parts.slice(1) : parts;
    if (!rest.length || rest[0] === "home") return "home";
    return rest[0].replace(/\/+$/, "");
  }

  function hideChrome() {
    var boot = document.getElementById("ix-boot");
    if (boot) boot.remove();
    if (!document.getElementById("ix-fast-css")) {
      var style = document.createElement("style");
      style.id = "ix-fast-css";
      style.textContent = "html,body,#root{background:#fff!important;margin:0!important;overflow:hidden!important}header,#ix-boot,footer.mt-auto,button.fixed.z-50.rounded-full,iframe:not(#ix-fast-frame){display:none!important}";
      (document.head || document.documentElement).appendChild(style);
    }
    var nodes = document.querySelectorAll("header, footer");
    for (var i = 0; i < nodes.length; i++) {
      if (nodes[i].closest && nodes[i].closest("#ix-fast-frame")) continue;
      nodes[i].style.setProperty("display", "none", "important");
    }
  }

  function wrap(html) {
    var w = window.innerWidth || document.documentElement.clientWidth || 375;
    return '<!doctype html><html><head><meta charset="utf-8"><base target="_parent">'
      + '<meta name="viewport" content="width=' + w + ', initial-scale=1, maximum-scale=1, viewport-fit=cover">'
      + "<style>html,body{margin:0;padding:0;width:100%;max-width:100%;overflow-x:hidden;overflow-y:auto;-webkit-overflow-scrolling:touch;background:#fff;scrollbar-width:none;-ms-overflow-style:none}"
      + "html::-webkit-scrollbar,body::-webkit-scrollbar{display:none;width:0;height:0}"
      + "img,video,svg{max-width:100%!important;height:auto}"
      + ".elementor-invisible{visibility:visible!important;opacity:1!important;animation:none!important}"
      + ".elementor-hidden-mobile{display:none!important;height:0!important;min-height:0!important;overflow:hidden!important}"
      + ".elementor-location-header,.elementor-widget-n-carousel,.e-n-carousel,.e-con-boxed>.e-con-inner{width:100%!important;max-width:100%!important}"
      + "</style>"
      + '<script src="https://infocomx.com/wp-includes/js/jquery/jquery.min.js?ver=3.7.1"><\/script>'
      + '<script src="https://infocomx.com/wp-includes/js/jquery/jquery-migrate.min.js?ver=3.4.1"><\/script>'
      + "</head>"
      + '<body class="home page-template page-template-elementor_header_footer page elementor-default elementor-template-full-width elementor-kit-6 elementor-page">'
      + "<script>(function(){var store='/infocomx-technologies';"
      + "document.addEventListener('click',function(event){"
      + "if(event.defaultPrevented||event.button!==0)return;"
      + "if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;"
      + "var a=event.target&&event.target.closest&&event.target.closest('a[href]');"
      + "if(!a||a.getAttribute('target')==='_blank')return;"
      + "var raw=a.getAttribute('href')||'';"
      + "if(!raw||raw.charAt(0)==='#')return;"
      + "var url;try{url=new URL(a.href,'https://kiterp.com'+store+'/');}catch(err){return;}"
      + "if(url.hostname!=='kiterp.com')return;"
      + "if(url.pathname==='/'||url.pathname.indexOf('/apps/')===0){"
      + "event.preventDefault();event.stopImmediatePropagation();window.top.location.href=url.href;return;}"
      + "if(url.pathname!==store&&url.pathname.indexOf(store+'/')!==0)return;"
      + "event.preventDefault();event.stopImmediatePropagation();"
      + "parent.postMessage({__ixNav:url.pathname+url.search+url.hash},'*');"
      + "},true);})();<\/script>"
      + html
      + '<style id="ix-mobile-end">'
      + "html,body{width:100%!important;max-width:100%!important}"
      + ".elementor-hidden-mobile{display:none!important;height:0!important;overflow:hidden!important}"
      + ".elementor-location-header,.elementor-widget-n-carousel,.e-n-carousel{width:100%!important;max-width:100%!important}"
      + "@media (max-width:767px){.elementor-column,.elementor-col-50,.elementor-col-33,.elementor-col-25,.elementor-col-60,.elementor-col-40{width:100%!important}}"
      + "</style>"
      + "<script>(function(){var WANT=" + w + ";function fit(){var inner=window.innerWidth||document.documentElement.clientWidth||WANT;if(inner>40&&(inner<WANT*0.72||inner>WANT*1.35)){document.documentElement.style.zoom=String(WANT/inner);}else{document.documentElement.style.zoom='';}var s=document.getElementById('ix-mobile-end');if(s&&s.parentNode)s.parentNode.appendChild(s);document.querySelectorAll('.elementor-invisible').forEach(function(el){el.classList.remove('elementor-invisible');el.style.opacity='1';el.style.visibility='visible';});try{window.dispatchEvent(new Event('resize'));}catch(err){}}if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',fit);else fit();window.addEventListener('load',fit);setTimeout(fit,400);setTimeout(fit,1200);})();<\/script>"
      + "</body></html>";
  }

  function sizeOverlay(frame) {
    var w = window.innerWidth || document.documentElement.clientWidth || 375;
    var h = (window.visualViewport && window.visualViewport.height) || window.innerHeight || 667;
    frame.style.cssText = "position:fixed;top:0;left:0;width:" + w + "px;height:" + h + "px;border:0;z-index:2147483646;background:#fff";
    frame.setAttribute("width", String(w));
    frame.setAttribute("height", String(h));
  }

  function paint(slug, html) {
    if (!html) return;
    hideChrome();
    overlay = document.getElementById("ix-fast-frame");
    if (!overlay) {
      overlay = document.createElement("iframe");
      overlay.id = "ix-fast-frame";
      overlay.title = "InfocomX";
      overlay.setAttribute("sandbox", "allow-scripts allow-same-origin allow-popups allow-forms allow-top-navigation-by-user-activation");
    }
    sizeOverlay(overlay);
    if (!overlay.parentNode) {
      (document.body || document.documentElement).appendChild(overlay);
    }
    var blob = new Blob([wrap(html)], { type: "text/html" });
    if (blobUrl) try { URL.revokeObjectURL(blobUrl); } catch (err) {}
    blobUrl = URL.createObjectURL(blob);
    overlay.removeAttribute("srcdoc");
    overlay.src = blobUrl;
    var next = slug === "home" ? store + "/" : store + "/" + slug;
    var here = location.pathname.replace(/\/+$/, "") || "/";
    var want = next.replace(/\/+$/, "") || "/";
    if (here !== want) {
      try { history.pushState({ ix: slug }, "", next); } catch (err) {}
    }
  }

  function load(slug, prefetchOnly) {
    slug = slug || slugFromPath(location.pathname);
    if (!prefetchOnly && cache[slug]) {
      paint(slug, cache[slug]);
      return;
    }
    if (inflight[slug]) {
      if (!prefetchOnly) inflight[slug].then(function (html) { if (html) paint(slug, html); });
      return;
    }
    inflight[slug] = fetch("/api/v1/public/sites/" + archive + "/pages/" + encodeURIComponent(slug))
      .then(function (res) { return res.json(); })
      .then(function (page) {
        var html = (((page.blocks || [])[0] || {}).props || {}).html || "";
        if (html) cache[slug] = html;
        delete inflight[slug];
        return html;
      })
      .catch(function () {
        delete inflight[slug];
        return "";
      });
    if (!prefetchOnly) {
      inflight[slug].then(function (html) { if (html) paint(slug, html); });
    }
  }

  function unpack(b64) {
    if (!b64 || !window.DecompressionStream) return Promise.reject();
    var bin = atob(b64);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).text();
  }

  hideChrome();
  if (window.MutationObserver) {
    new MutationObserver(hideChrome).observe(document.documentElement, { childList: true, subtree: true });
  }
  window.addEventListener("resize", function () { if (overlay) sizeOverlay(overlay); });
  var slug = slugFromPath(location.pathname);
  if (slug === "home") {
    unpack(HOME_GZ).then(function (html) {
      if (html) {
        cache.home = html;
        paint("home", html);
      } else {
        load("home");
      }
    }).catch(function () { load("home"); });
  } else {
    load(slug);
  }
  ["about-us", "saperp", "contact-us", "career", "coe", "blogs"].forEach(function (name) {
    if (name !== slug) load(name, true);
  });
  window.addEventListener("message", function (event) {
    if (!event.data || !event.data.__ixNav) return;
    load(slugFromPath(event.data.__ixNav));
  });
  window.addEventListener("popstate", function () {
    load(slugFromPath(location.pathname));
  });
})();
</script>
"""


def http(method, path, token=None, body=None, timeout=180):
    data = None if body is None else json.dumps(body).encode("utf-8")
    headers = {"Accept": "application/json", "User-Agent": "InfocomX-builder"}
    if body is not None:
        headers["Content-Type"] = "application/json"
    if token:
        headers["Authorization"] = "Bearer " + token
    req = urllib.request.Request(API + path, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as response:
            raw = response.read().decode("utf-8", "replace")
            return json.loads(raw) if raw else None
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", "replace")
        raise SystemExit(f"{method} {path} -> {exc.code} {detail[:600]}") from exc


def login():
    if not PASSWORD:
        raise SystemExit("IX_PASS is not set")
    for body in (
        {"login": "9703200341", "password": PASSWORD, "vendor_slug": "infocomx-technologies"},
        {"login": "9703200341", "password": PASSWORD},
    ):
        data = http("POST", "/auth/login", body=body, timeout=40)
        if data and data.get("access_token"):
            return data["access_token"]
    raise SystemExit("login failed")


def archive_home_html(token: str) -> str:
    pages = http("GET", f"/vendors/me/websites/{ARCHIVE_ID}/pages", token=token, timeout=180)
    source = next((p for p in pages if p.get("is_homepage") or p.get("slug") == "home"), None)
    html = ""
    for block in source.get("blocks") or []:
        html = (block.get("props") or {}).get("html") or html
    if "https://kiterp.com/apps/website-management" not in html:
        raise SystemExit("archive home missing KIT links")
    return html


def main():
    token = login()
    print("logged in")
    html = archive_home_html(token)
    packed = base64.b64encode(gzip.compress(html.encode("utf-8"), 9)).decode("ascii")
    print("packed home", len(html), "->", len(packed))
    http(
        "PATCH",
        f"/vendors/me/websites/{LIVE_ID}",
        token=token,
        body={"custom_head_code": HEAD_CSS, "custom_body_code": body_js(packed)},
    )
    http("POST", f"/vendors/me/websites/{LIVE_ID}/publish", token=token)
    print("phone layout ready")


if __name__ == "__main__":
    main()
