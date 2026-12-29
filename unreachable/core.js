/* When Was I Unreachable? All the calculation, no page code.
   Times are "wall seconds": the clock on the phone, written as if it were UTC, so that no time zone can shift them. */
(function(g){
"use strict";
var DAY=86400, CAP=7*DAY, QUICK=120, MAX_CLOCK=120;
function wall(y,m,d,h,mi,s){ var t=Date.UTC(y,m-1,d,h||0,mi||0,s||0); var x=new Date(t);
  if(x.getUTCMonth()!==m-1||x.getUTCDate()!==d||h>23||mi>59||(s||0)>59||y<1990||y>2100) return null; return t/1000; }
function fromEpoch(ms){ var d=new Date(ms); return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate(),d.getHours(),d.getMinutes(),d.getSeconds())/1000; }
function parts(w){ var d=new Date(w*1000); return {y:d.getUTCFullYear(),m:d.getUTCMonth()+1,d:d.getUTCDate(),h:d.getUTCHours(),mi:d.getUTCMinutes(),s:d.getUTCSeconds(),wd:d.getUTCDay()}; }
function p2(n){ return (n<10?"0":"")+n; }
var WD=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"], MO=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
function hm(w){ var p=parts(w); return p2(p.h)+":"+p2(p.mi); }
function dayName(w){ var p=parts(w); return WD[p.wd]+" "+p.d+" "+MO[p.m-1]; }
function iso(w){ var p=parts(w); return p.y+"-"+p2(p.m)+"-"+p2(p.d); }
function slotTime(s){ s=((s%48)+48)%48; return p2(Math.floor(s/2))+":"+(s%2?"30":"00"); }
function dur(sec){ var m=Math.round(sec/60), h=Math.floor(m/60); m-=h*60; return h? h+" h"+(m?" "+m+" min":"") : m+" min"; }

/* ---------- words that mark an alert */
var MISSED=/missed\s+(?:an?\s+|the\s+|\(?\d+\)?\s+)?(?:\w+\s+)?calls?\b|missed\s+calls?\b|appels?\s+(?:manqu|en\s+absence)/i;
var TRIED=/called\s+you|tried\s+(?:to\s+)?(?:call|calling|reach|reaching)|vous\s+a\s+appel|essay\S*\s+de\s+vous\s+(?:joindre|appeler)|cherch\S*\s+à\s+vous\s+joindre/i;
var BACK=/(?:is|are)\s+(?:now\s+)?(?:back|available|reachable)|now\s+(?:available|reachable|be\s+(?:called|reached))|back\s+on\s+(?:the\s+)?network|(?:est|à)\s+nouveau\s+(?:joignable|disponible)|est\s+(?:maintenant\s+)?(?:joignable|disponible)/i;
var MON={jan:1,feb:2,fev:2,"fév":2,mar:3,apr:4,avr:4,may:5,mai:5,jun:6,juin:6,jul:7,juil:7,aug:8,aou:8,"aoû":8,sep:9,oct:10,nov:11,dec:12,"déc":12};
var MONRE="jan\\w*|feb\\w*|f[ée]v\\w*|mar\\w*|apr\\w*|avr\\w*|may|mai|june?|juin|july?|juil\\w*|aug\\w*|ao[uû]\\w*|sep\\w*|oct\\w*|nov\\w*|d[ée]c\\w*";
function mon(s){ s=s.toLowerCase(); return MON[s.slice(0,4)]||MON[s.slice(0,3)]||0; }
var YR=function(s){ return s.length===2? 2000+ +s : +s; };

/* every date and time in a text: [{a,b,y,m,d | x,z (order unknown), h,mi,s}] */
function stamps(t){
  var D=[],T=[],m,re, used=[];
  function free(a,b){ return !used.some(function(u){ return a<u[1]&&b>u[0]; }); }
  function add(o,a,b){ if(!free(a,b)) return; o.a=a;o.b=b; used.push([a,b]); D.push(o); }
  re=/(?:^|[^\d+])((?:19|20)\d{2})[-\/.:](\d{1,2})[-\/.:](\d{1,2})(?!\d)/g; while(m=re.exec(t)) add({y:+m[1],m:+m[2],d:+m[3]},m.index+m[0].length-(m[1].length+m[2].length+m[3].length+2),re.lastIndex);
  re=/(?:^|[^\d+])(\d{1,2})[-\/.:](\d{1,2})[-\/.:]((?:19|20)\d{2})(?!\d)/g; while(m=re.exec(t)) add({x:+m[1],z:+m[2],y:+m[3]},re.lastIndex-(m[1].length+m[2].length+m[3].length+2),re.lastIndex);
  re=/(?:^|[^\d+])(\d{1,2})([-\/.])(\d{1,2})\2(\d{2})(?!\d)/g; while(m=re.exec(t)) add({x:+m[1],z:+m[3],y:YR(m[4])},re.lastIndex-(m[1].length+m[3].length+4),re.lastIndex);
  re=/(?:^|[^\d+])(\d{2}):(\d{2}):(\d{2})(?=[\s,]+\d{1,2}:\d{2})/g; while(m=re.exec(t)) add({x:+m[1],z:+m[2],y:YR(m[3])},re.lastIndex-8,re.lastIndex);
  re=new RegExp("(?:^|[^\\d+])(\\d{1,2})(?:st|nd|rd|th|er)?[\\s-]+(?:of\\s+)?("+MONRE+")\\b\\.?(?:[\\s,-]+((?:19|20)\\d{2}|\\d{2})(?!\\d|[:.h]\\d))?","gi"); while(m=re.exec(t)) add({d:+m[1],m:mon(m[2]),y:m[3]?YR(m[3]):0},m.index+(/^\d/.test(m[0])?0:1),re.lastIndex);
  re=new RegExp("\\b("+MONRE+")\\b\\.?[\\s-]+(\\d{1,2})(?:st|nd|rd|th)?(?![\\d:.h])(?:[\\s,-]+((?:19|20)\\d{2})(?![\\d:]))?","gi"); while(m=re.exec(t)) add({d:+m[2],m:mon(m[1]),y:m[3]?YR(m[3]):0},m.index,re.lastIndex);
  re=/(?:^|[^\d+\/.:-])(\d{1,2})[-\/](\d{1,2})(?![\d\/:-])/g; while(m=re.exec(t)) add({x:+m[1],z:+m[2],y:0},re.lastIndex-(m[1].length+m[2].length+1),re.lastIndex);
  re=/\b(today|yesterday|aujourd'?hui|hier)\b/gi; while(m=re.exec(t)) add({rel:/^(y|h)/i.test(m[1])?1:0},m.index,re.lastIndex);
  re=/(^|[^\d:+])(\d{1,2})\s?[:h]\s?(\d{2})(?::(\d{2}))?(?:\.\d+)?(?!\d)(?:\s*([ap])\.?\s?m\b\.?)?/gi;
  while(m=re.exec(t)){ var a=m.index+m[1].length,b=re.lastIndex; if(!free(a,b)) continue; T.push(clock(m[2],m[3],m[4],m[5],a,b)); }
  re=/(\bat:?\s+|à\s+|\btime:?\s*)(\d{1,2})\.(\d{2})(?!\.?\d)(?:\s*([ap])\.?\s?m\b\.?)?/gi;
  while(m=re.exec(t)){ a=m.index+m[1].length;b=re.lastIndex; if(!free(a,b)) continue; T.push(clock(m[2],m[3],0,m[4],a,b)); }
  T=T.filter(Boolean); T.forEach(function(x){ used.push([x.a,x.b]); });
  D.sort(function(p,q){return p.a-q.a}); T.sort(function(p,q){return p.a-q.a});
  /* pair each time with the nearest unused date */
  var out=T.map(function(x){ var best=null,bd=1e9; D.forEach(function(d){ if(d.u) return; var g=d.a>=x.b? d.a-x.b : x.a-d.b; if(g<bd&&g<=14){bd=g;best=d;} });
    if(best) best.u=1; var o={a:x.a,b:x.b,h:x.h,mi:x.mi,s:x.s}; if(best){ o.a=Math.min(o.a,best.a);o.b=Math.max(o.b,best.b); ["y","m","d","x","z","rel"].forEach(function(k){ if(best[k]!==undefined) o[k]=best[k]; }); o.dated=1; } return o; });
  return {st:out,used:used,dates:D};
}
function clock(h,mi,s,ap,a,b){ h=+h;mi=+mi;s=+(s||0); if(ap){ if(h<1||h>12) return null; h=h%12+(/p/i.test(ap)?12:0); } if(h===24&&!mi) h=0; if(h>23||mi>59||s>59) return null; return {h:h,mi:mi,s:s,a:a,b:b}; }

/* one stamp to wall seconds. order: 'dmy' | 'mdy'. arr: arrival, or null; now: latest possible moment */
function resolve(s,order,arr,now){
  var top=arr!==null&&arr!==undefined?arr:null, y,m,d;
  if(s.rel!==undefined){ if(top===null) return {err:"date"}; var q=parts(top-s.rel*DAY); return {w:wall(q.y,q.m,q.d,s.h,s.mi,s.s)}; }
  if(!s.dated){ if(top===null) return {err:"date"}; q=parts(top); var w=wall(q.y,q.m,q.d,s.h,s.mi,s.s); if(w>top+MAX_CLOCK) w-=DAY; return {w:w,noDate:1}; }
  if(s.x!==undefined){ d=order==="mdy"?s.z:s.x; m=order==="mdy"?s.x:s.z; if(m>12&&d<=12){ var k=m;m=d;d=k; } } else { d=s.d;m=s.m; }
  y=s.y; var ny=0;
  if(!y){ ny=1; var lim=top!==null?top+MAX_CLOCK:now; y=parts(lim).y; w=wall(y,m,d,s.h,s.mi,s.s); if(w===null||w>lim) w=wall(y-1,m,d,s.h,s.mi,s.s); return w===null?{err:"bad"}:{w:w,noYear:1}; }
  w=wall(y,m,d,s.h,s.mi,s.s); return w===null?{err:"bad"}:{w:w};
}

/* one message: null when it is not an alert, else {kind:'alert',hits:[..]} | {kind:'back'} | {kind:'unread',why} */
var NUM=/(?:\+|\b00)?(?:\d{0,3} ?\(\d{1,4}\)[ -]?)?\d[\dxX*•#\- .]{3,18}[\dxX*•#]/g;
function readMessage(raw){
  var t=String(raw).replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g,"").replace(/[\u00a0\u202f\u2009]/g," ").replace(/\s+/g," ");
  var isM=MISSED.test(t), isT=TRIED.test(t);
  if(!isM&&BACK.test(t)&&/\d{5,}|network|réseau|joignable/i.test(t)) return {kind:"back"};
  if(!isM&&!isT) return null;
  var S=stamps(t), mask=t.split(""); S.used.forEach(function(u){ for(var i=u[0];i<u[1];i++) mask[i]="|"; }); var mt=mask.join(""), nums=[],m;
  NUM.lastIndex=0; while(m=NUM.exec(mt)){ var c=m[0].replace(/[^\dxX*•#+]/g,""); if(c.replace("+","").length<7||/^[xX*•#]/.test(c)) continue; nums.push({a:m.index,b:m.index+m[0].length,v:c}); }
  if(!nums.length){ var sh=/\b(?:from|by|du|de)\s*:?\s*(\d{3,6})\b/i.exec(mt); if(sh) nums.push({a:sh.index,b:sh.index+sh[0].length,v:sh[1]}); }
  var named=/\b(?:from|by|du|de|d'un|number|numéro|caller|appelant)\b|called|tried|appel(?:é|le)|essay/i.test(mt);
  if(!nums.length){
    if(!S.st.length&&!S.dates.length) return null;
    if(!/you(?:'ve| have)?\s+(?:have\s+)?(?:\S+\s+)?missed|vous avez/i.test(t)) return null;
    nums.push({a:0,b:0,v:""});
  } else if(!named&&!S.st.length) return null;
  if(!S.st.length) return {kind:"unread",why:S.dates.length?"no time":"no date or time"};
  var before=nums[0].v!==""&&S.st[0].b<=nums[0].a, hits=[];
  for(var i=0;i<nums.length;i++){
    var lo=before?(i?nums[i-1].b:0):nums[i].b, hi=before?nums[i].a:(i+1<nums.length?nums[i+1].a:t.length);
    var st=S.st.filter(function(s){ return s.a>=lo&&s.b<=hi; }); if(!st.length) continue;
    var lead=i?nums[i-1].b:0; if(!before) S.st.forEach(function(x){ if(x.b<=nums[i].a&&x.b>lead) lead=x.b; });
    var pre=mt.slice(lead,nums[i].a), post=mt.slice(nums[i].b,hi), n=1, q;
    if(q=/(\d{1,3})\s*\)?\s*(?:new\s+)?(?:missed|appels?)/i.exec(pre)) n=+q[1]; else if(q=/(\d{1,3})\s*(?:times|fois|x\b|calls|appels)/i.exec(post)||/(\d{1,3})\s*(?:times|fois|calls|appels)/i.exec(pre)) n=+q[1];
    if(n<1) n=1;
    if(st.length>1) st.forEach(function(s){ hits.push({st:s,who:nums[i].v,count:1}); }); else hits.push({st:st[0],who:nums[i].v,count:n});
  }
  return hits.length?{kind:"alert",hits:hits}:{kind:"unread",why:"no time beside the number"};
}
function callerKey(v){ if(!v) return "?"; var d=v.replace(/^\+|^00/,"").toUpperCase().replace(/[*•#]/g,"X"); return d.length>9? d.slice(-9): d.replace(/^0/,""); }
function tail(v){ var d=(v||"").replace(/\D/g,""); return /[xX*•#]$/.test(v||"")||d.length<7 ? "" : d.slice(-3); }

/* ---------- a reader you can feed messages, text or XML pieces */
function reader(){
  var R={msgs:0,alerts:[],back:0,other:0,unread:[],unreadCount:0,span:null,calls:0,noArrival:0}, buf="";
  function take(body,arr,src){
    R.msgs++; if(arr!==null){ if(!R.span) R.span=[arr,arr]; else { if(arr<R.span[0]) R.span[0]=arr; if(arr>R.span[1]) R.span[1]=arr; } }
    var r=readMessage(body); if(!r){ R.other++; return; } if(r.kind==="back"){ R.back++; return; }
    if(r.kind==="unread"){ unread(body,r.why); return; }
    r.hits.forEach(function(h){ R.alerts.push({st:h.st,who:h.who,count:h.count,arr:arr,raw:body}); });
  }
  function unread(body,why){ R.unreadCount++; if(R.unread.length<20) R.unread.push({text:String(body).slice(0,220),why:why}); }
  var ENT={amp:"&",lt:"<",gt:">",quot:'"',apos:"'"};
  function un(s){ return s.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi,function(a,x,d,n){ if(n) return ENT[n]||a; var c=x?parseInt(x,16):+d; return c>0xffff? String.fromCodePoint(Math.min(c,0x10ffff)) : String.fromCharCode(c); }); }
  var EL=/<sms\s+((?:[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*')\s*)*)\/?>/g;
  function attr(s,k){ var m=new RegExp("(?:^|\\s)"+k+"\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)')").exec(s); return m? un(m[1]!==undefined?m[1]:m[2]) : null; }
  function xml(piece){
    buf+=piece; var m,last=0; EL.lastIndex=0; R.calls+=(piece.match(/<call\s/g)||[]).length;
    while(m=EL.exec(buf)){ last=EL.lastIndex; var ty=attr(m[1],"type"); if(ty!==null&&ty!=="1") continue; var dt=Number(attr(m[1],"date")); take(attr(m[1],"body")||"", isFinite(dt)&&dt>6e11? fromEpoch(dt) : null); }
    var i=buf.indexOf("<sms",last); buf= i>=0 ? buf.slice(i) : buf.slice(Math.max(last,buf.length-8));
  }
  function text(s){
    var L=String(s).replace(/\r\n?/g,"\n").split("\n"), cur=null, joined=0;
    function flush(){ if(cur!==null) take(cur,null); cur=null; joined=0; }
    L.forEach(function(l){
      if(!l.trim()){ flush(); return; }
      var hot=MISSED.test(l)||TRIED.test(l)||BACK.test(l);
      if(cur!==null&&!hot&&joined<4){ var r=readMessage(cur); if(!r||r.kind==="unread"){ cur+=" "+l; joined++; return; } }
      if(cur!==null&&hot&&!MISSED.test(cur)&&!TRIED.test(cur)&&!BACK.test(cur)&&!/\d{2}/.test(cur)){ cur+=" "+l; return; }
      flush(); cur=l;
    }); flush();
  }
  return {xml:xml,text:text,result:function(){ return R; }};
}

/* day or month first? 'dmy'|'mdy' and how sure: 'seen' (a number above 12), 'arrival', 'assumed', 'none' */
function dateOrder(raw){
  var a=0,b=0,amb=0,ga=0,gb=0;
  raw.forEach(function(r){ var s=r.st; if(!s||s.x===undefined) return; if(s.x>12&&s.z<=12) a++; else if(s.z>12&&s.x<=12) b++; else if(s.x!==s.z){ amb++; if(r.arr!==null){ [["dmy",0],["mdy",1]].forEach(function(o){ var w=resolve(s,o[0],r.arr,r.arr).w; if(w!==undefined&&w!==null){ var g=r.arr-w; if(g>=-MAX_CLOCK&&g<=CAP){ if(o[1]) gb++; else ga++; } } }); } } });
  if(a!==b) return {order:a>b?"dmy":"mdy",how:"seen",amb:amb,clash:Math.min(a,b)}; if(ga!==gb) return {order:ga>gb?"dmy":"mdy",how:"arrival",amb:amb,clash:0};
  return {order:"dmy",how:amb?"assumed":"none",amb:amb,clash:0};
}
/* raw alerts to clean ones: {at,back,who,count,note}. back=null when the return is not known */
function settle(raw,opt){
  opt=opt||{}; var now=opt.now||fromEpoch(Date.now()), od=opt.order?{order:opt.order,how:"chosen",amb:0,clash:0}:dateOrder(raw), out=[],bad=[],seen={},N={noYear:0,dup:0,late:0,early:0,quick:0,noArrival:0,future:0}, shift=(opt.shift||0)*1800; /* half hours the phone's clock was ahead of this device */
  raw.forEach(function(r){
    var q=r.w!==undefined? {w:r.w} : resolve(r.st,od.order,r.arr,now);
    if(q.err||q.w===null){ bad.push({text:String(r.raw||"").slice(0,220),why:q.err==="date"?"a time but no date":"a date that does not exist"}); return; }
    if(q.w>now+DAY){ N.future++; bad.push({text:String(r.raw||"").slice(0,220),why:"a date in the future"}); return; }
    if(q.noYear) N.noYear++;
    var at=q.w, back=null, note="", arr=r.arr===undefined||r.arr===null?null:r.arr+(r.st?shift:0);
    if(arr===null){ N.noArrival++; note="point"; }
    else { var gap=arr-at; if(gap<-MAX_CLOCK){ N.early++; note="early"; } else if(gap<QUICK){ N.quick++; note="quick"; } else if(gap>CAP){ N.late++; note="late"; } else back=arr; }
    var k=callerKey(r.who)+"@"+at, o=seen[k];
    if(o){ N.dup++; o.count=Math.max(o.count,r.count); if(back!==null&&(o.back===null||back<o.back)){ o.back=back; o.note=""; } return; }
    seen[k]=o={at:at,back:back,who:callerKey(r.who),tail:tail(r.who),count:r.count,note:note}; out.push(o);
  });
  out.sort(function(a,b){ return a.at-b.at||(a.back||0)-(b.back||0); });
  return {alerts:out,order:od,bad:bad,notes:N};
}

function analyse(alerts,opt){
  opt=opt||{}; if(!alerts.length) return null;
  var last=-Infinity,first=Infinity; alerts.forEach(function(a){ last=Math.max(last,a.back||a.at); first=Math.min(first,a.at); });
  if(opt.span) first=Math.min(first,opt.span[0]);
  var d1=Math.floor(last/DAY), d0=Math.floor(first/DAY); if(opt.days) d0=Math.max(d0,d1-opt.days+1);
  var A=alerts.filter(function(a){ return a.at>=d0*DAY; }), n=d1-d0+1, S=[];
  A.forEach(function(a){ if(a.back===null) return; var l=S[S.length-1]; if(l&&a.at<=l.b){ if(a.back>l.b) l.b=a.back; l.calls+=a.count; l.who[a.who]=1; } else { var w={}; w[a.who]=1; S.push({a:a.at,b:a.back,calls:a.count,who:w}); } });
  /* quick or undated calls that fall inside a proven stretch belong to it */
  A.forEach(function(a){ if(a.back!==null) return; for(var i=0;i<S.length;i++) if(a.at>=S[i].a&&a.at<=S[i].b){ S[i].calls+=a.count; S[i].who[a.who]=1; break; } });
  S.forEach(function(s){ s.people=Object.keys(s.who).length; delete s.who; });
  var total=0,longest=null; S.forEach(function(s){ total+=s.b-s.a; if(!longest||s.b-s.a>longest.b-longest.a) longest=s; });
  /* callers in the order they first tried */
  var C={},cl=[]; A.forEach(function(a){ if(!C[a.who]){ C[a.who]={i:cl.length,tail:a.tail,tries:0,alerts:0,hidden:a.who==="?"}; cl.push(C[a.who]); } C[a.who].tries+=a.count; C[a.who].alerts++; });
  cl.forEach(function(c){ var s="",k=c.i; do{ s=String.fromCharCode(65+k%26)+s; k=Math.floor(k/26)-1; }while(k>=0); c.name="Caller "+s; });
  /* day by day, and half hour by half hour */
  var days=[],slots=new Array(48).fill(0),grid=[]; for(var i=0;i<n;i++){ days.push({day:(d0+i)*DAY,off:[],calls:[],sec:0}); grid.push(new Uint8Array(48)); }
  S.forEach(function(s){ for(var d=Math.floor(s.a/DAY);d<=Math.floor((s.b-1)/DAY);d++){ var o=days[d-d0]; if(!o) continue; var a=Math.max(s.a,d*DAY)-d*DAY,b=Math.min(s.b,(d+1)*DAY)-d*DAY; o.off.push([a,b]); o.sec+=b-a; for(var k=Math.floor(a/1800);k*1800<b;k++) grid[d-d0][k]=1; } });
  A.forEach(function(a){ var d=Math.floor(a.at/DAY)-d0; days[d].calls.push({s:a.at-days[d].day,who:C[a.who].i,count:a.count,known:a.back!==null,quick:a.note==="quick"}); if(a.back===null&&a.note!=="quick") grid[d][Math.floor((a.at-days[d].day)/1800)]=1; });
  grid.forEach(function(r){ for(var k=0;k<48;k++) slots[k]+=r[k]; });
  /* the hours that repeat: the busiest half hour and its neighbours with at least half as many days, three days at least */
  var pk=Math.max.apply(null,slots), rep=null;
  if(pk>=3&&n>=3){ var th=Math.max(3,Math.ceil(pk/2)), p=slots.indexOf(pk), f=p,e=p; while(e-f<47&&slots[(f+47)%48]>=th) f--; while(e-f<47&&slots[(e+1)%48]>=th) e++;
    if(e-f>=47) rep={from:0,to:48,days:0,all:true}; else { if(f<0){ f+=48;e+=48; } rep={from:f,to:e+1,days:0}; }
    var set={}; for(var q=rep.from;q<rep.to;q++) for(i=0;i<n;i++) if(grid[i][q%48]) set[i-(q>=48?1:0)]=1; rep.days=Object.keys(set).length; }
  /* best hours to call: longest run of half hours between 07:00 and 21:00 with the fewest gap days; one day in ten is let through, so that a single flat battery does not rule the whole day out */
  var best=null; for(var lim=Math.min.apply(null,slots.slice(14,42))+Math.floor(n/10);!best;lim++){ var r0=-1; for(q=14;q<=42;q++){ if(q<42&&slots[q]<=lim){ if(r0<0) r0=q; } else if(r0>=0){ if(q-r0>=2&&(!best||q-r0>best.to-best.from)) best={from:r0,to:q}; r0=-1; } } }
  set={}; for(q=best.from;q<best.to;q++) for(i=0;i<n;i++) if(grid[i][q]) set[i]=1; best.days=Object.keys(set).length;
  var tries=0; A.forEach(function(a){ tries+=a.count; });
  var hits=0; if(rep&&!rep.all) A.forEach(function(a){ var k=Math.floor((a.at%DAY)/1800); if((k>=rep.from&&k<rep.to)||(k+48>=rep.from&&k+48<rep.to)) hits+=a.count; });
  return {d0:d0*DAY,n:n,days:days,stretches:S,total:total,longest:longest,callers:cl,tries:tries,alerts:A.length,points:A.filter(function(a){return a.back===null}).length,slots:slots,repeat:rep,repeatTries:hits,best:best,older:alerts.length-A.length};
}

/* ---------- text to take away */
function familyLine(r){
  var s="Best time to call me: between "+slotTime(r.best.from)+" and "+slotTime(r.best.to)+".";
  if(r.repeat&&!r.repeat.all) s+=" My phone often has no network between "+slotTime(r.repeat.from)+" and "+slotTime(r.repeat.to)+". If you try then, send me an SMS and I'll call back.";
  else s+=" If I don't pick up, send me an SMS and I'll call back."; return s;
}
function operatorText(r,place){
  var p=(place||"").trim(), L=[]; L.push("Missed-call alerts show that my phone could not be reached"+(p?" at "+p:"")+(r.n===1?" on "+iso(r.d0):" between "+iso(r.d0)+" and "+iso(r.d0+(r.n-1)*DAY))+".");
  if(r.stretches.length) L.push("At least "+dur(r.total)+" off the network in "+r.stretches.length+(r.stretches.length===1?" stretch":" stretches")+". The longest was "+dur(r.longest.b-r.longest.a)+", from "+iso(r.longest.a)+" "+hm(r.longest.a)+".");
  if(r.repeat&&!r.repeat.all) L.push("It repeats between "+slotTime(r.repeat.from)+" and "+slotTime(r.repeat.to)+": "+r.repeat.days+" of "+r.n+" days.");
  L.push("Calls missed: "+r.tries+", from "+r.callers.length+(r.callers.length===1?" number":" different numbers")+". Please check coverage there at those hours."); return L.join("\n");
}
function cell(s){ s=String(s); if(/^[=+\-@\t]/.test(s)) s="'"+s; return /[",\n\r]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s; }
function csv(r,place,alerts){
  var L=["off_from,back_at,minutes,missed_calls,different_callers,place"]; r.stretches.forEach(function(s){ L.push([iso(s.a)+" "+hm(s.a),iso(s.b)+" "+hm(s.b),Math.round((s.b-s.a)/60),s.calls,s.people,cell((place||"").trim())].join(",")); });
  r.days.forEach(function(d){ d.calls.forEach(function(c){ if(c.known) return; var w=d.day+c.s; if(r.stretches.some(function(s){return w>=s.a&&w<=s.b})) return; L.push([iso(w)+" "+hm(w),"not known","",c.count,1,cell((place||"").trim())].join(",")); }); }); return L.join("\r\n")+"\r\n";
}

/* ---------- the sample: an SMS backup file, invented, read by the same reader as yours */
function sampleXml(){
  var num=function(k){ return "+2507800001"+p2(k); }, out=[], add=function(d,h,mi,body,addr){ out.push([new Date(2026,10,30+d,h,mi,20).getTime(),body,addr]); };
  function off(d,back,calls){ var g=back[2]||0; calls.forEach(function(c,i){ var q=new Date(Date.UTC(2026,10,30+d+(c[3]||0),c[0],c[1])); add(d+g,back[0],back[1]+(i>1?1:0),"You have "+(c[4]||1)+" missed call"+((c[4]||1)>1?"s":"")+" from "+num(c[2])+" AT "+q.toISOString().slice(0,10)+" "+q.toISOString().slice(11,16),"MissedCall"); }); }
  /* day 0 is Monday 30 November 2026 */
  off(0,[21,24],[[19,6,1],[20,15,2]]); off(1,[21,28],[[19,31,3]]); off(3,[21,22],[[19,12,1],[19,48,4,0,2]]); off(4,[21,27],[[19,3,5],[20,40,6]]);
  off(7,[21,19],[[19,9,2]]); off(8,[21,26],[[19,22,1],[20,5,7]]); off(9,[21,25],[[19,4,3],[19,55,8]]); off(10,[21,21],[[19,40,1,0,2]]);
  off(12,[7,41,1],[[9,14,9],[11,50,4],[13,5,1,0,3],[16,32,10],[18,20,2],[19,45,1]]);
  off(14,[21,29],[[19,7,1],[20,31,11]]); off(15,[21,23],[[19,16,5]]); off(16,[21,20],[[19,2,3],[20,22,2]]); off(17,[21,26],[[19,35,6]]); off(18,[21,28],[[19,10,1],[20,2,7]]); off(20,[21,24],[[19,13,4],[19,58,1]]);
  off(5,[13,2],[[12,24,9]]); add(2,10,4,"The number "+num(2)+" you called is now available.","MissedCall"); add(6,8,30,"Meeting moved to 10:00 tomorrow.","+250780000112"); add(11,17,45,"Your bundle ends today at 23:59.","Info"); add(19,9,12,"Umva, turahura saa kumi.","+250780000109");
  out.sort(function(a,b){return a[0]-b[0]}); var e=function(s){return s.replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;")};
  return "<?xml version='1.0' encoding='UTF-8' standalone='yes' ?>\n<smses count=\""+out.length+"\">\n"+out.map(function(o){ return '  <sms protocol="0" address="'+e(o[2])+'" date="'+o[0]+'" type="1" subject="null" body="'+e(o[1])+'" read="1" status="-1" />'; }).join("\n")+"\n</smses>\n";
}
g.CORE={DAY:DAY,CAP:CAP,QUICK:QUICK,wall:wall,fromEpoch:fromEpoch,parts:parts,hm:hm,dayName:dayName,iso:iso,slotTime:slotTime,dur:dur,stamps:stamps,readMessage:readMessage,reader:reader,dateOrder:dateOrder,settle:settle,analyse:analyse,familyLine:familyLine,operatorText:operatorText,csv:csv,sampleXml:sampleXml};
if(typeof module!=="undefined") module.exports=g.CORE;
})(typeof window!=="undefined"?window:globalThis);
