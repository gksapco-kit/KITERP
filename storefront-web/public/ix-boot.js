(function () {
  var path = location.pathname || "";
  if (path !== "/infocomx-technologies" && path.indexOf("/infocomx-technologies/") !== 0) return;
  if (window.__ixOverlay) return;
  window.__ixOverlay = 1;

  document.documentElement.style.background = "#ffffff";
  var style = document.createElement("style");
  style.setAttribute("data-infocomx-boot", "1");
  style.textContent =
    "html,body,#root{background:#fff!important;margin:0!important;width:100%!important;height:100%!important;overflow:hidden!important}#root{visibility:hidden!important}header,footer.mt-auto,button.fixed.z-50.rounded-full,#ix-boot,iframe:not(#ix-fast-frame){display:none!important}#ix-fast-frame{position:fixed;top:0;left:0;right:0;bottom:0;width:100vw;height:100dvh;height:100%;border:0;z-index:2147483646;background:#fff}";
  (document.head || document.documentElement).appendChild(style);

  var archive = "036544ab-8c3d-4cd7-942e-eee4e531e211";
  var store = "/infocomx-technologies";
  var parts = path.split("/").filter(Boolean);
  var rest = parts[0] === "infocomx-technologies" ? parts.slice(1) : parts;
  var slug = !rest.length || rest[0] === "home" ? "home" : rest[0].replace(/\/+$/, "");
  var blobUrl = "";

  function wrap(html) {
    var w = window.innerWidth || document.documentElement.clientWidth || 375;
    var end = "<" + "/script>";
    return (
      '<!doctype html><html><head><meta charset="utf-8"><base target="_parent">' +
      '<meta name="viewport" content="width=' +
      w +
      ', initial-scale=1, maximum-scale=1, viewport-fit=cover">' +
      "<style>html,body{margin:0;padding:0;width:100%;max-width:100%;overflow-x:hidden;overflow-y:auto;-webkit-overflow-scrolling:touch;background:#fff;scrollbar-width:none;-ms-overflow-style:none}" +
      "html::-webkit-scrollbar,body::-webkit-scrollbar{display:none;width:0;height:0}" +
      "img,video,svg{max-width:100%!important;height:auto}" +
      ".elementor-invisible{visibility:visible!important;opacity:1!important;animation:none!important}" +
      ".elementor-hidden-mobile{display:none!important;height:0!important;min-height:0!important;overflow:hidden!important}" +
      ".elementor-location-header{width:100%!important;max-width:100%!important}" +
      ".elementor-location-header .e-con-boxed>.e-con-inner{display:flex!important;flex-direction:row!important;flex-wrap:nowrap!important;align-items:center!important;justify-content:space-between!important;width:100%!important;max-width:100%!important;gap:8px!important;padding-top:8px!important;padding-bottom:8px!important}" +
      ".elementor-location-header .e-con-full.e-child{width:auto!important;flex:0 1 auto!important;min-height:0!important;padding:0!important}" +
      ".elementor-location-header img{max-height:52px!important;width:auto!important;max-width:200px!important}" +
      ".elementor-location-header .e-con-full.e-child:not(:has(img)):not(:has(.elementor-menu-toggle)):not(:has(.elementor-nav-menu)):not(:has(.e-n-menu)){display:none!important;height:0!important;padding:0!important}" +
      ".elementor-widget-n-carousel,.e-n-carousel{width:100%!important;max-width:100%!important}" +
      "</style>" +
      '<script src="https://infocomx.com/wp-includes/js/jquery/jquery.min.js?ver=3.7.1">' +
      end +
      '<script src="https://infocomx.com/wp-includes/js/jquery/jquery-migrate.min.js?ver=3.4.1">' +
      end +
      "</head>" +
      '<body class="home page-template page-template-elementor_header_footer page elementor-default elementor-template-full-width elementor-kit-6 elementor-page">' +
      "<script>(function(){var store='/infocomx-technologies';" +
      "document.addEventListener('click',function(event){" +
      "if(event.defaultPrevented||event.button!==0)return;" +
      "if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;" +
      "var a=event.target&&event.target.closest&&event.target.closest('a[href]');" +
      "if(!a||a.getAttribute('target')==='_blank')return;" +
      "var raw=a.getAttribute('href')||'';" +
      "if(!raw||raw.charAt(0)==='#')return;" +
      "var url;try{url=new URL(a.href,'https://kiterp.com'+store+'/');}catch(err){return;}" +
      "if(url.hostname!=='kiterp.com')return;" +
      "if(url.pathname==='/'||url.pathname.indexOf('/apps/')===0){" +
      "event.preventDefault();event.stopImmediatePropagation();window.top.location.href=url.href;return;}" +
      "if(url.pathname!==store&&url.pathname.indexOf(store+'/')!==0)return;" +
      "event.preventDefault();event.stopImmediatePropagation();" +
      "parent.postMessage({__ixNav:url.pathname+url.search+url.hash},'*');" +
      "},true);})();" +
      end +
      html +
      '<style id="ix-mobile-end">' +
      "html,body{width:100%!important;max-width:100%!important}" +
      ".elementor-hidden-mobile{display:none!important;height:0!important;overflow:hidden!important}" +
      ".elementor-location-header .e-con-boxed>.e-con-inner{display:flex!important;flex-direction:row!important;flex-wrap:nowrap!important;align-items:center!important;justify-content:space-between!important;gap:8px!important}" +
      ".elementor-location-header .e-con-full.e-child{width:auto!important;flex:0 1 auto!important;padding-top:0!important;padding-bottom:0!important}" +
      ".elementor-location-header img{max-height:52px!important;width:auto!important;max-width:200px!important}" +
      ".elementor-location-header .e-con-full.e-child:not(:has(img)):not(:has(.elementor-menu-toggle)):not(:has(.elementor-nav-menu)):not(:has(.e-n-menu)){display:none!important;height:0!important;padding:0!important}" +
      ".elementor-widget-n-carousel,.e-n-carousel{width:100%!important;max-width:100%!important}" +
      "@media (max-width:767px){.elementor-column,.elementor-col-50,.elementor-col-33,.elementor-col-25,.elementor-col-60,.elementor-col-40{width:100%!important}}" +
      "</style>" +
      "<script>(function(){var WANT=" +
      w +
      ";function fit(){var inner=window.innerWidth||document.documentElement.clientWidth||WANT;if(inner>40&&(inner<WANT*0.72||inner>WANT*1.35)){document.documentElement.style.zoom=String(WANT/inner);}else{document.documentElement.style.zoom='';}var s=document.getElementById('ix-mobile-end');if(s&&s.parentNode)s.parentNode.appendChild(s);document.querySelectorAll('.elementor-invisible').forEach(function(el){el.classList.remove('elementor-invisible');el.style.opacity='1';el.style.visibility='visible';});try{window.dispatchEvent(new Event('resize'));}catch(err){}}if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',fit);else fit();window.addEventListener('load',fit);setTimeout(fit,400);setTimeout(fit,1200);})();" +
      end +
      "</body></html>"
    );
  }

  function sizeFrame(frame) {
    var w = window.innerWidth || document.documentElement.clientWidth || 375;
    var h = (window.visualViewport && window.visualViewport.height) || window.innerHeight || 667;
    frame.style.cssText =
      "position:fixed;top:0;left:0;right:0;bottom:0;width:" +
      w +
      "px;height:" +
      h +
      "px;border:0;z-index:2147483646;background:#fff";
    frame.setAttribute("width", String(w));
    frame.setAttribute("height", String(h));
  }

  function paint(html) {
    if (!html) return;
    var frame = document.getElementById("ix-fast-frame");
    if (!frame) {
      frame = document.createElement("iframe");
      frame.id = "ix-fast-frame";
      frame.title = "InfocomX";
      frame.setAttribute(
        "sandbox",
        "allow-scripts allow-same-origin allow-popups allow-forms allow-top-navigation-by-user-activation"
      );
    }
    sizeFrame(frame);
    if (!frame.parentNode) {
      (document.body || document.documentElement).appendChild(frame);
    }
    var blob = new Blob([wrap(html)], { type: "text/html" });
    if (blobUrl) try { URL.revokeObjectURL(blobUrl); } catch (err) {}
    blobUrl = URL.createObjectURL(blob);
    frame.removeAttribute("srcdoc");
    frame.src = blobUrl;
  }

  window.addEventListener("resize", function () {
    var frame = document.getElementById("ix-fast-frame");
    if (frame) sizeFrame(frame);
  });
  window.addEventListener("message", function (event) {
    if (!event.data || !event.data.__ixNav) return;
    var next = String(event.data.__ixNav || "");
    var bits = next.split("/").filter(Boolean);
    var rest2 = bits[0] === "infocomx-technologies" ? bits.slice(1) : bits;
    var nextSlug = !rest2.length || rest2[0] === "home" ? "home" : rest2[0].replace(/\/+$/, "");
    fetch("/api/v1/public/sites/" + archive + "/pages/" + encodeURIComponent(nextSlug))
      .then(function (res) { return res.json(); })
      .then(function (page) {
        var html = (((page.blocks || [])[0] || {}).props || {}).html || "";
        paint(html);
        var dest = nextSlug === "home" ? store + "/" : store + "/" + nextSlug;
        try { history.pushState({ ix: nextSlug }, "", dest); } catch (err) {}
      })
      .catch(function () {});
  });

  fetch("/api/v1/public/sites/" + archive + "/pages/" + encodeURIComponent(slug))
    .then(function (res) { return res.json(); })
    .then(function (page) {
      var html = (((page.blocks || [])[0] || {}).props || {}).html || "";
      paint(html);
    })
    .catch(function () {
      style.textContent = "html,body{background:#fff!important}header,footer.mt-auto,#ix-boot{display:none!important}";
    });
})();
