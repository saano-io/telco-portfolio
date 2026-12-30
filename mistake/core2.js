/* Who Could I Pay by Mistake? : all the working out, no page code. */
(function(g){
"use strict";
/* calling code, digits in a national number, whether a 0 is typed in front at home, how the digits are grouped */
var COUNTRIES={
 RW:["Rwanda","250",9,1,[4,3,3]],KE:["Kenya","254",9,1,[4,3,3]],UG:["Uganda","256",9,1,[4,3,3]],TZ:["Tanzania","255",9,1,[4,3,3]],
 BI:["Burundi","257",8,0,[2,2,2,2]],CD:["DR Congo","243",9,1,[4,3,3]],ET:["Ethiopia","251",9,1,[3,3,4]],GH:["Ghana","233",9,1,[3,3,4]],
 NG:["Nigeria","234",10,1,[4,3,4]],ZA:["South Africa","27",9,1,[3,3,4]],ZM:["Zambia","260",9,1,[4,3,3]],MW:["Malawi","265",9,1,[4,3,3]],
 CM:["Cameroon","237",9,0,[3,3,3]],SN:["Senegal","221",9,0,[2,3,2,2]],CI:["Côte d'Ivoire","225",10,0,[2,2,2,2,2]]
};
var ISO=Object.keys(COUNTRIES), PAD={1:[0,0],2:[0,1],3:[0,2],4:[1,0],5:[1,1],6:[1,2],7:[2,0],8:[2,1],9:[2,2],0:[3,1]};
function beside(x,y){var a=PAD[x],b=PAD[y];return Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1])===1}

/* ---------- numbers */
function digitsOf(s){return String(s==null?"":s).normalize("NFKC").replace(/[٠-٩]/g,function(c){return c.charCodeAt(0)-0x660}).replace(/\D/g,"")}
function norm(raw,iso){
  var s=String(raw==null?"":raw).normalize("NFKC").replace(/^\s*tel:/i,"").replace(/;.*$/,"").replace(/\s*(?:ext\.?|x|poste)\s*\d{1,6}\s*$/i,"").trim();
  if(!s)return {bad:"empty"};
  if(/[*#]/.test(s))return {bad:"service"};
  var intl=/^[^\d+]*(\+|00)/.test(s); if(intl)s=s.replace(/\(\s*0\s*\)/,"");
  var d=digitsOf(s); if(intl&&!/^[^\d+]*\+/.test(s))d=d.replace(/^00/,"");
  function fit(c,x){var C=COUNTRIES[c];if(C[3]&&x.length===C[2]+1&&x[0]==="0")x=x.slice(1);return x.length===C[2]&&!(C[3]&&x[0]==="0")?{iso:c,cc:C[1],nat:x,key:C[1]+x}:null}
  var r=null,i,c;
  if(!intl){
    r=fit(iso,d); if(r)return r;
    if(d.length<=6)return {bad:d.length?"service":"unreadable"};
    c=COUNTRIES[iso][1]; if(d.indexOf(c)===0&&(r=fit(iso,d.slice(c.length))))return r;
  }
  for(i=0;i<ISO.length;i++){c=COUNTRIES[ISO[i]][1];if(d.indexOf(c)===0){r=fit(ISO[i],d.slice(c.length));if(r)return r;if(intl)return {bad:"length"}}}
  if(intl&&d.length>=8&&d.length<=15)return {iso:"",cc:"",nat:d,key:d};
  return {bad:d.length<=6?"service":"length"};
}
/* how a person at home writes it. pos = where the first national digit sits in s */
function local(n,iso){
  var C=COUNTRIES[n.iso],home=n.iso&&n.iso===iso;
  if(home)return {s:(C[3]?"0":"")+n.nat,pos:C[3]?1:0,groups:C[4],lead:""};
  if(n.iso)return {s:n.nat,pos:0,groups:n.nat.length===9?[3,3,3]:[2,2,2,2,2],lead:"+"+n.cc};
  return {s:n.nat,pos:0,groups:[3,3,3,3,3],lead:"+"};
}
function pretty(n,iso,keep){
  var L=local(n,iso),o="",i=0,k=0,s=L.s; if(keep)s=s.split("").map(function(c,j){return keep.indexOf(j-L.pos)>-1?c:"•"}).join("");
  while(i<s.length){o+=(i?" ":"")+s.slice(i,i+L.groups[k]);i+=L.groups[k++]||9}
  return (L.lead?L.lead+(L.lead==="+"?"":" "):"")+o;
}

/* ---------- reading contacts */
function clean(s){return String(s||"").replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g,"").replace(/\s+/g," ").trim()}
function bytesToText(b,charset){
  var u=new Uint8Array(b);
  if(u[0]===0xFF&&u[1]===0xFE)return new TextDecoder("utf-16le").decode(u);
  if(u[0]===0xFE&&u[1]===0xFF)return new TextDecoder("utf-16be").decode(u);
  if(charset)try{return new TextDecoder(charset).decode(u)}catch(e){}
  try{return new TextDecoder("utf-8",{fatal:true}).decode(u)}catch(e){return new TextDecoder("windows-1252").decode(u)}
}
function qp(s,charset){
  var b=[],i=0,h; while(i<s.length){if(s[i]==="="&&/^[0-9a-f]{2}$/i.test(h=s.substr(i+1,2))){b.push(parseInt(h,16));i+=3}else{var e=new TextEncoder().encode(s[i]);for(var j=0;j<e.length;j++)b.push(e[j]);i++}}
  return bytesToText(b,charset&&!/utf-?8/i.test(charset)?charset:"");
}
function unesc(s){return s.replace(/\\([nN])/g," ").replace(/\\([,;:\\])/g,"$1")}
function splitSemi(s){return s.split(/(?<!\\);/)}
function parseVcf(text){
  var lines=text.split(/\r\n|\n|\r/),out=[],cur=null,i,l,m,depth=0;
  for(i=0;i<lines.length;i++){
    l=lines[i];
    if(/ENCODING=QUOTED-PRINTABLE|;QUOTED-PRINTABLE/i.test(l.split(":")[0])) while(/=\s*$/.test(l)&&i+1<lines.length)l=l.replace(/=\s*$/,"")+lines[++i].replace(/^[ \t](?=\S*=)/,"");
    while(i+1<lines.length&&/^[ \t]/.test(lines[i+1]))l+=lines[++i].slice(1);
    if(/^\s*BEGIN:VCARD/i.test(l)){cur={f:{},tel:[]};depth++;continue}
    if(/^\s*END:VCARD/i.test(l)){if(cur)out.push(cur);cur=null;continue}
    if(!cur||!(m=l.match(/^\s*(?:[\w-]+\.)?([A-Za-z-]+)((?:;(?:"[^"]*"|[^":])*)?):([\s\S]*)$/)))continue;
    var k=m[1].toUpperCase(),p=m[2],v=m[3];
    if(!/^(FN|N|ORG|NICKNAME|TEL|EMAIL)$/.test(k))continue;
    if(/QUOTED-PRINTABLE/i.test(p)){var cs=p.match(/CHARSET=([\w-]+)/i);v=qp(v,cs&&cs[1])}
    if(k==="TEL")cur.tel.push(v.trim());
    else if(!cur.f[k]||!clean(cur.f[k].replace(/;/g,"")))cur.f[k]=v;
  }
  if(cur)out.push(cur);
  return out.map(function(c){
    var f=c.f,n=clean(unesc(f.FN||""));
    if(!n&&f.N){var q=splitSemi(f.N).map(unesc);n=clean([q[3],q[1],q[2],q[0],q[4]].filter(Boolean).join(" "))}
    if(!n)n=clean(unesc((f.ORG||f.NICKNAME||f.EMAIL||"").replace(/;+/g," ")));
    return {name:n,tel:c.tel};
  });
}
function csvRows(t,sep){
  var r=[],row=[],c="",q=false,i,ch; for(i=0;i<t.length;i++){ch=t[i];
    if(q){if(ch==='"'){if(t[i+1]==='"'){c+='"';i++}else q=false}else c+=ch}
    else if(ch==='"')q=true; else if(ch===sep){row.push(c);c=""} else if(ch==="\n"){row.push(c);r.push(row);row=[];c=""} else if(ch!=="\r")c+=ch}
  if(c||row.length){row.push(c);r.push(row)} return r;
}
function parseCsv(text){
  var first=text.split(/\r?\n/,1)[0],sep=[",",";","\t"].sort(function(a,b){return first.split(b).length-first.split(a).length})[0],rows=csvRows(text,sep),h=rows[0].map(function(x){return clean(x).toLowerCase()});
  var tel=[],nm=[],full=-1; h.forEach(function(x,i){
    if(/(phone|mobile|tel|number|numero|numéro|nimero)/.test(x)&&!/(type|label|name)/.test(x))tel.push(i);
    else if(/^(name|full name|display name|file as|nom|izina|contact|contact name)$/.test(x)){if(full<0)full=i}
    else if(/^(first|given|middle|additional|last|family|sur)[ -]?name$/.test(x))nm.push(i)});
  if(!tel.length||(full<0&&!nm.length))return null;
  return rows.slice(1).filter(function(r){return r.some(function(x){return clean(x)})}).map(function(r){
    var n=full>=0?clean(r[full]):""; if(!n)n=clean(nm.map(function(i){return r[i]}).filter(Boolean).join(" "));
    var t=[];tel.forEach(function(i){String(r[i]||"").split(":::").forEach(function(x){if(clean(x))t.push(x)})});return {name:n,tel:t}});
}
function parseLines(text,iso,lost){
  var out=[]; text.split(/\r\n|\n|\r/).forEach(function(l){
    l=clean(l); if(!l)return;
    var tel=[],rest=l.replace(/[+(]?\d[\d\s().\/-]*\d/g,function(m){
      if(digitsOf(m).length<7)return m;
      var parts=m.split(/(\s*\/\s*)/),keep="",got=0;           /* 0788.. / 0722.. */
      parts.forEach(function(p){ if(digitsOf(p).length<7){if(!/^\s*\/\s*$/.test(p))keep+=p;return}
        var w=p.split(" "),i; for(i=0;i<w.length;i++){var s=w.slice(i).join(" "); if(!norm(s,iso).bad){tel.push(s);keep+=w.slice(0,i).join(" ")+" ";got=1;return}}
        tel.push(p);got=1});
      return got?keep+" ":m});
    var n=clean(rest.replace(/[,;|\t"]+/g," ").replace(/^[\s:=.\-•]+|[\s:=\-(]+$/g,"")).replace(/\s+[:=-]$/,"");
    if(!tel.length){lost.push(l.slice(0,80));return}
    out.push({name:n,tel:tel});
  }); return out;
}
/* the whole reading: file or pasted text in, a book out */
function read(text,iso){
  iso=COUNTRIES[iso]?iso:"RW"; text=String(text||"").replace(/^\ufeff/,"");
  var odd=(text.slice(0,20000).match(/[\x00-\x08\x0e-\x1f\ufffd]/g)||[]).length; if(odd>5&&odd>Math.min(text.length,20000)/200)text=""; /* a picture or program, not contacts */
  var lost=[],kind,raw; if(/BEGIN:VCARD/i.test(text)){kind="vcard";raw=parseVcf(text)}else{raw=/^[^\n]*(phone|mobile|tel|number|numero|numéro)/i.test(text)&&/[,;\t]/.test(text.split("\n",1)[0])?parseCsv(text):null;kind=raw?"csv":"lines";if(!raw)raw=parseLines(text,iso,lost)}
  var book={iso:iso,kind:kind,people:[],nums:new Map(),count:{contacts:raw.length,noNumber:0,service:0,bad:0},unread:[]};
  lost.forEach(function(l){book.count.bad++;if(book.unread.length<12)book.unread.push({name:l,raw:"",why:"no phone number found"})});
  raw.forEach(function(c){
    if(!c.tel.length){book.count.noNumber++;return}
    var P={id:book.people.length,name:c.name||"No name saved",nums:[]},seen={};
    c.tel.forEach(function(t){var n=norm(t,iso);
      if(n.bad){if(n.bad==="service"){book.count.service++;return} if(n.bad==="empty")return; book.count.bad++;if(book.unread.length<12)book.unread.push({name:P.name,raw:clean(t).slice(0,40),why:"not a full number for "+COUNTRIES[iso][0]});return}
      if(!seen[n.key]){seen[n.key]=1;P.nums.push(n)}});
    if(!P.nums.length)return;
    if(!c.name)P.noname=true;
    book.people.push(P); P.nums.forEach(function(n){var e=book.nums.get(n.key);if(!e)book.nums.set(n.key,e={n:n,who:[]});e.who.push(P.id)});
  });
  book.people.forEach(function(P){keys(P)});
  return book;
}

/* ---------- names */
var LINE=/^(mtn|airtel|tigo|safaricom|vodacom|orange|halotel|momo|mpesa|mobile|cell|phone|tel|home|work|office|new|old|whatsapp|wa|sim|main|second|nshya|\d)$/;
function nameKey(s){return s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/['’`]/g,"").replace(/[^\p{L}\p{N}]+/gu," ").trim()}
function keys(P){
  P.k=P.noname?"":nameKey(P.name); var w=P.k.split(" ").filter(Boolean),c=w.filter(function(x){return !LINE.test(x)});
  P.sorted=w.slice().sort().join(" "); P.person=(c.length?c:w).slice().sort().join(" "); P.tagged=c.length>0&&c.length<w.length;
  var i=w.filter(function(x){return x.length>2||/\d/.test(x)}); P.noInitials=i.length?i.join(" "):"";
}
function near1(a,b){ /* one letter added, left out, changed, or two neighbours swapped */
  if(a===b)return true; var x=a.length,y=b.length; if(Math.abs(x-y)>1)return false; if(x>y){var t=a;a=b;b=t;t=x;x=y;y=t}
  var i=0;while(i<x&&a[i]===b[i])i++;
  if(x<y)return a.slice(i)===b.slice(i+1);
  return a.slice(i+1)===b.slice(i+1)||(a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2));
}
/* why two names are easy to tap for each other, or "" */
function namesClose(A,B){
  if(!A.k||!B.k)return "";
  if(A.k===B.k)return "same"; if(A.sorted===B.sorted)return "order";
  if(A.noInitials&&A.noInitials===B.noInitials)return "initial";
  if(Math.max(A.k.length,B.k.length)>=4&&A.k[0]===B.k[0]&&A.k.replace(/\d/g,"")!==B.k.replace(/\d/g,"")&&near1(A.k,B.k))return "letter"; /* Room 101 and Room 102 are numbered on purpose */
  return "";
}
function samePerson(A,B){
  if(A.id===B.id)return true; if(A.nums.some(function(n){return B.nums.some(function(m){return m.key===n.key})}))return true;
  return !!A.k&&A.person===B.person&&(A.tagged||B.tagged);
}

/* ---------- the slips */
var RANK={near:0,digit:1,swap:2,name:3};
function slip(x,y){ /* x typed for y; null unless exactly one slip apart */
  if(x.cc!==y.cc||x.nat.length!==y.nat.length)return null; var a=x.nat,b=y.nat,d=[],i;
  for(i=0;i<a.length;i++)if(a[i]!==b[i]){d.push(i);if(d.length>2)return null}
  if(d.length===1)return {kind:beside(a[d[0]],b[d[0]])?"near":"digit",at:[d[0]],x:a[d[0]],y:b[d[0]]};
  if(d.length===2&&d[1]===d[0]+1&&a[d[0]]===b[d[1]]&&a[d[1]]===b[d[0]])return {kind:"swap",at:d,x:a[d[0]]+a[d[1]],y:b[d[0]]+b[d[1]]};
  return null;
}
function slipsOf(n,nums){ /* every saved number one slip from n, by trying the slips */
  var out=[],s=n.nat,i,d,e; for(i=0;i<s.length;i++){
    for(d=0;d<10;d++)if(String(d)!==s[i]&&(e=nums.get(n.cc+s.slice(0,i)+d+s.slice(i+1)))&&e.n.cc===n.cc)out.push(e);
    if(i+1<s.length&&s[i]!==s[i+1]&&(e=nums.get(n.cc+s.slice(0,i)+s[i+1]+s[i]+s.slice(i+2)))&&e.n.cc===n.cc)out.push(e)}
  return out.map(function(e){var q=slip(n,e.n);q.e=e;return q}).sort(function(a,b){return RANK[a.kind]-RANK[b.kind]||a.at[0]-b.at[0]});
}
function find(book){
  var pairs=[],left=[],P=book.people,leftSeen={},done={};
  function drop(a,b){var k=Math.min(a.id,b.id)+"-"+Math.max(a.id,b.id);if(!leftSeen[k]){leftSeen[k]=1;left.push({a:a,b:b})}}
  book.nums.forEach(function(e){slipsOf(e.n,book.nums).forEach(function(q){
    if(e.n.key>=q.e.n.key)return;
    var A=e.who.map(function(i){return P[i]}),B=q.e.who.map(function(i){return P[i]}),hit=null;
    A.forEach(function(a){B.forEach(function(b){if(!hit&&(samePerson(a,b)||(a.k&&a.sorted===b.sorted)))hit=[a,b]})});
    if(hit){drop(hit[0],hit[1]);return}
    var a=A[0],b=B[0],na=e.n,nb=q.e.n,x=q.x,y=q.y; if(b.name.localeCompare(a.name)<0){var t=a;a=b;b=t;t=na;na=nb;nb=t;t=x;x=y;y=t}
    var why=namesClose(a,b); done[a.id+"-"+b.id]=done[b.id+"-"+a.id]=1;
    pairs.push({kind:q.kind,at:q.at,a:a,b:b,na:na,nb:nb,da:x,db:y,alike:why,also:A.length+B.length-2});
  })});
  /* names: only names that share a bucket are compared */
  var B=new Map(); function put(k,p){var l=B.get(k);if(l)l.push(p);else B.set(k,[p])}
  var byName=new Map(); P.forEach(function(p){if(p.k){var l=byName.get(p.k);if(l)l.push(p);else byName.set(p.k,[p])}});
  P.forEach(function(p){if(!p.k)return;put("s "+p.sorted,p);if(p.noInitials)put("i "+p.noInitials,p)});
  byName.forEach(function(l,k){var few=l.slice(0,3),s={};few.forEach(function(p){put("d "+k,p)});for(var i=1;i<k.length;i++){var q=k.slice(0,i)+k.slice(i+1);if(!s[q]){s[q]=1;few.forEach(function(p){put("d "+q,p)})}}});
  function pair(a,b){
    var k=a.id<b.id?a.id+"-"+b.id:b.id+"-"+a.id; if(a.id===b.id||done[k])return; var why=namesClose(a,b); if(!why)return; done[k]=1;
    if(samePerson(a,b)){drop(a,b);return}
    if(b.name.localeCompare(a.name)<0||(b.name===a.name&&b.id<a.id)){var t=a;a=b;b=t}
    pairs.push({kind:"name",why:why,a:a,b:b,na:a.nums[0],nb:b.nums[0],at:[],alike:why,also:0});
  }
  B.forEach(function(l){ if(l.length<2)return;
    if(l.length<=6){for(var i=0;i<l.length;i++)for(var j=i+1;j<l.length;j++)pair(l[i],l[j])}
    else{l=l.slice().sort(function(a,b){return a.name.localeCompare(b.name)||a.id-b.id});for(var q=1;q<l.length;q++)pair(l[q-1],l[q])}});
  pairs.sort(function(p,q){return RANK[p.kind]-RANK[q.kind]||(q.alike?1:0)*(q.kind!=="name")-(p.alike?1:0)*(p.kind!=="name")||p.a.name.localeCompare(q.a.name)||p.b.name.localeCompare(q.b.name)});
  var n={near:0,digit:0,swap:0,name:0}; pairs.forEach(function(p){n[p.kind]++});
  return {pairs:pairs,left:left,n:n,numbers:n.near+n.digit+n.swap,names:n.name};
}

/* ---------- the live check of one typed number */
function check(typed,book){
  var iso=book.iso,C=COUNTRIES[iso],d=digitsOf(typed),P=book.people; if(!d)return {state:"empty"};
  var n=norm(typed,iso);
  function who(e){return e.who.map(function(i){return P[i].name})}
  if(!n.bad){
    var e=book.nums.get(n.key),s=slipsOf(n,book.nums);
    if(e){var own=e.who.map(function(i){return P[i]});s=s.filter(function(q){return !q.e.who.some(function(i){return own.some(function(o){return samePerson(o,P[i])||(o.k&&o.sorted===P[i].sorted)})})});return {state:"exact",n:n,names:who(e),slips:s.map(function(q){return {kind:q.kind,at:q.at,typed:q.x,saved:q.y,names:who(q.e),n:q.e.n}})}}
    return {state:s.length?"slip":"unknown",n:n,slips:s.map(function(q){return {kind:q.kind,at:q.at,typed:q.x,saved:q.y,names:who(q.e),n:q.e.n}})};
  }
  if(n.bad==="service"&&/[*#]/.test(typed))return {state:"service"};
  /* not a full number yet, or one digit too many */
  var x=d,full=C[2],i,k,hit=[],seen={}; if(d.indexOf(C[1])===0&&(d.length>full+C[3]||/^\s*(\+|00)/.test(typed)))x=d.slice(C[1].length); else if(d.indexOf("00"+C[1])===0)x=d.slice(2+C[1].length);
  if(C[3]&&x[0]==="0")x=x.slice(1);
  function add(e,digit,at){if(e&&!seen[e.n.key]){seen[e.n.key]=1;hit.push({names:who(e),n:e.n,digit:digit,at:at})}}
  if(x.length===full-1)for(i=0;i<=x.length;i++)for(k=0;k<10;k++)add(book.nums.get(C[1]+x.slice(0,i)+k+x.slice(i)),String(k),i);
  if(x.length===full+1)for(i=0;i<x.length;i++)add(book.nums.get(C[1]+x.slice(0,i)+x.slice(i+1)),x[i],i);
  if(x.length<full){var fits=[];if(x.length>=3)book.nums.forEach(function(e){if(e.n.cc===C[1]&&e.n.nat.indexOf(x)===0)fits.push(who(e)[0])});return {state:"short",toGo:full-x.length,fits:fits,near:hit.filter(function(h){return h.n.nat.indexOf(x)!==0})}}
  return {state:"long",over:x.length-full,near:hit};
}

/* ---------- words */
function stop(s){return /\.$/.test(s)?s:s+"."}
function say(p){
  if(p.kind==="near"||p.kind==="digit")return stop("Press "+p.db+" instead of "+p.da+", and money for "+p.a.name+" goes to "+p.b.name);
  if(p.kind==="swap")return stop("Type "+p.db+" instead of "+p.da+", and money for "+p.a.name+" goes to "+p.b.name);
  return {same:stop("Two different numbers are saved under one name: "+p.a.name),order:p.a.name+" and "+p.b.name+" are the same words in another order.",initial:stop("Only an initial tells "+p.a.name+" from "+p.b.name),letter:stop("One letter tells "+p.a.name+" from "+p.b.name)}[p.why];
}
function because(p){
  return {near:"Keys "+p.da+" and "+p.db+" sit side by side on the keypad.",digit:"One digit is different. Keys "+p.da+" and "+p.db+" do not touch, so this slip is less likely.",swap:"The same two digits, typed in the other order.",name:"In a contact list these two are easy to tap for each other."}[p.kind];
}
function list(R,iso,hide,max){
  var L=["Read the name twice before the PIN:"]; R.pairs.slice(0,max||200).forEach(function(p){
    var la=local(p.na,iso),k=hide?p.at:null; L.push(p.kind==="name"?"- "+p.a.name+" ("+pretty(p.na,iso,hide?tail(p.na):null)+") or "+p.b.name+" ("+pretty(p.nb,iso,hide?tail(p.nb):null)+")":"- "+p.a.name+" ("+pretty(p.na,iso,k)+") or "+p.b.name+" ("+pretty(p.nb,iso,k)+")")});
  if(R.pairs.length>(max||200))L.push("and "+(R.pairs.length-(max||200))+" more pairs"); return L.join("\n");
}
function tail(n){return [n.nat.length-3,n.nat.length-2,n.nat.length-1]}
function label(name,word){word=clean(word).replace(/[()]/g,"");return word?name+" ("+word+")":name}

/* ---------- shop codes: any length from 3 to 14 digits, no list of merchants behind it */
var KIND={near:0,digit:1,swap:2,drop:3,miss:4,extra:5};
function codeOf(raw,iso){
  var t=String(raw==null?"":raw).normalize("NFKC").replace(/[\s\u200b-\u200f\u202a-\u202e]/g,""),r={code:"",amount:""},m;
  if(/[*#]/.test(t)){
    m=t.match(/^\*?182\*8\*1(?:\*(\d*)(?:\*(\d*)(\*.*)?)?)?#?$/); if(!m)return {bad:"menu",code:"",amount:""};
    r.dial=true;r.code=m[1]||"";r.amount=m[2]||"";r.pin=/\d/.test(m[3]||"");
  }else{r.code=digitsOf(t); var n=norm(raw,iso||"RW"); r.phone=!n.bad&&/^[^\d+]*(\+|0)/.test(String(raw))||r.code.length>10&&!n.bad}
  if(!r.code)r.bad="empty"; else if(r.code.length<3)r.bad="short"; else if(r.code.length>14)r.bad="long";
  return r;
}
function group(c){return c.replace(/(\d{3})(?=\d)/g,"$1 ")}
/* x is the right code, y the wrong one: how one slip turns x into y, or null. at = places in x, to = places in y */
function codeSlip(x,y){
  var i=0,a=x.length,b=y.length; if(x===y)return null;
  if(a===b){while(x[i]===y[i])i++;
    if(x.slice(i+1)===y.slice(i+1))return {kind:beside(x[i],y[i])?"near":"digit",at:[i],to:[i],x:x[i],y:y[i]};
    if(x[i]===y[i+1]&&x[i+1]===y[i]&&x.slice(i+2)===y.slice(i+2))return {kind:"swap",at:[i,i+1],to:[i,i+1],x:x.substr(i,2),y:y.substr(i,2)};
    return null}
  if(a===b+1){while(i<b&&x[i]===y[i])i++; if(x.slice(i+1)!==y.slice(i))return null; return i&&x[i-1]===x[i]?{kind:"drop",at:[i-1,i],to:[i-1],x:x[i],y:""}:{kind:"miss",at:[i],to:[],x:x[i],y:""}}
  if(b===a+1){while(i<a&&x[i]===y[i])i++; if(x.slice(i)!==y.slice(i+1))return null; return {kind:"extra",at:[],to:[i],x:"",y:y[i],twice:i>0&&y[i-1]===y[i]}}
  return null;
}
/* the likely wrong codes for one code: a neighbouring key, two digits swapped, a doubled digit pressed once */
function codeSlips(c){
  var out=[],seen={},i,d; function add(y){var q=codeSlip(c,y);if(q&&!seen[y]&&y.length>1){seen[y]=1;q.code=y;out.push(q)}}
  for(i=0;i<c.length;i++)for(d=0;d<10;d++)if(beside(c[i],d))add(c.slice(0,i)+d+c.slice(i+1));
  for(i=0;i+1<c.length;i++)if(c[i]!==c[i+1])add(c.slice(0,i)+c[i+1]+c[i]+c.slice(i+2));
  for(i=0;i+1<c.length;i++)if(c[i]===c[i+1])add(c.slice(0,i)+c.slice(i+1));
  return out;
}
function readShops(text){
  var shops=[],unread=[],seen={}; String(text||"").split(/\r\n|\n|\r/).forEach(function(l){
    l=clean(l.normalize("NFKC")); if(!l)return; var m=l.match(/\*?182\*8\*1\*(\d{3,14})[\d*]*#?/),code="",name="";
    if(m){code=m[1];name=l.replace(m[0]," ")}
    else{var w=l.split(/[\s,;:|\t"]+/).filter(Boolean),i=w.length-1,digits=/^\d+$/; 
      if(i>=0&&digits.test(w[i])){code=w[i--]; if(code.length<=3)while(i>=0&&digits.test(w[i])&&w[i].length<=3&&code.length<9)code=w[i--]+code; name=w.slice(0,i+1).join(" ")}
      else if(i>0&&digits.test(w[0])&&w[0].length>2){code=w[0];name=w.slice(1).join(" ")}}
    name=clean(name.replace(/^[\s,;:=\-•|]+|[\s,;:=\-|(]+$/g,"")).slice(0,60);
    if(code.length<3||code.length>14){unread.push(l.slice(0,80));return}
    name=name||"Shop "+group(code); if(seen[name+"|"+code])return; seen[name+"|"+code]=1; shops.push({name:name,code:code})});
  return {shops:shops.slice(0,1000),unread:unread};
}
function findShops(shops){
  var o=[],i,j,q; for(i=0;i<shops.length;i++)for(j=i+1;j<shops.length;j++){var a=shops[i],b=shops[j];
    if(a.code===b.code){o.push({kind:"same",a:a,b:b,at:[],to:[]});continue}
    q=codeSlip(a.code,b.code); if(q){q.a=a;q.b=b;o.push(q)}}
  return o.sort(function(p,q){return (p.kind==="same"?9:KIND[p.kind])-(q.kind==="same"?9:KIND[q.kind])});
}
function checkCode(raw,shops,iso){
  var r=codeOf(raw,iso); shops=shops||[]; if(r.bad)return r;
  var own=shops.filter(function(s){return s.code===r.code}),by={},hits=[];
  r.shop=own.map(function(s){return s.name});
  shops.forEach(function(s){if(s.code===r.code)return;var q=codeSlip(r.code,s.code);if(q){if(by[s.code]){by[s.code].name+=" or "+s.name;return}q.code=s.code;q.name=s.name;by[s.code]=q;hits.push(q)}});
  hits.sort(function(a,b){return KIND[a.kind]-KIND[b.kind]});
  r.hits=hits; r.slips=hits.concat(codeSlips(r.code).filter(function(q){return !by[q.code]}));
  if(r.amount&&!own.length)r.crossed=shops.filter(function(s){return s.code===r.amount}).map(function(s){return s.name})[0]||"";
  return r;
}
function sayCode(q){
  var to=q.name?"the money goes to "+q.name:"you are paying "+group(q.code)+", not this shop";
  return stop({near:"Press "+q.y+" instead of "+q.x,digit:"Press "+q.y+" instead of "+q.x,swap:"Type "+q.y+" instead of "+q.x,drop:"Press "+q.x+" once instead of twice",miss:"Leave out one "+q.x,extra:q.twice?"Press "+q.y+" twice instead of once":"Press "+q.y+" by accident"}[q.kind]+", and "+to);
}
function whyCode(q){
  return {near:"Keys "+q.x+" and "+q.y+" sit side by side on the keypad.",digit:"Keys "+q.x+" and "+q.y+" do not touch, so this slip is less likely.",swap:"The same two digits, typed in the other order.",drop:"A digit that comes twice is easy to press once.",miss:"One digit is missing, so the code is shorter.",extra:"One digit too many, so the code is longer.",same:"One code is saved under two names."}[q.kind];
}
function dialString(code){return "*182*8*1*"+code+"#"}
function sampleShops(){return "Corner Grocery 003 416\nBread Shop 003 419\nPharmacy 008 205\nButcher 008 250\nHair Salon 001 778\nHardware 004 962"}

/* ---------- the sample: invented people, invented numbers, written the way phones export them */
function sample(){
  var A=["Aline M.|0780 003 412","Eric Plumber|+250780006412","Mama Keza|0780 005 127","Moto Hassan|0780 008 127","Rent Mr Alphonse|250780004916","School Fees Office|+250 780 004 196","Water Technician|0780 007 350","Yvette Tailor|0780 002 350","Solange Salon|0780 009 083","Papa Bosco|0780 009 080",
   "Jean Claude|0780 001 604","Jean Claude N.|0780 007 268","Claudine U.|0780 004 035","Claudine V.|0780 002 871","Diane Uwase|0780 005 549","Uwase Diane|0780 001 937",
   "Grace MTN|0780 001 775","Grace Airtel|0730 001 775"],
   B=["Agnes Market","Alice Cousin","Amina","Ange Hair","Auntie Rose","Bakery Kimironko","Beata","Bernard Driver","Butcher Remera","Carine","Cedric Football","Charlotte","Coach Olivier","Didier Work","Daycare Gisozi","Edith","Egg Supplier","Electrician Paul","Emery","Fabrice Choir","Fiona","Fruit Stall Zula","Gaspard","Gatete Garage","Hardware Shop","Honorine","Ibrahim","Innocent Guard","Isabelle","Josiane","Kevin","Landry","Liliane Bank","Milk Lady","Mutesi","Noella","Printer Gikondo","Regis","Sandrine","Theo Neighbour","Umutoni","Vincent Mason"],
   used={},o=[],seed=7;
  function rnd(){seed=(seed*48271)%2147483647;return seed/2147483647}
  function far(x){for(var k in used){var d=0,df=[];for(var i=0;i<9;i++)if(k[i]!==x[i]){d++;df.push(i)}if(d<2||(d===2&&df[1]===df[0]+1&&k[df[0]]===x[df[1]]&&k[df[1]]===x[df[0]]))return false}return true}
  A.forEach(function(l){used[norm(l.split("|")[1],"RW").nat]=1});
  B.forEach(function(n){var x;do{x="78000"+String(Math.floor(rnd()*10000)).padStart(4,"0")}while(!far(x));used[x]=1;A.push(n+"|0"+x)});
  A.forEach(function(l,i){var n=l.split("|")[0],t=l.split("|")[1];
    if(i%3===0)o.push("BEGIN:VCARD\r\nVERSION:3.0\r\nFN:"+n+"\r\nTEL;TYPE=CELL:"+t+"\r\nEND:VCARD");
    else if(i%3===1)o.push("BEGIN:VCARD\r\nVERSION:2.1\r\nN;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:;"+n.replace(/ /g,"=20")+";;;\r\nFN;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:"+n.replace(/ /g,"=20")+"\r\nTEL;CELL:"+t+"\r\nEND:VCARD");
    else o.push("BEGIN:VCARD\r\nVERSION:4.0\r\nFN:"+n+"\r\nitem1.TEL;VALUE=uri;TYPE=\"voice,cell\":tel:"+(t[0]==="0"?"+250"+t.slice(1):t).replace(/ /g,"-")+"\r\nEND:VCARD")});
  return o.join("\r\n")+"\r\n";
}
g.CORE={COUNTRIES:COUNTRIES,beside:beside,norm:norm,local:local,pretty:pretty,read:read,find:find,check:check,say:say,because:because,list:list,label:label,tail:tail,bytesToText:bytesToText,sample:sample,nameKey:nameKey,
 codeOf:codeOf,group:group,codeSlip:codeSlip,codeSlips:codeSlips,readShops:readShops,findShops:findShops,checkCode:checkCode,sayCode:sayCode,whyCode:whyCode,dialString:dialString,sampleShops:sampleShops};
if(typeof module!=="undefined")module.exports=g.CORE;
})(typeof window!=="undefined"?window:globalThis);
