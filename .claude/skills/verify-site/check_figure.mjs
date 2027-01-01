// Changes the figure under the answer on tool pages, as a visitor would: the answer must move, say it uses the visitor's figure,
// offer what to do next, and come back when the first figure is put back.
//   NODE_PATH=FOLDER/node_modules node check_figure.mjs SITE [tool ...]     all pages with a figure when no tool is named; split them over four runs
import fs from "node:fs"; import {createRequire} from "node:module"; import {join} from "node:path";
const {JSDOM,VirtualConsole}=createRequire(import.meta.url)("jsdom");
process.on("uncaughtException",()=>{});process.on("unhandledRejection",()=>{});
const S=join(process.argv[2],"tools")+"/"; let bad=0;
const list=process.argv.length>3?process.argv.slice(3):fs.readdirSync(S).filter(k=>fs.existsSync(S+k+"/index.html")&&fs.readFileSync(S+k+"/index.html","utf8").includes('id="tryit"'));
async function open(slug){ const html=fs.readFileSync(S+slug+"/index.html","utf8"); const errs=[]; const vc=new VirtualConsole(); vc.on("jsdomError",e=>{if(!/Not implemented|navigation/.test(e.message))errs.push(e.message.slice(0,200))});
 const d=new JSDOM(html,{runScripts:"dangerously",pretendToBeVisual:true,url:"https://saano-io.pages.dev/tools/"+slug+"/",virtualConsole:vc,beforeParse(w){w.matchMedia=()=>({matches:false,addEventListener(){},addListener(){}});w.scrollTo=()=>{};w.Element.prototype.scrollIntoView=()=>{};w.IntersectionObserver=class{observe(){}disconnect(){}unobserve(){}};w.HTMLCanvasElement.prototype.getContext=()=>null;w.fetch=async()=>{throw new Error("no net")};w.Worker=undefined;Object.defineProperty(w,"crypto",{value:globalThis.crypto,configurable:true});w.navigator.sendBeacon=()=>true;w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder}});
 await new Promise(r=>setTimeout(r,300)); return {w:d.window,errs}; }
const ans=w=>{const p=w.document.querySelector("#lead .verdict p:not(.vh), .verdict p:not(.vh)");return p?p.textContent.replace(/\s+/g," ").trim():"(none)"};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function until(f,ms){const t=Date.now();while(Date.now()-t<ms){if(f())return true;await wait(60)}return false}
for(const k of list){ try{
 const {w,errs}=await open(k),D=w.document,tr=D.getElementById("tryit"); if(!await until(()=>D.body.dataset.run==="sample"||ans(w)!=="(none)",9000)){bad++;console.log("BAD",k,"no sample");continue}
 await until(()=>D.body.dataset.run==="sample"&&!D.body.classList.contains("busy"),9000);
 if(!tr){console.log("-",k,"no box");w.close();continue} if(tr.hidden){bad++;console.log("BAD",k,"box hidden: the cell named in data-at is not in the sample");continue}
 const a=ans(w),box=tr.querySelector("input,select"),v0=box.value; let steps=0; D.addEventListener("saano-step",e=>{if(e.detail==="own-figure")steps++});
 const go=async act=>{const n=steps;act();await until(()=>steps>n,1300);await until(()=>!D.body.classList.contains("busy"),9000);await wait(90)};
 const res=[]; const bt=tr.querySelectorAll("button");
 if(bt.length){for(const b of [bt[1],bt[1],bt[0],bt[0],bt[0],bt[0]]){await go(()=>b.click());res.push([box.value,ans(w)])}}
 else if(box.tagName==="SELECT"){for(const o of [...box.options].map(o=>o.value)){if(o===v0)continue;await go(()=>{box.value=o;box.dispatchEvent(new w.Event("change",{bubbles:true}))});res.push([o,ans(w)])}}
 else {for(const t of ["Roaming, \"test\" one","How do I see paging success?"]){await go(()=>{box.value=t;box.dispatchEvent(new w.Event("change",{bubbles:true}))});res.push([t,ans(w)])}}
 const mv=res.filter(r=>r[1]!==a); const head=(D.querySelector("#lead .vh")||{}).textContent, nx=D.querySelectorAll("#nxt"); const nt=nx.length?nx[0].textContent:"";
 await go(()=>{box.value=v0;box.dispatchEvent(new w.Event("change",{bubbles:true}))}); const back=v0===""||ans(w)===a;
 const e=errs.filter(x=>!/setTransform/.test(x)); const ok=mv.length&&/worked out with your figure/.test(head)&&nx.length===1&&/Close to this one/.test(nt)&&/Keep this/.test(nt)&&/LinkedIn/.test(nt)&&back&&!e.length&&tr.querySelector("small").textContent.startsWith("The ");
 if(!ok)bad++;console.log(ok?"ok":"BAD",k,`moves ${mv.length}/${res.length}`,ok?"":JSON.stringify({head,n:nx.length,back,e,nt,steps}),"|",res.map(r=>r[0].slice(0,18)+(r[1]===a?" =":" *")).join(", "),"|",mv[0]?(()=>{let i=0;while(mv[0][1][i]===a[i])i++;return mv[0][1].slice(Math.max(0,i-30),i+50)})():""); w.close();
 }catch(x){bad++;console.log("BAD",k,x.message.slice(0,200))} }
console.log(`RESULT: ${bad?"FAILED":"PASSED"} (${list.length} pages, ${bad} wrong)`);process.exit(bad?1:0);
