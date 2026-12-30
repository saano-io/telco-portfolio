/* District Warning Test: reads three records of one test and says who missed the warning and why. No page code here. */
(function (root) {
"use strict";
var UNK = "unknown";
/* reasons in the order a warning travels; owner: O operators, R regulator, E emergency services */
var WHY = {
  nophone:  { t: "No phone", o: "E", fix: "Plan another way to warn them: radio, siren, a neighbour who knocks." },
  off:      { t: "Phone was off or in flight mode", o: "E", fix: "Repeat the warning for longer, and use radio beside it." },
  cellout:  { t: "No signal, and the cells there were off air", o: "O", fix: "Bring the cells back, then repeat the test there." },
  nosignal: { t: "No signal where they were", o: "O", fix: "Check coverage at the place, indoors too." },
  notsent:  { t: "The operator's cells there did not send it", o: "O", fix: "Trace the warning from the broadcast centre to these cells." },
  cannot:   { t: "The phone has no setting for alerts", o: "R", fix: "List these phone models and settle the rule for phones sold here." },
  optout:   { t: "This kind of alert was switched off", o: "R", fix: "Tell people how to turn it on, and settle the default with phone makers." },
  norecord: { t: "The operator gave no record for the place", o: "O", fix: "Ask the operator what each cell there did during the test." },
  notasked: { t: "The questions about the phone were not answered", o: "E", fix: "Ask about power, signal and settings on every answer next time." },
  partsent: { t: "Some cells there did not send it", o: "O", fix: "Repair those cells first. They may be the cause; this record alone can't prove it." },
  unsolved: { t: "Everything was in order and it still did not show", o: "O", fix: "Go back with the operator and try the same phones again." }
};
var ORDER = Object.keys(WHY);
var OWN = { O: "Operators", R: "Regulator", E: "Emergency services" };
/* how sure: 2 two records agree, 1 the person's own answer, 0 not settled */
var SURE = { nophone: 1, off: 1, cellout: 2, nosignal: 1, notsent: 2, cannot: 1, optout: 1, partsent: 0, norecord: 0, notasked: 0, unsolved: 0 };

function Bad(m) { var e = new Error(m); e.plain = true; return e; }
function csv(text) {
  text = String(text).replace(/^\uFEFF/, ""); var head = text.split(/\r?\n/)[0] || "", sep = [",", ";", "\t"].map(function (s) { return [s, head.split(s).length]; }).sort(function (a, b) { return b[1] - a[1]; })[0][0];
  var rows = [], r = [], c = "", q = false, i, ch;
  for (i = 0; i < text.length; i++) { ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; }
    else if (ch === '"' && c === "") q = true;
    else if (ch === sep) { r.push(c); c = ""; }
    else if (ch === "\n") { r.push(c); rows.push(r); r = []; c = ""; }
    else if (ch !== "\r") c += ch; }
  if (c !== "" || r.length) { r.push(c); rows.push(r); }
  rows = rows.map(function (x) { return x.map(function (y) { return y.trim(); }); }).filter(function (x) { return x.some(function (y) { return y !== ""; }); });
  return { head: (rows[0] || []), rows: rows.slice(1) };
}
var COL = {
  plan: { district: /district|area|region/i, people: /people|popul|inhab/i, sent: /sent|time|start/i, id: /message|ident|channel|^id$/i },
  cells: { operator: /operator|network|carrier/i, district: /district|region/i, place: /place|sector|town|village|location/i, cell: /^cell|cell.?(id|name)/i, tech: /tech|^rat$|system/i, result: /result|status|broadcast(?!.*id)|outcome/i, known: /known|before|ready/i, site: /^site/i },
  answers: { district: /district|region/i, place: /place|sector|town|village|location/i, operator: /operator|network|carrier/i, has: /has.?phone|own/i, on: /phone.?on|switched|power/i, signal: /signal|coverage|bars/i, set: /setting|test.?alert|opt/i, got: /^received$|^got|warning.?received|^reached/i, at: /received.?at|time/i, understood: /underst|clear/i, other: /another|other.?way|elsewhere/i }
};
var NEED = { plan: ["district", "sent"], cells: ["operator", "district", "place", "cell", "result"], answers: ["district", "place", "operator", "has", "on", "signal", "set", "got"] };
var NAMES = { district: "district", sent: "sent_at", operator: "operator", place: "place", cell: "cell", result: "result", has: "has_phone", on: "phone_on", signal: "had_signal", set: "alerts_setting", got: "received" };
var FILES = { plan: "The test plan", cells: "The operators' records", answers: "The people's answers" };
var PERSONAL = /msisdn|imsi|imei|supi|phone.?(no|num|number)$|^(phone|mobile|telephone|tel)$|^(full.?|first.?|last.?|sur)?name$|national.?id|e-?mail/i;
/* reads one table; columns that could name a person are left unread and reported */
function table(kind, t) {
  var ix = {}, skip = [], miss;
  t.head.forEach(function (h, i) { var digits = t.rows.length && t.rows.filter(function (r) { return /^\+?\d[\d\s-]{8,}\d$/.test(r[i] || "") && (r[i] || "").replace(/\D/g, "").length < 16 && !/^\d{4}-\d\d-\d\d/.test(r[i]); }).length > t.rows.length / 4;
    if (PERSONAL.test(h.trim()) || (digits && !/^cell/i.test(h))) { skip.push(h); return; }
    Object.keys(COL[kind]).some(function (k) { if (ix[k] === undefined && COL[kind][k].test(h.trim())) { ix[k] = i; return true; } return false; }); });
  miss = NEED[kind].filter(function (k) { return ix[k] === undefined; }).map(function (k) { return NAMES[k]; });
  if (!t.rows.length) throw Bad(FILES[kind] + ": the file has a heading but no rows.");
  if (miss.length) throw Bad(FILES[kind] + ": no column for " + miss.join(", ") + ". Start from the empty form and keep its headings.");
  return { rows: t.rows.map(function (r) { var o = {}; Object.keys(ix).forEach(function (k) { o[k] = String(r[ix[k]] === undefined ? "" : r[ix[k]]).trim(); }); return o; }), skip: skip };
}
function key(s) { return String(s || "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim(); }
function yn(s) { s = key(s); if (/^(y|yes|yego|oui|true|1|on|received)$/.test(s)) return "yes"; if (/^(n|no|oya|non|false|0|off|not received)$/.test(s)) return "no"; return UNK; }
function setting(s) { s = key(s); if (/^(on|yes|yego|oui|enabled)$/.test(s)) return "on"; if (/^(off|no|oya|non|disabled)$/.test(s)) return "off"; if (/^(none|no setting|no such setting|not there|missing|not possible)$/.test(s)) return "none"; return UNK; }
function result(s) { var k = key(s); if (!k) return UNK; if (/off ?air|down|outage|no power/.test(k)) return "out"; if (/\b(not|no|fail|failed|failure|error|rejected|cancelled|unsent)\b/.test(k)) return "notsent"; if (/^(sent|yes|ok|success|successful|completed?|broadcast|broadcasted|done|received)$/.test(k)) return "sent"; return "odd"; }
function mins(s) { var m = /(\d{4})-(\d\d)-(\d\d)[T ]+(\d{1,2}):(\d\d)/.exec(s); if (m) return Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5]) / 6e4; m = /^(\d{1,2})[:hH.](\d\d)/.exec(s); return m && +m[1] < 24 && +m[2] < 60 ? { t: +m[1] * 60 + +m[2] } : null; }
function num(s) { var x = parseFloat(String(s).replace(/[\s,]/g, "")); return isFinite(x) && x >= 0 ? x : null; }
/* Wilson range on answers counted at 1 / like of their number, because people in one place answer alike */
function range(k, n, like) { if (!n) return [0, 1]; var e = n / like, p = k / n, z = 1.959964, d = 1 + z * z / e, c = p + z * z / (2 * e), w = z * Math.sqrt(p * (1 - p) / e + z * z / (4 * e * e)); return [Math.max(0, (c - w) / d), Math.min(1, (c + w) / d)]; }
function ask(margin, like) { return Math.ceil(1.959964 * 1.959964 * 0.25 / (margin * margin) * like - 1e-9); }
function median(a) { if (!a.length) return null; a = a.slice().sort(function (x, y) { return x - y; }); var m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; }

function run(inp, opt) {
  opt = opt || {}; var like = opt.like || 2, wide = opt.wide || 0.15, notes = [], none = { rows: [], skip: [] }, P = inp.plan ? table("plan", inp.plan) : none, C = inp.cells ? table("cells", inp.cells) : none, A = table("answers", inp.answers);
  [["plan", P], ["cells", C], ["answers", A]].forEach(function (x) { if (x[1].skip.length) notes.push(FILES[x[0]] + ": the column " + x[1].skip.map(function (s) { return "“" + s + "”"; }).join(", ") + " may name a person, so it was not read. Take it out before you share the file."); });
  if (!inp.cells) notes.push("No operators' records loaded, so a silent cell and a silent phone look the same. Those people are listed as having no record."); if (!inp.plan) notes.push("No test plan loaded: the number of people in each district and the minutes to arrive are left out.");
  var D = {}, names = {}, plan = {};
  P.rows.forEach(function (r) { if (!r.district) return; var k = key(r.district); if (plan[k]) notes.push("The test plan names " + r.district + " twice. The first row is used."); else plan[k] = { name: r.district, people: r.people === undefined ? null : num(r.people), sent: mins(r.sent), id: r.id || "" }; });
  /* the same operator or place written two ways becomes one */
  [C, A].forEach(function (x) { x.rows.forEach(function (r) { ["operator", "place"].forEach(function (k) { var y = k + key(r[k]); if (names[y] === undefined) names[y] = r[k]; r[k] = names[y]; }); }); });
  /* the operators' side, by operator, district and place */
  var S = {}, opsIn = {}, odd = 0, cells = [];
  C.rows.forEach(function (r) { var res = result(r.result); if (res === "odd") { odd++; res = UNK; }
    var g = key(r.operator) + "|" + key(r.district) + "|" + key(r.place), s = S[g] || (S[g] = { op: r.operator, d: r.district, place: r.place, sent: 0, notsent: 0, out: 0, unknown: 0, known: 0, bad: [] });
    s[res]++; var known = !!r.known && !/^(ready|no|none|-)$/i.test(r.known); if (res === "notsent" || res === "out") { s.bad.push(r.cell); if (known) s.known++; }
    cells.push({ op: r.operator, d: r.district, place: r.place, cell: r.cell, tech: r.tech || "", res: res, known: known ? r.known : "" }); opsIn[key(r.operator)] = r.operator; });
  if (odd) notes.push(odd + (odd === 1 ? " cell has a result" : " cells have results") + " this page can't read. Use sent, not sent or off air. Counted as no record.");
  var out = {}, noPlan = {}, early = 0, empty = 0;
  function dist(name) { var k = key(name); if (!D[k]) { var p = plan[k]; if (!p) noPlan[name] = 1; D[k] = { name: p ? p.name : name, people: p ? p.people : null, sent: p ? p.sent : null, id: p ? p.id : "", asked: 0, yes: 0, no: 0, unsure: 0, why: {}, delays: [], und: 0, undAsked: 0, other: 0, otherAsked: 0, places: {}, cells: 0, cellsSent: 0 }; } return D[k]; }
  Object.keys(plan).forEach(function (k) { dist(plan[k].name); });
  cells.forEach(function (c) { var d = dist(c.d); if (c.res !== UNK) { d.cells++; if (c.res === "sent") d.cellsSent++; } });
  var clash = {}, still = {}, noRec = {}, people = [];
  A.rows.forEach(function (r) {
    if (!r.district) { empty++; return; }
    var d = dist(r.district), got = yn(r.got), has = yn(r.has), pl = d.places[key(r.place)] || (d.places[key(r.place)] = { name: r.place || "not stated", asked: 0, yes: 0, no: 0 }), s = S[key(r.operator) + "|" + key(r.district) + "|" + key(r.place)], tot = s ? s.sent + s.notsent + s.out : 0, w = null, g = r.operator + "|" + d.name + "|" + r.place;
    if (has === "no") got = "no"; /* no phone: missed by phone, whatever was heard elsewhere */
    d.asked++; pl.asked++;
    if (got === UNK) { d.unsure++; return; }
    if (got === "yes") { d.yes++; pl.yes++;
      var u = yn(r.understood); if (u !== UNK) { d.undAsked++; if (u === "yes") d.und++; }
      var t = r.at ? mins(r.at) : null, s0 = d.sent, dl = null; if (t !== null && s0 !== null) { dl = typeof t === "object" ? t.t - (typeof s0 === "object" ? s0.t : ((s0 % 1440) + 1440) % 1440) : typeof s0 === "object" ? null : t - s0; if (dl !== null) { if (dl < 0 || dl > 180) early++; else d.delays.push(dl); } }
      if (s && tot && !s.sent && !s.unknown) clash[g] = (clash[g] || 0) + 1;
      return; }
    d.no++; pl.no++;
    var on = yn(r.on), sig = yn(r.signal), set = setting(r.set);
    if (has === "no") w = "nophone";
    else if (on === "no") w = "off";
    else if (sig === "no") w = s && s.out && s.out === tot && !s.unknown ? "cellout" : "nosignal";
    else if (s && tot && !s.sent && !s.unknown) w = "notsent";
    else if (set === "none") w = "cannot";
    else if (set === "off") w = "optout";
    else if (!s || !tot) { w = "norecord"; }
    else if (has === UNK || on === UNK || sig === UNK || set === UNK) w = "notasked";
    else if (s.sent < tot || s.unknown) w = "partsent";
    else w = "unsolved";
    if ((!s || !tot) && has !== "no") noRec[g] = (noRec[g] || 0) + 1;
    if (w === "unsolved") still[g] = (still[g] || 0) + 1;
    d.why[w] = (d.why[w] || 0) + 1; var o = yn(r.other); if (o !== UNK) { d.otherAsked++; if (o === "yes") d.other++; }
    people.push({ d: d.name, place: r.place, op: r.operator, w: w });
  });
  if (empty) notes.push(empty + (empty === 1 ? " answer names" : " answers name") + " no district and could not be used.");
  if (early) notes.push(early + (early === 1 ? " arrival time is" : " arrival times are") + " before the test or more than 3 hours after it. Not used for the delay.");
  var lost = Object.keys(noPlan); if (lost.length && inp.plan) notes.push("Not in the test plan: " + lost.join(", ") + ". Shown without people or delay. Check the spelling.");
  var L = Object.keys(D).map(function (k) { var d = D[k], n = d.yes + d.no; d.n = n; d.share = n ? d.yes / n : null; d.r = range(d.yes, n, like); d.half = (d.r[1] - d.r[0]) / 2; d.few = !n || d.half > wide; d.delay = median(d.delays); d.top = ORDER.filter(function (w) { return d.why[w]; }).sort(function (a, b) { return d.why[b] - d.why[a] || ORDER.indexOf(a) - ORDER.indexOf(b); })[0] || null; d.placeList = Object.keys(d.places).map(function (p) { return d.places[p]; }).sort(function (a, b) { return (a.yes / ((a.yes + a.no) || 1)) - (b.yes / ((b.yes + b.no) || 1)) || (a.name < b.name ? -1 : 1); }); return d; });
  L.sort(function (a, b) { return (a.n ? 0 : 1) - (b.n ? 0 : 1) || a.share - b.share || (a.name < b.name ? -1 : 1); });
  var asked = L.filter(function (d) { return d.n; }); if (!asked.length) throw Bad("No answer says yes or no under “received”. Without that, nobody can be counted as reached or missed.");
  var yes = 0, no = 0, unsure = 0, all = {}, ownN = { O: 0, R: 0, E: 0 };
  L.forEach(function (d) { yes += d.yes; no += d.no; unsure += d.unsure; ORDER.forEach(function (w) { if (d.why[w]) { all[w] = (all[w] || 0) + d.why[w]; ownN[WHY[w].o] += d.why[w]; } }); });
  var fair = asked.filter(function (d) { return !d.few; }), low = fair[0] || null, same = low ? fair.slice(1).filter(function (d) { return d.r[0] <= low.r[1]; }).map(function (d) { return d.name; }) : [];
  var hasPeople = asked.every(function (d) { return d.people !== null && d.people > 0; }), ppl = asked.reduce(function (a, d) { return a + (d.people || 0); }, 0), weighted = hasPeople ? asked.reduce(function (a, d) { return a + d.people * d.share; }, 0) / ppl : null;
  var est = {}; if (hasPeople) asked.forEach(function (d) { ORDER.forEach(function (w) { if (d.why[w]) est[w] = (est[w] || 0) + d.people * d.why[w] / d.n; }); });
  function lst(o) { return Object.keys(o).map(function (g) { var p = g.split("|"); return { op: p[0], d: p[1], place: p[2], n: o[g] }; }).sort(function (a, b) { return b.n - a.n || (a.d + a.place < b.d + b.place ? -1 : 1); }); }
  var whys = ORDER.filter(function (w) { return all[w]; }).map(function (w) {
    var where = {}; people.forEach(function (p) { if (p.w === w) { var g = WHY[w].o === "O" ? p.d + ", " + p.place + ", " + p.op : p.d + ", " + p.place; where[g] = (where[g] || 0) + 1; } });
    var wl = Object.keys(where).map(function (g) { return { t: g, n: where[g] }; }).sort(function (a, b) { return b.n - a.n || (a.t < b.t ? -1 : 1); });
    return { w: w, n: all[w], share: all[w] / no, est: est[w] || null, where: wl, sure: SURE[w] }; }).sort(function (a, b) { return b.n - a.n || ORDER.indexOf(a.w) - ORDER.indexOf(b.w); });
  var ids = {}; L.forEach(function (d) { (d.id.match(/\d{4}/g) || []).forEach(function (i) { ids[i] = 1; }); });
  var testOnly = Object.keys(ids).filter(function (i) { return ["4380", "4381", "4393", "4394", "4398", "4399"].indexOf(i) >= 0; });
  if (testOnly.length && testOnly.length === Object.keys(ids).length) notes.push("The test used message identifier " + testOnly.join(", ") + ", a kind kept for tests. A phone shows it only when its owner chose to receive tests, so a real warning, sent under another identifier, could reach more phones than this.");
  var known = 0, badCells = 0; cells.forEach(function (c) { if (c.res === "notsent" || c.res === "out") { badCells++; if (c.known) known++; } });
  return { d: L, yes: yes, no: no, unsure: unsure, n: yes + no, asked: yes + no + unsure, share: yes / (yes + no), phones: yes + no - (all.nophone || 0), r: range(yes, yes + no, like), weighted: weighted, people: hasPeople ? ppl : null, why: whys, own: ownN, low: low, same: same, clash: lst(clash), still: lst(still), noRec: lst(noRec), cells: cells, badCells: badCells, known: known, notes: notes, like: like, wide: wide, settled: whys.reduce(function (a, x) { return a + (x.sure ? x.n : 0); }, 0) };
}
/* what is wrong in the operators' list, for the readiness check: cell and whether it sent */
function backCells(R) { return [["cell", "district", "place", "operator", "technology", "broadcast_test"]].concat(R.cells.map(function (c) { return [c.cell, c.d, c.place, c.op, c.tech, c.res === "sent" ? "sent" : c.res === UNK ? "" : "not sent"]; })); }
function outCsv(rows) { return "\uFEFF" + rows.map(function (r) { return r.map(function (v) { v = v === null || v === undefined ? "" : String(v); if (typeof v === "string" && /^[=+\-@\t\r]/.test(v) && !/^-?\d+(\.\d+)?$/.test(v)) v = "'" + v; return /[",\n;]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(","); }).join("\r\n") + "\r\n"; }

/* made-up test in the six invented districts of the readiness sample */
function sample() {
  var a = 81173; function r() { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  var OP = ["Operator A", "Operator B", "Operator C"], T = [["Lakeside", 121927, ["Harbour", "Fish market", "Upper Lakeside", "Ferry road"], {}], ["Capital", 149291, ["Old town", "Bus park", "Stadium", "East gate"], { off: 0.21 }], ["North Hills", 115649, ["Ridge", "Tea estate", "Mission", "Quarry"], { sig: 0.24, off: 0.08 }], ["River Plain", 152306, ["Lower bank", "Rice store", "Ferry stage", "Bridge"], {}], ["Border East", 107433, ["Customs post", "Camp road", "Cattle market", "Two springs"], { nop: 0.17, none: 0.2 }], ["South Valley", 98992, ["Mill", "Clinic", "School hill", "Forest edge"], { und: 0.62 }]];
  var plan = ["district,people,sent_at,message_id"], cells = ["operator,district,place,cell,technology,result,known_before"], ans = ["district,place,operator,has_phone,phone_on,had_signal,alerts_setting,received,received_at,understood,warned_another_way"], n = 0;
  T.forEach(function (t, i) { var start = 600 + i * 15; plan.push([t[0], t[1], "2026-11-18 " + ("0" + (start / 60 | 0)).slice(-2) + ":" + ("0" + start % 60).slice(-2), "4371"].join(","));
    var st = {}; t[2].forEach(function (p, j) { OP.forEach(function (o, k) { if (i === 3 && k === 2 && j > 1) { st[p + o] = "gone"; return; } /* River Plain: Operator C sent no record for two places */
        var m = 2 + (r() < 0.5 ? 1 : 0), good = 0; for (var c = 0; c < m; c++) { n++; var res = "sent", kn = "";
          if (i === 4 && k === 1 && j < 2) { res = "not sent"; kn = j ? "" : "switched off"; } /* Border East: Operator B, two places */
          else if (i === 2 && k === 0 && j === 3) res = "off air"; /* North Hills: Operator A mast down */
          else if (i === 0 && k === 0 && j === 3) res = "not sent"; /* Lakeside: the record says not sent, people received it */
          else if (i === 5 && k === 1 && j === 0 && c === 0) res = "not sent";
          else if (r() < 0.03) res = "not sent";
          if (res === "sent") good++; cells.push([o, t[0], p, "C" + ("000" + n).slice(-4), r() < 0.4 ? "2G" : r() < 0.85 ? "4G" : "5G", res, kn].join(",")); }
        st[p + o] = i === 0 && k === 0 && j === 3 ? "wrong" : good === 0 ? "none" : good < m ? "part" : "all"; }); });
    var many = [204, 236, 196, 212, 220, 64][i];
    for (var x = 0; x < many; x++) { var q = t[3], p = t[2][x % 4], u = r(), o = OP[u < 0.45 ? 0 : u < 0.8 ? 1 : 2], S = st[p + o], row = [t[0], p, "", "yes", "", "", "", "", "", "", ""];
      function other() { return r() < 0.32 ? "yes" : "no"; }
      if (r() < (q.nop || 0.06)) { row[3] = "no"; row[7] = "no"; row[10] = other(); ans.push(row.join(",")); continue; }
      row[2] = o; row[4] = r() < 0.07 ? "no" : "yes"; if (row[4] === "no") { row[6] = "not checked"; row[7] = "no"; row[10] = other(); ans.push(row.join(",")); continue; }
      var down = i === 2 && o === OP[0] && p === "Quarry"; row[5] = r() < (down ? 0.75 : q.sig || 0.04) ? "no" : "yes"; if (row[5] === "no") { row[6] = "on"; row[7] = "no"; row[10] = other(); ans.push(row.join(",")); continue; }
      var z = r(); row[6] = z < (q.none || 0.08) ? "no such setting" : z < (q.none || 0.08) + (q.off || 0.07) ? "off" : z > 0.985 ? "not checked" : "on";
      var ok = row[6] === "on" || row[6] === "not checked", pr = S === "none" ? 0 : S === "part" ? 0.7 : 0.965, h = r();
      if (ok && h < pr) { row[7] = r() < 0.03 ? "not sure" : "yes"; if (row[7] === "yes") { var tm = start + Math.floor(-Math.log(1 - r()) * 2.2); row[8] = ("0" + (tm / 60 | 0)).slice(-2) + ":" + ("0" + tm % 60).slice(-2); row[9] = r() < (q.und || 0.93) ? "yes" : "no"; } } else { row[7] = "no"; row[10] = other(); }
      ans.push(row.join(",")); } });
  return { plan: plan.join("\n"), cells: cells.join("\n"), answers: ans.join("\n") };
}
var FORMS = { plan: "district,people,sent_at,message_id\n", cells: "operator,district,place,cell,technology,result,known_before\n", answers: "district,place,operator,has_phone,phone_on,had_signal,alerts_setting,received,received_at,understood,warned_another_way\n" };
var api = { WHY: WHY, ORDER: ORDER, OWN: OWN, csv: csv, run: run, range: range, ask: ask, sample: sample, FORMS: FORMS, backCells: backCells, outCsv: outCsv, key: key };
if (typeof module !== "undefined" && module.exports) module.exports = api; else root.DWT = api;
})(typeof self !== "undefined" ? self : this);
