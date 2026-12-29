/* How Much Is That in Notes? : all the working out, no page code. */
(function(g){
"use strict";
/* notes and coins in use, largest first. A value that exists as both (Uganda 1,000, Tanzania 500) is counted once, as a note. */
var CUR={
 RWF:{name:"Rwandan franc",place:"Rwanda",notes:[5000,2000,1000,500],coins:[100,50,20,10,5,1],say:/^(?:rwf|frw|rf|francs?|amafaranga)$/i},
 KES:{name:"Kenyan shilling",place:"Kenya",notes:[1000,500,200,100,50],coins:[20,10,5,1],say:/^(?:kes|ksh|kshs|sh|shs|bob)$/i},
 UGX:{name:"Ugandan shilling",place:"Uganda",notes:[50000,20000,10000,5000,2000,1000],coins:[500,200,100,50],say:/^(?:ugx|ush|ushs|sh|shs)$/i},
 TZS:{name:"Tanzanian shilling",place:"Tanzania",notes:[10000,5000,2000,1000,500],coins:[200,100,50],say:/^(?:tzs|tsh|tshs|sh|shs)$/i}
};
var MAX=1e12;
function fmt(n){return Math.round(n*100)%100?n.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2}):Math.round(n).toLocaleString("en-US")}
function all(cur){return CUR[cur].notes.concat(CUR[cur].coins)}
function isNote(v,cur){return CUR[cur].notes.indexOf(v)>-1}
/* the fewest pieces: take the largest that still fits. Right for these four sets; check.py proves it. */
function make(amount,cur){
  var left=Math.round(amount*100),out=[]; all(cur).forEach(function(v){var n=Math.floor(left/(v*100));if(n){out.push({v:v,n:n,note:isNote(v,cur)});left-=n*v*100}});
  return {pieces:out,left:left/100,notes:count(out,true),coins:count(out,false)};
}
function count(p,note){return p.reduce(function(s,x){return s+(x.note===note?x.n:0)},0)}
function total(laid){return laid.reduce(function(s,v){return s+v},0)} /* laid: a list of values, in the order they were put down */
function group(laid,cur){var m={};laid.forEach(function(v){m[v]=(m[v]||0)+1});return all(cur).filter(function(v){return m[v]}).map(function(v){return {v:v,n:m[v],note:isNote(v,cur)}})}
function bundles(n){return {full:Math.floor(n/100),loose:n%100}}

/* ---------- reading a number the way people and phones write it */
function value(raw){
  var s=raw.replace(/[\s\u00a0\u202f'’]/g," ").trim(),k=1,m; if((m=s.match(/^(.*\d)\s*(k|m)$/i))){k=/k/i.test(m[2])?1e3:1e6;s=m[1]}
  var odd=false,dec=0,t=s;
  if((m=t.match(/^(.*\d)([.,])(\d{1,2})$/))&&(m[1].indexOf(m[2])<0)){dec=+("0."+m[3]);t=m[1]}      /* 17,500.00 or 17500,5 */
  if(/[ ,.]/.test(t)){if(!/^\d{1,3}(?:([ ,.])\d{3})(?:\1\d{3})*$/.test(t))odd=true;t=t.replace(/[ ,.]/g,"")}
  if(!/^\d+$/.test(t))return null; var n=Math.round((+t+dec)*k*100)/100; return n<=MAX?{n:n,odd:odd}:null;
}
var NUM="\\d{1,3}(?:[ \\u00a0\\u202f]\\d{3})+(?![\\d])(?:[.,]\\d{1,2}(?!\\d))?|\\d(?:[\\d,.'’]*\\d)?",UNIT="rwf|frw|rf|francs?|amafaranga|kes|kshs?|ugx|ushs?|tzs|tshs?|shs?|bob";
function read(text,cur){
  var s=String(text||"").normalize("NFKC").replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g,""),C=CUR[cur],found=[],m,other={};
  if(!s.trim())return {state:"empty"};
  var re=new RegExp("(?:(?:^|[^a-z])("+UNIT+")\\.?\\s*)?((?:"+NUM+")(?:\\s?[km](?![a-z]))?)(?:\\s*("+UNIT+")(?![a-z]))?","gi"),big=false,neg=false;
  while((m=re.exec(s))){
    var at=m.index+m[0].indexOf(m[2]),before=s.slice(Math.max(0,at-34),at),pre=s[at-1]||"",post=s.slice(at+m[2].length,at+m[2].length+12),u=(m[1]||m[3]||"").toLowerCase(),v=value(m[2]);
    if(re.lastIndex===m.index)re.lastIndex++;
    var d=m[2].replace(/\D/g,"");
    if(!v){if(d.length>9)big=big||!!u||s.replace(/\D/g,"")===d;continue}
    if(!u){ /* a bare number: leave out phone numbers, dates, times, references, codes */
      if(/[+*#\/:\-a-z(=_<]$/i.test(pre)||/^[\/:\-*#a-z]/i.test(post)||/^\s*%/.test(post)||/^(?:st|nd|rd|th)?\s*(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/i.test(post))continue;
      if(/^0\d/.test(d)||(d.length>=9&&!/[ ,.]/.test(m[2])&&s.trim()!==m[2]))continue;
      if(d.length===4&&/^(?:19|20)\d\d$/.test(d)&&/\d[\/\-. ]$|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*\.? ?$/i.test(before))continue;
    }
    if(/-\s*$/.test(before)&&u&&/(?:^|\s)-\s*$/.test(before))neg=true;
    if(u&&!C.say.test(u)&&!(u==="bob"&&cur!=="KES")){other[u]=1}
    var clause=before,kind=/\b(?:fee|charge|cost|frais|serivisi)\b[^\d.]{0,24}$/i.test(clause)?"fee":/\b(?:balance|bal|solde|asigaye|usigaranye)\b[^\d.]{0,24}$/i.test(clause)?"balance":/\b(?:limit|tax|vat)\b[^\d.]{0,24}$/i.test(clause)?"other":"amount";
    found.push({n:v.n,odd:v.odd,raw:m[2].trim(),unit:!!u,kind:kind,cur:u});
  }
  if(found.some(function(f){return f.unit}))found=found.filter(function(f){return f.unit}); /* with a currency on some, only those are money */
  var main=found.filter(function(f){return f.kind==="amount"&&f.n>0}),seen={},pick=[]; (main.length?main:found.filter(function(f){return f.n>0})).forEach(function(f){if(!seen[f.n]){seen[f.n]=1;pick.push(f)}});
  var o=Object.keys(other)[0]||"";
  if(!pick.length)return {state:big?"big":"none"};
  if(pick.length>1)return {state:"ask",pick:pick,other:o};
  return {state:"ok",n:pick[0].n,odd:pick[0].odd,kind:pick[0].kind,pick:pick,other:pick[0].cur&&other[pick[0].cur]?pick[0].cur:""};
}

/* ---------- what I mean (a) against what the phone says (b) */
function compare(a,b){
  var r={a:a,b:b,diff:Math.round((b-a)*100)/100},A=String(a),B=String(b),i,z,n;
  if(!a||!b)return Object.assign(r,{kind:!a&&!b?"empty":!a?"noneMeant":"noneShown"});
  if(a===b)return Object.assign(r,{kind:"same"});
  if(/^\d+$/.test(A)&&/^\d+$/.test(B)){
    if(B.length>A.length&&B.indexOf(A)===0&&/^0+$/.test(z=B.slice(A.length)))return Object.assign(r,{kind:"more",zeros:z.length,at:range(A.length,B.length)});
    if(A.length>B.length&&A.indexOf(B)===0&&/^0+$/.test(z=A.slice(B.length)))return Object.assign(r,{kind:"less",zeros:z.length,at:range(B.length,A.length),onMeant:true});
    if(A.length===B.length){n=[];for(i=0;i<A.length;i++)if(A[i]!==B[i])n.push(i);
      if(n.length===2&&n[1]===n[0]+1&&A[n[0]]===B[n[1]]&&A[n[1]]===B[n[0]])return Object.assign(r,{kind:"swap",at:n,x:A[n[0]]+A[n[1]],y:B[n[0]]+B[n[1]]});
      if(n.length===1)return Object.assign(r,{kind:"digit",at:n,x:A[n[0]],y:B[n[0]]})}
    if(B.length===A.length+1)for(i=0;i<B.length;i++)if(B.slice(0,i)+B.slice(i+1)===A)return Object.assign(r,{kind:"extra",at:[i],y:B[i]});
    if(A.length===B.length+1)for(i=0;i<A.length;i++)if(A.slice(0,i)+A.slice(i+1)===B)return Object.assign(r,{kind:"missing",at:[i],x:A[i],onMeant:true});
  }
  return Object.assign(r,{kind:"other"});
}
function range(a,b){var o=[];for(;a<b;a++)o.push(a);return o}
var W=["no","one","two","three","four","five","six","seven","eight","nine"];
function times(n){return n===1?"ten":n===2?"a hundred":n===3?"a thousand":fmt(Math.pow(10,n))}
/* the plain answer, in up to three short sentences */
function say(r,cur){
  var c=" "+cur,both="The phone shows "+fmt(r.b)+". You laid out "+fmt(r.a)+".";
  switch(r.kind){
    case "empty":return {main:"Lay down the notes you mean to pay."};
    case "noneMeant":return {main:"The phone shows "+fmt(r.b)+".",point:"Now lay down what you mean."};
    case "noneShown":return {main:"You laid out "+fmt(r.a)+".",point:"Now type what the phone shows."};
    case "same":return {main:"The phone shows "+fmt(r.b)+". You laid out "+fmt(r.a)+".",point:"They are the same."};
    case "more":return {main:both,point:"That is "+(W[r.zeros]||r.zeros)+(r.zeros===1?" zero":" zeros")+" too many.",sub:times(r.zeros).replace(/^./,function(x){return x.toUpperCase()})+" times what you mean: "+fmt(r.diff)+c+" more."};
    case "less":return {main:both,point:"That is "+(W[r.zeros]||r.zeros)+(r.zeros===1?" zero":" zeros")+" short.",sub:"You mean "+times(r.zeros)+" times as much: "+fmt(-r.diff)+c+" is missing."};
    case "swap":return {main:both,point:"Two digits changed places.",sub:"You mean "+r.x+", the phone has "+r.y+": "+by(r,c)+"."};
    case "digit":return {main:both,point:"One digit is different.",sub:"You mean "+r.x+", the phone has "+r.y+": "+by(r,c)+"."};
    case "extra":return {main:both,point:"There is one digit too many: "+r.y+".",sub:by(r,c).replace(/^./,function(x){return x.toUpperCase()})+"."};
    case "missing":return {main:both,point:"One digit is missing: "+r.x+".",sub:by(r,c).replace(/^./,function(x){return x.toUpperCase()})+"."};
    default:return {main:both,point:"They are not the same.",sub:by(r,c).replace(/^./,function(x){return x.toUpperCase()})+"."};
  }
}
function by(r,c){return fmt(Math.abs(r.diff))+c+(r.diff>0?" more than you mean":" less than you mean")}
function pieces(m){var o=[];if(m.notes)o.push(fmt(m.notes)+(m.notes===1?" note":" notes"));if(m.coins)o.push(fmt(m.coins)+(m.coins===1?" coin":" coins"));return o.join(" and ")||"nothing"}
function inWords(m){return m.pieces.map(function(p){return fmt(p.n)+" x "+fmt(p.v)}).join(", ")}
g.CORE={CUR:CUR,MAX:MAX,fmt:fmt,all:all,isNote:isNote,make:make,total:total,group:group,bundles:bundles,read:read,compare:compare,say:say,pieces:pieces,inWords:inWords,
  sample:{cur:"RWF",laid:[5000,5000,5000,2000,500],phone:"Pay 175,000 RWF to Sample Shop? Enter your PIN."}};
if(typeof module!=="undefined")module.exports=g.CORE;
})(typeof window!=="undefined"?window:globalThis);
