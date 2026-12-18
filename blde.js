/* ══════════════════════════════════════════════════════════════════════════
   BAINT LEARNING DISCOVERY ENGINE (BLDE)  -  blde.js
   Loads AFTER engine.js. Wraps BAINT_ENGINE.answer; maths, greetings and exact lessons pass straight through.
   1 Local lesson search first (existing engine)      2 Concept recognition (subject, topic, concept)
   3 Discovery in OPEN resources (Wikipedia/Wikibooks API - no key, no cost, CORS-enabled)
   4 Honest status when offline / slow / nothing found  5 IndexedDB: query cache + review queue
   Nothing discovered is added to the permanent library without approval (see review.html).
   ══════════════════════════════════════════════════════════════════════════ */
(function(){
"use strict";
const DAY=864e5, TIMEOUT=6500, DB_NAME="baint_blde";

/* ---------- storage (IndexedDB, with in-memory fallback so nothing ever crashes) ---------- */
const mem={discoveries:new Map(),qcache:new Map(),pack:new Map()};
let dbp=null;
function db(){
  if(dbp)return dbp;
  dbp=new Promise((res,rej)=>{
    if(typeof indexedDB==="undefined"||!indexedDB)return rej(new Error("no-idb"));
    const r=indexedDB.open(DB_NAME,2);
    r.onupgradeneeded=()=>{const d=r.result;[["discoveries","id"],["qcache","key"],["pack","id"]].forEach(([n,k])=>{if(!d.objectStoreNames.contains(n))d.createObjectStore(n,{keyPath:k})})};
    r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);
  });
  return dbp;
}
function run(store,mode,fn){
  return db().then(d=>new Promise((res,rej)=>{
    const t=d.transaction(store,mode),s=t.objectStore(store),req=fn(s);
    t.oncomplete=()=>res(req&&"result" in req?req.result:undefined);t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error);
  }));
}
const keyOf=s=>s==="qcache"?"key":"id";
const put=(s,o)=>run(s,"readwrite",x=>x.put(o)).catch(()=>{mem[s].set(o[keyOf(s)],o)});
const get=(s,k)=>run(s,"readonly",x=>x.get(k)).catch(()=>mem[s].get(k));
const all=s=>run(s,"readonly",x=>x.getAll()).catch(()=>[...mem[s].values()]);
const del=(s,k)=>run(s,"readwrite",x=>x.delete(k)).catch(()=>{mem[s].delete(k)});

/* ---------- text helpers ---------- */
const norm=v=>String(v||"").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[’‘]/g,"'").replace(/[^a-z0-9 ]/g," ").replace(/\s+/g," ").trim();
const stem=w=>w.replace(/ies$/,"y").replace(/(es|s)$/,"");
const STOP=new Set("the and for with what how why does did you can please tell about explain give show this that are was were from into have has its their them they than then when which who whom also much many some any more most very just like between relationship relation connection link related effect effects affect affects role importance work works working happen happens meaning mean define definition describe describe state outline example examples step steps simple simply easy detail detailed advantages advantage disadvantages disadvantage uses used student students class grade school exam question answer notes topic lesson short long brief understand learn teach help need want know thing things way make makes made does using use between different difference compare comparison versus".split(" "));
const toks=s=>norm(s).split(" ").filter(w=>w.length>2).map(stem);
const content=q=>{const seen=new Set(),out=[];for(const w of norm(q).split(" ")){if(w.length<4)continue;const s=stem(w);if(STOP.has(w)||STOP.has(s)||seen.has(s))continue;seen.add(s);out.push({w,s})}return out};
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
const sentences=t=>String(t||"").replace(/\s+/g," ").split(/(?<=[.!?])\s+(?=[A-Z0-9])/).map(s=>s.trim()).filter(s=>s.length>3);
const NAMES={math:"Mathematics",english:"English",biology:"Biology",chemistry:"Chemistry",history:"History",computer:"Computer Science",biochemistry:"Biochemistry",histology:"Histology",enzymology:"Advanced Enzymology",purine_pyrimidine:"Purine & Pyrimidine Biosynthesis",cholesterol:"Cholesterol Biosynthesis",engineering:"Engineering",aerospace:"Aerospace Engineering",physics:"Physics",economics:"Economics",geography:"Geography",government:"Government"};
const SEEDS={math:"equation algebra geometry trigonometry calculus derivative integral matrix vector probability statistics fraction percentage logarithm sine cosine triangle polynomial function graph",
english:"grammar noun verb adjective adverb tense sentence paragraph essay comprehension vocabulary synonym antonym metaphor simile poem novel character theme plot",
biology:"cell organism photosynthesis respiration genetics dna evolution ecosystem habitat reproduction nervous digestion circulation plant animal bacteria virus vaccine immune",
chemistry:"atom molecule element compound reaction acid base salt bond ionic covalent periodic mole oxidation reduction organic solution",
history:"war revolution empire colonial independence treaty ancient medieval dynasty civilization king battle century",
computer:"algorithm programming code variable loop function database network internet software hardware binary python javascript",
biochemistry:"protein enzyme amino carbohydrate lipid metabolism glycolysis atp vitamin membrane glucose",
histology:"tissue epithelium connective muscle stain microscope slide section",
enzymology:"enzyme substrate kinetics inhibitor michaelis menten catalysis cofactor active site",
purine_pyrimidine:"purine pyrimidine nucleotide adenine guanine cytosine thymine uracil nucleic",
cholesterol:"cholesterol lipoprotein ldl hdl statin steroid bile",
engineering:"design stress strain load beam circuit mechanical electrical civil tolerance material",
aerospace:"aircraft aeroplane airplane spacecraft rocket satellite orbit aerodynamics lift drag thrust fuselage wing propulsion jet flight altitude atmosphere mach avionics",
physics:"force motion velocity acceleration energy momentum gravity wave light electricity magnetism pressure quantum",
economics:"demand supply price market inflation gdp trade scarcity monopoly budget tax",
geography:"climate weather map continent river mountain population erosion latitude plate volcano earthquake",
government:"democracy constitution parliament election law rights citizen legislature judiciary"};

/* ---------- 2. intelligent recognition: subject, topic, concept ---------- */
let IX=null;
function lessons(){return (typeof EDU_LESSONS!=="undefined"&&Array.isArray(EDU_LESSONS))?EDU_LESSONS:[]}
function index(){
  if(IX&&IX.n===lessons().length)return IX;
  const docs=lessons().map(l=>({l,title:new Set(toks([l.title].concat(l.aliases||[]).join(" "))),
    body:new Set(toks([l.meaning,l.think,(l.steps||[]).join(" "),l.example,l.uses,l.summary,(l.adv||[]).join(" "),(l.dis||[]).join(" ")].join(" ")))}));
  const df={};docs.forEach(d=>new Set([...d.title,...d.body]).forEach(t=>df[t]=(df[t]||0)+1));
  const N=docs.length||1, idf=t=>Math.log(1+N/(df[t]||.5));
  const seeds={};for(const k in SEEDS)seeds[k]=new Set(toks(SEEDS[k]));
  IX={n:lessons().length,docs,idf,seeds};return IX;
}
const dscore=(d,qs,ix)=>qs.reduce((a,t)=>a+ix.idf(t)*(d.title.has(t)?3:d.body.has(t)?1:0),0);
function recognize(q,current){
  const ix=index(), cw=content(q), qs=cw.map(x=>x.s);
  const per={};let top=null;
  for(const d of ix.docs){
    const s=dscore(d,qs,ix); if(!s)continue;
    (per[d.l.subject]=per[d.l.subject]||[]).push(s);
    if(!top||s>top.s)top={d,s};
  }
  const sc={};
  for(const k in ix.seeds)sc[k]=qs.filter(t=>ix.seeds[k].has(t)).length*3;
  for(const k in per){const a=per[k].sort((x,y)=>y-x);sc[k]=(sc[k]||0)+a[0]+(a[1]||0)*.5}
  const ranked=Object.entries(sc).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]);
  const subject=ranked.length?ranked[0][0]:current||null;
  const conf=ranked.length?ranked[0][1]/(ranked[0][1]+(ranked[1]?ranked[1][1]:0)+1):0;
  const topic=top&&top.s>=6?top.d.l:null;
  const tt=topic?index().docs.find(d=>d.l===topic).title:new Set();
  const concept=cw.filter(x=>!tt.has(x.s)).map(x=>x.w);
  return {subject,conf,topic,topicScore:top?top.s:0,concept,words:cw.map(x=>x.w)};
}
const recogLine=r=>{
  const bits=[r.subject&&NAMES[r.subject],r.topic&&r.topic.title,r.concept.length&&(r.topic?r.concept.slice(0,2).join(" and "):r.concept.slice(0,3).join(" "))].filter(Boolean);
  return bits.length>1?"I recognised this as "+bits.join(" › ")+".":"";
};

/* ---------- 3. discovery in open educational resources ---------- */
const SOURCES=[{id:"Wikipedia",host:"en.wikipedia.org"},{id:"Wikibooks",host:"en.wikibooks.org"}];
async function fetchJSON(url,ms){
  const ctl=typeof AbortController!=="undefined"?new AbortController():null, timer=setTimeout(()=>ctl&&ctl.abort(),ms);
  try{const r=await fetch(url,{signal:ctl&&ctl.signal});if(!r.ok)throw new Error("http "+r.status);return await r.json()}
  finally{clearTimeout(timer)}
}
function wikiUrl(host,query){
  return "https://"+host+"/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=0&gsrlimit=4&gsrsearch="+encodeURIComponent(query)+
    "&prop=extracts%7Cinfo&exintro=1&explaintext=1&exlimit=4&exsentences=6&inprop=url";
}
async function searchSource(src,query){
  const j=await fetchJSON(wikiUrl(src.host,query),TIMEOUT), pages=j&&j.query&&j.query.pages?Object.values(j.query.pages):[];
  return pages.filter(p=>p.extract&&p.extract.length>60&&!/may refer to|disambiguation/i.test(p.extract.slice(0,300)))
    .map(p=>({title:p.title,explanation:p.extract.trim(),source:src.id,url:p.fullurl||("https://"+src.host+"/wiki/"+encodeURIComponent(p.title.replace(/ /g,"_"))),
      license:"CC BY-SA 4.0",index:p.index||9}));
}
function relevance(item,words){
  const bag=new Set(toks(item.title+" "+item.explanation)), tt=new Set(toks(item.title));
  const ws=words.map(stem); if(!ws.length)return 0;
  const hit=ws.filter(w=>bag.has(w)).length/ws.length, th=ws.filter(w=>tt.has(w)).length/ws.length;
  return hit*0.7+th*0.3-(item.index-1)*0.02;
}
const keyFor=words=>words.map(stem).sort().join("+");
async function discover(q,rec,force){
  const words=rec.words.length?rec.words:content(q).map(x=>x.w);
  if(!words.length)return {status:"none",items:[]};
  const key=keyFor(words), cached=await get("qcache",key);
  const online=force||typeof navigator==="undefined"||navigator.onLine!==false;
  if(!online)return cached?{status:"cache",items:cached.items,date:cached.date}:{status:"offline",items:[]};
  if(cached&&Date.now()-cached.date<7*DAY)return {status:"cache",items:cached.items,date:cached.date,fresh:true};
  const query=words.slice(0,6).join(" ")+(rec.topic&&!words.some(w=>stem(w)===stem(norm(rec.topic.title)))?" "+rec.topic.title:"");
  const res=await Promise.allSettled(SOURCES.map(s=>searchSource(s,query)));
  const ok=res.filter(r=>r.status==="fulfilled");
  if(!ok.length){
    const slow=res.some(r=>r.reason&&(r.reason.name==="AbortError"||/abort|timeout/i.test(String(r.reason))));
    return cached?{status:"cache",items:cached.items,date:cached.date}:{status:slow?"slow":"failed",items:[]};
  }
  const items=[].concat(...ok.map(r=>r.value)).map(i=>({...i,rel:relevance(i,words)})).filter(i=>i.rel>=0.4).sort((a,b)=>b.rel-a.rel).slice(0,3);
  if(!items.length)return {status:"none",items:[]};
  await put("qcache",{key,query:q,items,date:Date.now()});
  for(const i of items){
    const id=norm(i.source+" "+i.title).replace(/ /g,"-"), old=await get("discoveries",id);
    if(!old)await put("discoveries",{id,subject:rec.subject||"",topic:rec.topic?rec.topic.title:i.title,title:i.title,explanation:i.explanation,source:i.source,url:i.url,license:i.license,date:Date.now(),query:q,status:"pending"});
  }
  return {status:"ok",items};
}
async function approvedMatch(words){
  const ws=words.map(stem); if(ws.length<1)return null;
  const rows=(await all("discoveries")).filter(r=>r.status==="approved");
  let best=null;
  for(const r of rows){const bag=new Set(toks(r.title+" "+r.topic+" "+r.explanation));
    const cov=ws.filter(w=>bag.has(w)).length/ws.length;if(cov>=0.6&&(!best||cov>best.cov))best={r,cov}}
  return best&&best.r;
}


/* ---------- 3b. diagnostic: shows exactly why web search works or fails on THIS phone ---------- */
async function diagnose(){
  const nav=typeof navigator!=="undefined"?navigator:{};
  const env={online:nav.onLine,sw:!!(nav.serviceWorker&&nav.serviceWorker.controller),idb:typeof indexedDB!=="undefined",page:(typeof location!=="undefined"?location.protocol+"//"+location.hostname:"")};
  const tests=[["Wikipedia","en.wikipedia.org","black hole"],["Wikibooks","en.wikibooks.org","algebra"]],out=[];
  for(const [name,host,q] of tests){
    const t0=Date.now();
    try{const j=await fetchJSON(wikiUrl(host,q),8000);out.push({name,ok:true,ms:Date.now()-t0,results:j&&j.query&&j.query.pages?Object.keys(j.query.pages).length:0})}
    catch(e){out.push({name,ok:false,ms:Date.now()-t0,error:(e&&e.name||"Error")+": "+(e&&e.message||"")})}
  }
  return {env,out};
}
function diagnoseReply(d){
  const bad=d.out.filter(x=>!x.ok), ok=d.out.filter(x=>x.ok&&x.results>0);
  let verdict,fix=[];
  if(!bad.length&&ok.length>=1){verdict="Web search WORKS on this phone. If you do not see Wikipedia results in the chat, it is because a BAINT lesson matched the question first. The web is searched only when no lesson covers the question, or the lesson does not cover the part you asked about.";}
  else if(bad.length===d.out.length){
    const m=bad.map(x=>x.error).join(" ");
    if(/Abort/i.test(m)){verdict="The connection is too slow: the request timed out.";fix=["Try again on a stronger connection or Wi-Fi."]}
    else if(/Failed to fetch|NetworkError|Load failed|TypeError/i.test(m)){verdict="The request never reached Wikipedia. The browser blocked it or there is no working internet.";fix=["Check the phone really has internet: open wikipedia.org in another tab.","Turn off Data Saver / Lite mode, VPN, private DNS or an ad/tracker blocker, then try again.","If Wikipedia opens normally but this test still fails, send me the exact message shown below."]}
    else{verdict="Wikipedia answered with an error.";fix=["Wait a minute and retry (the service may be limiting requests)."]}
  }else if(!bad.length){verdict="The services answered but returned no results for the test words.";}
  else{verdict="Only some sources work: "+ok.map(x=>x.name).join(", ")+" works; "+bad.map(x=>x.name).join(", ")+" does not.";fix=["BAINT still uses the one that works."]}
  return {lead:"Web search test",text:verdict+"\n\nOnline flag: "+(d.env.online===undefined?"unknown":d.env.online?"online":"offline")+" · Service worker active: "+(d.env.sw?"yes":"no")+" · Storage: "+(d.env.idb?"IndexedDB":"limited")+" · Page: "+d.env.page,
    steps:d.out.map(x=>({text:x.name+": "+(x.ok?"reachable in "+x.ms+" ms, "+x.results+" result"+(x.results===1?"":"s"):"FAILED after "+x.ms+" ms ("+x.error+")")})).concat(fix.map(f=>({text:"Fix: "+f}))),
    hint:"Web search needs internet. To use Wikipedia WITHOUT internet, download an offline pack while online: say “download offline pack”.",suggestions:["Download offline pack","Offline pack status"]};
}

/* ---------- 3c. OFFLINE PACK: Wikipedia summaries saved on the device while online, searched later with no internet ---------- */
const PACKKEY="__pack_status";let packRun=null,packCache=null;
function titlesUrl(titles){return "https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&redirects=1&prop=extracts%7Cinfo&exintro=1&explaintext=1&exlimit=20&exsentences=6&inprop=url&titles="+encodeURIComponent(titles.join("|"))}
async function fetchTitles(titles){
  const j=await fetchJSON(titlesUrl(titles),TIMEOUT*1.5),pages=j&&j.query&&j.query.pages?Object.values(j.query.pages):[];
  return pages.filter(p=>!p.missing&&p.extract&&p.extract.length>60&&!/may refer to|disambiguation/i.test(p.extract.slice(0,300)))
    .map(p=>({title:p.title,explanation:p.extract.trim(),source:"Wikipedia",url:p.fullurl||("https://en.wikipedia.org/wiki/"+encodeURIComponent(p.title.replace(/ /g,"_"))),license:"CC BY-SA 4.0"}));
}
async function packRows(){if(packCache)return packCache;packCache=(await all("pack")).filter(r=>r.explanation);return packCache}
async function packStatus(){const st=await get("qcache",PACKKEY),rows=await packRows();return {st:st||null,count:rows.length,running:!!packRun}}
async function clearPack(){const rows=await all("pack");for(const r of rows)await del("pack",r.id);await del("qcache",PACKKEY);packCache=null;packRun=null}
function startPack(subject){
  if(packRun)return packRun.st;
  const T=(typeof window!=="undefined"&&window.BAINT_PACK_TITLES)||{},list=[];
  Object.keys(T).forEach(k=>{if(!subject||k===subject||(subject==="engineering"&&k==="aerospace")||(subject==="biology"&&k==="biochemistry"))T[k].split("|").forEach(t=>list.push({subject:k,title:t}))});
  lessons().filter(l=>!subject||l.subject===subject).forEach(l=>{const t=String(l.title).split(/[,:(]/)[0].replace(/\s+/g," ").trim();if(t&&t.split(" ").length<=4)list.push({subject:l.subject,title:t})});
  const seen=new Set(),items=list.filter(x=>{const k=norm(x.title);if(seen.has(k))return false;seen.add(k);return true});
  const st={key:PACKKEY,total:items.length,done:0,saved:0,netFails:0,running:true,started:Date.now(),updated:Date.now(),subject:subject||"all"};
  packRun={st,stop:false};
  (async()=>{
    await put("qcache",st);
    const have=new Set((await all("pack")).map(r=>r.id)),todo=items.filter(x=>!have.has("pk:"+norm(x.title).replace(/ /g,"-"))&&!have.has("miss:"+norm(x.title).replace(/ /g,"-")));
    st.done=items.length-todo.length;const batches=[];for(let i=0;i<todo.length;i+=20)batches.push(todo.slice(i,i+20));
    const work=async()=>{
      while(batches.length&&!packRun.stop){
        const b=batches.shift();
        try{
          const got=await fetchTitles(b.map(x=>x.title)),gotKeys=new Set();
          for(const g of got){const k=norm(g.title);gotKeys.add(k);const own=b.find(x=>norm(x.title)===k)||b[0];
            await put("pack",{id:"pk:"+k.replace(/ /g,"-"),subject:own.subject,title:g.title,explanation:g.explanation.slice(0,1500),source:g.source,url:g.url,license:g.license,date:Date.now()});st.saved++}
          for(const x of b){const k=norm(x.title);if(!gotKeys.has(k)&&!got.some(g=>norm(g.title)===k))await put("pack",{id:"miss:"+k.replace(/ /g,"-"),missing:true,date:Date.now()})}
          st.netFails=0;
        }catch(e){st.netFails++;batches.push(b)}
        st.done=Math.min(st.total,st.done+b.length);st.updated=Date.now();
        if(st.netFails>=4){packRun.stop=true;st.error="Network problem: stopped. Connect to the internet and run it again; it continues where it stopped."}
        await put("qcache",st);
      }
    };
    await Promise.all([work(),work()]);
    st.running=false;st.updated=Date.now();packCache=null;await put("qcache",st);packRun=null;
  })().catch(e=>{st.running=false;st.error=String(e&&e.message||e);packRun=null});
  return st;
}
async function packMatch(words,subject){
  const ws=words.map(stem);if(!ws.length)return [];
  const rows=await packRows(),out=[];
  for(const r of rows){const bag=new Set(toks(r.title+" "+r.explanation)),tt=new Set(toks(r.title));
    const cov=ws.filter(w=>bag.has(w)).length/ws.length,tc=ws.filter(w=>tt.has(w)).length/ws.length;
    if(cov>=0.6&&(tc>0||ws.length>=3))out.push({r,s:cov+tc*0.8+(subject&&r.subject===subject?0.1:0)})}
  return out.sort((a,b)=>b.s-a.s).slice(0,2).map(x=>x.r);
}
const SUBJ_ALIASES=[["math|maths|mathematics","math"],["english","english"],["biology","biology"],["chemistry","chemistry"],["history","history"],["computer|computer science","computer"],["biochemistry","biochemistry"],["engineering","engineering"],["aerospace","aerospace"],["physics","physics"],["economics","economics"],["geography","geography"],["government","government"]];
function packStatusReply(p){
  const st=p.st;
  if(!st&&!p.count)return {lead:"No offline pack yet",text:"You have not downloaded one. Connect to the internet and say “download offline pack” (or “download offline pack for physics”). BAINT saves Wikipedia summaries for hundreds of school topics on this phone, so it can search them later with no internet.",suggestions:["Download offline pack"]};
  const when=st?new Date(st.updated).toLocaleString():"";
  return {lead:"Offline pack status",text:(p.running||(st&&st.running)?"Downloading…":"Idle")+" · "+(st?st.done+" of "+st.total+" topics checked":"")+" · "+p.count+" article summaries saved"+(when?" · last update "+when:"")+(st&&st.error?"\n\n"+st.error:"")+(p.running?"\n\nKeep this page open until it finishes. Ask again to see progress.":""),
    hint:"Summaries come from Wikipedia (CC BY-SA). They are unverified and shorter than full articles.",suggestions:p.running?["Offline pack status"]:["Download offline pack","Clear offline pack"]};
}
function packReply(rows,rec){
  const r=rows[0],ss=sentences(r.explanation),rl=recogLine(rec);
  const o={lead:r.title+"  ·  from your offline pack",text:(rl?rl+"\n\n":"")+(ss[0]||r.explanation),steps:ss.slice(1,4).map(x=>({text:x})),
    hint:"Source: "+r.source+" – “"+r.title+"” ("+r.url.replace(/^https?:\/\//,"")+", "+r.license+"), saved on "+new Date(r.date).toLocaleDateString()+" for offline use. UNVERIFIED: not checked by BAINT, so confirm with your teacher or textbook."+(rows[1]?" Also see: “"+rows[1].title+"”.":""),suggestions:[]};
  if(rec.topic)o.suggestions.push("Explain "+rec.topic.title);
  if(rec.subject&&rec.conf>.55)o.subject=rec.subject;
  return o;
}

/* ---------- 4. presenting answers: structured, sourced, honest ---------- */
const hintFor=(it,extra)=>"Source: "+it.source+" – “"+it.title+"” ("+it.url.replace(/^https?:\/\//,"")+", "+it.license+"). UNVERIFIED: not checked by BAINT, so confirm with your teacher or textbook."+(extra?" "+extra:"");
function webReply(d,rec,q){
  const it=d.items[0], ss=sentences(it.explanation), rl=recogLine(rec);
  const r={lead:it.title+"  ·  from open resources",
    text:(rl?rl+"\n\n":"")+(ss[0]||it.explanation),
    steps:ss.slice(1,4).map(x=>({text:x})),
    hint:hintFor(it,d.status==="cache"?"Saved copy from "+new Date(d.date).toLocaleDateString()+".":""),
    suggestions:[]};
  if(d.items[1])r.hint+=" Also see: "+d.items[1].source+" – “"+d.items[1].title+"”.";
  if(rec.topic)r.suggestions.push("Explain "+rec.topic.title);
  if(rec.subject&&rec.conf>.55)r.subject=rec.subject;
  return r;
}
function noSearchReply(kind,rec,E,cur){
  const rl=recogLine(rec);
  const msg={
    offline:"You are offline, so I could not search open educational resources, and I will not guess. When you are back online, ask this again.",
    slow:"The connection is too weak to search open resources right now. Try again in a moment.",
    failed:"I could not reach the open educational resources just now. Try again shortly.",
    none:"I searched open educational resources and found nothing relevant enough, so I will not guess. Try the topic name or one key term."}[kind];
  const sg=[];
  if(rec.topic)sg.push("Explain "+rec.topic.title);
  (E.suggest?E.suggest(rec.subject||cur):[]).slice(0,3).forEach(x=>{if(sg.indexOf(x)<0)sg.push(x)});
  return {lead:kind==="offline"?"I can’t search online right now":"I could not find that in the library",text:(rl?rl+"\n\n":"")+msg,suggestions:sg.slice(0,4)};
}

/* ---------- main wrapper ---------- */
function install(E){
  if(!E||E.__blde)return;
  const base=E.answer.bind(E);
  E.answer=function(question,ctx){
    ctx=ctx||{};
    const raw=String(question||"").trim(), cur=ctx.subject||"math";
    const nq=raw.toLowerCase().replace(/[?.!]+$/,"").replace(/\s+/g," ").trim();
    if(/^(test|check|diagnose) (the )?(web|online|wikipedia|internet) search$|^why is (web|online|wikipedia) search not working$|^web search test$/.test(nq))return diagnose().then(diagnoseReply);
    if(/^(offline )?pack status$|^offline (pack|library) status$/.test(nq))return packStatus().then(packStatusReply);
    if(/^(clear|delete|remove) (the |my )?offline (pack|library)$/.test(nq))return clearPack().then(()=>({lead:"Offline pack cleared",text:"The saved Wikipedia summaries were removed from this phone."}));
    {const pm=nq.match(/^(download|update|build|get) (the |an |my )?offline (pack|library|knowledge pack|study pack|knowledge)(?: for (.+))?$/);
      if(pm){
        if(typeof navigator!=="undefined"&&navigator.onLine===false)return {lead:"You are offline",text:"Connect to the internet first, then say “download offline pack” again. The pack is downloaded once and used offline afterwards."};
        let subj=null;if(pm[4]){const f=SUBJ_ALIASES.find(x=>new RegExp("^(the )?("+x[0]+")$").test(pm[4]));if(!f)return {lead:"Which subject?",text:"I could not find that subject. Try: download offline pack for physics, chemistry, biology, mathematics… or just “download offline pack” for everything.",suggestions:["Download offline pack for physics","Download offline pack"]};subj=f[1]}
        const st=startPack(subj),mins=Math.max(1,Math.round(st.total/150));
        return {lead:"Downloading your offline pack",text:"I am saving Wikipedia summaries for "+st.total+" school topics ("+(subj?(NAMES[subj]||subj):"all subjects")+") on this phone, in the background. It takes about "+mins+" minute"+(mins>1?"s":"")+" on a normal connection. Keep this page open. Say “offline pack status” to see progress. If it is interrupted, run it again and it continues where it stopped.",suggestions:["Offline pack status"],hint:"Summaries are unverified, shorter than full articles, and CC BY-SA licensed."};
      }}
    const forced=/^search (online|open) resources for\s+/i.test(raw);
    const q=raw.replace(/^search (online|open) resources for\s+/i,"");
    const r=base(q,ctx);
    try{
      if(!r||r.topic)return r;                                         // maths / numeric solver: untouched
      const lf=E.lastFound&&E.lastFound();
      const fallback=r.lead==="I do not have that one yet";
      if(r.lead==="That is outside BAINT’s lessons")return r;           // live news / trivia: never searched, never guessed
      if(!lf&&!fallback&&!forced)return r;                              // greetings, follow-ups etc.
      const rec=recognize(q,cur);rec.forced=forced;
      /* A. a lesson matched: does the student ask about a concept the lesson covers? */
      if(lf&&!forced){
        const L=lessons().find(l=>l.id===lf.id); if(!L)return r;
        const d=index().docs.find(x=>x.l===L), term=new Set(toks(lf.term||""));
        const C=content(q).filter(x=>!d.title.has(x.s)&&!term.has(x.s)&&x.w.length>=4);
        if(!C.length)return r;
        const cov=C.filter(x=>d.body.has(x.s)), unc=C.filter(x=>!d.body.has(x.s));
        if(cov.length){
          const set=new Set(cov.map(x=>x.s));
          const pool=[].concat(sentences(L.meaning),sentences(L.think),(L.steps||[]).map(String),sentences(L.example),sentences(L.uses),(L.adv||[]),(L.dis||[]),sentences(L.summary));
          const hit=[...new Set(pool.filter(s=>toks(s).some(t=>set.has(t))))].slice(0,4);
          if(hit.length){
            const out={lead:L.title+": "+cov.map(x=>x.w).slice(0,2).join(" and "),
              text:(recogLine({...rec,topic:L,concept:cov.map(x=>x.w)})||"")+"\n\n"+hit.join(" "),
              check:L.summary,hint:"From the BAINT library (verified)."+(unc.length?" The lesson does not mention: "+unc.map(x=>x.w).join(", ")+".":""),
              suggestions:(unc.length?["Search open resources for "+q]:[]).concat(r.suggestions||[]).slice(0,4)};
            return out;
          }
        }
        if(!unc.length)return r;
        return discoverAsync(q,{...rec,topic:L,concept:unc.map(x=>x.w),words:unc.map(x=>x.w).concat(L.title.toLowerCase().split(" "))},E,cur,r,L);
      }
      /* B. no lesson matched (or student asked to search): discover */
      return discoverAsync(q,rec,E,cur,null,null);
    }catch(e){console.warn("BLDE error",e);return r}
  };
  E.__blde=true;
}
async function discoverAsync(q,rec,E,cur,lessonReply,L){
  try{
    const ap=await approvedMatch(rec.words);
    if(ap){const ss=sentences(ap.explanation);
      return {lead:ap.title+"  ·  approved resource",text:(recogLine(rec)?recogLine(rec)+"\n\n":"")+(ss[0]||ap.explanation),steps:ss.slice(1,4).map(x=>({text:x})),
        hint:"Approved by the BAINT team. Source: "+ap.source+" – “"+ap.title+"” ("+ap.url.replace(/^https?:\/\//,"")+", "+ap.license+").",suggestions:rec.topic?["Explain "+rec.topic.title]:[]}}
    const d=await discover(q,rec,rec.forced);
    if(d.items.length&&(d.status==="ok"||d.status==="cache"))return webReply(d,rec,q);
    {const pk=await packMatch(rec.words,rec.subject);if(pk.length)return packReply(pk,rec)}
    if(lessonReply){const o={...lessonReply};
      o.hint=(o.hint?o.hint+" ":"")+(d.status==="offline"?"Offline: I could not search for “"+rec.concept.join(", ")+"”, which this lesson does not cover.":d.status==="slow"?"The connection was too weak to search for “"+rec.concept.join(", ")+"”.":"This lesson does not cover “"+rec.concept.join(", ")+"”, and I found no reliable open resource.");
      return o}
    return noSearchReply(d.status,rec,E,cur);
  }catch(e){console.warn("BLDE discovery error",e);return noSearchReply("failed",rec,E,cur)}
}

/* ---------- 5. review API (used by review.html) ---------- */
const API={
  version:"1.0",
  list:async status=>(await all("discoveries")).filter(r=>!status||r.status===status).sort((a,b)=>b.date-a.date),
  setStatus:async(id,status,edits)=>{const r=await get("discoveries",id);if(!r)return null;Object.assign(r,edits||{},{status,reviewed:Date.now()});await put("discoveries",r);return r},
  remove:id=>del("discoveries",id),
  exportJSON:async()=>JSON.stringify(await all("discoveries"),null,1),
  importJSON:async text=>{const a=JSON.parse(text);let n=0;for(const r of Array.isArray(a)?a:[]){if(!r||!r.id||!r.title)continue;const old=await get("discoveries",r.id);if(!old){await put("discoveries",r);n++}}return n},
  /* approved items -> a lessons file you commit to GitHub (permanent library) */
  exportLessonsJS:async()=>{
    const rows=await API.list("approved");
    const q=s=>JSON.stringify(String(s||""));
    const body=rows.map(r=>{
      const id="disc_"+norm(r.title).replace(/ /g,"_").slice(0,40), ss=sentences(r.explanation);
      return "eduAdd("+q(id)+","+q(r.subject||"biology")+",[],"+q(r.title)+","+JSON.stringify([norm(r.title)].concat(norm(r.topic)!==norm(r.title)?[norm(r.topic)]:[]))+",\n "+
        q(ss.slice(0,2).join(" "))+",\"\","+JSON.stringify(ss.slice(2,6))+",\"\",\"\",[],[],"+q(ss[0]||"")+"); /* source: "+r.source+" "+r.url+" ("+r.license+"), approved */";
    }).join("\n");
    return "/* BAINT lessons-approved.js - generated from approved BLDE discoveries (review.html). Attribution: text from Wikipedia/Wikibooks, CC BY-SA 4.0. */\n(function(){ if(typeof eduAdd!==\"function\")return;\n"+body+"\n})();\n";
  },
  diagnose,packStatus,clearPack,startPack,packMatch,
  recognize:(q,cur)=>recognize(q,cur),
  discover:(q,cur)=>discover(q,recognize(q,cur))
};
window.BLDE=API;
if(window.BAINT_ENGINE)install(window.BAINT_ENGINE);
})();
