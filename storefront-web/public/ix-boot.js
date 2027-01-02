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
    var year = new Date().getFullYear();
    var start = 2026;
    html = String(html || "")
      .replace(/(Copyright\s*(?:©|&copy;)\s*)20\d{2}(\s+to\s+)20\d{2}/gi, "$1" + start + "$2" + year)
      .replace(/20\d{2} to 20\d{2}(\s*[-–]\s*Infocomx All Rights Reserved)/gi, start + " to " + year + "$1");
    var end = "<" + "/script>";
    return (
      '<!doctype html><html><head><meta charset="utf-8"><base target="_parent">' +
      '<meta name="viewport" content="width=' +
      w +
      ', initial-scale=1, maximum-scale=1, viewport-fit=cover">' +
      "<style>html,body{margin:0;padding:0;width:100%;max-width:100%;overflow-x:hidden;overflow-y:auto;-webkit-overflow-scrolling:touch;background:#fff;scrollbar-width:none;-ms-overflow-style:none}" +
      "html::-webkit-scrollbar,body::-webkit-scrollbar{display:none;width:0;height:0}" +
      "img,video,svg{max-width:100%!important;height:auto}" +
      ".elementor-icon-list-item{display:flex!important;align-items:flex-start!important}" +
      ".elementor-icon-list-icon{flex-shrink:0!important;margin-inline-end:10px!important}" +
      ".elementor-icon-list-icon,.elementor-icon-list-icon svg,.elementor-icon-list-icon .e-font-icon-svg{max-width:none!important;width:1em!important;min-width:1em!important;height:1em!important}" +
      ".wpforms-recaptcha-container,.g-recaptcha{display:none!important}" +
      "a[href*='infocomx.com/career'],a[href*='infocomx.com/contact-us']{display:none!important;pointer-events:none!important}" +
      ".elementor-invisible{visibility:visible!important;opacity:1!important;animation:none!important}" +
      ".elementor-location-header,.elementor-widget-n-carousel,.e-n-carousel{width:100%!important;max-width:100%!important}" +
      "@media (max-width:767px){.elementor-hidden-mobile{display:none!important;height:0!important;min-height:0!important;overflow:hidden!important}" +
      ".elementor-location-header,.elementor-location-header .e-con,.elementor-location-header .e-con-inner,.elementor-widget-nav-menu,.elementor-widget-container{overflow:visible!important}" +
      ".elementor-widget-nav-menu:has(.elementor-menu-toggle.elementor-active) .elementor-nav-menu--dropdown.elementor-nav-menu__container{display:block!important;position:fixed!important;left:0!important;right:0!important;width:100vw!important;max-width:100vw!important;height:auto!important;max-height:80vh!important;overflow-x:hidden!important;overflow-y:auto!important;visibility:visible!important;z-index:10000!important}" +
      ".elementor-widget-nav-menu:has(.elementor-menu-toggle.elementor-active) .elementor-nav-menu--dropdown.elementor-nav-menu__container .elementor-nav-menu{display:block!important;width:100%!important}" +
      ".elementor-widget-nav-menu:has(.elementor-menu-toggle.elementor-active) .menu-item-has-children.ix-open>.sub-menu{display:block!important;position:static!important;width:100%!important;max-height:none!important}" +
      ".elementor-location-header .e-con-boxed>.e-con-inner{display:flex!important;flex-direction:row!important;flex-wrap:nowrap!important;align-items:center!important;justify-content:space-between!important;width:100%!important;max-width:100%!important;gap:8px!important;padding-top:8px!important;padding-bottom:8px!important}" +
      ".elementor-location-header .e-con-full.e-child{width:auto!important;flex:0 1 auto!important;min-height:0!important;padding:0!important}" +
      ".elementor-location-header img{max-height:52px!important;width:auto!important;max-width:200px!important}" +
      ".elementor-location-header .e-con-full.e-child:not(:has(img)):not(:has(.elementor-menu-toggle)):not(:has(.elementor-nav-menu)):not(:has(.e-n-menu)){display:none!important;height:0!important;padding:0!important}}" +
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
      "var li=a.parentElement;" +
      "if(li&&li.classList&&li.classList.contains('menu-item-has-children')&&(window.innerWidth||375)<=767){" +
      "event.preventDefault();event.stopImmediatePropagation();" +
      "var sub=li.querySelector(':scope > ul');" +
      "if(sub){var open=li.classList.toggle('ix-open');sub.style.setProperty('display',open?'block':'none','important');}" +
      "return;}" +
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
      "<script>(function(){" +
      "function field(form,id){var el=form.querySelector('[name=\"wpforms[fields]['+id+']\"]');if(!el)el=form.querySelector('[id$=\"-field_'+id+'\"]');return el?(el.value||'').trim():'';}" +
      "function cvFile(form){var inputs=form.querySelectorAll('input[type=file]');for(var i=0;i<inputs.length;i++){if(inputs[i].files&&inputs[i].files[0])return inputs[i].files[0];}" +
      "var up=form.querySelector('.wpforms-uploader');var dz=up&&up.dropzone;if(dz&&dz.files){for(var j=0;j<dz.files.length;j++){var f=dz.files[j];if(f&&f.status!=='error'&&f.status!=='canceled')return f;}}" +
      "if(window.Dropzone&&Dropzone.instances){for(var k=0;k<Dropzone.instances.length;k++){var acc=Dropzone.instances[k].getAcceptedFiles?Dropzone.instances[k].getAcceptedFiles():[];if(acc&&acc[0])return acc[0];}}return null;}" +
      "function done(form,ok,msg){var old=form.parentNode&&form.parentNode.querySelector('.ix-form-msg');if(old)old.remove();var box=document.createElement('div');box.className='ix-form-msg';box.style.cssText='margin:16px 0;padding:14px 16px;border-radius:6px;font:14px/1.45 sans-serif;'+(ok?'background:#ecfdf3;color:#166534;border:1px solid #86efac':'background:#fef2f2;color:#991b1b;border:1px solid #fecaca');box.textContent=msg;if(form.parentNode)form.parentNode.insertBefore(box,form);if(ok)form.style.display='none';}" +
      "function busy(form,on){var btn=form.querySelector('[type=submit],.wpforms-submit');if(!btn)return;btn.disabled=!!on;if(on){btn.dataset.ixPrev=btn.textContent||'';btn.textContent='Submitting…';}else if(btn.dataset.ixPrev){btn.textContent=btn.dataset.ixPrev;}}" +
      "function prep(form){form.setAttribute('novalidate','novalidate');form.querySelectorAll('.wpforms-recaptcha-hidden,[name=g-recaptcha-hidden]').forEach(function(el){el.removeAttribute('required');el.disabled=true;});" +
      "if(!form.querySelector('input.ix-cv-input,input[type=file]')){var up=form.querySelector('.wpforms-uploader');if(up){var inp=document.createElement('input');inp.type='file';inp.accept='.pdf,.doc,.docx,application/pdf';inp.className='ix-cv-input';inp.style.cssText='position:absolute;opacity:0;width:1px;height:1px';form.appendChild(inp);up.addEventListener('click',function(e){if(e.target&&e.target.closest&&e.target.closest('a,button'))return;e.preventDefault();inp.click();});inp.addEventListener('change',function(){var msg=up.querySelector('.dz-message');if(msg&&inp.files&&inp.files[0])msg.textContent=inp.files[0].name;});}}}" +
      "function errText(data,fallback){var d=data&&data.detail;if(Array.isArray(d))d=d.map(function(x){return x.msg||x;}).join(' ');if(typeof d==='string'&&d)return d;if(data&&typeof data.message==='string')return data.message;return fallback;}" +
      "function send(form){if(form.dataset.ixBusy==='1')return;form.dataset.ixBusy='1';var id=String(form.getAttribute('data-formid')||form.id||'');prep(form);busy(form,true);var started=Date.now()-3000;" +
      "if(id.indexOf('4584')>=0){var name=field(form,1),email=field(form,2),phone=field(form,3);if(!name||!email){done(form,false,'Please enter your name and email.');busy(form,false);form.dataset.ixBusy='';return;}" +
      "var file=cvFile(form);if(!file){done(form,false,'Please upload your CV.');busy(form,false);form.dataset.ixBusy='';return;}" +
      "var skills=field(form,4),years=field(form,5),exp=field(form,6),loc=field(form,7),ctc=field(form,8),expected=field(form,9),emp=field(form,10);" +
      "var note=[];if(exp)note.push('Relevant Experience: '+exp);if(ctc)note.push('CTC: '+ctc);if(expected)note.push('Expected CTC: '+expected);if(emp)note.push('Preferred Employment Type: '+emp);note.push('Source: Infocomx');" +
      "var fd=new FormData();fd.append('full_name',name);fd.append('email',email);fd.append('phone',phone);fd.append('skills',skills);fd.append('graduation_year',years);fd.append('city',loc);fd.append('course',emp);fd.append('cover_note',note.join('\\n'));fd.append('source','Infocomx');fd.append('current_ctc',ctc);fd.append('expected_ctc',expected);fd.append('cv',file,file.name||'cv.pdf');" +
      "fetch(location.origin+'/api/v1/catalog/career-applications',{method:'POST',body:fd}).then(function(res){return res.json().catch(function(){return {};}).then(function(data){return {ok:res.ok,data:data};});}).then(function(out){if(!out.ok){done(form,false,errText(out.data,'Could not submit your CV. Please try again.'));busy(form,false);form.dataset.ixBusy='';return;}done(form,true,out.data.message||'Thanks — your application was received.');form.dataset.ixBusy='';}).catch(function(){done(form,false,'Could not submit your CV. Please try again.');busy(form,false);form.dataset.ixBusy='';});return;}" +
      "if(id.indexOf('1926')>=0){var cname=field(form,1),cemail=field(form,2),cphone=field(form,3),msg=field(form,4);if(!cname||!cemail||!msg){done(form,false,'Please enter your name, email, and message.');busy(form,false);form.dataset.ixBusy='';return;}" +
      "var payload={name:cname,email:cemail,phone:cphone,message:msg,source:'Infocomx',form_type:'contact',form_started_at:started,hp_website:''};" +
      "var parts=cname.split(/\\s+/);var lead={first_name:parts[0]||cname,last_name:parts.slice(1).join(' '),email:cemail,phone:cphone,notes:msg,source:'infocomx',force:true,form_started_at:started,hp_website:''};" +
      "Promise.allSettled([fetch(location.origin+'/api/v1/public/sites/7f31d727-f6c4-40fc-93e9-27af39ae0b5f/live/contact',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}),fetch(location.origin+'/api/v1/catalog/platform-leads',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(lead)})]).then(function(results){var any=false;results.forEach(function(r){if(r.status==='fulfilled'&&(r.value.ok||r.value.status===409))any=true;});if(!any){done(form,false,'Could not send your message. Please try again.');busy(form,false);form.dataset.ixBusy='';return;}done(form,true,'Thanks — we received your message and will get back to you soon.');form.dataset.ixBusy='';}).catch(function(){done(form,false,'Could not send your message. Please try again.');busy(form,false);form.dataset.ixBusy='';});return;}" +
      "busy(form,false);form.dataset.ixBusy='';}" +
      "function intercept(ev){var t=ev.target;var form=t&&t.closest&&t.closest('form.wpforms-form,form[id^=\"wpforms-form-\"]');if(!form){var btn=t&&t.closest&&t.closest('.wpforms-submit,[id^=\"wpforms-submit-\"]');if(btn)form=btn.closest('form');}if(!form)return;var id=String(form.getAttribute('data-formid')||form.id||'');if(id.indexOf('4584')<0&&id.indexOf('1926')<0)return;ev.preventDefault();ev.stopImmediatePropagation();send(form);}" +
      "document.addEventListener('submit',intercept,true);" +
      "document.addEventListener('click',function(ev){var btn=ev.target&&ev.target.closest&&ev.target.closest('button[type=submit],input[type=submit],.wpforms-submit,[id^=\"wpforms-submit-\"]');if(!btn)return;var form=btn.closest('form');if(!form)return;var id=String(form.getAttribute('data-formid')||form.id||'');if(id.indexOf('4584')<0&&id.indexOf('1926')<0)return;ev.preventDefault();ev.stopImmediatePropagation();send(form);},true);" +
      "function boot(){document.querySelectorAll('form.wpforms-form').forEach(prep);}" +
      "if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();" +
      "})();" +
      end +
      html +
      '<style id="ix-mobile-end">' +
      "html,body{width:100%!important;max-width:100%!important}" +
      ".elementor-widget-n-carousel,.e-n-carousel{width:100%!important;max-width:100%!important}" +
      ".elementor-icon-list-item{display:flex!important;align-items:flex-start!important}" +
      ".elementor-icon-list-icon{flex-shrink:0!important;margin-inline-end:10px!important}" +
      ".elementor-icon-list-icon,.elementor-icon-list-icon svg,.elementor-icon-list-icon .e-font-icon-svg{max-width:none!important;width:1em!important;min-width:1em!important;height:1em!important}" +
      ".wpforms-recaptcha-container,.g-recaptcha{display:none!important}" +
      "a[href*='infocomx.com/career'],a[href*='infocomx.com/contact-us']{display:none!important;pointer-events:none!important}" +
      "@media (max-width:767px){.elementor-hidden-mobile{display:none!important;height:0!important;overflow:hidden!important}" +
      ".elementor-location-header,.elementor-location-header .e-con,.elementor-location-header .e-con-inner,.elementor-widget-nav-menu,.elementor-widget-container{overflow:visible!important}" +
      ".elementor-widget-nav-menu:has(.elementor-menu-toggle.elementor-active) .elementor-nav-menu--dropdown.elementor-nav-menu__container{display:block!important;position:fixed!important;left:0!important;right:0!important;width:100vw!important;max-width:100vw!important;height:auto!important;max-height:80vh!important;overflow-x:hidden!important;overflow-y:auto!important;visibility:visible!important;z-index:10000!important}" +
      ".elementor-widget-nav-menu:has(.elementor-menu-toggle.elementor-active) .elementor-nav-menu--dropdown.elementor-nav-menu__container .elementor-nav-menu{display:block!important;width:100%!important}" +
      ".elementor-widget-nav-menu:has(.elementor-menu-toggle.elementor-active) .menu-item-has-children.ix-open>.sub-menu{display:block!important;position:static!important;width:100%!important;max-height:none!important}" +
      ".elementor-location-header .e-con-boxed>.e-con-inner{display:flex!important;flex-direction:row!important;flex-wrap:nowrap!important;align-items:center!important;justify-content:space-between!important;gap:8px!important}" +
      ".elementor-location-header .e-con-full.e-child{width:auto!important;flex:0 1 auto!important;padding-top:0!important;padding-bottom:0!important}" +
      ".elementor-location-header img{max-height:52px!important;width:auto!important;max-width:200px!important}" +
      ".elementor-location-header .e-con-full.e-child:not(:has(img)):not(:has(.elementor-menu-toggle)):not(:has(.elementor-nav-menu)):not(:has(.e-n-menu)){display:none!important;height:0!important;padding:0!important}" +
      ".elementor-column,.elementor-col-50,.elementor-col-33,.elementor-col-25,.elementor-col-60,.elementor-col-40{width:100%!important}}" +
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
