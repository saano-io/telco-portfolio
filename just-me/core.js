/* Was It Just Me? All the calculation, no page code. Only the time and the sender of each message are kept; words are dropped as the file is read.
   Times are "wall seconds": the clock written in the chat, as if it were UTC, so that no time zone can shift them. */
(function(g){
"use strict";
var LUCK=[.01,.08,.4];                                  /* how many silences like it chance alone would give in the whole export: limits for strong, fair, weak */
var DAY=86400, SLOT=900, NEAR=56;                       /* compare with days at most 8 weeks away */
var WD=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"], MO=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
function p2(n){ return (n<10?"0":"")+n; }
function wall(y,m,d,h,mi,s){ var t=Date.UTC(y,m-1,d,h||0,mi||0,s||0), x=new Date(t); return x.getUTCMonth()!==m-1||x.getUTCDate()!==d||h>23||mi>59||s>59||y<2000||y>2100? null : t/1000; }
function hm(w){ var d=new Date(w*1000); return p2(d.getUTCHours())+":"+p2(d.getUTCMinutes()); }
function iso(w){ var d=new Date(w*1000); return d.getUTCFullYear()+"-"+p2(d.getUTCMonth()+1)+"-"+p2(d.getUTCDate()); }
function dayName(w){ var d=new Date(w*1000); return WD[d.getUTCDay()]+" "+d.getUTCDate()+" "+MO[d.getUTCMonth()]; }
function dur(s){ var m=Math.round(s/60),h=Math.floor(m/60); m-=60*h; return h? h+" h"+(m?" "+m+" min":"") : m+" min"; }
function weekend(day){ var k=((day%7)+7)%7; return k===2||k===3; }        /* day 0 is Thursday 1 January 1970 */

/* ---------- reading the export, piece by piece */
var HEAD=/^\s*(\[)?(\d{1,4})[.\/-](\d{1,2})[.\/-](\d{1,4})\.?,?\s+(?:(?:à|at|um)\s+)?(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?\s*(?:([ap])\.?\s?m\.?)?\s*(\])?\s*(?:[-\u2013]\s+)?/i;
var SYS=/["\u201c\u201d\u00ab]|\b(?:added|removed|left|joined|created|changed|pinned|turned|deleted|a ajouté|a quitté|a créé|a changé|a supprimé)\b.*\s/i;
function reader(){
  var rows=[],names=[],idx=Object.create(null),R={lines:0,messages:0,system:0,extra:0,odd:0,head:0},carry="",open=false;
  function line(l){
    R.lines++; if(!l) return; if(l.length>400) l=l.slice(0,400);
    l=l.replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g,"").replace(/[\u00a0\u202f\u2009]/g," ");
    var m=HEAD.exec(l); if(!m||!!m[1]!==!!m[9]||(!m[1]&&!/[-\u2013]\s+$/.test(m[0]))){ if(l.trim()){ if(open) R.extra++; else R.odd++; } return; }
    R.head++; open=true; var h=+m[5],mi=+m[6],s=+(m[7]||0); if(m[8]){ if(h<1||h>12){ R.odd++; return; } h=h%12+(/p/i.test(m[8])?12:0); } if(h>23||mi>59||s>59){ R.odd++; return; }
    var rest=l.slice(m[0].length), c=/^(.{1,80}?)\s?:(?:\s|$)/.exec(rest); if(!c||SYS.test(c[1]+" ")||/end-to-end encrypted|chiffrés de bout en bout/i.test(rest)){ R.system++; return; }
    var nm=c[1].trim(), i=idx[nm]; if(i===undefined){ i=idx[nm]=names.length; names.push(nm); }
    var a=+m[2],b=+m[3],y=+m[4],ymd=m[2].length===4; R.messages++; rows.push(ymd?[2,a,b,y,h*3600+mi*60+s,i]:[0,a,b,y<100?2000+y:y,h*3600+mi*60+s,i]);
  }
  return { push:function(s){ carry+=s; var k=carry.lastIndexOf("\n"); if(k<0){ if(carry.length>2e6) carry=carry.slice(0,4000); return; } var L=carry.slice(0,k).split("\n"); carry=carry.slice(k+1); for(var i=0;i<L.length;i++) line(L[i].charCodeAt(L[i].length-1)===13?L[i].slice(0,-1):L[i]); },
    end:function(){ if(carry) line(carry.replace(/\r$/,"")); carry=""; R.rows=rows; R.names=names; return R; } };
}
/* day first or month first: a number above 12 settles it, then the order in time; otherwise ask */
function order(rows){
  var a=0,b=0,i,r; for(i=0;i<rows.length;i++){ r=rows[i]; if(r[0]===2) continue; if(r[1]>12&&r[2]<=12) a++; else if(r[2]>12&&r[1]<=12) b++; }
  if(a||b) return {order:a>=b?"dmy":"mdy",how:"seen",odd:Math.min(a,b)};
  var back={dmy:0,mdy:0}, len={dmy:0,mdy:0}; ["dmy","mdy"].forEach(function(o){ var p=-1,lo=Infinity,hi=-Infinity; rows.forEach(function(r){ if(r[0]===2) return; var t=when(r,o); if(t===null) return; if(t<p-3600) back[o]++; p=t; lo=Math.min(lo,t); hi=Math.max(hi,t); }); len[o]=hi-lo+DAY; });
  if(back.dmy!==back.mdy) return {order:back.dmy<back.mdy?"dmy":"mdy",how:"sequence",odd:0};
  /* one reading puts the messages on days next to each other, the other a month apart */
  if(Math.max(len.dmy,len.mdy)>=8*Math.min(len.dmy,len.mdy)) return {order:len.dmy<len.mdy?"dmy":"mdy",how:"close",odd:0};
  return {order:"dmy",how:rows.some(function(r){return r[0]!==2&&r[1]!==r[2]})?"ask":"none",odd:0};
}
function when(r,o){ return r[0]===2? wall(r[1],r[2],r[3],0,0,r[4]%60)===null?null:wall(r[1],r[2],r[3],Math.floor(r[4]/3600),Math.floor(r[4]/60)%60,r[4]%60) : wall(r[3],o==="mdy"?r[1]:r[2],o==="mdy"?r[2]:r[1],Math.floor(r[4]/3600),Math.floor(r[4]/60)%60,r[4]%60); }
function dated(R,o){ var L=[],bad=0; R.rows.forEach(function(r){ var t=when(r,o); if(t===null) bad++; else L.push([t,r[5]]); }); L.sort(function(a,b){return a[0]-b[0]}); return {msgs:L,bad:bad}; }

/* ---------- the group's rhythm */
function model(msgs,skip){
  var T=[],W=[],own=[],i; for(i=0;i<msgs.length;i++) if(msgs[i][1]===skip) own.push(msgs[i][0]); else { T.push(msgs[i][0]); W.push(msgs[i][1]); }
  if(!T.length) return null;
  var first=Math.min(T[0],msgs[0][0]), last=Math.max(T[T.length-1],msgs[msgs.length-1][0]), d0=Math.floor(first/DAY), nd=Math.floor(last/DAY)-d0+1, n=nd*96, cum=new Uint32Array(n+1), base=d0*DAY;
  for(i=0;i<T.length;i++) cum[Math.floor((T[i]-base)/SLOT)+1]++; 
  var act=new Uint8Array(n); for(i=0;i<n;i++){ act[i]=cum[i+1]?1:0; cum[i+1]+=cum[i]; }
  var type=new Uint8Array(nd); for(i=0;i<nd;i++) type[i]=weekend(d0+i)?1:0;
  /* pre[type*96+slot][day]: how many earlier days of that type had this quarter hour active; whole days only, the two end days are cut short by the export */
  var pre=[],num=[new Uint32Array(nd+1),new Uint32Array(nd+1)],d,s,k; for(k=0;k<192;k++) pre.push(new Uint32Array(nd+1));
  for(d=0;d<nd;d++) for(k=0;k<2;k++){ var ok=type[d]===k&&d>0&&d<nd-1; num[k][d+1]=num[k][d]+(ok?1:0); for(s=0;s<96;s++) pre[k*96+s][d+1]=pre[k*96+s][d]+(ok?act[d*96+s]:0); }
  return {T:T,W:W,own:own,first:first,last:last,d0:d0,nd:nd,base:base,cum:cum,act:act,type:type,pre:pre,num:num,people:new Set(W).size};
}
function range(M,d){ return [Math.max(0,d-NEAR),Math.min(M.nd,d+NEAR+1)]; }
/* share of comparable days on which this quarter hour was active, the day itself left out; half a day is added so that nothing is ever called impossible */
function share(M,q){ var d=Math.floor(q/96),s=q%96,k=M.type[d],r=range(M,d), in_=d>0&&d<M.nd-1?1:0; var n=M.num[k][r[1]]-M.num[k][r[0]]-in_, a=M.pre[k*96+s][r[1]]-M.pre[k*96+s][r[0]]-in_*M.act[q]; return (a+.5)/(n+1); }
/* Talk comes in bursts, so one silent quarter hour makes the next more likely to be silent. How much more is measured in this group: for quarter hours that are usually busy
   0 to 5 days in 100, 5 to 10 and so on, how often was one silent when the one before was. Silences already found (skip) are left out of the measure. */
function bursts(M,skip){
  var n=new Float64Array(21),z=new Float64Array(21),k,q; skip=skip||[]; var j=0;
  for(q=97;q<(M.nd-1)*96;q++){ if(M.act[q-1]) continue; while(j<skip.length&&skip[j][1]<=q) j++; if(j<skip.length&&q>=skip[j][0]) continue; k=Math.floor(share(M,q)*20); n[k]++; if(!M.act[q]) z[k]++; }
  return function(q){ var p=share(M,q); k=Math.floor(p*20); return (z[k]+4*(1-p))/(n[k]+4); };
}
function lower(A,x){ var a=0,b=A.length; while(a<b){ var m=(a+b)>>1; if(A[m]<x) a=m+1; else b=m; } return a; }
function count(M,a,b){ return lower(M.T,b)-lower(M.T,a); }

function find(M,stays){
  var out=[],T=M.T,i;
  for(i=1;i<T.length;i++){ var a=T[i-1],b=T[i]; if(b-a<3600||b-a>3*DAY) continue;
    var q0=Math.ceil((a-M.base)/SLOT), q1=Math.floor((b-M.base)/SLOT); if(a%SLOT===0) q0++; if(q1-q0<3) continue;
    var lp=0,q; for(q=q0;q<q1;q++) lp+=Math.log10(q===q0?1-share(M,q):stays(q)); if(lp>-2) continue; lp*=pace(M,a,b); var luck=Math.pow(10,lp)*M.nd*16; if(luck>LUCK[2]) continue;
    var e=echo(M,q0,q1); if(e.n<10||e.same>e.n*.04) continue;
    out.push({a:a,b:b,q0:q0,q1:q1,lp:lp,same:e.same,n:e.n,usual:e.usual,weekend:!!M.type[Math.floor(q0/96)],luck:luck,strength:luck<=LUCK[0]&&!e.same?"strong":luck<=LUCK[1]&&e.same<=e.n*.02?"fair":"weak"}); }
  return out;
}
/* silences the whole group shared, against its own habits */
function silences(M){
  if(M.nd<21) return []; var out=[],pass; for(pass=0;pass<3;pass++) out=find(M,bursts(M,out.map(function(s){return [s.q0,s.q1]})));
  /* two silences broken by less than a quarter hour are one */
  var L=[]; out.forEach(function(s){ var p=L[L.length-1]; if(p&&s.a-p.b<=SLOT){ var r={strong:3,fair:2,weak:1}; p.b=s.b; p.broken=1; if(r[s.strength]>r[p.strength]) p.strength=s.strength; if(s.lp<p.lp){ p.lp=s.lp;p.luck=s.luck;p.same=s.same;p.n=s.n; } p.usual+=s.usual; } else L.push(s); });
  return L;
}
/* a quiet day makes silence less of a surprise: messages in the 12 hours before and after, against the same hours on comparable days (never above 1) */
function pace(M,a,b){ var d=Math.floor((a-M.base)/DAY),r=range(M,d),c=[],H=43200, f=function(o){ return count(M,a+o-H,a+o+1)+count(M,b+o,b+o+H); }; for(var x=r[0];x<r[1];x++){ var o=(x-d)*DAY; if(x===d||M.type[x]!==M.type[d]||a+o-H<M.first||b+o+H>M.last) continue; c.push(f(o)); } var u=median(c); return u? Math.max(.25,Math.min(1,f(0)/u)) : 1; }
/* the same clock hours on comparable days: how many were just as silent, and how many messages are usual */
function echo(M,q0,q1){ var d=Math.floor(q0/96),r=range(M,d),n=0,same=0,c=[],k=M.type[d]; for(var x=r[0];x<r[1];x++){ if(x===d||M.type[x]!==k||x===0||x===M.nd-1) continue; var o=(x-d)*96; if(q1+o>M.nd*96) continue; var v=M.cum[q1+o]-M.cum[q0+o]; n++; if(!v) same++; c.push(v); } return {n:n,same:same,usual:median(c)}; }
function median(c){ if(!c.length) return 0; c=c.slice().sort(function(a,b){return a-b}); var m=c.length>>1; return c.length%2?c[m]:(c[m-1]+c[m])/2; }

/* the visitor's question */
function ask(M,from,to,list){
  if(to<=from) to+=DAY; var r={from:from,to:to};
  if(to<=M.first||from>=M.last){ r.verdict="outside"; return r; }
  var i=lower(M.T,from),j=lower(M.T,to),who=new Set(); for(var k=i;k<j;k++) who.add(M.W[k]); r.messages=j-i; r.people=who.size; r.own=M.own.filter(function(t){return t>=from&&t<to}).length;
  var d=Math.floor(from/DAY)-M.d0, ty=weekend(M.d0+d)?1:0, x0=Math.max(0,d-NEAR),x1=Math.min(M.nd,d+NEAR+1),c=[],le=0; r.weekend=!!ty;
  for(var x=x0;x<x1;x++){ if(x===d||M.type[x]!==ty) continue; var o=(x-d)*DAY; if(from+o<M.first||to+o>M.last) continue; var v=count(M,from+o,to+o); c.push(v); if(v<=r.messages) le++; }
  r.days=c.length; r.same=le; r.usual=median(c); r.before=i?M.T[i-1]:null; r.after=j<M.T.length?M.T[j]:null; r.few=M.nd<21||c.length<8;
  /* a common silence that covers most of the time asked about */
  var S=null; (list||[]).forEach(function(s){ var ov=Math.min(s.b,to)-Math.max(s.a,from); if(ov>=.6*(to-from)&&(!S||ov>S.ov)) S={a:s.a,b:s.b,ov:ov,strength:s.strength}; }); if(S) r.silence=S;
  var rare=c.length>0&&le<=.1*c.length;
  if(r.few) r.verdict=r.people>=2?"me":r.messages?"one":"short";
  else if(S&&r.people<3) r.verdict="all"; else if(!r.messages) r.verdict=rare?"all":"cant";
  else if(rare&&r.messages<=.25*r.usual) r.verdict="most"; else r.verdict=r.people>=2?"me":"one";
  return r;
}

/* ---------- words to take away */
function kind(r){ return r.weekend?(r.days===1?"weekend day":"weekend days"):(r.days===1?"weekday":"weekdays"); }
function callText(r,area,people){
  var p=(area||"").trim(), at=dayName(r.from)+", "+hm(r.from)+" to "+hm(r.to), in_=p?" in "+p:"";
  if(r.verdict==="all"||r.verdict==="most"){ var a=r.silence?r.silence.a:r.before, b=r.silence?r.silence.b:r.after;
    return "I was cut off on "+at+in_+". It was probably not only my line: "+(r.messages?"a group of "+people+" people nearby almost stopped writing.":"a group of "+people+" people nearby stopped writing too"+(a!==null&&b!==null?", from "+hm(a)+(iso(a)!==iso(b)?" until "+dayName(b)+", "+hm(b):" to "+hm(b)):"")+".")+" Was there an outage in the area?"; }
  if(r.verdict==="me") return "I was cut off on "+at+in_+". Others nearby were still online: "+r.messages+" messages from "+r.people+" people in the same hours. Please check my own line or meter.";
  return "I was cut off on "+at+in_+". I can't tell whether others nearby were cut off too. Was there an outage in the area?";
}
function csv(list){ var L=["last_message_before,first_message_after,minutes,strength,comparable_days,just_as_silent"]; list.forEach(function(s){ L.push([iso(s.a)+" "+hm(s.a),iso(s.b)+" "+hm(s.b),Math.round((s.b-s.a)/60),s.strength,s.n,s.same].join(",")); }); return L.join("\r\n")+"\r\n"; }

/* ---------- a .zip as an iPhone exports it. read(a,b) gives the bytes from a to b */
async function unzip(read,size){
  var tail=await read(Math.max(0,size-66000),size), v=new DataView(tail.buffer,tail.byteOffset,tail.byteLength), e=-1,i; for(i=tail.length-22;i>=0;i--) if(v.getUint32(i,true)===0x06054b50){ e=i; break; }
  if(e<0) throw Error("not a zip"); var cs=v.getUint32(e+12,true), co=v.getUint32(e+16,true); if(co===0xffffffff) throw Error("too large");
  var c=await read(co,co+cs), w=new DataView(c.buffer,c.byteOffset,c.byteLength), p=0, best=null, dec=new TextDecoder();
  while(p+46<=c.length&&w.getUint32(p,true)===0x02014b50){ var nl=w.getUint16(p+28,true), nm=dec.decode(c.subarray(p+46,p+46+nl)); if(/\.txt$/i.test(nm)&&!/^__MACOSX|\/\./.test(nm)){ var o={name:nm,method:w.getUint16(p+10,true),flags:w.getUint16(p+8,true),csize:w.getUint32(p+20,true),off:w.getUint32(p+42,true),size:w.getUint32(p+24,true)}; if(!best||/chat/i.test(nm)&&!/chat/i.test(best.name)||o.size>best.size&&!/chat/i.test(best.name)) best=o; } p+=46+nl+w.getUint16(p+30,true)+w.getUint16(p+32,true); }
  if(!best) throw Error("no text"); if(best.flags&1) throw Error("locked");
  var h=await read(best.off,best.off+30), hv=new DataView(h.buffer,h.byteOffset,h.byteLength), at=best.off+30+hv.getUint16(26,true)+hv.getUint16(28,true), d=await read(at,at+best.csize);
  if(best.method===0) return d; if(best.method!==8||typeof DecompressionStream==="undefined") throw Error("no inflate");
  return new Uint8Array(await new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer());
}

/* ---------- the sample: an invented neighbourhood group, 10 weeks, 22 people, written as an Android export and read by the same reader */
function sampleText(){
  var s=20261018; function rnd(){ s|=0; s=s+0x6D2B79F5|0; var t=Math.imul(s^s>>>15,1|s); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }
  var names="Aline,Bosco,Chantal,Diane,Eric,Fidele,Grace,Honorine,Innocent,Jeanne,Kevin,Liliane,Moses,Nadine,Olivier,Pacifique,Quentin,Rose,Samuel,Thierry,Umutoni,Vestine".split(",").map(function(n,i){ return n+" "+"MKNBRSTGHKUNBMRSKTNUGH"[i]+"."; });
  var hour=[.2,.05,0,0,.05,.4,1.6,2.6,2.4,1.9,1.8,2,3,3,2,1.8,2.2,3.4,5,6.4,7,6,3.6,1.2], we=[.4,.1,0,0,0,.2,.8,2,3.2,3.8,3.6,3.4,3.4,3.2,3,3,3.2,3.8,5,6,6.4,5.6,3.8,1.6], d0=wall(2026,10,12,0,0,0), L=[], words=["ok","see you","thanks","who has the key?","yes","good morning","the water is back"];
  var OFF=[[10,19*3600+1140,21*3600+420],[31,12*3600+2400,15*3600+120],[45,18*3600+300,20*3600+1500],[59,19*3600+720,21*3600+300]], ME=[51,18*3600+2400,21*3600+1200], me=4;
  for(var d=0;d<70;d++){ var w=weekend(d0/DAY+d)?we:hour, day=.8+.4*rnd(); for(var h=0;h<24;h++){ var lam=w[h]*day*1.75, k=0,p=Math.exp(-lam),q=rnd(); while(q>p){ k++; q-=p; p*=lam/k; if(k>40) break; if(p<1e-9) break; }
    for(var i=0;i<k;i++){ var t=d*DAY+h*3600+rnd()*3600, n=1+Math.floor(rnd()*3); for(var j=0;j<n;j++){ L.push([t,Math.min(21,Math.floor(Math.pow(rnd(),1.25)*22))]); t+=20+rnd()*280; } } } }
  L=L.filter(function(m){ for(var i=0;i<4;i++){ var o=OFF[i]; if(m[0]>=o[0]*DAY+o[1]&&m[0]<o[0]*DAY+o[2]) return false; } return !(m[1]===me&&m[0]>=ME[0]*DAY+ME[1]&&m[0]<ME[0]*DAY+ME[2]); }).sort(function(a,b){return a[0]-b[0]});
  var out=["12/10/2026, 05:58 - Messages and calls are end-to-end encrypted. Only people in this chat can read, listen to, or share them.","12/10/2026, 05:58 - "+names[0]+" created group \"Hill neighbours\""];
  L.forEach(function(m){ var x=new Date((d0+m[0])*1000); if(m[0]<6*3600) return; out.push(p2(x.getUTCDate())+"/"+p2(x.getUTCMonth()+1)+"/"+x.getUTCFullYear()+", "+p2(x.getUTCHours())+":"+p2(x.getUTCMinutes())+" - "+names[m[1]]+": "+words[Math.floor(rnd()*7)]); });
  return out.join("\n")+"\n";
}
var SAMPLE={me:"Eric R."};
SAMPLE.asks=[{from:wall(2026,12,10,19,15,0),to:wall(2026,12,10,21,0,0)},{from:wall(2026,12,2,18,45,0),to:wall(2026,12,2,21,15,0)}];
g.CORE={DAY:DAY,SLOT:SLOT,wall:wall,hm:hm,iso:iso,dayName:dayName,dur:dur,weekend:weekend,reader:reader,order:order,dated:dated,model:model,silences:silences,ask:ask,kind:kind,callText:callText,csv:csv,unzip:unzip,sampleText:sampleText,SAMPLE:SAMPLE,share:share,pace:pace,count:count};
if(typeof module!=="undefined") module.exports=g.CORE;
})(typeof window!=="undefined"?window:globalThis);
