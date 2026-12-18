/* Run: node tests/pack-tests.js   Web-search diagnostic and OFFLINE PACK with a MOCK network and memory storage.
   Real Wikipedia and IndexedDB behaviour must be confirmed on a phone. */
const vm=require('vm'),fs=require('fs'),path=require('path');
global.window=global;global.localStorage={getItem(){return null},setItem(){}};global.navigator={onLine:true};
let mode='ok',calls=0;
global.fetch=async(url)=>{calls++;
  if(mode==='fail')throw new TypeError('Failed to fetch');
  if(mode==='slow'){const e=new Error('aborted');e.name='AbortError';throw e}
  const dec=s=>decodeURIComponent(s||'');
  const titles=(url.match(/[?&]titles=([^&]+)/)||[])[1],q=dec((url.match(/gsrsearch=([^&]+)/)||[])[1]);
  if(titles){const pages={};dec(titles).split('|').forEach((t,i)=>{if(/Nonexistent/.test(t)){pages['-'+i]={title:t,missing:''};return}
    pages[i+1]={pageid:i+1,title:t,fullurl:'https://en.wikipedia.org/wiki/'+t.replace(/ /g,'_'),extract:t+' is a topic studied in school. It has a clear definition and several important ideas. Teachers use it to explain how the subject works in practice.'}});
    return {ok:true,json:async()=>({query:{pages}})}}
  if(url.includes('wikibooks'))return {ok:true,json:async()=>({query:{pages:{}}})};
  const title=q.replace(/\b\w/g,c=>c.toUpperCase());
  return {ok:true,json:async()=>({query:{pages:{1:{pageid:1,title,index:1,fullurl:'https://en.wikipedia.org/wiki/'+title,extract:title+' is a topic studied in school. It has a clear definition. Teachers use it often.'}}}})};
};
const root=path.join(__dirname,'..');
for(const f of ['lessons.js','lessons-extra.js','lessons-aerospace.js','lessons-phy101.js','lessons-chm101.js','lessons-notes.js','lessons-core2.js','lessons-approved.js','solver.js','numeric.js','math2.js','engine.js','pack-titles.js','blde.js','memory.js'])vm.runInThisContext(fs.readFileSync(path.join(root,f),'utf8'),{filename:f});
const E=BAINT_ENGINE,rows=[];let fail=0;const T=(n,ok,d)=>{rows.push([n,ok?'PASS':'FAIL']);if(!ok){fail++;console.log('FAIL detail:',n,String(d).slice(0,400))}};
const ask=async(q,s)=>{E.reset();return Promise.resolve(E.answer(q,{subject:s||'physics',mode:'step',history:[{role:'user',text:q}]}))};
const blob=r=>[r.lead,r.text,(r.steps||[]).map(s=>s.text).join(' | '),r.hint].join(' | ');
const waitPack=async()=>{for(let i=0;i<200;i++){await new Promise(x=>setTimeout(x,15));const p=await BLDE.packStatus();if(p.st&&!p.st.running&&!p.running)return p}return BLDE.packStatus()};
(async()=>{
  let r=await ask('test web search');
  T('Diagnostic: works → explains lessons are tried first',/Web search WORKS/.test(r.text)&&r.steps.length===2&&/reachable/.test(r.steps[0].text),blob(r));
  mode='fail';r=await ask('test web search');
  T('Diagnostic: blocked network → plain explanation, fixes, and the raw error',/never reached Wikipedia/.test(r.text)&&/Failed to fetch/.test(blob(r))&&/Data Saver|VPN/.test(blob(r)),blob(r));
  mode='slow';r=await ask('Test the web search');T('Diagnostic: timeout is identified as slow connection',/too slow/.test(r.text),blob(r));
  mode='ok';
  r=await ask('offline pack status');T('Status before any download tells how to start',/No offline pack yet/.test(r.lead));
  navigator.onLine=false;r=await ask('download offline pack');T('Download refused when offline, with the reason',/You are offline/.test(r.lead));navigator.onLine=true;
  r=await ask('download offline pack for purple');T('Unknown subject is rejected politely',/Which subject/.test(r.lead));
  calls=0;r=await ask('download offline pack for engineering');
  T('Download starts in the background and says how long it takes',/Downloading your offline pack/.test(r.lead)&&/school topics/.test(r.text),blob(r));
  const p1=await waitPack();
  T('Pack completes: summaries saved, requests are batched (about 20 titles each)',p1.st&&p1.st.done===p1.st.total&&p1.count>=60&&calls<=Math.ceil(p1.st.total/20)+3,JSON.stringify(p1.st)+' calls '+calls);
  r=await ask('offline pack status');T('Status shows progress and saved count',/Idle/.test(r.text)&&/article summaries saved/.test(r.text),blob(r));
  navigator.onLine=false;calls=0;
  r=await ask('What is a truss?','engineering');
  T('OFFLINE: a topic with no lesson is answered from the pack, with source and warning, no network',calls===0&&/Truss.*offline pack/.test(r.lead||'')&&/saved on/.test(r.hint)&&/UNVERIFIED/.test(r.hint),blob(r));
  const none=await ask('What is a quasar zzzz?','physics');
  T('OFFLINE: something not in the pack is NOT invented',calls===0&&!/offline pack/.test(none.lead||'')&&/will not guess/.test(none.text),blob(none));
  navigator.onLine=true;
  await BLDE.clearPack();
  mode='fail';calls=0;r=await ask('download offline pack for geography');
  const p2=await waitPack();
  T('Network failure stops early with a clear message (no endless retries)',p2.st&&/Network problem/.test(p2.st.error||'')&&calls<20,JSON.stringify(p2.st)+' calls '+calls);
  mode='ok';
  r=await ask('download offline pack for geography');const p3=await waitPack();
  T('Run again after a failure: it finishes',p3.st&&p3.st.done===p3.st.total&&p3.count>=40,JSON.stringify(p3.st));
  r=await ask('clear offline pack');const after=await BLDE.packStatus();
  T('Clear offline pack removes the saved summaries',/cleared/i.test(r.lead)&&after.count===0);
  r=await ask('Explain photosynthesis','biology');T('Normal lessons unchanged',/glucose/i.test(blob(r)));
  r=await ask('Solve 2x + 3 = 11','math');T('Maths unchanged',/x = 4/.test(blob(r)));
  console.log("| Test | Status |\n|---|---|");rows.forEach(x=>console.log("| "+x.join(" | ")+" |"));
  console.log("\n"+(rows.length-fail)+"/"+rows.length+" passed");process.exit(fail?1:0);
})();
