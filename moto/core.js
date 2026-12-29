/* Would an Electric Moto Keep More of My Day? Reads a location history, finds the days, works out both fuel bills. No page, no network. */
(function(g){
"use strict";
var DEF={petrol:2938,kmpl:37.5,swap:2450,range:75,mins:6,whole:true,extra:0,work:20,idle:10};
/* ---------- time ---------- */
/* Wall-clock minutes since 1970 at the place of the trip. A time that carries its own offset keeps it; one in UTC ("Z") uses tz. */
var RT=/^(\d{4})-(\d\d)-(\d\d)[T ](\d\d):(\d\d)(?::(\d\d)(?:\.\d+)?)?\s*(Z|[+-]\d\d:?\d\d)?$/i;
function when(s,tz){ if(typeof s==="number")return isFinite(s)?s/60000+tz:NaN; s=String(s==null?"":s).trim(); if(/^\d{12,14}$/.test(s))return +s/60000+tz; var m=RT.exec(s); if(!m)return NaN; var t=Date.UTC(+m[1],m[2]-1,+m[3],+m[4],+m[5],+(m[6]||0))/60000; return m[7]&&/z/i.test(m[7])?t+tz:t }
function iso(m){ return new Date(m*60000).toISOString().slice(0,10) }
function dayOf(m){ return Math.floor(m/1440) }
function hm(m){ m=((Math.round(m)%1440)+1440)%1440; return ("0"+Math.floor(m/60)).slice(-2)+":"+("0"+m%60).slice(-2) }
/* ---------- places ---------- */
function pt(s){ if(!s)return null; if(typeof s==="object"){ if(s.latLng)return pt(s.latLng); if(s.latitudeE7!=null)return ok(s.latitudeE7/1e7,s.longitudeE7/1e7); return null } var m=String(s).replace(/geo:/i,"").match(/-?\d+(?:\.\d+)?/g); return m&&m.length>1?ok(+m[0],+m[1]):null }
function ok(a,b){ return isFinite(a)&&isFinite(b)&&Math.abs(a)<=90&&Math.abs(b)<=180?[a,b]:null }
function hav(a,b){ var r=Math.PI/180,x=Math.sin((b[0]-a[0])*r/2),y=Math.sin((b[1]-a[1])*r/2); return 12742.0176*Math.asin(Math.min(1,Math.sqrt(x*x+Math.cos(a[0]*r)*Math.cos(b[0]*r)*y*y))) }
var SKIP=/WALK|RUN|FOOT|HIK|FLY|TRAIN|SUBWAY|TRAM|FERRY|BOAT|SKI|STILL/i;

/* ---------- reading ---------- */
/* text of the file -> {trips:[{s,e,km,a,b}], n:{...counts}, kind} ; s and e in wall-clock minutes */
function read(text,o){
 o=o||{}; var tz=o.tz==null?120:o.tz,n={trips:0,path:0,foot:0,bad:0,jump:0,dup:0},T=[],busy=[],P=[],kind="";
 text=String(text==null?"":text).replace(/^\uFEFF/,""); var head=text.slice(0,4000);
 if(/<gpx[\s>]/i.test(head)||/<trkpt[\s>]/i.test(head)){ kind="GPX track"; gpx(text) }
 else { var j; try{ j=JSON.parse(text) }catch(e){ return {error:text.trim()?/^[\s]*[\[{]/.test(text)?"cut":"kind":"empty"} }
  if(j&&Array.isArray(j.semanticSegments)){ kind="Google Timeline, Android"; j.semanticSegments.forEach(seg) }
  else if(Array.isArray(j)){ kind="Google Timeline, iPhone"; j.forEach(seg) }
  else if(j&&Array.isArray(j.timelineObjects)){ kind="Google Takeout"; j.timelineObjects.forEach(old) }
  else if(j&&Array.isArray(j.locations)){ kind="Google Takeout records"; P.push(j.locations.map(function(q){return {t:when(q.timestamp!=null?q.timestamp:q.timestampMs,tz),p:pt(q)}})) }
  else return {error:"kind"} }
 function span(s,e,km,type,a,b){ if(!(e>s)||!(km>=0)||!isFinite(km)||e-s>2880){n.bad++;return} busy.push([s,e]); if(SKIP.test(type||"")){n.foot++;return} if(km/((e-s)/60)>200){n.jump++;return} if(km<.05)return; T.push({s:s,e:e,km:km,a:a,b:b}); n.trips++ }
 function seg(q){ if(!q||typeof q!=="object")return; var s=when(q.startTime,tz),e=when(q.endTime,tz),A=q.activity,V=q.visit,L=q.timelinePath;
  if(A){ if(isNaN(s)||isNaN(e)){n.bad++;return} var a=pt(A.start),b=pt(A.end),km=parseFloat(A.distanceMeters)/1000; if(!(km>=0))km=a&&b?hav(a,b):NaN; span(s,e,km,A.topCandidate&&A.topCandidate.type,a,b) }
  else if(V){ if(e>s)busy.push([s,e]) }
  else if(Array.isArray(L)){ var pts=[]; L.forEach(function(z){ if(!z)return; var t=z.time!=null?when(z.time,tz):z.durationMinutesOffsetFromStartTime!=null?s+ +z.durationMinutesOffsetFromStartTime:NaN,p=pt(z.point); if(p&&!isNaN(t))pts.push({t:t,p:p}); else n.bad++ }); P.push(pts) } }
 function old(q){ if(!q)return; var A=q.activitySegment,V=q.placeVisit,d=(A||V||{}).duration||{},s=when(d.startTimestamp!=null?d.startTimestamp:d.startTimestampMs,tz),e=when(d.endTimestamp!=null?d.endTimestamp:d.endTimestampMs,tz); if(A){ var a=pt(A.startLocation),b=pt(A.endLocation),km=A.distance!=null?A.distance/1000:a&&b?hav(a,b):NaN; span(s,e,km,A.activityType,a,b) } else if(V&&e>s)busy.push([s,e]) }
 function gpx(x){ x.split(/<trkseg[^>]*>/i).slice(1).concat(/<trkseg/i.test(x)?[]:[x]).forEach(function(sg){ var pts=[],r=/<(?:trkpt|rtept)\b([^>]*)>([\s\S]*?)<\/(?:trkpt|rtept)>/gi,m; while(m=r.exec(sg)){ var la=/lat\s*=\s*["']([^"']+)/i.exec(m[1]),lo=/lon\s*=\s*["']([^"']+)/i.exec(m[1]),ti=/<time>\s*([^<]+?)\s*<\/time>/i.exec(m[2]),p=la&&lo?ok(+la[1],+lo[1]):null,t=ti?when(ti[1],tz):NaN; if(p&&!isNaN(t))pts.push({t:t,p:p}); else n.bad++ } P.push(pts) }) }
 /* the same trip listed twice */
 var seen={}; T=T.filter(function(t){ var k=Math.round(t.s)+"|"+Math.round(t.e); if(seen[k]){n.dup++;n.trips--;return false} return seen[k]=true });
 /* a path only fills the hours that no trip or visit covers */
 busy.sort(function(a,b){return a[0]-b[0]}); var U=[]; busy.forEach(function(b){ var l=U[U.length-1]; if(l&&b[0]<=l[1])l[1]=Math.max(l[1],b[1]); else U.push(b.slice()) });
 function covered(t){ var lo=0,hi=U.length-1; while(lo<=hi){ var m=(lo+hi)>>1; if(U[m][0]>t)hi=m-1; else if(U[m][1]<t)lo=m+1; else return true } return false }
 P.forEach(function(pts){ pts.sort(function(a,b){return a.t-b.t}); var cur=null,a=pts[0]; function end(){ if(cur&&cur.km>=.3){T.push(cur);n.path++} cur=null }
  for(var i=1;i<pts.length;i++){ var b=pts[i],dt=b.t-a.t,km=hav(a.p,b.p); if(dt<=0)continue; if(km<.03&&dt<1)continue; /* wait for a real step */
   var v=km/(dt/60),mid=covered((a.t+b.t)/2); if(!mid&&v>160){n.jump++;a=b;continue} if(!mid&&v>=7&&dt<=60){ if(cur&&a.t-cur.e<=3){cur.e=b.t;cur.km+=km;cur.b=b.p} else {end();cur={s:a.t,e:b.t,km:km,a:a.p,b:b.p}} } a=b } end() });
 T.sort(function(a,b){return a.s-b.s||a.e-b.e}); if(!T.length)return {error:n.foot?"foot":"none",n:n,kind:kind};
 return {trips:T,n:n,kind:kind};
}
/* ---------- days ---------- */
function days(trips){ var M={}; trips.forEach(function(t){ for(var d=dayOf(t.s);d<=dayOf(t.e-1e-6);d++){ var s=Math.max(t.s,d*1440),e=Math.min(t.e,(d+1)*1440),k=t.km*(e-s)/(t.e-t.s); (M[d]=M[d]||[]).push({s:s-d*1440,e:e-d*1440,km:k,a:t.a,b:t.b}) } });
 return Object.keys(M).map(Number).sort(function(a,b){return a-b}).map(function(d){ var L=[]; M[d].sort(function(a,b){return a.s-b.s}).forEach(function(t){ var l=L[L.length-1]; if(l&&t.s<l.e+1){ l.e=Math.max(l.e,t.e);l.km+=t.km;l.b=t.b } else L.push({s:t.s,e:t.e,km:t.km,a:t.a,b:t.b}) }); return mk(iso(d*1440),L) }) }
function mk(date,L){ var c=0,st=[]; L.forEach(function(t,i){ c+=t.km; t.c=c; if(i<L.length-1){ var m=L[i+1].s-t.e; if(m>=DEF.idle)st.push({s:t.e,e:L[i+1].s,m:m,c:c,at:t.b||L[i+1].a||null}) } }); return {date:date,km:c,trips:L,stops:st,idle:st.reduce(function(a,b){return a+b.m},0)} }
function typed(w){ return w.map(function(k,i){ return {date:"",wd:i,km:Math.max(0,+k||0),trips:[],stops:[],idle:0,typed:true} }) }
/* ---------- money ---------- */
function opt(p){ var q={},k; for(k in DEF){ var v=p&&p[k]; q[k]=k==="whole"?(v==null?true:!!v):(v==null||v===""||!isFinite(+v)||+v<0||(+v===0&&(k==="kmpl"||k==="range")))?DEF[k]:+v } return q }
function batteries(km,p){ return km<=0?0:p.whole?Math.max(1,Math.ceil(km/p.range-1e-9)):km/p.range }
/* Where the changes go. A day starts with a full battery and its last change is made after work.
   Of the others, as many as possible are put in waits long enough for them; the rest stop the rider on the road. */
function plan(day,p){ var n=Math.max(0,Math.ceil(day.km/p.range-1e-9)-1),S=day.stops.filter(function(s){return s.m>=p.mins}),R=p.range,memo={};
 if(!n||day.typed)return {n:n,wait:0,road:day.typed?null:0,at:[]};
 function go(pos,left,from){ if(day.km-pos>(left+1)*R+1e-6)return null; if(!left)return {w:0,at:[]}; var key=pos.toFixed(4)+"|"+left+"|"+from; if(key in memo)return memo[key]; var best=null,r;
  for(var i=S.length-1;i>=from;i--)if(S[i].c-pos<=R+1e-6){ r=go(S[i].c,left-1,i+1); if(r&&(!best||r.w+1>best.w))best={w:r.w+1,at:[{km:S[i].c,t:S[i].s,stop:S[i]}].concat(r.at)} }
  var q=Math.min(pos+R,day.km),k=from; while(k<S.length&&S[k].c<q-1e-9)k++; r=go(q,left-1,k); if(r&&(!best||r.w>best.w))best={w:r.w,at:[{km:q,t:clock(day,q),stop:null}].concat(r.at)}; return memo[key]=best }
 var b=go(0,n,0)||{w:0,at:[]}; return {n:n,wait:b.w,road:n-b.w,at:b.at} }
function clock(day,km){ var c=0; for(var i=0;i<day.trips.length;i++){ var t=day.trips[i]; if(c+t.km>=km-1e-9)return t.s+(t.e-t.s)*(t.km?(km-c)/t.km:0); c+=t.km } return day.trips.length?day.trips[day.trips.length-1].e:0 }
function bill(day,p){ var n=batteries(day.km,p),a=day.km/p.kmpl*p.petrol,b=n*p.swap; return {petrol:a,electric:b,swaps:n,saved:a-b,kept:a-b-p.extra,plan:plan(day,p)} }
function mid(a){ if(!a.length)return 0; a=a.slice().sort(function(x,y){return x-y}); var h=a.length>>1; return a.length%2?a[h]:(a[h-1]+a[h])/2 }
function low(a,q){ a=a.slice().sort(function(x,y){return x-y}); return a.length?a[Math.floor((a.length-1)*q)]:0 }
/* The latest stretch of the history: last = number of calendar days, 0 for all */
function cut(D,last){ if(!last||!D.length||D[0].typed)return D; var z=Date.parse(D[D.length-1].date)/864e5; return D.filter(function(d){return z-Date.parse(d.date)/864e5<last}) }
function sum(D,pr){ var p=opt(pr),B=D.map(function(d){return bill(d,p)}),W=[]; D.forEach(function(d,i){ if(d.km>=p.work)W.push(i) }); var tot=function(f){return W.reduce(function(a,i){return a+f(i)},0)},n=W.length,sv=W.map(function(i){return B[i].saved});
 var typ=mid(W.map(function(i){return D[i].km})),busy=W.reduce(function(a,i){return a<0||D[i].km>D[a].km?i:a},-1),near=W.reduce(function(a,i){return a<0||Math.abs(D[i].km-typ)<Math.abs(D[a].km-typ)?i:a},-1);
 var H=new Array(24).fill(0),sp=[]; W.forEach(function(i){ D[i].stops.forEach(function(s){ for(var h=0;h<24;h++)H[h]+=Math.max(0,Math.min(s.e,h*60+60)-Math.max(s.s,h*60)); if(s.at){ var c=sp.filter(function(q){return hav(q.at,s.at)<.35})[0]; if(c){c.m+=s.m;c.n++} else if(sp.length<400)sp.push({at:s.at,m:s.m,n:1}) } }) }); sp.sort(function(a,b){return b.m-a.m});
 var road=0,wait=0,full=0; W.forEach(function(i){ var q=B[i].plan; road+=q.road||0; wait+=q.wait; if(q.road===0)full++ });
 return {p:p,bills:B,work:W,n:n,short:D.length-n,km:tot(function(i){return D[i].km}),typ:typ,busy:busy,near:near,petrol:tot(function(i){return B[i].petrol}),electric:tot(function(i){return B[i].electric}),saved:tot(function(i){return B[i].saved}),
  each:n?tot(function(i){return B[i].saved})/n:0,better:W.filter(function(i){return B[i].kept>0}).length,safe:low(sv,.25),swaps:tot(function(i){return B[i].swaps}),even:p.whole?p.swap/(p.petrol/p.kmpl):p.swap/p.range<p.petrol/p.kmpl?0:Infinity,
  hours:H,idle:H.reduce(function(a,b){return a+b},0),spots:sp,road:road,wait:wait,full:full,typed:!!(D[0]&&D[0].typed)} }
/* one row per day, no places */
function csv(D,pr){ var p=opt(pr),r=["day,km,petrol_rwf,electric_rwf,battery_changes,left_over_rwf,waiting_minutes,changes_on_the_road"]; D.forEach(function(d){ var b=bill(d,p); r.push([d.typed?WD[d.wd]:d.date,d.km.toFixed(1),Math.round(b.petrol),Math.round(b.electric),Math.round(b.swaps*100)/100,Math.round(b.saved),Math.round(d.idle),b.plan.road==null?"":b.plan.road].join(",")) }); return r.join("\r\n")+"\r\n" }
var WD=["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];

/* ---------- the sample: an invented rider, 2 November to 1 December 2026, written in the phone's own export format ---------- */
function sample(){ var s=20261102,rnd=function(){ s=(s+0x6D2B79F5)|0; var t=Math.imul(s^s>>>15,1|s); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296 },S=[],d0=Date.UTC(2026,10,2)/60000,Z=function(m){ return new Date(m*60000).toISOString().slice(0,19)+".000+02:00" },LL=function(p){return p[0].toFixed(6)+"\u00b0, "+p[1].toFixed(6)+"\u00b0"};
 var ST=[[-1.9000,30.0500],[-1.9310,30.1180],[-1.9720,30.0870],[-1.9470,30.0210],[-1.9880,30.1290]],jit=function(p,k){return [p[0]+(rnd()-.5)*k,p[1]+(rnd()-.5)*k]};
 for(var d=0;d<30;d++){ var base=d0+d*1440,sun=(d+1)%7===0,goal=sun?8+rnd()*14:92+rnd()*78+((d%7===4||d%7===5)?18:0),t=base+(sun?600:340+rnd()*50),km=0,at=jit(ST[0],.002),i=0,noon=false;
  while(km<goal){ var k=Math.min(goal-km+.01,3.5+rnd()*rnd()*17),dur=k/(22+rnd()*12)*60,to=rnd()<.62?jit(ST[Math.floor(rnd()*rnd()*5)],.002):jit([-1.945,30.075],.13); i++;
   if(i%5===3&&!sun){ /* some trips come only as points */ var pts=[],stp=6,q; for(q=0;q<=stp;q++){ var f=q/stp,sc=k/1000; pts.push({point:LL([at[0]+Math.sin(f*Math.PI)*k/111.2*.32,at[1]+f*k/111.2*.8]),time:Z(t+dur*f)}) } S.push({startTime:Z(t),endTime:Z(t+dur),timelinePath:pts}); var last=pts[stp].point.split(","); to=[parseFloat(last[0]),parseFloat(last[1])] }
   else S.push({startTime:Z(t),endTime:Z(t+dur),activity:{start:{latLng:LL(at)},end:{latLng:LL(to)},distanceMeters:Math.round(k*1000),topCandidate:{type:rnd()<.8?"MOTORCYCLING":"IN_PASSENGER_VEHICLE",probability:.8}}});
   km+=k; t+=dur; at=to; if(km>=goal)break; var w=3+rnd()*rnd()*52,h=(t-base)/60; if(!noon&&h>12&&!sun){w=32+rnd()*30;noon=true} S.push({startTime:Z(t),endTime:Z(t+w),visit:{topCandidate:{placeLocation:{latLng:LL(at)}}}}); t+=w }
  S.push({startTime:Z(t+3),endTime:Z(t+14),activity:{start:{latLng:LL(at)},end:{latLng:LL(at)},distanceMeters:700,topCandidate:{type:"WALKING",probability:.9}}}) }
 return JSON.stringify({semanticSegments:S}) }
g.CORE={DEF:DEF,WD:WD,read:read,days:days,typed:typed,mk:mk,opt:opt,bill:bill,plan:plan,sum:sum,cut:cut,csv:csv,sample:sample,hav:hav,when:when,hm:hm,iso:iso,batteries:batteries,clock:clock};
if(typeof module!=="undefined")module.exports=g.CORE;
})(typeof window!=="undefined"?window:globalThis);
