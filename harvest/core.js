/* Was My Harvest Paid Right? All the reading and adding up, no page code. Dates are whole days (days since 1 Jan 1970, UTC). */
(function(g){
"use strict";
var DAY = 86400000;
var MON = ["January","February","March","April","May","June","July","August","September","October","November","December"];
/* month names a slip may use: English, French, Kinyarwanda, Swahili */
var MW = {};
[["jan","january","janvier","janv","mutarama","januari"],["feb","february","fevrier","fev","gashyantare","februari"],["mar","march","mars","werurwe","machi"],
 ["apr","april","avril","avr","mata","aprili"],["may","mai","gicurasi","mei"],["jun","june","juin","kamena","juni"],["jul","july","juillet","juil","nyakanga","julai"],
 ["aug","august","aout","kanama","agosti"],["sep","sept","september","septembre","nzeri","septemba"],["oct","october","octobre","ukwakira","oktoba"],
 ["nov","november","novembre","ugushyingo","novemba"],["dec","december","decembre","ukuboza","desemba"]].forEach(function(l, i){ l.forEach(function(w){ MW[w] = i + 1; }); });
function plain(s){ return String(s == null ? "" : s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); }
function tidy(s){ return String(s == null ? "" : s).normalize("NFC").replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, "").replace(/[\u00a0\u202f\t ]+/g, " ").trim(); }
function toDay(y, m, d){ var t = Date.UTC(y, m - 1, d), x = new Date(t); return x.getUTCFullYear() === y && x.getUTCMonth() === m - 1 && x.getUTCDate() === d ? Math.round(t / DAY) : null; }
function parts(n){ var x = new Date(n * DAY); return {y:x.getUTCFullYear(), m:x.getUTCMonth() + 1, d:x.getUTCDate()}; }
function iso(n){ var p = parts(n); return p.y + "-" + String(p.m).padStart(2, "0") + "-" + String(p.d).padStart(2, "0"); }
function sayDate(n, year){ if(n == null) return "no date"; var p = parts(n); return p.d + " " + MON[p.m - 1] + (year ? " " + p.y : ""); }
function shortDate(n){ if(n == null) return "no date"; var p = parts(n); return p.d + " " + MON[p.m - 1].slice(0, 3); }
/* a slip is in the past: without a year, take the latest year that is not after today */
function guessYear(m, d, today){ for(var y = parts(today).y; y > 1990; y--){ var n = toDay(y, m, d); if(n != null && n <= today) return y; } return parts(today).y; }
function yr(s){ if(!s) return 0; var y = +String(s).replace("'", ""); return y < 100 ? 2000 + y : y; }

/* ---------- numbers ---------- */
function qty(s){ s = s.replace(/\s/g, ""); if(/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) return +s.replace(/,/g, ""); return +s.replace(",", "."); }
function cash(s){ s = String(s).trim(); if(/^\d{1,3}([ ,.'\u00a0\u202f]\d{3})+([.,]\d{1,2})?$/.test(s)){ var m = /([.,]\d{1,2})$/.exec(s), t = ""; if(m && !/[ ,.']\d{3}$/.test(s)){ t = "." + m[1].slice(1); s = s.slice(0, -m[1].length); } return +(s.replace(/[^\d]/g, "") + t); } s = s.replace(/[ \u00a0\u202f]/g, ""); return /^\d+([.,]\d+)?$/.test(s) ? +s.replace(",", ".") : NaN; }
var N = "\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:[.,]\\d+)?", MONEY = "\\d{1,3}(?:[ ,.'\\u00a0\\u202f]\\d{3})+(?:[.,]\\d{1,2})?(?!\\d)|\\d+(?:[.,]\\d{1,2})?(?!\\d)";
var CUR = "rwf|frw|rf|kes|kshs?|ugx|ush|tzs|tshs?|bif|fbu|etb|birr|usd|cfa|fcfa|xof|xaf|ngn|ghs|zmw|mwk|frs";

/* ---------- the date on a slip ---------- */
var MWORDS = Object.keys(MW).sort(function(a, b){ return b.length - a.length; }).join("|").replace(/fevrier/g, "f[eé]vrier").replace(/fev(?!r)/g, "f[eé]v").replace(/aout/g, "ao[uû]t").replace(/decembre/g, "d[eé]cembre");
var RX_ISO = /(?<![\d\/.\-])(\d{4})[\/.\-](\d{1,2})[\/.\-](\d{1,2})(?!\d|[\/.\-]\d)/g;
var RX_NUM = /(?<![\d\/.,\-])(\d{1,2})([\/\-.])(\d{1,2})\2(\d{4}|\d{2})(?!\d|[\/.\-]\d)|(?<![\d\/.,\-])(\d{1,2})([\/\-])(\d{1,2})(?!\d|[\/.\-]\d)/g;
var RX_DM = new RegExp("(?<![\\d\\p{L}.,])(\\d{1,2})(?:st|nd|rd|th|er)?[ \\-/]*(?:of |de )?(" + MWORDS + ")(?!\\p{L})\\.?(?:[ ,\\-/]*((?:19|20)\\d\\d|'\\d\\d)(?!\\d))?", "giu");
var RX_MD = new RegExp("(?<!\\p{L})(" + MWORDS + ")\\.?[ \\-/]*(\\d{1,2})(?:st|nd|rd|th)?(?![\\d\\p{L}]|[.,]\\d)(?:,? *((?:19|20)\\d\\d)(?!\\d))?", "giu");
var RX_DOT = /(?<![\d\/.,\-])(\d{1,2})\.(\d{2})(?![\d.]| ?(?:kgs?|kilos?|l|lit(?:re|er)s?)\b)/i;
function findDates(line, o){
  var out = [], bad = [];
  function put(m, n, sw){ if(n != null){ var y = parts(n).y; if(y >= 2010 && y <= 2045){ out.push({n:n, swapped:!!sw}); return " \u0001" + (out.length - 1) + "\u0001 "; } } bad.push(m.trim()); return " \u0002 "; }
  function two(a, b, y){ function mk(d, m){ return m < 1 || m > 12 ? null : toDay(y || guessYear(m, d, o.today), m, d); } var p = o.monthFirst ? mk(b, a) : mk(a, b); if(p != null) return [p, false]; if((o.monthFirst ? a : b) > 12){ p = o.monthFirst ? mk(a, b) : mk(b, a); if(p != null) return [p, true]; } return [null, false]; }
  var s = line.replace(RX_ISO, function(m, y, a, b){ return put(m, toDay(+y, +a, +b)); });
  s = s.replace(RX_NUM, function(m, a, x, b, y, c, x2, d){ var r = a ? two(+a, +b, yr(y)) : two(+c, +d, 0); return put(m, r[0], r[1]); });
  function words(rx, di, mi, yi){ s = s.replace(rx, function(){ var a = arguments, m = MW[plain(a[mi])], d = +a[di]; return put(a[0], toDay(yr(a[yi]) || guessYear(m, d, o.today), m, d)); }); }
  words(RX_DM, 1, 2, 3); words(RX_MD, 2, 1, 3);
  if(!out.length && !bad.length){ var m = RX_DOT.exec(s); if(m && /\d/.test(s.replace(m[0], ""))){ var r = two(+m[1], +m[2], 0); if(r[0] != null) s = s.replace(m[0], put(m[0], r[0], r[1])); } }
  return {text:s, dates:out, bad:bad};
}

/* ---------- the slips ---------- */
var UNIT = "kgs?|kilos?|kilogram(?:me)?s?|ibiro|l|lt|lit(?:re|er)s?|litiro";
function readSlips(text, o){
  o = o || {}; var today = o.today != null ? o.today : Math.floor(Date.now() / DAY), oo = {today:today, monthFirst:!!o.monthFirst}, base = o.price || 0;
  var slips = [], skipped = [], notes = [], swapped = 0, seen = new Map();
  String(text || "").replace(/\r\n?/g, "\n").split("\n").forEach(function(raw){
    var l = tidy(raw); if(!l) return; var show = l.length > 70 ? l.slice(0, 67) + "..." : l, f = findDates(l, oo);
    if(f.bad.length && !f.dates.length){ skipped.push({line:show, why:"“" + f.bad[0] + "” is not a date in the calendar"}); return; }
    /* several slips on one line: cut where each date starts, or after each date when the kilos come first */
    var bits = [f.text], nd = f.dates.length;
    if(nd > 1){ var lead = f.text.split("\u0001")[0]; bits = /\d/.test(lead) ? f.text.match(/[^\u0001]*\u0001\d+\u0001/g) : f.text.match(/\u0001\d+\u0001[^\u0001]*/g); }
    bits.forEach(function(b){
      var dm = /\u0001(\d+)\u0001/.exec(b), d = dm ? f.dates[+dm[1]] : null, s = b.replace(/\u0001\d+\u0001|\u0002/g, " | ").replace(/(?:\bno\.?|\bnr\.?|#|\bslip|\breceipt|\bn°)\s*:?\s*\d+/gi, " ");
      s = s.replace(/(?:\bat\s+)?\b\d{1,2}[:h]\d{2}\b(?:\s*[ap]m\b)?/gi, " ");
      var q = null, p = null, m, over = 0;
      s = s.replace(new RegExp("(?:@|x|\\*|\\bat\\b)\\s*(" + N + ")(?:\\s*(?:" + CUR + "))?(?:\\s*(?:/|per)\\s*(?:" + UNIT + "))?|(" + N + ")\\s*(?:" + CUR + ")?\\s*(?:/|per)\\s*(?:" + UNIT + ")\\b", "i"), function(x, a, c){ p = cash(a || c); return " | "; });
      m = new RegExp("(?<![\\d.,])(" + N + ")\\s*(?:" + UNIT + ")(?!\\p{L})|(?:" + UNIT + ")\\s*[:=]?\\s*(" + N + ")", "iu").exec(s);
      if(m){ q = qty(m[1] || m[2]); s = s.replace(m[0], " | "); }
      var rest = (s.match(new RegExp("(?<![\\d.,\\p{L}])(?:" + N + ")(?![\\p{L}])", "gu")) || []);
      if(q == null && rest.length) q = qty(rest.shift());
      if(p == null && rest.length){ var c = cash(rest[0]); if(base ? c >= base * .3 && c <= base * 3 : c >= 5){ p = c; rest.shift(); } }
      rest = rest.filter(function(r){ var c = cash(r), pp = p || base; return !(pp && q && Math.abs(c - q * pp) <= 1); });   /* the amount the slip already prints */
      if(!(q > 0)){ skipped.push({line:show, why:/\d/.test(l) ? "no weight found in it" : "no number in it"}); return; }
      if(rest.length) notes.push({line:show, why:"“" + rest[0] + "” was not used"});
      if(d && d.swapped) swapped++;
      var it = {day:d ? d.n : null, q:Math.round(q * 1000) / 1000, p:p > 0 ? p : null, i:slips.length}, k = it.day + "|" + it.q;
      if(it.day != null && seen.has(k)) notes.push({line:show, why:"the same day and weight are there twice. If it is one slip, take one line out"}); seen.set(k, 1);
      if(it.day != null && it.day > today) notes.push({line:show, why:sayDate(it.day, true) + " is still to come. Check the date"});
      slips.push(it);
    });
  });
  slips.sort(function(a, b){ return (a.day == null) - (b.day == null) || a.day - b.day || a.i - b.i; });
  return {slips:slips, skipped:skipped, notes:notes, swapped:swapped, undated:slips.filter(function(s){ return s.day == null; }).length};
}

/* ---------- what was taken off, and what came ---------- */
function readDeductions(text){
  var out = [], skipped = [];
  String(text || "").replace(/\r\n?/g, "\n").split(/\n|;|, (?=\D)/).forEach(function(raw){
    var l = tidy(raw); if(!l || /^(none|no|nothing|0)$/i.test(l)) return;
    var m, name = function(x){ return tidy(l.replace(x, " ").replace(new RegExp("\\b(?:" + CUR + ")\\b", "gi"), " ")).replace(/^[\s:=\-,]+|[\s:=\-,]+$/g, "").slice(0, 40) || "Deduction"; };
    if((m = /(\d+(?:[.,]\d+)?)\s*%/.exec(l))){ var v = +m[1].replace(",", "."); if(v > 0 && v < 100){ out.push({name:name(m[0]), kind:"pct", v:v}); return; } }
    if((m = new RegExp("(" + MONEY + ")\\s*(?:" + CUR + ")?\\s*(?:/|per|a)\\s*(?:" + UNIT + ")\\b", "i").exec(l)) && cash(m[1]) > 0){ out.push({name:name(m[0]), kind:"per", v:cash(m[1])}); return; }
    if((m = new RegExp("(?<![\\d.,])(?:" + MONEY + ")").exec(l)) && cash(m[0]) > 0){ out.push({name:name(m[0]), kind:"flat", v:cash(m[0])}); return; }
    skipped.push({line:l.slice(0, 70), why:"no amount in it"});
  });
  return {list:out, skipped:skipped};
}
/* the amounts that came in: "You have received 71,250 RWF from ...". Balances and fees in the same message are left out. */
function readPaid(text){
  var t = String(text || "").replace(/\r\n?/g, "\n"), out = [], rx = new RegExp("(?<![\\d.,\\p{L}])(?:(?:" + CUR + ")\\.?[ :]*(" + MONEY + ")|(" + MONEY + ")\\s*(?:" + CUR + ")(?!\\p{L}))", "giu"), m, skip = 0, cur = "";
  while((m = rx.exec(t))){
    var before = plain(t.slice(Math.max(0, m.index - 48), m.index)).replace(/\s+/g, " "), v = cash(m[1] || m[2]);
    if(/(balance|solde|asigaye|usigaranye|baki|salio|fees?|frais|charges?|serivisi|cost|tax|limit)[^.\d\n]{0,18}$/.test(before)){ skip++; continue; }
    if(v > 0){ out.push(v); var c = /[a-z]+/i.exec(m[0].replace(/[\d.,]/g, " ")); if(c && !cur) cur = c[0].toUpperCase(); }
  }
  if(!out.length && !skip) t.split("\n").forEach(function(l){ l = tidy(l); if(!l) return; var a = l.match(new RegExp("(?<![\\d.,\\p{L}\\/\\-])(?:" + MONEY + ")(?![\\/\\-:]\\d)", "gu")) || []; a = a.map(cash).filter(function(v){ return v > 0; }); if(a.length === 1) out.push(a[0]); else if(a.length > 1) skip++; });
  return {amounts:out, total:out.length ? out.reduce(function(a, b){ return a + b; }, 0) : null, unclear:!out.length && !!t.trim(), currency:cur === "FRW" || cur === "RF" ? "RWF" : cur};
}

/* ---------- the sum, and what could fill the gap ---------- */
function work(slips, o){
  /* o:{price, deductions, paid, product, currency} */
  var price = o.price || 0, D = o.deductions || [], pct = 0, per = 0, flat = 0; D.forEach(function(d){ if(d.kind === "pct") pct += d.v / 100; else if(d.kind === "per") per += d.v; else flat += d.v; });
  var S = slips.map(function(s){ var p = s.p || price; return {day:s.day, q:s.q, p:p, own:!!s.p && s.p !== price, v:s.q * p}; });
  var K = 0, gross = 0; S.forEach(function(s){ K += s.q; gross += s.v; }); K = Math.round(K * 1000) / 1000;
  var ded = D.map(function(d){ return {name:d.name, kind:d.kind, v:d.v, amount:d.kind === "pct" ? gross * d.v / 100 : d.kind === "per" ? K * d.v : d.v}; }), off = ded.reduce(function(a, d){ return a + d.amount; }, 0);
  var due = gross - off, r = {slips:S, n:S.length, kilos:K, gross:gross, deductions:ded, off:off, due:due, paid:o.paid == null ? null : o.paid, gap:null, fits:[], state:"open", price:price, noPrice:S.some(function(s){ return !s.p; })};
  if(o.paid == null || !S.length || r.noPrice) return r;
  var gap = due - o.paid; r.gap = gap; r.near = 1 + S.length * .5; r.unit = o.paid % 100 === 0 ? 100 : o.paid % 50 === 0 ? 50 : o.paid % 10 === 0 ? 10 : 1;
  if(Math.abs(gap) <= r.near){ r.state = "agree"; return r; }
  r.state = gap > 0 ? "short" : "over";
  r.fits = explain(r, gap, pct, per, price); return r;
}
function digitsSwapped(q){ /* neighbouring digits changed places, the point stays where it is */
  var s = String(q), dot = s.indexOf("."), d = s.replace(".", ""), out = [];
  for(var i = 0; i + 1 < d.length; i++) if(d[i] !== d[i + 1]){ var e = d.slice(0, i) + d[i + 1] + d[i] + d.slice(i + 2); var w = dot < 0 ? +e : +(e.slice(0, dot) + "." + e.slice(dot)); if(w > 0) out.push(w); }
  return out;
}
function explain(r, gap, pct, per, price){
  var S = r.slips, n = S.length, short = gap > 0, A = Math.abs(gap), F = [], EX = 1.001, tolN = Math.max(r.near, r.unit);
  function net(q, p){ return q * p * (1 - pct) - q * per; }
  /* off: how far from the gap. exact when it is within one unit of money */
  function add(kind, rank, off, x){ off = Math.abs(off); if(off <= tolN) F.push(Object.assign({kind:kind, rank:rank, off:off, exact:off <= EX}, x)); }
  var val = S.map(function(s){ return net(s.q, s.p); });
  /* one slip left out (or counted twice) */
  var by = new Map(); val.forEach(function(v, i){ if(Math.abs(v - A) <= tolN){ var k = Math.round(v); if(!by.has(k)) by.set(k, []); by.get(k).push(i); } });
  by.forEach(function(ix){ add(short ? "one" : "twice", 1, val[ix[0]] - A, {slips:ix, amount:val[ix[0]]}); });
  /* an announced deduction taken twice (or not taken) */
  r.deductions.forEach(function(d, k){ add(short ? "ded2" : "ded0", 2, d.amount - A, {ded:k, amount:d.amount}); });
  /* every weight cut down to whole kilos */
  if(short){ var fr = 0, c = 0; S.forEach(function(s){ var f = s.q - Math.floor(s.q + 1e-9); if(f > 1e-9){ fr += net(f, s.p); c++; } }); if(c) add("floor", 3, fr - A, {count:c, amount:fr}); }
  /* another price: for all, from a day on, or up to a day. Only slips at the usual price, only round prices within 40% of it; a change on a day has to fit exactly */
  var days = [], cum = [0]; S.forEach(function(s, i){ cum.push(cum[i] + (s.own ? 0 : s.q)); if(i && s.day != null && s.day !== S[i - 1].day) days.push(i); });
  function priceOf(q, kind, rank, x){ if(!(q > 0)) return; var part = kind !== "price", step = part ? 10 : 5, p = Math.round((price - gap / (q * (1 - pct))) / step) * step; if(p === price || p < price * .6 || p > price * 1.5) return; if(part && Math.abs((price - p) * q * (1 - pct) - gap) > EX) return; add(kind, rank, (price - p) * q * (1 - pct) - gap, Object.assign({price:p, kilos:q}, x)); }
  priceOf(cum[n], "price", 4, {});
  days.forEach(function(i){ priceOf(cum[n] - cum[i], "from", 6, {at:i}); priceOf(cum[i], "until", 6, {at:i}); });
  /* two neighbouring digits of one weight changed places */
  var sw = new Map(); S.forEach(function(s, i){ digitsSwapped(s.q).forEach(function(w){ var d = val[i] - net(w, s.p) - gap; if(Math.abs(d) <= tolN){ var k = s.q + ">" + w; if(!sw.has(k)) sw.set(k, {ix:[], w:w, d:d}); sw.get(k).ix.push(i); } }); });
  sw.forEach(function(x){ add("swap", 5, x.d, {slips:x.ix, wrote:x.w}); });
  /* something taken off that was not announced: only when it is a round sum or a round share */
  if(short){ if(Math.abs(gap / 500 - Math.round(gap / 500)) * 500 <= EX && gap >= 500 && gap <= r.gross * .4) add("more", 7, 0, {amount:Math.round(gap)}); var sh = Math.round(gap / r.gross * 200) / 2; if(sh > 0 && sh <= 40 && Math.abs(r.gross * sh / 100 - gap) <= EX) add("share", 7, r.gross * sh / 100 - gap, {pct:sh}); }
  /* two slips left out */
  if(short && n > 1){
    var o = val.map(function(v, i){ return [v, i]; }).sort(function(a, b){ return a[0] - b[0]; }), pairs = [], many = 0, i = 0, j;
    for(i = 0; i < n && many < 2000; i++){ var lo = i + 1, hi = n; while(lo < hi){ var m = (lo + hi) >> 1; if(o[m][0] < A - tolN - o[i][0]) lo = m + 1; else hi = m; } for(j = lo; j < n && o[j][0] + o[i][0] <= A + tolN; j++){ many++; if(pairs.length < 400) pairs.push([Math.min(o[i][1], o[j][1]), Math.max(o[i][1], o[j][1]), o[i][0] + o[j][0]]); } }
    pairs.sort(function(a, b){ return Math.abs(a[2] - A) - Math.abs(b[2] - A) || a[0] - b[0] || a[1] - b[1]; });
    var ex = pairs.filter(function(p){ return Math.abs(p[2] - A) <= EX; }), use = ex.length ? ex : pairs;
    if(use.length) add("two", 8, use[0][2] - A, {pairs:use.slice(0, 12), count:ex.length && many < 2000 ? ex.length : many, amount:use[0][2]});
  }
  F.sort(function(a, b){ return b.exact - a.exact || a.rank - b.rank || a.off - b.off; });
  /* near ones only when nothing fits exactly */
  if(F.some(function(f){ return f.exact; })) F = F.filter(function(f){ return f.exact; }); else F.sort(function(a, b){ return a.off - b.off || a.rank - b.rank; });
  return F;
}

/* ---------- words ---------- */
function fmt(v){ var r = Math.round(v * 100) / 100; return Math.abs(r) >= 1000 || r === Math.round(r) ? Math.round(r).toLocaleString("en-US") : r.toLocaleString("en-US"); }
function fq(v){ return (Math.round(v * 1000) / 1000).toLocaleString("en-US"); }
function say(f, r, o){
  /* {head, ask}: one line for the page, one for the letter */
  var u = o.unit || "kg", c = o.currency || "", one = u === "kg" ? "kilo" : "litre", yrs = new Set(r.slips.filter(function(s){ return s.day != null; }).map(function(s){ return parts(s.day).y; })), Y = yrs.size > 1;
  function slip(i){ var s = r.slips[i]; return s.day == null ? fq(s.q) + " " + u + " (no date)" : sayDate(s.day, Y) + " (" + fq(s.q) + " " + u + ")"; }
  function D(i){ return sayDate(r.slips[i].day, Y); }
  function or(a){ return a.length > 3 ? a.slice(0, 3).join(", or ") + ", or " + (a.length - 3) + " more" : a.join(", or "); }
  var a = f.slips ? f.slips.map(slip) : [];
  switch(f.kind){
    case "one": return {head:"One slip not counted: " + or(a), ask:"whether the slip of " + or(a) + " was counted. It is worth " + fmt(f.amount) + " " + c};
    case "twice": return {head:"One slip counted twice: " + or(a), ask:"whether the slip of " + or(a) + " was counted twice"};
    case "ded2": return {head:"“" + r.deductions[f.ded].name + "” taken off twice", ask:"whether “" + r.deductions[f.ded].name + "” (" + fmt(f.amount) + " " + c + ") was taken off twice"};
    case "ded0": return {head:"“" + r.deductions[f.ded].name + "” not taken off", ask:"whether “" + r.deductions[f.ded].name + "” (" + fmt(f.amount) + " " + c + ") still has to be taken off"};
    case "floor": return {head:"Weights cut down to whole " + (u === "kg" ? "kilos" : "litres") + " on " + f.count + (f.count === 1 ? " slip" : " slips"), ask:"whether the weights were counted in whole " + (u === "kg" ? "kilos" : "litres") + ", without the part after the point"};
    case "price": return {head:"A price of " + fmt(f.price) + " a " + one + ", not " + fmt(r.price), ask:"which price a " + one + " was used: " + fmt(f.price) + " " + c + " would give the amount I received (or " + fmt(Math.abs(r.price - f.price)) + " " + c + " a " + one + (f.price < r.price ? " taken off)" : " added)")};
    case "from": return {head:"A price of " + fmt(f.price) + " a " + one + " from " + D(f.at) + " on", ask:"whether the price a " + one + " changed to " + fmt(f.price) + " " + c + " from " + D(f.at) + " on"};
    case "until": return {head:"A price of " + fmt(f.price) + " a " + one + " before " + D(f.at), ask:"whether the price a " + one + " was " + fmt(f.price) + " " + c + " before " + D(f.at)};
    case "swap": return {head:"Digits changed places: " + or(a) + ", written as " + fq(f.wrote), ask:"whether the slip of " + or(a) + " was written down as " + fq(f.wrote) + " " + u};
    case "more": return {head:"Something else taken off: " + fmt(f.amount) + " " + c, ask:"whether another " + fmt(f.amount) + " " + c + " was taken off, and what it was for"};
    case "share": return {head:"Another " + f.pct + "% taken off", ask:"whether another " + f.pct + "% was taken off, and what it was for"};
    case "two": if(f.count > 3) return {head:"Two slips not counted: " + (f.count >= 2000 ? "very many" : f.count) + " pairs would fit, too many to point at one", ask:"whether two slips were left out"};
      return {head:"Two slips not counted: " + f.pairs.map(function(p){ return slip(p[0]) + " and " + slip(p[1]); }).join(", or "), ask:"whether two slips were left out: " + f.pairs.map(function(p){ return slip(p[0]) + " and " + slip(p[1]); }).join(", or ")};
  }
}
var CROP = {cherry:"coffee cherries", tea:"tea leaf", milk:"milk", other:"my harvest"};
function span(r){ var d = r.slips.filter(function(s){ return s.day != null; }).map(function(s){ return s.day; }); if(!d.length) return ""; var a = d[0], b = d[d.length - 1], same = parts(a).y === parts(b).y; return a === b ? sayDate(a, true) : sayDate(a, !same) + " to " + sayDate(b, true); }
function floorNote(price, product, currency, r){ /* the 2026 minimum for ripe cherries, only where it applies */
  if(product !== "cherry" || !/^(rwf|frw|rf)$/i.test(currency || "") || !(price > 0) || price >= 750) return false;
  return r.slips.some(function(s){ return s.day != null && parts(s.day).y === 2026; });
}
function letter(r, o){
  var u = o.unit || "kg", c = o.currency || "", L = ["Hello,", "", "Could you help me check my payment for " + (CROP[o.product] || CROP.other) + (span(r) ? ", " + span(r) : "") + "?", ""];
  var mixed = r.slips.some(function(s){ return s.p !== r.slips[0].p; });
  L.push("My slips: " + r.n + ", " + fq(r.kilos) + " " + u + " in all");
  L.push(mixed ? "Each slip at its own price: " + fmt(r.gross) + " " + c : fq(r.kilos) + " " + u + " x " + fmt(r.slips[0] ? r.slips[0].p : r.price) + " " + c + " = " + fmt(r.gross) + " " + c);
  r.deductions.forEach(function(d){ L.push("Less " + d.name + (d.kind === "pct" ? " (" + d.v + "%)" : d.kind === "per" ? " (" + fmt(d.v) + " a " + (u === "kg" ? "kilo" : "litre") + ")" : "") + ": " + fmt(d.amount) + " " + c); });
  L.push("Expected: " + fmt(r.due) + " " + c, "Received: " + fmt(r.paid) + " " + c, "Difference: " + fmt(Math.abs(r.gap)) + " " + c + (r.gap > 0 ? " less" : " more") + " than expected", "");
  if(r.fits.length){ L.push("Could you please check:"); r.fits.slice(0, 2).forEach(function(f, i){ var a = say(f, r, o).ask; L.push((i + 1) + ". " + a[0].toUpperCase() + a.slice(1) + "."); }); L.push(""); }
  else L.push("Could you please show me how the amount was worked out?", "");
  L.push("The difference may have a good reason, and I may have missed something too. My slips are listed below.", "", "Thank you.", "", "Name: ____________________", "");
  r.slips.forEach(function(s){ L.push((s.day == null ? "no date" : sayDate(s.day, true)) + ": " + fq(s.q) + " " + u + (mixed ? " x " + fmt(s.p) : "") + " = " + fmt(s.v) + " " + c); });
  return L.join("\n");
}
function csv(r, o){
  function q(x){ x = String(x); if(/^[=+\-@]/.test(x)) x = "'" + x; return /[",\n]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; }
  function n(v){ return Math.round(v * 100) / 100; }
  var u = o.unit || "kg", c = o.currency || "", L = [["date", u, "price_" + c, "value_" + c]]; r.slips.forEach(function(s){ L.push([s.day == null ? "" : iso(s.day), s.q, s.p, n(s.v)]); });
  L.push(["total", r.kilos, "", n(r.gross)]); r.deductions.forEach(function(d){ L.push(["less " + d.name, "", "", n(d.amount)]); }); L.push(["expected", "", "", n(r.due)]); if(r.paid != null) L.push(["received", "", "", n(r.paid)], ["difference", "", "", n(r.gap == null ? 0 : r.gap)]);
  return "\ufeff" + L.map(function(l){ return l.map(q).join(","); }).join("\r\n") + "\r\n";
}
/* an invented season on an invented hill */
var SAMPLE = {today:toDay(2026, 6, 1), product:"cherry", price:750, currency:"RWF", unit:"kg", deductions:"Fertiliser 40,000",
  slips:["12/03 32 kg", "16/03 41.5 kg", "20/03 28 kg", "25/03 55 kg", "31/03 62.5 kg", "04/04 70 kg", "09/04 48.5 kg", "14/04 66 kg", "18/04 84 kg", "23/04 59.5 kg", "28/04 52 kg", "05/05 37 kg", "12/05 30.5 kg", "19/05 24 kg"].join("\n"),
  paid:"You have received 441,500 RWF from Sample Washing Station on your mobile money account at 2026-05-29 14:20:05. Your new balance: 452,300 RWF."};
g.CORE = {readSlips:readSlips, readDeductions:readDeductions, readPaid:readPaid, work:work, say:say, letter:letter, csv:csv, sample:SAMPLE, fmt:fmt, fq:fq, iso:iso, toDay:toDay, parts:parts, sayDate:sayDate, shortDate:shortDate, span:span, cash:cash, floorNote:floorNote, CROP:CROP, digitsSwapped:digitsSwapped};
if(typeof module !== "undefined") module.exports = g.CORE;
})(typeof window !== "undefined" ? window : globalThis);
