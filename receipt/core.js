/* Will This Receipt Last? All the working out, no page code. Pixels come in as plain RGBA arrays. */
(function(g){
"use strict";
var READ=3,ERR=.10,GAP=90;               /* 3 to 1 limit; each reading may be 10% off; days needed between two photos */
var LIN=new Float32Array(256);for(var i=0;i<256;i++){var s=i/255;LIN[i]=s<=.04045?s/12.92:Math.pow((s+.055)/1.055,2.4)}
function light(px,o){return .2126*LIN[px[o]]+.7152*LIN[px[o+1]]+.0722*LIN[px[o+2]]}
/* contrast as WCAG defines it, with the paper as white: r = light from the ink / light from the paper around it */
function ratio(r){return 1.05/(Math.max(0,r)+.05)}

function crop(b,w,h){b=b||{x:0,y:0,w:1,h:1};var x=Math.max(0,Math.min(w-1,Math.round(b.x*w))),y=Math.max(0,Math.min(h-1,Math.round(b.y*h)));return {x:x,y:y,w:Math.max(1,Math.min(w-x,Math.round(b.w*w))),h:Math.max(1,Math.min(h-y,Math.round(b.h*h)))}}
/* light of the blank paper at every point: a high percentile per tile, holes filled and smoothed, then blended between tiles */
function paperMap(Y,w,h){
  var T=Math.max(12,Math.round(Math.max(w,h)/28)),nx=Math.max(1,Math.round(w/T)),ny=Math.max(1,Math.round(h/T)),m=new Float32Array(nx*ny),H=new Uint32Array(512);
  for(var j=0;j<ny;j++)for(var i=0;i<nx;i++){
    var x0=Math.floor(i*w/nx),x1=Math.floor((i+1)*w/nx),y0=Math.floor(j*h/ny),y1=Math.floor((j+1)*h/ny),n=0,x,y;H.fill(0);
    for(y=y0;y<y1;y++)for(x=x0;x<x1;x++){H[Math.min(511,Math.floor(Math.sqrt(Y[y*w+x])*511))]++;n++}
    var k=n*.75,c=0,q=0;for(;q<512;q++){c+=H[q];if(c>=k)break}m[j*nx+i]=Math.pow((q+.5)/511,2);
  }
  var a=m.slice();for(j=0;j<ny;j++)for(i=0;i<nx;i++){var v=[];for(y=-1;y<2;y++)for(x=-1;x<2;x++){var u=i+x,z=j+y;if(u>=0&&z>=0&&u<nx&&z<ny)v.push(a[z*nx+u])}v.sort(function(p,q){return p-q});m[j*nx+i]=v[v.length>>1]}
  return function(x,y){var fx=(x+.5)*nx/w-.5,fy=(y+.5)*ny/h-.5,x0=Math.max(0,Math.min(nx-1,Math.floor(fx))),y0=Math.max(0,Math.min(ny-1,Math.floor(fy))),x1=Math.min(nx-1,x0+1),y1=Math.min(ny-1,y0+1),p=Math.max(0,Math.min(1,fx-x0)),q=Math.max(0,Math.min(1,fy-y0));
    return (m[y0*nx+x0]*(1-p)+m[y0*nx+x1]*p)*(1-q)+(m[y1*nx+x0]*(1-p)+m[y1*nx+x1]*p)*q}
}
/* every pixel as a share of the paper light around it; 1 = blank paper */
function share(px,W,H,box){
  var b=crop(box,W,H),w=b.w,h=b.h,Y=new Float32Array(w*h),x,y,hot=0;
  for(y=0;y<h;y++)for(x=0;x<w;x++){var o=((y+b.y)*W+x+b.x)*4;Y[y*w+x]=light(px,o);if(px[o]>252&&px[o+1]>252&&px[o+2]>252)hot++}
  var P=paperMap(Y,w,h),R=new Float32Array(w*h),sum=0;
  for(y=0;y<h;y++)for(x=0;x<w;x++){var p=Math.max(P(x,y),1e-4);sum+=p;R[y*w+x]=Y[y*w+x]/p}
  /* the tile value is a 75th percentile, so bring the middle of the blank paper back to exactly 1 */
  var B=new Uint32Array(400),n=0;for(x=0;x<R.length;x++)if(R[x]>.8&&R[x]<1.2){B[Math.floor((R[x]-.8)*1000)]++;n++}
  var c=0,m=0;for(;m<400;m++){c+=B[m];if(c>=n/2)break}var mid=n?.8+(m+.5)/1000:1,ab=0;for(x=0;x<R.length;x++)R[x]/=mid;
  for(x=0;x<R.length;x++)if(R[x]>.8&&R[x]<1.2)ab+=Math.abs(R[x]-1);
  return {R:R,w:w,h:h,paper:sum/R.length,noise:n?ab/n*1.2533:0,hot:hot/R.length};
}
function otsu(R,lo,hi){
  var N=256,H=new Float64Array(N),i,n=R.length,sum=0,k;for(i=0;i<n;i++){k=Math.max(0,Math.min(N-1,Math.floor((R[i]-lo)/(hi-lo)*N)));H[k]++;sum+=k}
  var wb=0,sb=0,best=-1,at=0;for(i=0;i<N;i++){wb+=H[i];if(!wb)continue;var wf=n-wb;if(!wf)break;sb+=i*H[i];var d=sb/wb-(sum-sb)/wf,v=wb*wf*d*d;if(v>best){best=v;at=i}}
  return lo+(at+1)/N*(hi-lo);
}
/* the reading: {ok, c, ink, area, why} */
function measure(px,W,H,box){
  var s=share(px,W,H,box),R=s.R,w=s.w,h=s.h,n=R.length,out={ok:false,c:null,ink:null,area:0,paper:s.paper,noise:s.noise,why:null};
  if(w<40||h<40){out.why="small";return out}
  if(s.paper<.03){out.why="dark";return out}
  if(s.hot>.35){out.why="bright";return out}
  var x,y,i,G=new Uint8ClampedArray(n);for(i=0;i<n;i++)G[i]=R[i]*200;
  desk(G,w,h,164,5);for(i=0;i<n;i++)if(G[i]===255&&R[i]<1.2)R[i]=1;   /* table at the edge of the box is not print */
  var t=otsu(R,0,1.2);
  for(var pass=0;pass<3;pass++){                         /* keep the inside of the strokes: a pixel counts when its four neighbours are ink too */
    var Q=new Uint32Array(1201),c=0,any=0,E=new Uint32Array(1201);
    for(y=1;y<h-1;y++)for(x=1;x<w-1;x++){i=y*w+x;if(R[i]<t){any++;E[Math.min(1200,Math.max(0,Math.floor(R[i]*1000)))]++;if(R[i-1]<t&&R[i+1]<t&&R[i-w]<t&&R[i+w]<t){Q[Math.min(1200,Math.max(0,Math.floor(R[i]*1000)))]++;c++}}}
    var use=c>=Math.max(40,any*.08)?Q:E,m=use===Q?c:any,k=0,q=0;if(!m)break;
    for(;q<1201;q++){k+=use[q];if(k>=m*(use===Q?.12:.06))break}var k5=k,q5=q;for(;q5<1200&&k5<m*.5;)k5+=use[++q5];out.spread=ratio((q+.5)/1000)/ratio((q5+.5)/1000);
    out.ink=(q+.5)/1000;out.area=any/n;out.core=c/any;var nt=(1+out.ink)/2;if(Math.abs(nt-t)<.004)break;t=nt;
  }
  if(out.ink==null||c<30||out.area<.002){out.why="none";return out}
  if(out.area>.45){out.why="crowded";return out}
  if(1-out.ink<Math.max(.06,s.noise*3.2)){out.why="none";return out}
  out.c=ratio(out.ink);out.ok=true;out.soft=out.spread>1.5;out.cut=t;return out;
}
/* where is the paper: the brightest large block, on a small copy of the photo. Returns a box in shares of the photo. */
function findPaper(px,W,H){
  var k=Math.max(1,Math.ceil(Math.max(W,H)/160)),w=Math.floor(W/k),h=Math.floor(H/k),Y=new Float32Array(w*h),x,y,a,b;if(w<8||h<8)return {x:0,y:0,w:1,h:1};
  for(y=0;y<h;y++)for(x=0;x<w;x++){var m=0;for(b=0;b<k;b+=Math.max(1,k>>2))for(a=0;a<k;a+=Math.max(1,k>>2))m=Math.max(m,light(px,((y*k+b)*W+x*k+a)*4));Y[y*w+x]=Math.sqrt(m)}
  var t=otsu(Y,0,1),L=new Int32Array(w*h),best=0,id=0,bb=null;
  for(var i=0;i<w*h;i++)if(!L[i]&&Y[i]>=t){id++;var st=[i],n=0,cols=new Uint32Array(w),rows=new Uint32Array(h);L[i]=id;while(st.length){var p=st.pop(),u=p%w,v=(p-u)/w;n++;cols[u]++;rows[v]++;
    if(u>0&&!L[p-1]&&Y[p-1]>=t){L[p-1]=id;st.push(p-1)}if(u<w-1&&!L[p+1]&&Y[p+1]>=t){L[p+1]=id;st.push(p+1)}if(v>0&&!L[p-w]&&Y[p-w]>=t){L[p-w]=id;st.push(p-w)}if(v<h-1&&!L[p+w]&&Y[p+w]>=t){L[p+w]=id;st.push(p+w)}}
    if(n>best){best=n;var mc=Math.max.apply(null,cols)*.6,mr=Math.max.apply(null,rows)*.6,x0=0,x1=w-1,y0=0,y1=h-1;while(cols[x0]<mc)x0++;while(cols[x1]<mc)x1--;while(rows[y0]<mr)y0++;while(rows[y1]<mr)y1--;bb=[x0,y0,x1+1,y1+1]}}
  if(!bb||best<w*h*.08)return {x:.02,y:.02,w:.96,h:.96};
  var bw=bb[2]-bb[0],bh=bb[3]-bb[1],ix=bb[0]===0&&bb[2]===w?.01:.022,iy=bb[1]===0&&bb[3]===h?.01:.02;
  return {x:(bb[0]+bw*ix)*k/W,y:(bb[1]+bh*iy)*k/H,w:bw*(1-2*ix)*k/W,h:bh*(1-2*iy)*k/H};
}
/* a clean copy: paper to white, ink to black, shadows gone. Returns {px,w,h} */
function clean(px,W,H,box,ink){
  /* a little wider than the measured box, so that no line loses its ends */
  if(box){var gx=box.w*.022,gy=box.h*.016,x0=Math.max(0,box.x-gx),y0=Math.max(0,box.y-gy);box={x:x0,y:y0,w:Math.min(1,box.x+box.w+gx)-x0,h:Math.min(1,box.y+box.h+gy)-y0}}
  var s=share(px,W,H,box),n=s.R.length,o=new Uint8ClampedArray(n*4),lo=ink==null?.2:ink,top=Math.max(lo+.04,1-Math.max(.05,Math.min(.12,s.noise*3)));
  /* never push the print so hard that noise turns into marks */
  var w=s.w,h=s.h,g=new Uint8ClampedArray(n);
  for(var i=0;i<n;i++){var v=(s.R[i]-lo)/(top-lo);v=v<0?0:v>1?1:v;v=v*v*(3-2*v);g[i]=Math.round(18+v*237)}
  desk(g,w,h);var a=skew(g,w,h);if(a)g=turn(g,w,h,a);
  for(i=0;i<n;i++){o[i*4]=o[i*4+1]=o[i*4+2]=g[i];o[i*4+3]=255}
  return {px:o,w:w,h:h,angle:a};
}
/* a dark patch that runs along the edge is the table, not print: make it white */
function desk(g,w,h,cut,grow){
  cut=cut||200;grow=grow||2;var L=new Uint8Array(w*h),need=Math.max(12,Math.min(w,h)*.045),x,y;
  function go(i0){if(L[i0]||g[i0]>cut)return;var st=[i0],all=[],e=0;L[i0]=1;while(st.length){var p=st.pop(),u=p%w,v=(p-u)/w;all.push(p);if(!u||!v||u===w-1||v===h-1)e++;
    if(u>0&&!L[p-1]&&g[p-1]<=cut){L[p-1]=1;st.push(p-1)}if(u<w-1&&!L[p+1]&&g[p+1]<=cut){L[p+1]=1;st.push(p+1)}if(v>0&&!L[p-w]&&g[p-w]<=cut){L[p-w]=1;st.push(p-w)}if(v<h-1&&!L[p+w]&&g[p+w]<=cut){L[p+w]=1;st.push(p+w)}}
    if(e>=need)for(var k=0;k<all.length;k++){var q=all[k],a=q%w,b=(q-a)/w;for(var dy=-grow;dy<=grow;dy++)for(var dx=-grow;dx<=grow;dx++){var X=a+dx,Y=b+dy;if(X>=0&&Y>=0&&X<w&&Y<h)g[Y*w+X]=255}}}
  for(x=0;x<w;x++){go(x);go((h-1)*w+x)}for(y=0;y<h;y++){go(y*w);go(y*w+w-1)}
}
/* tilt of the lines in degrees: the turn that packs the print into the sharpest rows. 0 when no turn is clearly better. */
function skew(g,w,h){
  var P=[],x,y,st=Math.max(1,Math.floor(Math.sqrt(w*h/6e5)));for(y=0;y<h;y+=st)for(x=0;x<w;x+=st)if(g[y*w+x]<110)P.push(x-w/2,y-h/2);
  if(P.length<600)return 0;var B=Math.max(2,st*1.5),N=Math.ceil((w+h)/B)+4;
  function score(d){var c=Math.cos(d*Math.PI/180),s=Math.sin(d*Math.PI/180),H=new Float64Array(N),t=0;for(var i=0;i<P.length;i+=2)H[Math.floor((P[i+1]*c-P[i]*s)/B+N/2)]++;for(i=0;i<N;i++)t+=H[i]*H[i];return t}
  var z=score(0),b=z,a=0,d;for(d=-7;d<=7.01;d+=.5){var q=score(d);if(q>b){b=q;a=d}}for(var f=[.25,.1],k=0;k<2;k++){var m=a;for(d=m-2*f[k];d<=m+2*f[k]+.001;d+=f[k]){q=score(d);if(q>b){b=q;a=d}}}
  return b>z*1.04&&Math.abs(a)>.15?a:0;
}
function turn(g,w,h,d){var o=new Uint8ClampedArray(w*h),c=Math.cos(d*Math.PI/180),s=Math.sin(d*Math.PI/180);
  for(var y=0;y<h;y++)for(var x=0;x<w;x++){var u=x-w/2,v=y-h/2,X=u*c-v*s+w/2,Y=u*s+v*c+h/2,a=Math.floor(X),b=Math.floor(Y),p=X-a,q=Y-b;
    if(a<0||b<0||a>=w-1||b>=h-1){o[y*w+x]=255;continue}var i=b*w+a;o[y*w+x]=(g[i]*(1-p)+g[i+1]*p)*(1-q)+(g[i+w]*(1-p)+g[i+w+1]*p)*q}
  return o}

/* ---- dates: whole days since 1970, no time zones ---- */
function day(s){var m=/^\s*(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(s||"")||null,y,o,d;if(m){y=+m[1];o=+m[2];d=+m[3]}else{m=/^\s*(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})\s*$/.exec(s||"");if(!m)return null;y=+m[3];o=+m[2];d=+m[1]}
  var t=Date.UTC(y,o-1,d),e=new Date(t);return y>1970&&y<2200&&e.getUTCMonth()===o-1&&e.getUTCDate()===d?t/864e5:null}
function iso(n){return new Date(n*864e5).toISOString().slice(0,10)}
var MN=["January","February","March","April","May","June","July","August","September","October","November","December"];
function long(n){var d=new Date(n*864e5);return d.getUTCDate()+" "+MN[d.getUTCMonth()]+" "+d.getUTCFullYear()}
function month(n){var d=new Date(n*864e5);return MN[d.getUTCMonth()]+" "+d.getUTCFullYear()}
function year(n){return new Date(n*864e5).getUTCFullYear()}
function addMonths(n,k){var d=new Date(n*864e5),y=d.getUTCFullYear(),m=d.getUTCMonth()+k,x=new Date(Date.UTC(y,m+1,0)).getUTCDate();return Date.UTC(y,m,Math.min(d.getUTCDate(),x))/864e5}
/* kept N years counted from 1 January after the tax year */
function keepUntil(taxYear,years){return Date.UTC(taxYear+1+years,0,1)/864e5}
var MONTH=30.4375;
/* a = {c,day} older, b = {c,day} newer. Contrast is taken to fall by the same share every month. */
function fade(a,b){
  var r={ok:false,why:null,days:b.day-a.day};
  if(r.days<=0){r.why="order";return r}if(r.days<GAP){r.why="close";return r}
  var mo=r.days/MONTH,d=Math.log(a.c/b.c),e=Math.SQRT2*Math.log(1+ERR);
  r.months=mo;r.k=d/mo;r.kLow=(d-e)/mo;r.kHigh=(d+e)/mo;r.loss=1-Math.exp(-r.k);r.none=d<=e;r.darker=d<-e;r.ok=true;
  var till=function(k){return k>0?b.day+Math.log(b.c/READ)/k*MONTH:Infinity};
  r.already=b.c<READ;
  r.early=r.already?b.day:till(r.kHigh);r.mid=r.already?b.day:till(r.k);r.late=r.already?b.day:till(r.kLow);
  return r;
}
/* contrast the forecast gives on a day; 1 means nothing left to see */
function at(b,f,n){if(!f||!f.ok||f.none)return b.c;return Math.max(1,b.c*Math.exp(-f.k*Math.max(0,n-b.day)/MONTH))}
/* the whole answer: verdict one of one, close, order, none, already, fades, may, lasts */
function verdict(b,a,keep){
  if(b.day!=null&&b.day>=keep)return {v:"past",f:null};
  if(b.c<READ)return {v:"already",f:a?fade(a,b):null};
  if(!a)return {v:"one",f:null};var f=fade(a,b);if(!f.ok)return {v:f.why,f:f};if(f.none)return {v:f.darker?"darker":"none",f:f};
  return {v:f.late<keep?"fades":f.early<keep?"may":"lasts",f:f};
}
/* printed colour on the page that has exactly this contrast against a paper of light Yp: grey 0..255 */
function grey(c,Yp){var Y=(Yp+.05)/Math.max(1,c)-.05;Y=Math.max(0,Y);var s=Y<=.0031308?12.92*Y:1.055*Math.pow(Y,1/2.4)-.055;return Math.round(s*255)}

/* ---- reminder file ---- */
function utf8(s){var n=0;for(var i=0;i<s.length;i++){var c=s.charCodeAt(i);n+=c<128?1:c<2048?2:c>=0xD800&&c<0xDC00?4:c>=0xDC00&&c<0xE000?0:3}return n}
function fold(l){var o=[],c="";for(var ch of l){if(utf8(c+ch)>(o.length?74:75)){o.push(c);c=""}c+=ch}o.push(c);return o.join("\r\n ")}
function icsText(s){return String(s).replace(/\\/g,"\\\\").replace(/\r?\n/g,"\\n").replace(/([,;])/g,"\\$1")}
function ics(o){var d=iso(o.day).replace(/-/g,""),e=iso(o.day+1).replace(/-/g,""),st=o.stamp||new Date().toISOString().replace(/[-:]|\.\d+/g,"");
  return ["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//SAANO//Will This Receipt Last//EN","BEGIN:VEVENT","UID:receipt-"+d+"-"+st+"@saano-io.pages.dev","DTSTAMP:"+st,"DTSTART;VALUE=DATE:"+d,"DTEND;VALUE=DATE:"+e,"SUMMARY:"+icsText(o.title),"DESCRIPTION:"+icsText(o.text),"BEGIN:VALARM","ACTION:DISPLAY","DESCRIPTION:"+icsText(o.title),"TRIGGER:PT9H","END:VALARM","END:VEVENT","END:VCALENDAR"].map(fold).join("\r\n")+"\r\n"}

/* ---- date a JPEG photo was taken (EXIF) ---- */
function taken(b){
  if(!b||b.length<4||b[0]!==0xFF||b[1]!==0xD8)return null;var p=2;
  while(p+4<=b.length){if(b[p]!==0xFF){p++;continue}var m=b[p+1];if(m===0xFF){p++;continue}if(m===0xD9||m===0xDA)break;if(m===1||m>=0xD0&&m<=0xD7){p+=2;continue}var len=b[p+2]<<8|b[p+3];if(len<2)break;
    if(m===0xE1&&b[p+4]===0x45&&b[p+5]===0x78&&b[p+6]===0x69&&b[p+7]===0x66)return tiff(b,p+10,Math.min(b.length,p+2+len));p+=2+len}
  return null;
}
function tiff(b,o,end){
  var le=b[o]===0x49&&b[o+1]===0x49;if(!le&&!(b[o]===0x4D&&b[o+1]===0x4D))return null;
  var u2=function(q){return q+2>end?0:le?b[q]|b[q+1]<<8:b[q]<<8|b[q+1]},u4=function(q){return q+4>end?0:(le?b[q]|b[q+1]<<8|b[q+2]<<16|b[q+3]<<24:b[q]<<24|b[q+1]<<16|b[q+2]<<8|b[q+3])>>>0};if(u2(o+2)!==42)return null;
  function find(at,tag){var q=o+at;if(!at||q+2>end)return null;var n=Math.min(u2(q),500);for(var i=0;i<n;i++){var e=q+2+i*12;if(e+12>end)break;if(u2(e)===tag)return {c:u4(e+4),v:u4(e+8)}}return null}
  function str(x){if(!x||x.c<10)return null;var s="";for(var i=0;i<10&&o+x.v+i<end;i++)s+=String.fromCharCode(b[o+x.v+i]);return /^\d{4}:\d\d:\d\d$/.test(s)?day(s.replace(/:/g,"-")):null}
  var a=u4(o+4),x=find(a,0x8769);return x?str(find(x.v,0x9003))||str(find(x.v,0x9004)):null;
}
function c1(x){return x.toFixed(1)}
g.CORE={READ:READ,ERR:ERR,GAP:GAP,measure:measure,findPaper:findPaper,clean:clean,ratio:ratio,day:day,iso:iso,long:long,month:month,year:year,addMonths:addMonths,keepUntil:keepUntil,fade:fade,at:at,verdict:verdict,grey:grey,ics:ics,taken:taken,c1:c1};
if(typeof module!=="undefined")module.exports=g.CORE;
})(typeof window!=="undefined"?window:globalThis);
