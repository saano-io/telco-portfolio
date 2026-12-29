/* Did Someone Bet on My Phone? All the reading and arithmetic. No page code here. */
(function(g){
"use strict";
var DAY=864e5, MIN=6e4;
function clean(s){ return String(s==null?"":s).replace(/[\u200e\u200f\u202a-\u202f\u00a0]/g," ").replace(/\s+/g," ").trim(); }
function num(s){ var n=parseFloat(String(s).replace(/,/g,"")); return isFinite(n)?n:0; }
function wall(y,m,d,h,i,s){ return Date.UTC(y,m-1,d,h||0,i||0,s||0); }          /* clock time in Rwanda, kept as if it were UTC */
function fromPhone(ms){ return ms?+ms+2*36e5:null; }                             /* a backup stores the instant; Rwanda is UTC+2 all year */

/* ---------- names that belong to betting. A name on this list says nothing against the company. */
var BRANDS=/\b(?:bet ?pawa|chop ?life(?: gaming)?|forte ?bet|bet ?way|elephant ?bet|premier ?bet|editec|winner(?:\.| )?(?:rw|rwanda)\b|fidotech|gorilla ?games?|cheza (?:rwanda )?games?|forzza|baron sports?(?: gaming)?|lucky ?bet|rwanda ?bet|1x ?bet|bet ?winner|mel ?bet|22 ?bet|pari ?pesa|sport ?pesa|mozzart|sample ?bet)\b/i;
var WORDS=/\b(?:bets?|betting|sportsbook|bookmakers?|casinos?|gambling|aviator|akadege|urusimbi|sports? gaming|gaming (?:ltd|limited|co|company|rwanda))\b/i;
var LOTTO=/\b(?:lott(?:o|ery)|tombola|inte ?go!?|moja rwanda)(?:\b|(?=\s|$))/i;
function betKind(name,extra){
  var n=clean(name); if(!n) return "";
  if(extra&&extra[n.toUpperCase()]) return "added";
  if(BRANDS.test(n)||WORDS.test(n)) return "bet";
  if(LOTTO.test(n)) return "lottery";
  return "";
}

/* ---------- one message */
var A="(?:RWF|FRW)?\\s*([\\d][\\d,]*(?:\\.\\d+)?)\\s*(?:RWF|FRW)?";
var R={
  recv:new RegExp("received "+A+" from (.+?)(?= ?\\((?:\\*|\\d|X)| on your | at \\d{4}-| 2507\\S* in | in (?:MTN|Airtel)|\\. ?(?:Your|New)|$)","i"),
  dep:new RegExp("deposit of "+A+" has been added","i"),
  adj:new RegExp("and "+A+" has been added to your","i"),
  refund:new RegExp("^(?:.*?Y'?ello,? ?)?(.+?) has successfully refunded "+A,"i"),
  rev:new RegExp("transaction to (.+?)(?: \\([^)]*\\))? with "+A+" has been reversed","i"),
  wd:new RegExp("via agent: ?(.+?)(?: -)? ?\\([^)]*\\),? withdrawn "+A,"i"),
  sentA:new RegExp(A+" transferred to (.+?) ?\\([^)]*\\)","i"),
  sentB:new RegExp("have transferred "+A+" to (.+?) ?\\([^)]*\\)","i"),
  pull:new RegExp("transaction of "+A+" by (.+?) (?:on your|was |has )","i"),
  pay:new RegExp("payment of "+A+" to (.+?) (?:with token|and ET Id|has been|was completed|successful)","i"),
  airPay:new RegExp("Transaction of "+A+" to (.+?)(?: - \\d+)? (?:is |was )?successful","i"),
  airSent:new RegExp("sent to (.+?) (?:2507|07|\\+)\\S* in .*?(?:Amount|Amt) "+A,"i"),
  airBun:new RegExp("Purchase of (.+?) of "+A+" successful","i"),
  en:new RegExp("\\b(?:Payment|Transfer|Withdraw(?:al)?|Purchase|Cash ?out) of "+A+" to (.+?) (?:is|was|has been) successful","i"),
  rw:new RegExp("\\b(?:Kwishyura|Kohereza|Kubikuza|Kugura) "+A+" kuri (.+?) byagenze neza","i")
};
var BAL=/\bbal(?:ance)?\b\s*(?:is|was|ni)?\s*:?\s*(?:RWF|FRW)?\s*(\d[\d,]*(?:\.\d+)?)/i, BAL2=/\bbalance is(?:RWF|FRW)\s*(\d[\d,]*(?:\.\d+)?)/i, BAL3=/(?:asigaye|usigaranye)[^\d]{0,24}(\d[\d,]*(?:\.\d+)?)/i;
var FEE=/\b(?:fee|charges?|ikiguzi)\b\s*(?:was|paid|is)?\s*:?\s*(?:RWF|FRW)?\s*(\d[\d,]*(?:\.\d+)?)/i;
function when(b,ms){
  var m=b.match(/(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/);
  if(m) return {t:wall(+m[1],+m[2],+m[3],+m[4],+m[5],+m[6]||0),sec:!!m[6]};
  m=b.match(/\b[A-Z]{2}(\d{2})(\d{2})(\d{2})\.(\d{2})(\d{2})\./);                 /* Airtel ids carry the minute: MP261124.1612.A00001 */
  if(m&&+m[2]>0&&+m[2]<13&&+m[3]>0&&+m[3]<32&&+m[4]<24&&+m[5]<60) return {t:wall(2000+ +m[1],+m[2],+m[3],+m[4],+m[5]),sec:false};
  return ms?{t:fromPhone(ms),sec:true}:null;
}
function party(s){ return clean(s).replace(/^(?:Y'?ello,?\s*)/i,"").replace(/ with token.*$/i,"").replace(/ at (?:MTN|Airtel)$/i,"").replace(/\s*\(?\b(?:250)?0?7[\dX]{8}\b\)?/g,"").replace(/ -$/,"").replace(/\s+\d{3,7}$/,"").trim(); }
function parse(body,ms){
  var b=clean(body), m, r=null;
  if(b.length<12) return null;
  if(/one-?time password|verification code|\bOTP\b/i.test(b)) return {skip:"code"};
  if(/\bfailed\b|has failed|unsuccessful/i.test(b)) return {skip:"failed"};
  if(/Umaze kugura|MoMoAdvance|MoMo balance is|reversal has been initiated|has been repaid/i.test(b)) return {skip:"notice"};
  function T(dir,amt,who,kind){ return {dir:dir,amt:num(amt),who:party(who),kind:kind}; }
  if((m=b.match(R.rev))) r=T(1,m[2],m[1],"back");
  else if((m=b.match(R.refund))) r=T(1,m[2],m[1],"back");
  else if((m=b.match(R.dep))) r=T(1,m[1],"Cash or bank deposit","cash");
  else if((m=b.match(R.adj))) r=T(1,m[1],"Adjustment","back");
  else if((m=b.match(R.recv))) r=T(1,m[1],m[2],"in");
  else if((m=b.match(R.wd))) r=T(-1,m[2],m[1],"cash");
  else if((m=b.match(R.sentB))) r=T(-1,m[1],m[2],"person");
  else if((m=b.match(R.sentA))) r=T(-1,m[1],m[2],"person");
  else if((m=b.match(R.pull))) r=T(-1,m[1],m[2],"pull");
  else if((m=b.match(R.pay))) r=T(-1,m[1],m[2],"pay");
  else if((m=b.match(R.en))) r=T(-1,m[1],m[2],"pay");
  else if((m=b.match(R.airPay))) r=T(-1,m[1],m[2],"pay");
  else if((m=b.match(R.airSent))) r=T(-1,m[2],m[1],"person");
  else if((m=b.match(R.airBun))) r=T(-1,m[2],m[1],"pay");
  else if((m=b.match(R.rw))) r=T(-1,m[1],m[2],"pay");
  var bal=b.match(BAL2)||b.match(BAL)||b.match(BAL3), w=when(b,ms);
  if(!r||!r.amt){
    if(bal&&w&&/RWF|FRW/i.test(b)&&!/MoMo balance is/i.test(b)) return {unread:true,bal:num(bal[1]),t:w.t,sec:w.sec,prov:prov(b),text:b.slice(0,110)};
    return {skip:/RWF|FRW/i.test(b)?"unread":"other",text:b.slice(0,110)};
  }
  if(!w) return {skip:"nodate",text:b.slice(0,110)};
  m=b.match(FEE); r.fee=m?num(m[1]):0; r.feeSaid=!!m; if(r.dir>0) r.fee=0;
  r.bal=bal?num(bal[1]):null; r.t=w.t; r.sec=w.sec; r.prov=prov(b);
  m=b.match(/(?:TxId:? ?|TransactionId:? ?|Financial Transaction Id: ?|\bFT Id: ?)(\d{6,})/i)||b.match(/\b([A-Z]{2}\d{6}\.\d{4}\.[A-Z0-9]+)/);
  r.id=m?m[1]:null;
  return r;
}
function prov(b){ return /\b[A-Z]{2}\d{6}\.\d{4}\./.test(b)||/\b(?:TXN ID|TID)\b/i.test(b)?"Airtel Money":"MoMo"; }

/* ---------- many messages pasted together */
var START=/(?=\*\d{3}\*(?:S\*|R\*|TxId|TXN|TID|Txn)|\*\d{3}\* ?(?:TXN|TID)|(?:^|[\s.*#])(?:TxId: ?\d|TransactionId: ?\d)|(?:^|\n)\s*You have (?:received|transferred) \S|(?:^|\n)\s*You [^\n]{0,80}?via agent|(?:^|\n)\s*(?:An adjustment has|Transaction failed|(?:Kwishyura|Kohereza|Kubikuza|Kugura) (?:RWF|FRW)))/;
function split(text){
  var out=[], carry="", parts=String(text||"").replace(/\r\n?/g,"\n").replace(/([\d.#}])[ \t]+(?=You have (?:received|transferred) \S|You [^\n]{0,60}?(?:have )?via agent)/g,"$1\n").split(START), i, s;
  for(i=0;i<parts.length;i++){
    s=clean(parts[i]); if(!s) continue;
    if(/^\*\d{3}\*(?:[SR]\*?)?$/i.test(s)||/^\*\d{3}\*\s?(?:TxId|TXN ID|TID|Txn ID)[^A-Za-z]*(?:[A-Z]{2}[\d.A-Z]+)?\)?\s*\*?[SR]?\*?$/i.test(s)||/^(?:TxId|TransactionId): ?\d+[\s.*]*[SR]?\*?$/i.test(s)){ carry+=s+" "; continue; }
    out.push({body:(carry+s).trim(),date:null}); carry="";
  }
  return out.filter(function(x){ return x.body.length>14; });
}
/* ---------- SMS Backup & Restore file */
function unxml(s){ return s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi,function(_,e){ var l=e.toLowerCase(),q={amp:"&",lt:"<",gt:">",quot:'"',apos:"'"}[l]; if(q) return q; try{ return String.fromCodePoint(l[1]==="x"?parseInt(l.slice(2),16):parseInt(l.slice(1),10)); }catch(x){ return " "; } }); }
function attr(tag,n){ var m=tag.match(new RegExp("\\s"+n+"=(?:\"([^\"]*)\"|'([^']*)')")); return m?unxml(m[1]!=null?m[1]:m[2]):""; }
function xmlReader(){
  var TAG=/<sms\b(?:\s+[\w:.-]+=(?:"[^"]*"|'[^']*'))*\s*\/?>/g, carry="", items=[], seen=0;
  return {push:function(text){ var s=carry+text,m,last=0; TAG.lastIndex=0;
      while((m=TAG.exec(s))){ seen++; items.push({from:attr(m[0],"address"),body:attr(m[0],"body"),date:+attr(m[0],"date")||null}); last=TAG.lastIndex; }
      var c=s.lastIndexOf("<sms"); carry=c>=last?s.slice(c):s.slice(Math.max(last,s.length-8)); if(carry.length>2e6) carry=""; },
    end:function(){ return {items:items,seen:seen}; }};
}
var WALLET=/m-?money|momo|mobile ?money|airtel ?money/i;
function isWallet(it){ return WALLET.test(it.from||"")||(/RWF|FRW/i.test(it.body)&&/TxId|TXN ID|\bTID\b|Transaction ?Id|mobile money|MOMO|FT Id/i.test(it.body)); }

/* ---------- the balance chain: each new balance must follow from the one before */
function step(prev,x){ return prev+(x.dir>0?x.amt:-x.amt-x.fee); }
function fits(prev,x){ return Math.abs(step(prev,x)-x.bal)<=1; }
function order(list){                                   /* same minute: take the order in which the balances agree */
  var out=[], i=0, j, last=null;
  while(i<list.length){
    j=i+1; while(j<list.length&&j-i<6&&list[j].t-list[i].t<MIN&&(list[j].t===list[i].t||!list[j].sec||!list[i].sec||list[j].t-list[i].t<=20000)) j++;
    var grp=list.slice(i,j);
    if(grp.length>1){
      var best=null,bn=1e9;
      (function go(done,rest,bal,bad){
        if(bad>=bn) return;
        if(!rest.length){ bn=bad; best=done; return; }
        for(var k=0;k<rest.length;k++){ var x=rest[k], b=(bal==null||x.bal==null||x.unread||fits(bal,x))?0:1; go(done.concat([x]),rest.slice(0,k).concat(rest.slice(k+1)),x.bal==null?bal:x.bal,bad+b); }
      })([],grp,last,0);
      grp=best;
    }
    grp.forEach(function(x){ out.push(x); if(x.bal!=null) last=x.bal; });
    i=j;
  }
  return out;
}
function chain(list){
  var holes=[], prev=null, broken=false, checked=0;
  list=order(list);
  list.forEach(function(x,i){
    x.i=i;
    if(x.bal==null){ if(!x.unread&&x.kind) broken=true; return; }             /* a payment without a balance: the next link can't be judged */
    if(x.unread){ prev=x; broken=false; return; }
    if(prev&&!broken){
      checked++;
      if(!fits(prev.bal,x)){
        var g=step(prev.bal,x)-x.bal, abs=Math.round(Math.abs(g)*100)/100;
        holes.push({type:g>0?"hole":"in",amt:abs,from:prev.t,to:x.t,at:i,prov:x.prov,b0:prev.bal,b1:x.bal,next:x,small:g>0&&!x.feeSaid&&x.kind==="person"&&abs<=1500});
      }
    }
    prev=x; broken=false;
  });
  return {list:list,holes:holes,checked:checked};
}

/* ---------- everything together */
function read(items,extra){
  var tx=[], n={given:items.length,read:0,dup:0,failed:0,unread:0,other:0,nodate:0,code:0,notice:0}, seen={}, ex=[], signs=[], promo=0;
  items.forEach(function(it){
    var bet=betKind(it.from||"",null)||(it.from&&!isWallet(it)?betKind(it.body,null):"");
    if(bet&&!isWallet(it)){
      if(/\b(?:code|otp|pin|password|verif\w*|kode)\b/i.test(it.body)&&/\b\d{4,8}\b/.test(it.body)) signs.push({t:fromPhone(it.date),from:clean(it.from)});
      else promo++;
      return;
    }
    if(it.from&&!isWallet(it)){ n.other++; return; }
    var r=parse(it.body,it.date); if(!r) { n.other++; return; }
    if(r.skip){ n[r.skip]++; if(r.skip==="unread"&&ex.length<3) ex.push(r.text); return; }
    var k=r.id?r.prov+r.id+(r.dir>0?"+":"-"):[r.prov,r.t,r.amt,r.bal,r.who].join("|");
    if(seen[k]&&seen[k].bal===r.bal){ n.dup++; return; } seen[k]=r;
    if(r.unread){ n.unread++; if(ex.length<3) ex.push(r.text); } else n.read++;
    tx.push(r);
  });
  tx.sort(function(a,b){ return a.t-b.t; });
  var by={}, holes=[], checked=0, lists=[];
  tx.forEach(function(x){ (by[x.prov]=by[x.prov]||[]).push(x); });
  Object.keys(by).forEach(function(p){ var c=chain(by[p]); holes=holes.concat(c.holes); checked+=c.checked; lists.push({prov:p,list:c.list}); });
  lists.sort(function(a,b){ return b.list.length-a.list.length; });
  var bets=[], wins=[], names={};
  tx.forEach(function(x){ if(x.unread) return; x.bet=betKind(x.who,extra);
    if(x.bet) (x.dir>0?wins:bets).push(x);
    else if(x.dir<0&&(x.kind==="pull"||x.kind==="pay")){ var q=x.who.toUpperCase(); if(/^(AIRTIME|MTN CASH POWER|DATA BUNDLE|BUNDLES?\b)/.test(q)) return; var o=names[q]=names[q]||{who:x.who,n:0,sum:0,pull:false}; o.n++; o.sum+=x.amt; if(x.kind==="pull") o.pull=true; } });
  return {tx:tx,lists:lists,holes:holes.sort(function(a,b){return a.from-b.from;}),checked:checked,bets:bets,wins:wins,signs:signs,promo:promo,n:n,examples:ex,
    payees:Object.keys(names).map(function(k){return names[k];}).sort(function(a,b){ return (b.pull-a.pull)||b.n-a.n; })};
}
function sum(a){ return a.reduce(function(s,x){ return s+x.amt; },0); }
/* one question per day and kind, so that three payments in a row are asked about once */
function questions(D){
  var q=[], m={};
  D.bets.forEach(function(x){ var d=Math.floor(x.t/DAY), k=d+x.who; if(!m[k]){ m[k]={type:"bet",who:x.who,kind:x.bet,t:x.t,end:x.t,n:0,amt:0,items:[]}; q.push(m[k]); } var o=m[k]; o.n++; o.amt+=x.amt; o.end=x.t; o.items.push(x); });
  D.holes.forEach(function(h){ if(h.type==="hole"&&!h.small) q.push({type:"hole",t:h.from,end:h.to,n:1,amt:h.amt,items:[h]}); });
  q.sort(function(a,b){ return a.t-b.t; }); q.forEach(function(o,i){ o.id=i; });
  return q;
}
function run(bets){ var best=null,i,j; for(i=0;i<bets.length;i++){ for(j=i;j+1<bets.length&&bets[j+1].t-bets[j].t<=30*MIN;j++); if(j>i&&(!best||j-i+1>best.n)) best={n:j-i+1,min:Math.round((bets[j].t-bets[i].t)/MIN),t:bets[i].t,amt:sum(bets.slice(i,j+1))}; i=Math.max(i,j); } return best; }
function hours(bets){ var h=[],i,k,best=null; for(i=0;i<24;i++) h.push(0); bets.forEach(function(x){ h[Math.floor(x.t%DAY/36e5)]++; });
  for(i=0;i<24;i++){ k=h[i]+h[(i+1)%24]+h[(i+2)%24]; if(!best||k>best.n) best={from:i,to:(i+3)%24,n:k}; }
  best.of=bets.length; best.clear=bets.length>=3&&best.n/bets.length>=.6; best.h=h; return best; }
/* answers: {questionId:"me"|"not"|"unk"} */
function result(D,ans){
  ans=ans||{}; var q=questions(D), keep=q.filter(function(o){ return ans[o.id]!=="me"; }), b=[], h=[];
  keep.forEach(function(o){ if(o.type==="bet") b=b.concat(o.items); else h=h.concat(o.items); });
  b.sort(function(a,c){return a.t-c.t;});
  return {q:q,open:keep,left:q.filter(function(o){return !ans[o.id];}).length,bets:b,holes:h,betSum:sum(b),holeSum:sum(h),total:sum(b)+sum(h),wins:D.wins,winSum:sum(D.wins),run:run(b),hours:hours(b),
    verdict:!D.n.read?"empty":b.length&&h.length?"both":b.length?"bet":h.length?"hole":"none"};
}
/* two messages read by eye: balance in the first; amount, direction, fee and balance in the second */
function byHand(b0,dir,amt,fee,b1){ if([b0,amt,b1].some(function(v){return !(v>=0);} )) return null; var g=b0+(dir>0?amt:-amt-(fee||0))-b1; return {gap:Math.round(g*100)/100,should:b0+(dir>0?amt:-amt-(fee||0))}; }

/* ---------- sample: invented people, shops and betting name, written the way 2026 MoMo messages are */
function sample(){
  var L=[], bal=41200, id=41000000100;
  function dt(m,d,h,i,s){ function p(n){return (n<10?"0":"")+n;} return "2026-"+p(m)+"-"+p(d)+" "+p(h)+":"+p(i)+":"+p(s==null?(h*7+i*3)%60:s); }
  function put(s){ L.push(s); id+=37; }
  function recv(a,who,w){ bal+=a; put("You have received "+a+" RWF from "+who+" (*********114) at "+w+". Balance:"+bal+" RWF. FT Id: "+id); }
  function send(a,f,who,w){ bal-=a+f; put("*165*S*"+a+" RWF transferred to "+who+" (250780000122) at "+w+" .Fee: "+f+" RWF.Balance: "+bal+" RWF.*EN#"); }
  function pay(a,who,c,w){ bal-=a; put("TxId: "+id+". Your payment of "+a.toLocaleString("en-US")+" RWF to "+who+" "+c+" has been completed at "+w+". Your new balance: "+bal.toLocaleString("en-US")+" RWF. Fee was 0 RWF."); }
  function util(a,who,w){ bal-=a; put("*162*TxId:"+id+"*S*Your payment of "+a+" RWF to "+who+" with token  was completed at "+w+". Fee 0 RWF. Balance: "+bal+" RWF . *EN#"); }
  function pull(a,who,w){ bal-=a; put("*164*S*Y'ello, A transaction of "+a+" RWF by "+who+" was completed at "+w+". Balance:"+bal+" RWF. Fee 0 RWF. FT Id: "+id+".*EN#"); }
  var B="SAMPLE BET LTD";
  pay(2400,"KIOSK UMUCYO",80114,dt(11,23,7,41)); util(500,"Airtime",dt(11,23,12,8));
  pay(1800,"KIOSK UMUCYO",80114,dt(11,24,7,38)); pull(500,B,dt(11,24,16,12)); send(5000,100,"ALINE SAMPLE",dt(11,24,20,15));
  pull(1000,B,dt(11,25,16,31)); util(3000,"MTN Cash Power",dt(11,25,19,3));
  pay(1500,"BOUTIQUE INEZA",80231,dt(11,26,8,2)); pull(1000,B,dt(11,26,17,2)); pull(1000,B,dt(11,26,17,11)); pull(2000,B,dt(11,26,17,19)); recv(3000,B,dt(11,26,17,40));
  recv(60000,"ERIC SAMPLE",dt(11,27,9,30)); pay(6200,"ISOKO MARKET",80377,dt(11,27,18,25));
  pay(2100,"KIOSK UMUCYO",80114,dt(11,28,14,5)); bal-=3000; send(4000,100,"ALINE SAMPLE",dt(11,28,19,30));
  util(500,"Airtime",dt(11,29,10,12)); pay(3500,"BOUTIQUE INEZA",80231,dt(11,29,15,44));
  pay(1700,"KIOSK UMUCYO",80114,dt(11,30,7,35)); pull(1000,B,dt(11,30,16,24));
  pay(2600,"PHARMACY SAMPLE",80418,dt(12,1,16,2)); bal-=5000; util(1000,"Data Bundle MTN",dt(12,1,18,41));
  pay(1900,"KIOSK UMUCYO",80114,dt(12,2,7,40)); pull(1500,B,dt(12,2,18,5)); send(8000,100,"MAMA SAMPLE",dt(12,3,12,20));
  pay(4300,"ISOKO MARKET",80377,dt(12,4,18,10)); pull(2000,B,dt(12,4,20,46)); util(3000,"MTN Cash Power",dt(12,5,9,14)); pay(2200,"BOUTIQUE INEZA",80231,dt(12,6,11,5));
  return L.join("\n");
}
g.CORE={clean:clean,num:num,wall:wall,betKind:betKind,parse:parse,split:split,xmlReader:xmlReader,isWallet:isWallet,chain:chain,read:read,questions:questions,result:result,run:run,hours:hours,byHand:byHand,sample:sample,DAY:DAY};
if(typeof module!=="undefined") module.exports=g.CORE;
})(typeof window!=="undefined"?window:globalThis);
