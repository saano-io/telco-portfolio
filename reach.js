/* A table or picture wider than the screen scrolls inside its own box. This lets the keyboard reach that box and gives it, and each drawn chart, a name.
   Nothing is stored or sent. */
(function () {
  "use strict";
  var D = document, root = D.querySelector("main") || D.body, wait = 0;
  function name(e) { for (var p = e, h; p && p !== root; p = p.parentElement) { h = p.querySelector("h2,h3,h4,caption"); if (h) return h.textContent.trim(); } return "Result"; }
  function look() {
    wait = 0;
    [].forEach.call(root.querySelectorAll("svg[role=img]:not([aria-label]):not([aria-labelledby])"), function (s) { if (!s.querySelector("title")) s.setAttribute("aria-label", name(s)); });
    [].forEach.call(root.querySelectorAll(".vizbox,.tblwrap,.tablewrap,.tbl-wrap,.tbl,.scroll,.tw,.formula,.sc,#log,pre"), function (e) {
      var c = getComputedStyle(e), wide = e.scrollWidth > e.clientWidth + 1 && /auto|scroll/.test(c.overflowX) || e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(c.overflowY), mine = e.hasAttribute("data-reach");
      if (wide && !mine && !e.hasAttribute("tabindex")) { e.setAttribute("data-reach", ""); e.tabIndex = 0; e.setAttribute("role", "region"); e.setAttribute("aria-label", name(e) + ", scrolls"); }
      else if (!wide && mine) ["data-reach", "tabindex", "role", "aria-label"].forEach(function (a) { e.removeAttribute(a); });
    });
  }
  function soon() { if (!wait) wait = setTimeout(look, 150); }
  if (window.MutationObserver) new MutationObserver(soon).observe(root, { childList: true, subtree: true });
  addEventListener("resize", soon); soon();
})();
