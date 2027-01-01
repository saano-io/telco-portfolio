/* After an answer with the visitor's own figure, rows or file: one quiet line that says what can be done next.
   It opens nothing, covers nothing and moves nothing on the screen. On the older tools it also runs the box with one figure to change. */
(function () {
  "use strict";
  var D = document, $ = function (id) { return D.getElementById(id); }, first = D.querySelector(".first"), tr = $("tryit"), lead = $("lead");
  if (!first || !lead) return;
  function tell(w) { D.dispatchEvent(new CustomEvent("saano-step", { detail: w })); }

  /* Older tools: the same setting as in the list further down, so both boxes always show the same figure */
  var own = tr && tr.getAttribute("data-for") ? D.querySelector(tr.getAttribute("data-for")) : null;
  if (own) {
    var box = tr.querySelector("input,select"), by = Number(tr.getAttribute("data-step")) || 1, tm = 0;
    var lo = tr.getAttribute("data-min"), hi = tr.getAttribute("data-max");
    if (own.value !== "") box.value = own.value;
    var head = function () { var h = lead.querySelector(".vh"); if (h && D.body.dataset.run !== "own") h.textContent = "The sample, worked out with your figure · made-up data"; };
    var said = function () { var p = lead.querySelector(".verdict p:not(.vh)"); return p ? p.textContent : ""; };
    var send = function () {
      if (box.value === "" || own.value === box.value) return;
      var was = said(); own.value = box.value; own.dispatchEvent(new Event(tr.getAttribute("data-ev") || "change", { bubbles: true })); head(); tell("own-figure");
      var now = said(), sm = tr.querySelector("small"); tr.sm = tr.sm || sm.textContent; sm.textContent = was && was === now ? "The same answer with that figure. Try another one." : tr.sm;
    };
    box.addEventListener("change", function () { clearTimeout(tm); send(); });
    own.addEventListener("change", function () { if (own.value !== "") box.value = own.value; });
    Array.prototype.forEach.call(tr.querySelectorAll("button"), function (b) {
      b.addEventListener("click", function () {
        var v = (parseFloat(box.value) || 0) + by * Number(b.getAttribute("data-d"));
        if (lo) v = Math.max(v, Number(lo)); if (hi) v = Math.min(v, Number(hi));
        box.value = String(Math.round(v * 1e6) / 1e6); clearTimeout(tm); tm = setTimeout(send, 250);
      });
    });
  }

  var line = null;
  function part(text, el) { var p = D.createElement("p"); p.appendChild(D.createTextNode(text + " ")); el.forEach(function (x, i) { if (i) p.appendChild(D.createTextNode(" ")); p.appendChild(x); }); line.appendChild(p); }
  function link(href, text, out) { var a = D.createElement("a"); a.href = href; a.textContent = text; if (out) { a.target = "_blank"; a.rel = "noopener"; } return a; }
  function report() {   // the button further down that makes the report: the PDF where there is one
    var l = Array.prototype.slice.call(D.querySelectorAll("#dlv button")).concat($("pdf") || []);
    return l.filter(function (b) { return /pdf/i.test(b.textContent); })[0] || l[0] || $("copy");
  }
  function show() {
    if (line || !lead.querySelector(".verdict")) return;
    line = D.createElement("div"); line.className = "nxt"; line.id = "nxt"; line.setAttribute("aria-label", "What you can do next"); line.setAttribute("role", "group");
    if (report()) {
      var b = D.createElement("button"); b.type = "button"; b.textContent = /pdf/i.test(report().textContent) ? "Save it as a PDF" : report().id === "copy" ? "Copy it" : "Save it as a file";
      b.addEventListener("click", function () { var r = report(); if (r) r.click(); }); part("Keep this answer:", [b]);
    }
    var n = D.querySelector(".next a"), rel = first.getAttribute("data-rel");
    if (n) part("Close to this one:", [link(n.getAttribute("href"), n.firstChild.textContent.trim())]);
    else if (rel) part("Close to this one:", [link(rel.split("|")[0], rel.split("|")[1])]);
    var f = Array.prototype.slice.call(D.querySelectorAll(".fol a")).map(function (a) { return link(a.getAttribute("href"), a.textContent.trim(), true); });
    if (f.length) part("The next tool and episode:", f);
    var at = tr && !tr.hidden ? tr : lead; at.parentNode.insertBefore(line, at.nextSibling);
  }
  D.addEventListener("saano-step", function (e) { if (/^own-(figure|rows)$|^code-read$/.test(e.detail || "")) setTimeout(show, 60); });
  if (window.MutationObserver) new MutationObserver(function () { if (D.body.dataset.run === "own") setTimeout(show, 60); }).observe(D.body, { attributes: true, attributeFilter: ["data-run"] });
})();
