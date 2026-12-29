/* What Did My Photo Cost the Group? All the working out, no page code. 1 MB = 1,000,000 bytes. */
(function(g){
"use strict";
var MB=1e6;
/* RURA statistics, second quarter of 2026, section 4.3 and Table 35. Frw per MB. */
var PRICES={none:[{id:"mtn",label:"MTN Rwanda",v:10},{id:"airtel",label:"Airtel Rwanda",v:5}],bundle:[{id:"mtn",label:"MTN Rwanda",v:.9967},{id:"airtel",label:"Airtel Rwanda",v:.2310}]};
/* The ways of sending that a messaging app offers. long = longest side in pixels after the app has made it smaller. */
var WAYS={photo:{long:1600,q:.75},hd:{long:5120,q:.85},file:null};

function cost(o){
  var mb=Math.max(0,o.bytes)/MB,n=Math.max(0,Math.floor(o.people)),no=Math.min(n,Math.max(0,Math.floor(o.noBundle))),b=n-no;
  var en=mb*o.priceNo,eb=mb*o.priceBundle;
  return {mb:mb,people:n,noBundle:no,inBundle:b,eachNo:en,eachBundle:eb,totalNo:en*no,totalBundle:eb*b,total:en*no+eb*b,mbAll:mb*n};
}
/* size in pixels after a limit on the longest side; never larger than the original */
function fit(w,h,long){var k=Math.min(1,long/Math.max(w,h));return {w:Math.max(1,Math.round(w*k)),h:Math.max(1,Math.round(h*k)),k:k}}

/* ---- numbers typed by people: "1 000", "1,000", "9,5", "0.9967" ---- */
function num(s,whole){
  if(whole)s=String(s==null?"":s).trim().replace(/^([1-9]\d{0,2})((?:[.,]\d{3})+)$/,function(m){return m.replace(/[.,]/g,"")});
  s=String(s==null?"":s).trim().replace(/[\s\u00a0\u202f'’_]/g,"").replace(/^(rwf|frw|\$|€|£|ksh|ugx|tsh)/i,"").replace(/(rwf|frw|\/mb|mb)+$/i,"");
  if(!/^\d*([.,]\d+)*$/.test(s)||!/\d/.test(s))return null;
  var d=s.lastIndexOf("."),c=s.lastIndexOf(",");
  if(d>=0&&c>=0){var dec=d>c?".":",";s=s.split(dec==="."?",":".").join("").replace(dec,".")}
  else if(c>=0)s=/^[1-9]\d{0,2}(,\d{3})+$/.test(s)?s.replace(/,/g,""):s.split(",").length===2?s.replace(",","."):"x";
  else if((s.match(/\./g)||[]).length>1)s=/^[1-9]\d{0,2}(\.\d{3})+$/.test(s)?s.replace(/\./g,""):"x";
  var v=Number(s);return isFinite(v)?v:null;
}
function group(n){return String(n).replace(/\B(?=(\d{3})+(?!\d))/g,",")}
function money(x){if(!(x>0))return "0";if(x<.05)return "under 0.1";if(x<9.95)return x.toFixed(1).replace(/\.0$/,"");return group(Math.round(x))}
function size(b){var m=b/MB;if(!(m>0))return "0 MB";if(m<.0995)return (m<.0005?"0.001":m.toFixed(3).replace(/0$/,""))+" MB";if(m<.995)return m.toFixed(2)+" MB";if(m<99.95)return m.toFixed(1)+" MB";return group(Math.round(m))+" MB"}

/* ---- what kind of file is it: read from its opening bytes, not from its name ---- */
function kind(b,name){
  var s="";for(var i=0;i<Math.min(16,b.length);i++)s+=String.fromCharCode(b[i]);
  if(b[0]===0xFF&&b[1]===0xD8)return "jpeg";
  if(s.slice(1,4)==="PNG")return "png";
  if(s.slice(0,3)==="GIF")return "gif";
  if(s.slice(0,4)==="RIFF")return s.slice(8,12)==="WEBP"?"webp":s.slice(8,12)==="AVI "?"video":"other";
  if(s.slice(0,2)==="BM"&&/\.bmp$/i.test(name||""))return "bmp";
  if(s.slice(4,8)==="ftyp"){var br=s.slice(8,12);return /^(hei|hev|mif|msf)/.test(br)?"heic":/^avi/.test(br)?"avif":/^M4A/.test(br)?"other":"video"}
  if(b[0]===0x1A&&b[1]===0x45&&b[2]===0xDF)return "video";
  if(s.slice(0,4)==="%PDF")return "pdf";
  if(/\.(mp4|mov|3gp|3g2|mkv|webm|avi|m4v|mts)$/i.test(name||""))return "video";
  if(/\.(heic|heif)$/i.test(name||""))return "heic";
  return "other";
}

/* ---- EXIF of a JPEG: place, date, turn. Reads only the header part of the file. ---- */
function exif(b){
  var r={found:false,gps:null,date:null,turn:1,w:0,h:0};
  if(!b||b.length<4||b[0]!==0xFF||b[1]!==0xD8)return r;
  var p=2;
  while(p+4<=b.length){
    if(b[p]!==0xFF){p++;continue}
    var m=b[p+1];if(m===0xFF){p++;continue}
    if(m===0xD9||m===0xDA)break;
    if(m===1||(m>=0xD0&&m<=0xD7)){p+=2;continue}
    var len=b[p+2]<<8|b[p+3];if(len<2)break;
    if(m===0xE1&&!r.found&&b[p+4]===0x45&&b[p+5]===0x78&&b[p+6]===0x69&&b[p+7]===0x66&&b[p+8]===0)tiff(b,p+10,Math.min(b.length,p+2+len),r);
    if(m>=0xC0&&m<=0xCF&&m!==0xC4&&m!==0xC8&&m!==0xCC&&p+9<=b.length){r.h=b[p+5]<<8|b[p+6];r.w=b[p+7]<<8|b[p+8]}
    p+=2+len;
  }
  return r;
}
function tiff(b,o,end,r){
  var le=b[o]===0x49&&b[o+1]===0x49;if(!le&&!(b[o]===0x4D&&b[o+1]===0x4D))return;
  var u2=function(q){return q+2>end?0:le?b[q]|b[q+1]<<8:b[q]<<8|b[q+1]},u4=function(q){return q+4>end?0:(le?b[q]|b[q+1]<<8|b[q+2]<<16|b[q+3]<<24:b[q]<<24|b[q+1]<<16|b[q+2]<<8|b[q+3])>>>0};
  if(u2(o+2)!==42)return;r.found=true;
  var S={1:1,2:1,3:2,4:4,5:8,7:1,9:4,10:8};
  function ifd(at){var t={},q=o+at;if(!at||q+2>end)return t;var n=Math.min(u2(q),500);for(var i=0;i<n;i++){var e=q+2+i*12;if(e+12>end)break;var ty=u2(e+2),c=u4(e+4),z=(S[ty]||1)*c;t[u2(e)]={ty:ty,c:c,at:z<=4?e+8:o+u4(e+8)}}return t}
  function str(x){if(!x)return "";var s="";for(var i=0;i<Math.min(x.c,40)&&x.at+i<end;i++){if(!b[x.at+i])break;s+=String.fromCharCode(b[x.at+i])}return s}
  function deg(x){if(!x||x.ty!==5||x.c<1)return null;var v=0,any=false;for(var i=0;i<Math.min(3,x.c);i++){if(x.at+i*8+8>end)return null;var a=u4(x.at+i*8),d=u4(x.at+i*8+4);if(!d){if(i===0)return null;continue}any=true;v+=a/d/Math.pow(60,i)}return any?v:null}
  var a=ifd(u4(o+4));
  if(a[0x112]&&a[0x112].ty===3){var t=u2(a[0x112].at);if(t>=1&&t<=8)r.turn=t}
  var x=a[0x8769]?ifd(u4(a[0x8769].at)):{},d=str(x[0x9003])||str(x[0x9004])||str(a[0x132]),m=/^(\d{4}):(\d\d):(\d\d)/.exec(d);
  if(m&&+m[1]>1980&&+m[2]>=1&&+m[2]<=12&&+m[3]>=1&&+m[3]<=31)r.date=m[1]+"-"+m[2]+"-"+m[3];
  if(a[0x8825]){var k=ifd(u4(a[0x8825].at)),la=deg(k[2]),lo=deg(k[4]);
    if(la!=null&&lo!=null&&la<=90&&lo<=180&&(la||lo)){if(/^s/i.test(str(k[1])))la=-la;if(/^w/i.test(str(k[3])))lo=-lo;r.gps={lat:la,lon:lo}}}
}

/* ---- the circle of people: at most 250 drawn, no bundle spread evenly round the circle ---- */
var RIN=186,ROUT=296,CAP=250;
function circle(n,no){
  n=Math.max(0,Math.floor(n));no=Math.min(n,Math.max(0,Math.floor(no)));
  var per=Math.max(1,Math.ceil(n/CAP)),d=Math.ceil(n/per),dn=n?Math.round(no/n*d):0,out=[],m=1,cap,pitch;
  if(no>0&&dn===0)dn=1;if(no<n&&dn===d&&d>1)dn=d-1;
  for(;m<9;m++){pitch=(ROUT-RIN)/m;cap=[];for(var i=0;i<m;i++)cap.push(Math.floor(2*Math.PI*(RIN+pitch*(i+.5))/pitch));if(cap.reduce(function(a,b){return a+b},0)>=d&&(m>1||d<=12))break}
  var tot=cap.reduce(function(a,b){return a+b},0),left=d,r=Math.min(30,pitch*.42);
  for(i=0;i<m;i++){var q=i===m-1?left:Math.min(left,Math.round(d*cap[i]/tot));left-=q;var R=RIN+pitch*(i+.5);for(var j=0;j<q;j++){var a=(j+(i%2)*.5)/q*2*Math.PI-Math.PI/2;out.push({x:R*Math.cos(a),y:R*Math.sin(a),r:r,a:a,ring:i,no:false})}}
  /* spread: walk round by angle and give every d/dn-th person no bundle */
  var o=out.slice().sort(function(a,b){return a.a-b.a||a.ring-b.ring}),e=0;
  o.forEach(function(p,i){var w=Math.floor((i+1)*dn/d);if(w>e){p.no=true;e=w}});
  return {dots:out,per:per,r:r,no:dn};
}
/* photo rectangle inside the circle, w:h kept, bottom edge fixed so that the price tag can hang under it */
function frame(w,h){
  var B=70,R=180,lo=0,hi=2000;for(var i=0;i<40;i++){var s=(lo+hi)/2,W=s*w/Math.max(w,h),H=s*h/Math.max(w,h);Math.hypot(W/2,H-B)<=R&&W/2<=150&&(H<=B||true)?lo=s:hi=s}
  W=lo*w/Math.max(w,h);H=lo*h/Math.max(w,h);return {x:-W/2,y:B-H,w:W,h:H};
}

/* everything one screen needs, for a file with known sizes */
function answer(o){
  var c=function(b){return cost({bytes:b,people:o.people,noBundle:o.noBundle,priceNo:o.priceNo,priceBundle:o.priceBundle})};
  var sent=o.way==="file"||!o.sizes||!(o.sizes[o.way]>0)?o.bytes:Math.min(o.bytes,o.sizes[o.way]);
  var r={sentBytes:sent,sent:c(sent),light:null,keeps:0,estimate:sent!==o.bytes};
  if(o.light>0){r.light=c(o.light);r.keeps=Math.max(0,r.sent.total-r.light.total);r.smaller=o.light<sent}
  return r;
}
function line(o){
  return "I made this "+size(o.light)+" instead of "+size(o.sent)+", so opening it costs our group of "+group(o.people)+" about "+money(o.lightCost)+" "+o.cur+" instead of "+money(o.sentCost)+" "+o.cur+".";
}
function costLine(o){return "Sending this "+size(o.sent)+" file to "+group(o.people)+" people costs them about "+money(o.sentCost)+" "+o.cur+" in mobile data."}

g.CORE={MB:MB,PRICES:PRICES,WAYS:WAYS,cost:cost,fit:fit,num:num,money:money,size:size,group:group,kind:kind,exif:exif,circle:circle,frame:frame,answer:answer,line:line,costLine:costLine,RIN:RIN,ROUT:ROUT};
if(typeof module!=="undefined")module.exports=g.CORE;
})(typeof window!=="undefined"?window:globalThis);
