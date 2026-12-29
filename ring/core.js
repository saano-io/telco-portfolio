/* Will Grandfather Hear It Ring? All the sound maths, on plain arrays. No page, no network. Works in a browser and in node. */
(function(g){
"use strict";
var LOG=Math.log10, NOM=[125,160,200,250,315,400,500,630,800,1000,1250,1600,2000,2500,3150,4000,5000,6300,8000];
var FC=NOM.map(function(_,i){return Math.pow(10,(21+i)/10)});            // exact third-octave centres
/* Quietest sound a young ear picks up, free field, ISO 389-7:2005 table 1, dB */
var TQ=[22.1,17.9,14.4,11.4,8.6,6.2,4.4,3.0,2.2,2.4,3.5,1.7,-1.3,-4.2,-6.0,-5.4,-1.5,6.0,12.6];
/* ISO 7029:2017 table 1: median rise = a*(age-18)^b, dB */
var IF=[125,250,500,750,1000,1500,2000,3000,4000,6000,8000];
var ISO={m:[[2.50e-6,3.841],[1.39e-4,2.832],[4.59e-4,2.537],[5.70e-4,2.512],[7.02e-4,2.494],[1.09e-3,2.446],[1.56e-3,2.404],[2.54e-3,2.350],[3.40e-3,2.325],[4.53e-3,2.315],[5.06e-3,2.328]],
 f:[[6.16e-4,2.451],[3.98e-4,2.568],[2.61e-4,2.708],[2.25e-4,2.775],[2.21e-4,2.805],[2.53e-4,2.813],[3.12e-4,2.792],[4.88e-4,2.728],[7.37e-4,2.660],[1.47e-3,2.539],[2.53e-3,2.439]]};
/* Hollow door, NBS Monograph 77 (1964), panel 633, dB */
var DF=[125,250,500,1000,2000,4000], DL=[14,19,23,18,17,21];
/* Speech, men and women together, third octaves at 70 dB overall, Byrne et al. 1994 table II */
var SP=[57.7,56.8,60.2,60.3,59.0,62.1,62.1,60.5,56.8,53.7,53.0,52.0,48.7,48.1,46.8,45.6,44.5,44.3,43.7];
var ROOMS={quiet:30,radio:55,talk:60}, MARGIN=13, WALL=3, FAR=200, TOP=30;

function interp(xs,ys,f){ if(f<=xs[0])return ys[0]; for(var i=1;i<xs.length;i++) if(f<=xs[i]){var u=Math.log(f/xs[i-1])/Math.log(xs[i]/xs[i-1]);return ys[i-1]+(ys[i]-ys[i-1])*u} return ys[ys.length-1] }
function rise1(f,age,s){ var y=Math.max(0,Math.min(80,age)-18); return interp(IF,ISO[s].map(function(c){return y?c[0]*Math.pow(y,c[1]):0}),f) }
function rise(f,age,sex){ return sex==="m"||sex==="f"?rise1(f,age,sex):(rise1(f,age,"m")+rise1(f,age,"f"))/2 }
function door(f){ return interp(DF,DL,f) }
function plus(a,b){ return 10*LOG(Math.pow(10,a/10)+Math.pow(10,b/10)) }
function norm(o){ o=o||{}; return {age:o.age==null?72:+o.age,sex:o.sex||"m",dist:Math.max(.5,o.dist==null?8:+o.dist),closed:o.closed!==false,room:ROOMS[o.room]!=null?o.room:"quiet",ringer:o.ringer==null?75:+o.ringer} }
/* What each band must reach at the ear to be noticed by someone who isn't waiting for it */
function need(o){ o=norm(o); return NOM.map(function(f,i){ return plus(TQ[i]+rise(f,o.age,o.sex), SP[i]-70+ROOMS[o.room])+MARGIN }) }

/* ---- reading a sound ---- */
function fft(re,im){ var n=re.length,i,j=0,k,l,t; for(i=1;i<n;i++){ var b=n>>1; for(;j&b;b>>=1)j^=b; j^=b; if(i<j){t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t} }
 for(l=2;l<=n;l<<=1){ var h=l>>1,c=Math.cos(2*Math.PI/l),s=-Math.sin(2*Math.PI/l); for(i=0;i<n;i+=l){ var wr=1,wi=0; for(k=0;k<h;k++){ var a=i+k,d=a+h,xr=re[d]*wr-im[d]*wi,xi=re[d]*wi+im[d]*wr; re[d]=re[a]-xr;im[d]=im[a]-xi;re[a]+=xr;im[a]+=xi; t=wr*c-wi*s;wi=wr*s+wi*c;wr=t } } } }
/* Start of the loudest second, in samples */
function loudest(x,sr){ var hop=Math.max(1,Math.round(sr*.02)),e=[],i,j,s; for(i=0;i<x.length;i+=hop){ s=0; for(j=i;j<Math.min(x.length,i+hop);j++)s+=x[j]*x[j]; e.push(s) }
 var w=50,best=0,at=0,run=0; for(i=0;i<e.length;i++){ run+=e[i]; if(i>=w)run-=e[i-w]; if(run>best*(1+1e-9)){best=run;at=Math.max(0,i-w+1)} } return at*hop }
/* Third-octave levels of the loudest second, in dB below its loudest moment (0 = all the sound of that moment in one band) */
function analyse(x,sr){
 var pk=0,i,k; for(i=0;i<x.length;i++){ var v=Math.abs(x[i]); if(v>pk)pk=v }
 if(!x.length||!(pk>1e-4)) return {error:"silent"};
 var N=Math.pow(2,Math.max(8,Math.round(Math.log(sr*.186)/Math.log(2)))),s0=loudest(x,sr),end=Math.min(x.length,s0+sr),hop=N>>2,win=new Float64Array(N),fr=[],top=0,df=sr/N;
 for(i=0;i<N;i++)win[i]=.5-.5*Math.cos(2*Math.PI*i/N);
 for(var p=s0;p===s0||p+N<=end;p+=hop){ var re=new Float64Array(N),im=new Float64Array(N); for(i=0;i<N;i++)re[i]=(x[p+i]||0)*win[i]; fft(re,im);
  var B=new Float64Array(NOM.length),tot=0; for(k=1;k<N/2;k++){ var f=k*df,P=re[k]*re[k]+im[k]*im[k]; if(f<20||f>20000)continue; tot+=P; var b=Math.round(10*LOG(f))-21; if(b>=0&&b<NOM.length)B[b]+=P } fr.push([B,tot]); if(tot>top)top=tot }
 if(!(top>0)) return {error:"silent"};
 var out=NOM.map(function(_,b){ var m=0; fr.forEach(function(q){ if(q[0][b]>m)m=q[0][b] }); return m>0?Math.max(-90,10*LOG(m/top)):-90 });
 return {bands:out,start:s0/sr,dur:x.length/sr,rate:sr};
}
/* ---- will it be heard ---- */
function judge(bands,o){ o=norm(o); var N=need(o),behind=o.closed&&o.dist>WALL,fall=20*LOG(o.dist),best=-1,bm=-1e9,ro=-1e9,rc=-1e9;
 var rows=NOM.map(function(f,i){ var L=o.ringer+bands[i],d=door(f),a=L-fall-(behind?d:0),m=a-N[i]; if(m>bm){bm=m;best=i} ro=Math.max(ro,L-N[i]); rc=Math.max(rc,L-d-N[i]); return {f:f,at1:L,arrive:a,need:N[i],margin:m,ok:m>=0,has:bands[i]>-25} });
 var open=Math.pow(10,ro/20),shut=Math.pow(10,rc/20),reach=o.closed?(shut>WALL?shut:Math.min(open,WALL)):open;
 return {rows:rows,heard:bm>=0,margin:bm,best:best,reach:Math.min(FAR,reach),open:Math.min(FAR,open),shut:Math.min(FAR,shut),stopsAtDoor:o.closed&&shut<=WALL&&open>=WALL,behind:behind,o:o};
}
/* What the ringtone keeps and loses on the way: share of its own parts (bands within 25 dB of its loudest) */
function parts(j){ var h=j.rows.filter(function(r){return r.has}),z=function(a){return a.map(function(r){return r.f})}; return {all:z(h),kept:z(h.filter(function(r){return r.ok})),lost:z(h.filter(function(r){return !r.ok}))} }
function rank(list,o){ return list.map(function(r,i){ return {i:i,name:r.name,made:!!r.made,j:judge(r.bands,o)} }).sort(function(a,b){return b.j.reach-a.j.reach||a.i-b.i}) }
/* Which change helps most: each one tried alone with the same sum */
function changes(bands,o){ o=norm(o); var out=[],j=judge(bands,o); function t(k,p){ var q={}; for(var z in o)q[z]=o[z]; for(z in p)q[z]=p[z]; var r=judge(bands,q); out.push({k:k,reach:r.reach,gain:r.reach-j.reach,heard:r.heard}) }
 if(o.closed)t("door",{closed:false}); if(o.ringer<83)t("ringer",{ringer:83}); if(o.room!=="quiet")t("room",{room:"quiet"}); return out.sort(function(a,b){return b.gain-a.gain}) }

/* ---- making sounds ---- */
var NN=["C","C sharp","D","E flat","E","F","F sharp","G","A flat","A","B flat","B"];
function note(m){ return {f:440*Math.pow(2,(m-69)/12),name:NN[m%12]} }
function add(x,sr,at,len,f,amps,dec,g,ratios){ var a=Math.round(at*sr),n=Math.min(Math.round(len*sr),x.length-a),up=.006*sr,dn=.03*sr; amps.forEach(function(A,h){ var fh=f*(ratios?ratios[h]:h+1); if(fh>=sr*.46)return; var w=2*Math.PI*fh/sr,dd=Array.isArray(dec)?dec[h]:dec; for(var i=0;i<n;i++){ var e=Math.min(1,i/up,(n-i)/dn)*(dd?Math.exp(-i/sr/dd):1); x[a+i]+=g*A*e*Math.sin(w*i) } }) }
function fin(x,pk){ var m=0,i; for(i=0;i<x.length;i++)m=Math.max(m,Math.abs(x[i])); if(m)for(i=0;i<x.length;i++)x[i]*=pk/m; return x }
function samples(sr){ sr=sr||44100; var L=[],x,i;
 x=new Float32Array(3*sr); [[0,100],[.16,103],[.32,107],[.48,112],[1.5,100],[1.66,103],[1.82,107],[1.98,112]].forEach(function(q){ add(x,sr,q[0],.95,note(q[1]).f,[1,.12],.32,1) }); L.push({key:"chime",name:"Bright chime",x:fin(x,.89),sr:sr});
 x=new Float32Array(3*sr); [[0,84,88,91],[.25,86,89,93],[.5,84,88,91],[.75,79,84,88],[1.5,84,88,91],[1.75,86,89,93],[2,84,88,91],[2.25,79,84,88]].forEach(function(q){ for(i=1;i<4;i++)add(x,sr,q[0],.6,note(q[i]).f,[1,.32],[.22,.05],1,[1,3.93]) }); L.push({key:"marimba",name:"Marimba",x:fin(x,.89),sr:sr});
 x=new Float32Array(3*sr); for(i=0;i<20;i++){ add(x,sr,i*.05,.6,i%2?1480:1240,[.55,1,.9,.7,.4],[.5,.35,.25,.18,.1],1,[1,2.32,3.24,4.35,5.8]) } L.push({key:"bell",name:"Old bell",x:fin(x,.89),sr:sr});
 return L }
var MIX=[[1,.5,.25,.1],[.7,1,.3,.12]];
/* Levels of one steady note, worked out from its harmonics */
function noteBands(f,mix){ var P=mix.reduce(function(a,v){return a+v*v},0),B=NOM.map(function(){return 0}); mix.forEach(function(v,h){ var b=Math.round(10*LOG(f*(h+1)))-21; if(b>=0&&b<NOM.length)B[b]+=v*v }); return B.map(function(v){return v>0?10*LOG(v/P):-90}) }
var TUNES=[{key:"two",name:"Two notes"},{key:"call",name:"Four calls"},{key:"tune",name:"Little tune"}];
/* Try every note from 490 to 2,100 Hz, each with a plain and a brighter mix of overtones, and keep those that carry best for this listener */
function pick(o){ o=norm(o); var N=need(o),c=[]; for(var m=71;m<=96;m++)MIX.forEach(function(mix,k){ var f=note(m).f; if(f<490||f>2100)return; var B=noteBands(f,mix),s=-1e9; NOM.forEach(function(q,i){ s=Math.max(s,o.ringer+B[i]-(o.closed?door(q):0)-N[i]) }); c.push({m:m,k:k,f:f,name:note(m).name,score:s}) });
 c.sort(function(a,b){return b.score-a.score||a.m-b.m||a.k-b.k}); return c }
function two(o){ var c=pick(o),a=c[0],b=c.filter(function(z){ var d=Math.abs(z.m-a.m); return d<=9&&[3,4,5,7,8,9].indexOf(d)>=0 })[0]||c[1]; return a.m>b.m?[b,a]:[a,b] }
function make(o,tune,sr){ sr=sr||44100; tune=tune||"two"; var q=two(o),lo=q[0],hi=q[1],S=[],i;
 if(tune==="two")for(i=0;i<2;i++)S.push([i*3,.5,hi],[i*3+.5,.75,lo],[i*3+1.45,.5,hi],[i*3+1.95,.6,lo]);
 else if(tune==="call")for(i=0;i<2;i++)S.push([i*3,.3,lo],[i*3+.42,.3,hi],[i*3+.84,.3,lo],[i*3+1.26,.6,hi]);
 else for(i=0;i<2;i++)S.push([i*3,.32,lo],[i*3+.34,.32,hi],[i*3+.68,.32,lo],[i*3+1.02,.3,lo],[i*3+1.34,.85,hi]);
 var x=new Float32Array(6*sr); S.forEach(function(s){ var mix=MIX[s[2].k]; add(x,sr,s[0],s[1],s[2].f,mix,1.6,1/Math.sqrt(mix.reduce(function(q,v){return q+v*v},0))) }); fin(x,.89);
 return {key:"made",name:"Made for this room",made:true,x:x,sr:sr,notes:[lo,hi].map(function(q){return {name:q.name,f:Math.round(q.f)}}),steps:S.map(function(s){return [s[0],s[1],s[2]===hi?1:0]}),tune:tune} }

/* ---- WAV files ---- */
function wav(x,sr){ var n=x.length,b=new ArrayBuffer(44+2*n),d=new DataView(b),t=function(p,s){for(var i=0;i<s.length;i++)d.setUint8(p+i,s.charCodeAt(i))}; t(0,"RIFF");d.setUint32(4,36+2*n,true);t(8,"WAVEfmt ");d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,1,true);d.setUint32(24,sr,true);d.setUint32(28,2*sr,true);d.setUint16(32,2,true);d.setUint16(34,16,true);t(36,"data");d.setUint32(40,2*n,true); for(var i=0;i<n;i++)d.setInt16(44+2*i,Math.round(Math.max(-1,Math.min(1,x[i]))*32767),true); return b }
/* PCM 8, 16, 24, 32 bit and float, any channels, mixed to one. null when it isn't such a file. */
function readWav(b){ try{ var d=new DataView(b),id=function(p){return String.fromCharCode(d.getUint8(p),d.getUint8(p+1),d.getUint8(p+2),d.getUint8(p+3))}; if(b.byteLength<20||id(0)!=="RIFF"||id(8)!=="WAVE")return null; var p=12,fmt=null,ch,sr,bits;
 while(p+8<=b.byteLength){ var t=id(p),n=d.getUint32(p+4,true),q=p+8; if(t==="fmt "){ fmt=d.getUint16(q,true);ch=d.getUint16(q+2,true);sr=d.getUint32(q+4,true);bits=d.getUint16(q+14,true); if(fmt===0xFFFE)fmt=d.getUint16(q+24,true) }
  if(t==="data"){ if(!fmt||!ch||!sr||(fmt!==1&&fmt!==3))return null; n=Math.min(n,b.byteLength-q); var w=bits>>3,fn=fmt===3?(bits===32?function(o){return d.getFloat32(o,true)}:bits===64?function(o){return d.getFloat64(o,true)}:null):bits===8?function(o){return (d.getUint8(o)-128)/128}:bits===16?function(o){return d.getInt16(o,true)/32768}:bits===24?function(o){return ((d.getInt8(o+2)<<16)|(d.getUint8(o+1)<<8)|d.getUint8(o))/8388608}:bits===32?function(o){return d.getInt32(o,true)/2147483648}:null; if(!fn)return null;
   var m=Math.floor(n/(w*ch)),x=new Float32Array(m); for(var i=0;i<m;i++){ var s=0; for(var c=0;c<ch;c++)s+=fn(q+(i*ch+c)*w); x[i]=s/ch } return {x:x,sr:sr} }
  p=q+n+(n&1) } return null }catch(e){return null} }
/* Metres as people say them */
function metres(r,short){ return r>=TOP?(short?"30+ m":"more than 30 m"):r<1&&short?"< 1 m":r>=10?Math.floor(r)+" m":r>=1?(Math.floor(r*2)/2)+" m":"less than 1 m" }
g.CORE={NOM:NOM,TQ:TQ,ISO:ISO,IF:IF,DF:DF,DL:DL,SP:SP,ROOMS:ROOMS,MARGIN:MARGIN,WALL:WALL,TOP:TOP,rise:rise,door:door,need:need,analyse:analyse,judge:judge,parts:parts,rank:rank,changes:changes,samples:samples,pick:pick,two:two,make:make,TUNES:TUNES,wav:wav,readWav:readWav,metres:metres,note:note,noteBands:noteBands};
if(typeof module!=="undefined")module.exports=g.CORE;
})(typeof window!=="undefined"?window:globalThis);
