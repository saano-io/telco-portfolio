/* Could Two Clinic Trips Be One? All the reading and counting, no page code. Dates are whole days (days since 1 Jan 1970, UTC). */
(function(g){
"use strict";
var DAY = 86400000;
var MON = ["January","February","March","April","May","June","July","August","September","October","November","December"];
var WD = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
/* month names a card or a message may use: English, French, Kinyarwanda, Swahili */
var MW = {};
[["jan","january","janvier","janv","mutarama","januari"],["feb","february","fevrier","fev","fevr","gashyantare","februari"],["mar","march","mars","werurwe","machi"],
 ["apr","april","avril","avr","mata","aprili"],["may","mai","gicurasi","mei"],["jun","june","juin","kamena","juni"],["jul","july","juillet","juil","nyakanga","julai"],
 ["aug","august","aout","kanama","agosti"],["sep","sept","september","septembre","nzeri","septemba"],["oct","october","octobre","ukwakira","oktoba"],
 ["nov","november","novembre","ugushyingo","novemba"],["dec","december","decembre","ukuboza","desemba"]].forEach(function(l, i){ l.forEach(function(w){ MW[w] = i + 1; }); });
var WW = {};
[["sun","sunday","dimanche"],["mon","monday","lundi"],["tue","tues","tuesday","mardi"],["wed","wednesday","mercredi"],["thu","thur","thurs","thursday","jeudi"],["fri","friday","vendredi"],["sat","saturday","samedi"]]
 .forEach(function(l, i){ l.forEach(function(w){ WW[w] = i; }); });

function plain(s){ return String(s == null ? "" : s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); }
function tidy(s){ return String(s == null ? "" : s).normalize("NFC").replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, "").replace(/[\u00a0\u202f\t ]+/g, " ").trim(); }
function toDay(y, m, d){ var t = Date.UTC(y, m - 1, d), x = new Date(t); return x.getUTCFullYear() === y && x.getUTCMonth() === m - 1 && x.getUTCDate() === d ? Math.round(t / DAY) : null; }
function parts(n){ var x = new Date(n * DAY); return {y:x.getUTCFullYear(), m:x.getUTCMonth() + 1, d:x.getUTCDate(), w:x.getUTCDay()}; }
function iso(n){ var p = parts(n); return p.y + "-" + String(p.m).padStart(2, "0") + "-" + String(p.d).padStart(2, "0"); }
function fromIso(s){ var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || "")); return m ? toDay(+m[1], +m[2], +m[3]) : null; }
function sayDate(n, year){ var p = parts(n); return p.d + " " + MON[p.m - 1] + (year ? " " + p.y : ""); }
function shortDate(n){ var p = parts(n); return p.d + " " + MON[p.m - 1].slice(0, 3); }
/* a card often leaves the year out: take the year that puts the date between a month ago and eleven months ahead */
function guessYear(m, d, today){ var t = parts(today); for(var y = t.y - 1; y <= t.y + 5; y++){ var n = toDay(y, m, d); if(n != null && n >= today - 31) return y; } return t.y; }

/* ---------- finding dates in a line ---------- */
var MWORDS = Object.keys(MW).sort(function(a, b){ return b.length - a.length; }).join("|").replace(/fevrier/g, "f[eé]vrier").replace(/fevr/g, "f[eé]vr").replace(/fev(?!r)/g, "f[eé]v").replace(/aout/g, "ao[uû]t").replace(/decembre/g, "d[eé]cembre");
var RX_ISO = /(?<![\d\/.\-])(\d{4})[\/.\-](\d{1,2})[\/.\-](\d{1,2})(?!\d|[\/.\-]\d)/g;
var RX_NUM = /(?<![\d\/.\-])(\d{1,2})([\/.\-])(\d{1,2})(?:\2(\d{4}|\d{2}))?(?!\d|[\/.\-]\d)/g;
var RX_DM = new RegExp("(?<![\\d\\p{L}])(\\d{1,2})(?:st|nd|rd|th|er)?[ \\-/]*(?:of |de )?(" + MWORDS + ")(?!\\p{L})\\.?(?:[ ,\\-/]*(\\d{4}|'?[23]\\d)(?!\\d))?", "giu");
var RX_MD = new RegExp("(?<!\\p{L})(" + MWORDS + ")\\.?[ \\-/]*(\\d{1,2})(?:st|nd|rd|th)?(?![\\d\\p{L}])(?:,? *(\\d{4})(?!\\d))?", "giu");
var RX_TIME = /(?:\b(?:at|a|by|saa|around)\s+)?(?<![\d\/.\-])(?:\d{1,2}:\d{2}(?::\d{2})?\s*(?:[ap]\.?m\b\.?)?|\d{1,2}\s*[ap]\.?m\b\.?|\d{1,2}h(?:\d{2})?\b)|\b(?:at|by|saa)\s+\d{1,2}\.\d{2}(?!\d|\.\d)/gi;
function bothWays(a, b, y, monthFirst, today){
  /* day first unless told otherwise; the other way round only when the first way is no date at all */
  function mk(d, m){ if(m < 1 || m > 12 || d < 1 || d > 31) return null; return toDay(y || guessYear(m, d, today), m, d); }
  var p = monthFirst ? mk(b, a) : mk(a, b), swapped = false;
  if(p == null && (monthFirst ? b : a) <= 31){ var q = monthFirst ? mk(a, b) : mk(b, a); if(q != null && (monthFirst ? a : b) > 12){ p = q; swapped = true; } }
  return {n:p, swapped:swapped};
}
function yr(s){ if(!s) return 0; s = s.replace("'", ""); var y = +s; return s.length === 2 ? 2000 + y : y; }
function findDates(line, o){
  var out = [], bad = [];
  function put(m, n, note){ if(n != null){ var y = parts(n).y; if(y < 2015 || y > 2045){ bad.push(m.trim()); return " \u0002 "; } out.push({n:n, note:note || ""}); return " \u0001" + (out.length - 1) + "\u0001 "; } bad.push(m.trim()); return " \u0002 "; }
  var s = line.replace(RX_ISO, function(m, y, a, b){ return put(m, toDay(+y, +a, +b)); });
  s = s.replace(RX_TIME, " ");
  s = s.replace(RX_NUM, function(m, a, sep, b, y){ var r = bothWays(+a, +b, yr(y), o.monthFirst, o.today); return put(m, r.n, r.swapped ? "swapped" : ""); });
  function words(rx, di, mi, yi){ s = s.replace(rx, function(){ var a = arguments, m = MW[plain(a[mi])], d = +a[di], y = yr(a[yi]); return put(a[0], toDay(y || guessYear(m, d, o.today), m, d)); }); }
  words(RX_DM, 1, 2, 3); words(RX_MD, 2, 1, 3);
  return {text:s, dates:out, bad:bad};
}

/* ---------- who and where ---------- */
var TYPE = [["h", /\b(hospital|hopital|ibitaro|chuk|chub)\b/], ["c", /\b(health cent(?:re|er)|centre de sante|medical cent(?:re|er)|ikigo nderabuzima|clinic|clinique|dispensary|health post|poste de sante|hc|cs)\b/]];
function placeKey(s){ var p = plain(s).replace(/[^\p{L}\p{N} ]+/gu, " ").replace(/\s+/g, " ").trim(), t = ""; TYPE.forEach(function(k){ if(!t && k[1].test(p)) t = k[0]; });
  var n = p; TYPE.forEach(function(k){ n = n.replace(new RegExp(k[1].source, "g"), " "); }); n = n.replace(/\b(the|of|de|du|la)\b/g, " ").replace(/\s+/g, " ").trim(); return {name:n || p, type:t}; }
function isPlace(s){ var p = plain(s); return TYPE.some(function(k){ return k[1].test(p); }); }
function whoKey(s){ return plain(s).replace(/[^\p{L}\p{N}]+/gu, " ").trim(); }
var NAME = "\\p{Lu}[\\p{L}'’.\\-]*(?: \\p{Lu}[\\p{L}'’.\\-]*){0,2}";
var NOTNAME = /^(reminder|your|you|dear|next|the|please|health|clinic|hospital|appointment|appointments|visit|note|sms|this|we|a|an|it|on|at|rappel|vous|votre|hello|hi)$/i;
function first(rxs, s){ for(var i = 0; i < rxs.length; i++){ var m, rx = new RegExp(rxs[i], "gu"); while((m = rx.exec(s))){ var w = m[1].split(" ").filter(function(x, k, a){ return !(k === 0 && NOTNAME.test(x)); }).join(" "); if(w && !NOTNAME.test(w)) return w; if(!m[0]) rx.lastIndex++; } } return ""; }
function fromMessage(s){
  var t = s.replace(/\u0001\d+\u0001|\u0002/g, " \u0003 ").replace(/(\p{L}{2}|\d)[.!?](?= |$)/gu, "$1 \u0003").replace(/ +/g, " ");
  var who = first(["(?:[Dd]ear|[Hh]ello|[Hh]i|[Mm]uraho|[Mm]waramutse|[Bb]onjour)[, ]+(" + NAME + ")", "(?:[Aa]ppointment|[Vv]isit|[Rr]eminder|[Rr]endez-vous|[Cc]heck-up)s? (?:for|of|de|pour) (" + NAME + ")", "(" + NAME + ")(?:['’]s)? (?:has|have|is|must|should|next|appointment|visit|a rendez-vous)(?!\\p{L})"], t);
  var pl = first(["(?:\\bat|\\bto|\\bkuri|\\bku|\\bchez|\\bau|(?<!\\p{L})à|" + (/rendez|rappel/i.test(s) ? "(?<!\\p{L})a|" : "") + "\\bAT|@) (?:the |le |la )?(\\p{Lu}[\\p{L}'’.\\-]*(?: (?:of |de )?\\p{Lu}[\\p{L}'’.\\-]*| (?:health cent(?:re|er)|clinic|hospital|centre de santé))*)", "(\\p{Lu}[\\p{L}'’.\\-]*(?: \\p{Lu}[\\p{L}'’.\\-]*)* (?:[Hh]ealth [Cc]ent(?:re|er)|[Cc]linic|[Hh]ospital|HC|CS))(?!\\p{L})"], t);
  return {who:who.replace(/['’]s$/, "").replace(/\.$/, ""), place:pl.replace(/[.]$/, "")};
}
var MSG = /\b(appointment|reminder|remind|visit|scheduled|please|rendez-vous|rappel|your|dear|next)\b/i;
function clip(s, n){ s = tidy(s).replace(/^[\s,;:.|\-–—@]+|[\s,;:|\-–—]+$/g, ""); return s.length > n ? s.slice(0, n).trim() : s; }
function whoWhere(s, head){
  var bare = s.replace(/\u0001\d+\u0001|\u0002/g, " ").replace(/ +/g, " ").trim(), nw = bare ? bare.split(" ").length : 0;
  if(nw >= 5 && MSG.test(bare)){ var r = fromMessage(s); return {who:clip(r.who, 24), place:clip(r.place || head, 40), msg:true}; }
  var who = "", place = "", f = s.split(/\s*[,;|]\s*|\s+[\-–—]\s+/).map(function(x){ return clip(x.replace(/\u0001\d+\u0001|\u0002/g, " "), 60); }).filter(Boolean);
  if(f.length >= 2){ who = f[0]; place = f.slice(1).join(" "); }
  else {
    var ix = s.search(/[\u0001\u0002]/), a = clip(s.slice(0, ix), 60), z = clip(s.slice(ix).replace(/\u0001\d+\u0001|\u0002/g, " "), 60);
    if(a && z){ who = a; place = z; var am = /^(.+?) (?:at|@|kuri|ku|à) (.+)$/i.exec(a); if(am && !isPlace(z)){ who = am[1]; place = am[2] + " " + z; } }
    else { var one = a || z, at = /^(.+?) (?:at|@|kuri|ku|à) (.+)$/i.exec(one); if(at){ who = at[1]; place = at[2]; } else { var w = one.split(" "); who = w[0]; place = w.slice(1).join(" "); } }
  }
  place = place.replace(/^(?:at|@|to|kuri|ku|à)\s+/i, "");
  if(isPlace(who) && place && !isPlace(place)){ var x = who; who = place; place = x; }
  return {who:clip(who, 24), place:clip(place || head, 40), msg:false};
}

/* ---------- reading the whole text ---------- */
function read(text, o){
  o = o || {}; var today = o.today != null ? o.today : Math.floor(Date.now() / DAY), oo = {today:today, monthFirst:!!o.monthFirst};
  var items = [], skipped = [], notes = [], head = "", seen = new Map(), dup = 0, swapped = 0, read = 0;
  var blocks = String(text || "").replace(/\r\n?/g, "\n").split(/\n[ \t]*\n+/);
  blocks.forEach(function(b){
    var L = b.split("\n").map(tidy).filter(Boolean); if(!L.length) return;
    var F = L.map(function(l){ return findDates(l, oo); });
    var withD = F.filter(function(f){ return f.dates.length; }).length;
    /* one message broken over several lines */
    if(L.length > 1 && withD === 1 && L.length <= 8 && MSG.test(b) && !/:$/.test(L[0])){ L = [L.join(" ")]; F = [findDates(L[0], oo)]; }
    L.forEach(function(l, i){
      var f = F[i], raw = l.length > 120 ? l.slice(0, 117) + "..." : l;
      if(!f.dates.length){
        if(!f.bad.length && /^[^:]{2,40}:$/.test(l)){ head = clip(l, 40); return; }
        skipped.push({line:raw, why:f.bad.length ? "“" + f.bad[0] + "” is not a date in the calendar" : "no date found in it"}); return;
      }
      if(f.bad.length) notes.push({line:raw, why:"“" + f.bad[0] + "” is not a date in the calendar, so it was left out"});
      var s = f.text, fixed = false;
      s = s.replace(/\(?\b(?:must stay(?: on its day)?|fixed(?: day)?)\b\)?|\*+|!+\s*$/gi, function(){ fixed = true; return " "; });
      s = s.replace(/(\p{L}+)\.?,?(\s*\u0001(\d+)\u0001)/gu, function(m, w, rest, k){ var d = WW[plain(w)]; if(d == null) return m; var real = parts(f.dates[+k].n).w; if(d !== real) notes.push({line:raw, why:"it says " + WD[d] + ", but " + sayDate(f.dates[+k].n, true) + " is a " + WD[real] + ". Check the card"}); return rest; });
      s = s.replace(/(\u0001\d+\u0001\s*)(\p{L}+)(?!\p{L})/gu, function(m, a, w){ return WW[plain(w)] != null && w.length > 3 ? a : m; });
      s = tidy(s.replace(/[()\[\]]/g, " ")); var p = whoWhere(s, head);
      var left = !p.msg && /(?:^|[^\p{L}\d])(\d{1,2})(?=$|[^\d\p{L}])/u.exec(s.replace(/\u0001\d+\u0001/g, " "));
      if(left){ notes.push({line:raw, why:"the number " + left[1] + " was not used. If it is a second date, write it in full"}); p.who = clip(p.who.replace(/(^|\s)\d{1,2}(?=$|\s)/g, " ").replace(/^(?:and|&|et)\s|\s(?:and|&|et)$/i, ""), 24); p.place = clip(p.place.replace(/(^|\s)\d{1,2}(?=$|\s)/g, " "), 40); }
      if(/^(?:and|&|et)$/i.test(p.who)) p.who = "";
      if(p.msg) notes.forEach(function(x){ if(x.line === raw) x.line = "Message" + (p.who ? " for " + p.who : ""); });
      read++;
      f.dates.forEach(function(d){
        if(d.note) swapped++;
        var k = whoKey(p.who) + "|" + placeKey(p.place).name + placeKey(p.place).type + "|" + d.n;
        if(p.who && seen.has(k)){ dup++; if(fixed) seen.get(k).fixed = true; return; }
        var it = {who:p.who, place:p.place, day:d.n, fixed:fixed}; seen.set(k, it); items.push(it);
      });
    });
  });
  return {items:items, skipped:skipped, notes:notes, duplicates:dup, swapped:swapped, linesRead:read};
}

/* ---------- which spellings are the same clinic ---------- */
function clinicsOf(items){
  var by = new Map();
  items.forEach(function(it){ var k = placeKey(it.place); if(!k.name) return; if(!by.has(k.name)) by.set(k.name, {h:0, c:0, "":0}); by.get(k.name)[k.type]++; });
  return function(it){ var k = placeKey(it.place); if(!k.name) return null; var c = by.get(k.name); if(k.type) return k.name + "|" + (c.h && c.c ? k.type : ""); return k.name + "|"; };
}
function near1(a, b){ /* one letter apart: likely the same clinic spelled two ways */
  if(a === b || Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false;
  var i = 0; while(i < a.length && i < b.length && a[i] === b[i]) i++;
  var x = a.slice(i), y = b.slice(i); return x.slice(1) === y.slice(1) || x === y.slice(1) || x.slice(1) === y || (x.length > 1 && x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
}

/* ---------- the fewest trips ----------
   One clinic, its dates in order. A group may hold dates at most `near` days apart and at most one day that must stay.
   Any part of a good group is a good group, so the best split is into runs of neighbouring dates. Fewest groups first, then the shortest total stretch of days. */
function split(days, fixed, near){
  var n = days.length, best = [{k:0, s:0, i:-1}], j, i;
  for(j = 0; j < n; j++){
    var b = null, fx = 0;
    for(i = j; i >= 0; i--){
      if(fixed[i]) fx++;
      if(days[j] - days[i] > near || fx > 1) break;
      var k = best[i].k + 1, s = best[i].s + days[j] - days[i];
      if(!b || k < b.k || (k === b.k && s < b.s)) b = {k:k, s:s, i:i};
    }
    best.push(b);
  }
  var out = []; j = n; while(j > 0){ i = best[j].i; out.unshift([i, j - 1]); j = i; } return out;
}
function own(w){ return w ? w + "’s" : "Someone’s"; }
function list(a){ return a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]; }
var NUM = ["zero","one","two","three","four","five","six","seven","eight","nine","ten"];
function ask(grp, year){
  function D(n){ return sayDate(n, year); }
  var V = grp.items, stay = V.filter(function(v){ return v.fixed; }), mv, day;
  if(stay.length){
    day = stay[0].day; mv = V.filter(function(v){ return v.day !== day; });
    var a = list(stay.map(function(v){ return own(v.who); })) + (stay.length > 1 ? " visits" : " visit") + " on " + D(day) + " must stay on " + (stay.length > 1 ? "that" : "its") + " day.";
    if(mv.length === 1) return a + " Could " + own(mv[0].who) + " visit on " + D(mv[0].day) + " be on " + D(day) + " too?";
    return a + " Could these visits be on " + D(day) + " too: " + list(mv.map(function(v){ return (v.who || "someone") + " on " + D(v.day); })) + "?";
  }
  if(V.length === 2 && whoKey(V[0].who) === whoKey(V[1].who) && V[0].who) return "Could " + own(V[0].who) + " visits on " + D(V[0].day) + " and " + D(V[1].day) + " be on the same day?";
  if(V.length === 2) return "Could " + own(V[0].who) + " visit on " + D(V[0].day) + " and " + own(V[1].who) + " on " + D(V[1].day) + " be on the same day?";
  return "Could these " + (NUM[V.length] || V.length) + " visits be on the same day: " + list(V.map(function(v){ return (v.who || "someone") + " on " + D(v.day); })) + "?";
}
function num(v, lo, hi, dflt){ v = typeof v === "number" ? v : parseFloat(String(v == null ? "" : v).replace(/[ ,\u00a0\u202f](?=\d{3})/g, "").replace(",", ".")); return isFinite(v) ? Math.max(lo, Math.min(hi, v)) : dflt; }

/* items:[{who,place,day,fixed}], o:{near,today,fare,hours,dayPay,along:"none"|"extra"|"p:<name>"} */
function plan(items, o){
  o = o || {}; var near = Math.round(num(o.near, 0, 60, 7)), today = o.today, past = 0, undated = 0, V = [];
  items.forEach(function(it, i){ if(it.day == null){ undated++; return; } if(today != null && it.day < today){ past++; return; } V.push({who:it.who || "", place:it.place || "", day:it.day, fixed:!!it.fixed, i:i}); });
  V.sort(function(a, b){ return a.day - b.day || a.i - b.i; });
  var keyOf = clinicsOf(V), C = new Map(), solo = 0;
  V.forEach(function(v){ var k = keyOf(v); if(k == null){ k = "?" + (solo++); } if(!C.has(k)) C.set(k, {key:k, name:"", v:[]}); C.get(k).v.push(v); });
  var clinics = Array.from(C.values()), now = [], then = [], years = new Set(V.map(function(v){ return parts(v.day).y; })), year = years.size > 1;
  /* a clinic's name as it was written most often, the longer one on a tie */
  clinics.forEach(function(c){ var n = new Map(); c.v.forEach(function(v){ var p = tidy(v.place); n.set(p, (n.get(p) || 0) + 1); }); c.name = Array.from(n).sort(function(a, b){ return b[1] - a[1] || b[0].length - a[0].length; })[0][0]; });
  clinics.sort(function(a, b){ return (a.key[0] === "?") - (b.key[0] === "?") || b.v.length - a.v.length || a.v[0].day - b.v[0].day; });
  clinics.forEach(function(c, ci){
    var days = [], fx = [], at = [];
    c.v.forEach(function(v){ v.c = ci; if(days[days.length - 1] !== v.day){ days.push(v.day); fx.push(false); at.push([]); } at[at.length - 1].push(v); if(v.fixed) fx[fx.length - 1] = true; });
    var base = now.length; days.forEach(function(d, k){ now.push({c:ci, day:d, items:at[k], fixed:fx[k]}); });
    split(days, fx, near).forEach(function(r){
      var grp = {c:ci, from:days[r[0]], to:days[r[1]], span:days[r[1]] - days[r[0]], trips:[], items:[], q:0};
      for(var k = r[0]; k <= r[1]; k++){ grp.trips.push(base + k); now[base + k].g = then.length; grp.items = grp.items.concat(at[k]); }
      then.push(grp);
    });
  });
  /* the questions, numbered clinic by clinic */
  var Q = then.filter(function(x){ return x.trips.length > 1; }).sort(function(a, b){ return a.c - b.c || a.from - b.from; });
  Q.forEach(function(x, i){ x.q = i + 1; x.text = ask(x, year); });
  /* who pays a fare on one trip: everyone with a visit that day, and the one who goes along, counted once */
  var along = String(o.along || "none"), who = along.slice(0, 2) === "p:" ? whoKey(along.slice(2)) : "";
  function fares(list){ var S = new Set(), un = 0; list.forEach(function(v){ var k = whoKey(v.who); if(k) S.add(k); else un++; }); if(who) S.add(who); return S.size + un + (along === "extra" ? 1 : 0); }
  var fN = 0, fT = 0; now.forEach(function(t){ t.fares = fares(t.items); fN += t.fares; }); then.forEach(function(t){ t.fares = fares(t.items); fT += t.fares; });
  var fare = num(o.fare, 0, 1e9, 0), hours = num(o.hours, 0, 72, 0), pay = num(o.dayPay, 0, 1e9, 0), saved = now.length - then.length, h = saved * hours;
  var alike = []; for(var a = 0; a < clinics.length && a < 60; a++) for(var b = a + 1; b < clinics.length && b < 60; b++) if(clinics[a].key[0] !== "?" && clinics[b].key[0] !== "?" && near1(clinics[a].key.split("|")[0], clinics[b].key.split("|")[0])) alike.push([clinics[a].name, clinics[b].name]);
  return {visits:V.length, items:V, clinics:clinics.map(function(c){ return {name:c.name, visits:c.v.length, unnamed:c.key[0] === "?"}; }), now:now, then:then, questions:Q, near:near, year:year,
    past:past, undated:undated, unnamed:solo, alike:alike, people:new Set(V.map(function(v){ return whoKey(v.who); }).filter(Boolean)).size,
    t:{now:now.length, then:then.length, saved:saved, faresNow:fN, faresThen:fT, moneyNow:fN * fare, moneyThen:fT * fare, moneySaved:(fN - fT) * fare, hoursSaved:h, daysSaved:h / 8, paySaved:h / 8 * pay}};
}

var KEEP = "Only the nurse or doctor can say yes. Some visits must stay on their exact day (vaccines, medicine refills, tests).";
function letter(p){
  if(!p.questions.length) return "";
  var L = ["Questions for the clinic", ""], C = new Map();
  p.questions.forEach(function(q){ if(!C.has(q.c)) C.set(q.c, []); C.get(q.c).push(q); });
  C.forEach(function(qs, c){ L.push(p.clinics[c].name + ":"); qs.forEach(function(q){ L.push(q.q + ". " + q.text); }); L.push(""); });
  L.push("We keep every date as it is on the cards until you say otherwise. " + KEEP); return L.join("\n");
}
function ics(items, stamp){
  function e(s){ return String(s).replace(/[\r\n]+/g, " ").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,"); }
  function b(s){ return unescape(encodeURIComponent(s)).length; }
  function fold(l){ var o = [], cur = ""; Array.from(l).forEach(function(ch){ if(b(cur + ch) > 73){ o.push(cur); cur = " "; } cur += ch; }); o.push(cur); return o.join("\r\n"); }
  function d(n){ return iso(n).replace(/-/g, ""); }
  var L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//SAANO//Clinic trips//EN", "CALSCALE:GREGORIAN"];
  items.forEach(function(v, i){ L.push("BEGIN:VEVENT", "UID:" + d(v.day) + "-" + i + "-" + stamp + "@clinic-trips", "DTSTAMP:" + stamp, "DTSTART;VALUE=DATE:" + d(v.day), "DTEND;VALUE=DATE:" + d(v.day + 1),
    "SUMMARY:" + e((v.who || "Visit") + (v.place ? ", " + v.place : "")), "DESCRIPTION:" + e("Date as on the card." + (v.fixed ? " Must stay on its day." : "")), "TRANSP:TRANSPARENT", "END:VEVENT"); });
  L.push("END:VCALENDAR"); return L.map(fold).join("\r\n") + "\r\n";
}
/* an invented family */
var SAMPLE = {today:toDay(2027, 1, 4), near:7, fare:1500, hours:5, dayPay:4000, along:"p:Aline", cur:"RWF",
  text:["Keza 12/01 Hill clinic fixed", "Aline 15/01 Hill clinic", "Nana 21/01 Town hospital", "Eric 26/01 Hill clinic", "Nana 29/01 Hill clinic", "Ganza 08/02 Town hospital", "Nana 11/02 Town hospital", "Aline 12/02 Hill clinic", "Eric 16/02 Hill clinic", "Ganza 03/03 Hill clinic fixed", "Keza 18/03 Hill clinic"].join("\n")};
g.CORE = {read:read, plan:plan, letter:letter, ics:ics, sample:SAMPLE, iso:iso, fromIso:fromIso, parts:parts, toDay:toDay, sayDate:sayDate, shortDate:shortDate, MON:MON, WD:WD, KEEP:KEEP, num:num, placeKey:placeKey, whoKey:whoKey, split:split};
if(typeof module !== "undefined") module.exports = g.CORE;
})(typeof window !== "undefined" ? window : globalThis);
