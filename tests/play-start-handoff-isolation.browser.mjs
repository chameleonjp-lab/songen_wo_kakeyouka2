import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
const engines=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const engine=process.env.BROWSER_ENGINE||'chromium';
assert.ok(['chromium','webkit'].includes(engine));
const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
const impl=html.slice(html.indexOf('const START_COUNT_SLUG = "songen_wo_kakeyouka2";'),html.indexOf('return createSongen2StartHandoff(win);'));
const a='11111111-1111-4111-8111-111111111111',b='22222222-2222-4222-8222-222222222222';
const first='songen_wo_kakeyouka2:play-start-handoff:v1:'+a,second='songen_wo_kakeyouka2:play-start-handoff:v1:'+b;
const t=Date.parse('2026-12-09T14:59:59Z');
const server=createServer((_req,res)=>res.writeHead(200,{'content-type':'text/html'}).end(`<!doctype html><script>
 ${impl}
 window.make=function(write,io={}){
   const host={navigator,localStorage,crypto,dispatchEvent:event=>dispatchEvent(event),
     addEventListener(){},setTimeout(){return 1},clearTimeout(){}};
   Object.defineProperties(host,Object.getOwnPropertyDescriptors(io.host??{}));
   return createSongen2StartHandoff(host,{enabled:true,now:()=>${t},load:io.load??(async()=>({PLAY_START_DURABLE_HANDOFF:1,recordPlayStart:write})), ...io.clock});
 };
 </script>`));
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;
try {
 browser=await engines[engine].launch(engine==='chromium'?{...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']}:(process.env.WEBKIT_PATH?{executablePath:process.env.WEBKIT_PATH}:undefined));
 const ctx=await browser.newContext({serviceWorkers:'block'});
 const origin='http://127.0.0.1:'+server.address().port+'/';
 await ctx.route('**/*',req=>req.request().url().startsWith(origin)?req.continue():req.abort());
 const [left,right]=await Promise.all([ctx.newPage(),ctx.newPage()]);
 await Promise.all([left.goto(origin),right.goto(origin)]);
 const answer=await left.evaluate(async({a,b,t,first,second})=>{
   localStorage.setItem(first,JSON.stringify({startedAt:t,legacyAttempted:false}));
   localStorage.setItem(second,JSON.stringify({startedAt:t+2000,legacyAttempted:false}));
   const calls=[];
   const out=make(async(slug,data)=>{calls.push([slug,data.id,data.startedAt]);return data.id!==a;});
   await out.flush();
   return {calls:calls.sort((left,right)=>left[1].localeCompare(right[1])),old:JSON.parse(localStorage.getItem(first)),accepted:localStorage.getItem(second)};
 },{a,b,t,first,second});
 assert.deepEqual(answer,{calls:[['songen_wo_kakeyouka2',a,t],['songen_wo_kakeyouka2',b,t+2000]],old:{startedAt:t,legacyAttempted:false},accepted:null});
 await right.reload();
 const recovered=await right.evaluate(async({first,second})=>{
   const calls=[];
   const out=make(async(slug,data)=>{calls.push([slug,data.id,data.startedAt]);return true;});
   await out.flush();
   await out.flush();
   return {calls,older:localStorage.getItem(first),later:localStorage.getItem(second)};
 },{first,second});
 assert.deepEqual(recovered,{calls:[['songen_wo_kakeyouka2',a,t]],older:null,later:null});
 await left.evaluate(({t,first})=>{
  localStorage.clear();
  localStorage.setItem(first,JSON.stringify({startedAt:t,legacyAttempted:false}));
  window.pending=make(async()=>{await new Promise(resolve=>window.allowMove=resolve);return true;});
 },{first,t});
 await left.waitForFunction(()=>typeof allowMove==='function');
 await right.evaluate(({first,t})=>localStorage.setItem(first,JSON.stringify({startedAt:t+50,legacyAttempted:false})),{first,t});
 await left.evaluate(async()=>{allowMove();await pending.flush();});
 assert.deepEqual(await right.evaluate(first=>JSON.parse(localStorage.getItem(first)),first),{startedAt:t+50,legacyAttempted:false});
 console.log(engine+': a deferred start does not block a later JST-day start; a newer local value is never deleted.');
 const compound=await browser.newContext({serviceWorkers:'block'});
 await compound.route('**/*',route=>route.request().url().startsWith(origin)?route.continue():route.abort());
 const writer=await compound.newPage();
 await writer.goto(origin);
 const key='songen_wo_kakeyouka2:play-start-handoff:v1:33333333-3333-4333-8333-333333333333';
 const backupDb='songen_wo_kakeyouka2:pre-client-start-backup:v1';
 const saved=page=>page.evaluate(dbName=>new Promise((resolve,reject)=>{
   const open=indexedDB.open(dbName,1);
   open.onupgradeneeded=()=>open.transaction.abort();
   open.onerror=()=>reject(open.error);
   open.onsuccess=()=>{
     const db=open.result, tx=db.transaction('receipts','readonly');
     const data=tx.objectStore('receipts').getAll();
     data.onerror=()=>{db.close();reject(data.error);};
     data.onsuccess=()=>{db.close();resolve(data.result.map(JSON.parse));};
   };
 }),backupDb);
 const fault=await writer.evaluate(async({key,backupDb,t})=>{
   const id=key.split(':').at(-1);
   const idle=make(()=>false,{host:{indexedDB,IDBKeyRange}});
   await idle.flush();
   const cold=(await indexedDB.databases()).some(db=>db.name===backupDb);
   let attempts=0;
   const badStore={length:0,key:()=>null,getItem:()=>null,setItem(){throw Error('isolated quota full');},removeItem(){}};
   const blocked=make(()=>false,{load:async()=>{attempts++;throw Error('isolated 503');},host:{localStorage:badStore,indexedDB,IDBKeyRange}});
   blocked.record(id);
   await blocked.flush();
   return {attempts,local:localStorage.getItem(key),cold,t};
 },{key,backupDb,t});
 assert.equal(fault.attempts,1);
 assert.equal(fault.local,null);
 assert.equal(fault.cold,false);
 assert.deepEqual(await saved(writer),[{startedAt:t,legacyAttempted:false}]);
 await writer.close();
 const [reload,sibling]=await Promise.all([compound.newPage(),compound.newPage()]);
 await Promise.all([reload.goto(origin),sibling.goto(origin)]);
 const restored=page=>page.evaluate(async()=>{
   const received=[];
   const receiver=Object.assign(()=>false,{durable:async(slug,record)=>{
     received.push({slug,...record});
     await new Promise(resolve=>window.setTimeout(resolve,80));
     return true;
   }});
   const client=make(receiver,{host:{indexedDB,IDBKeyRange}});
   await client.flush();
   await client.flush();
   return received;
 });
 const opened=(await Promise.all([restored(reload),restored(sibling)])).flat();
 assert.deepEqual(opened,[{slug:'songen_wo_kakeyouka2',id:key.split(':').at(-1),mode:'default',startedAt:t,legacyOwned:true}]);
 assert.deepEqual(await saved(reload),[]);
 assert.deepEqual(await restored(sibling),[]);
 const scanKey='songen_wo_kakeyouka2:play-start-handoff:v1:44444444-4444-4444-8444-444444444444';
 const offline=await compound.newPage();
 await offline.goto(origin);
 await offline.evaluate(async({scanKey,t})=>{
   const out=make(()=>false,{host:{navigator:{onLine:false},indexedDB,IDBKeyRange,
     localStorage:{length:0,key:()=>null,getItem:()=>null,setItem(){throw Error('isolated quota full');}}},
     clock:{now:()=>t}});
   out.record(scanKey.split(':').at(-1));
   await out.flush();
 },{scanKey,t});
 await offline.close();
 const retry=await compound.newPage();
 await retry.goto(origin);
 const scanned=await retry.evaluate(async({backupDb,t})=>{
   const seen=[], timers=[], state={failed:true,blockedAttempts:0,realReadAttempts:0};
   const shared=Object.assign(()=>false,{durable:async(slug,record)=>{seen.push({slug,...record});return true;}});
   const gateway={open(...args){
     if(args[0]===backupDb){
       if(state.failed){state.blockedAttempts++;throw new DOMException('isolated temporary read failure','InvalidStateError');}
       state.realReadAttempts++;
     }
     return indexedDB.open(...args);
   }};
   const tab=make(shared,{load:async()=>({PLAY_START_DURABLE_HANDOFF:1,recordPlayStart:shared}),host:{indexedDB:gateway,IDBKeyRange,
     setTimeout(fn,ms){timers.push({fn,ms});return timers.length;}},clock:{now:()=>t}});
   await tab.flush();
   const initial={calls:seen.length,delays:timers.map(t=>t.ms)};
   // No focus, reload or manual call before the scheduled callback fires.
   state.failed=false;
   timers.shift()?.fn();
   for(let i=0;i<100&&!seen.length;i++)await new Promise(r=>setTimeout(r,10));
   const countBeforeWait=seen.length;
   if(countBeforeWait)await tab.flush(); // only await cleanup once the callback has offered the receipt
   return {initial,countBeforeWait,seen,scheduled:timers.length};
 },{backupDb,t});
 assert.deepEqual(scanned,{initial:{calls:0,delays:[15000]},countBeforeWait:1,seen:[{
   slug:'songen_wo_kakeyouka2',id:scanKey.split(':').at(-1),mode:'default',startedAt:t,legacyOwned:true
 }],scheduled:0});
 assert.deepEqual(await saved(retry),[]);
 await retry.close();
 await reload.evaluate(async({key,backupDb,t})=>{
   const open=indexedDB.open(backupDb,1);
   await new Promise((resolve,reject)=>{
     open.onerror=()=>reject(open.error);
     open.onsuccess=()=>{
       const db=open.result, tx=db.transaction('receipts','readwrite');
       tx.oncomplete=()=>{db.close();resolve();};tx.onabort=()=>{db.close();reject(tx.error);};
       tx.objectStore('receipts').put(JSON.stringify({startedAt:t,legacyAttempted:false}),key);
     };
   });
   localStorage.setItem(key,JSON.stringify({startedAt:t+3000,legacyAttempted:false}));
 },{key,backupDb,t});
 const ambiguous=await sibling.evaluate(async backupDb=>{
   const calls=[],timers=[];
   const receiver=Object.assign((_slug,row)=>{calls.push(row);return false;},{durable:async(_slug,row)=>{calls.push(row);return false;}});
   const gate={open(...args){
     if(args[0]===backupDb)throw new DOMException('cannot yet check another copy','InvalidStateError');
     return indexedDB.open(...args);
   }};
   const tab=make(receiver,{host:{indexedDB:gate,IDBKeyRange,setTimeout(fn,ms){timers.push({fn,ms});return timers.length;}}});
   await tab.flush();
   return {calls,readWait:timers.map(t=>t.ms)};
 },backupDb);
 assert.deepEqual(ambiguous,{calls:[],readWait:[15_000]},'an unreadable saved copy cannot validate the local timestamp');
 assert.deepEqual(await restored(sibling),[],'conflicting durable copies must not send');
 assert.deepEqual(await saved(reload),[{startedAt:t,legacyAttempted:false}]);
 assert.deepEqual(await reload.evaluate(key=>JSON.parse(localStorage.getItem(key)),key),{startedAt:t+3000,legacyAttempted:false});
 await compound.close();

 // Reject the first write and remove the backup getter. At pagehide only
 // the primary storage is restored; no online wake or external service.
 const ending=await browser.newContext({serviceWorkers:'block'});
 await ending.route('**/*', req=>req.request().url().startsWith(origin)?req.continue():req.abort());
 try {
   const close=await ending.newPage();
   await close.goto(origin);
   const captured=await close.evaluate(({a,b,first,second,t})=>{
     let writable=false;
     const events={}, calls=[];
     const storage={get length(){return localStorage.length;},key:i=>localStorage.key(i),
       getItem:k=>localStorage.getItem(k),setItem:(k,v)=>{if(!writable)throw Error('fixture denied');localStorage.setItem(k,v);},
       removeItem:k=>localStorage.removeItem(k)};
     const handoff=make((_slug,data)=>{calls.push(data);return true;},{host:{
       navigator:{onLine:false},localStorage:storage,addEventListener(type,handle){events[type]=handle;},
       indexedDB:undefined
     }});
     handoff.record(a);handoff.record(b);const missing=localStorage.getItem(first);
     writable=true;
     const original=JSON.stringify({startedAt:t-1,legacyAttempted:true});
     localStorage.setItem(second,original);
     events.pagehide();events.pagehide();
     return {missing,first:JSON.parse(localStorage.getItem(first)),second:localStorage.getItem(second),original,calls};
   },{a,b,first,second,t});
   assert.equal(captured.missing,null);
   assert.deepEqual(captured.first,{startedAt:t,legacyAttempted:false});
   assert.equal(captured.second,captured.original,'must not overwrite a preexisting receipt and its route marker');
   assert.deepEqual(captured.calls,[]);
   await close.close();
   const revisit=await ending.newPage();
   await revisit.goto(origin);
   const calls=await revisit.evaluate(async ({first,second,t})=>{
     const got=[];
     const live=make((_slug,p)=>{got.push(p);return true;},{clock:{now:()=>t+5000}});
     await live.flush();await live.flush();
     assertNoStoredRows();
     function assertNoStoredRows(){if(localStorage.getItem(first)!==null||localStorage.getItem(second)!==null)throw Error('receipts not handed off');}
     return got;
   },{first,second,t});
   assert.deepEqual(calls,[{id:a,mode:'default',startedAt:t},{id:b,mode:'default',startedAt:t-1,legacyOwned:true}]);
   // A second tab can adopt a receipt while the original tab is offline.
   // Its later pagehide must not recreate the already transferred row.
   const original=await ending.newPage();
   await original.goto(origin);
   await original.evaluate(id=>{
     const events={};
     const tab=make(()=>{throw Error('offline fixture cannot send');},{host:{
       navigator:{onLine:false},addEventListener(type,handle){events[type]=handle;}
     }});
     tab.record(id);
     window.finishFixturePage=()=>events.pagehide();
   },a);
   const adopted=await revisit.evaluate(async id=>{
     const got=[];
     const tab=make((_slug,p)=>{got.push(p);return true;});
     await tab.flush();
     return got.map(p=>p.id).filter(item=>item===id);
   },a);
   assert.deepEqual(adopted,[a]);
   assert.equal(await original.evaluate(key=>localStorage.getItem(key),first),null);
   await original.evaluate(()=>window.finishFixturePage());
   assert.equal(await original.evaluate(key=>localStorage.getItem(key),first),null);

   const quiet=await ending.newPage();
   await quiet.goto(origin);
   const quietId='6328fd01-3b2a-45ca-8f3c-54d22e089018';
   const collisionId='cc541c2e-a848-4ced-be1f-ffb26853f585';
   const trace=await quiet.evaluate(async ({quietId,collisionId,t})=>{
    const events={}, timeouts=new Map(), calls=[];
    let writable=false, tick=0;
    const key=id=>'songen_wo_kakeyouka2:play-start-handoff:v1:'+id;
    const storage={get length(){return localStorage.length;},key:i=>localStorage.key(i),
      getItem:k=>localStorage.getItem(k),setItem:(k,v)=>{if(!writable)throw Error('fixture denied');localStorage.setItem(k,v);}};
    const host={navigator:{onLine:false},localStorage:storage,
      get indexedDB(){throw Error('fixture denies backup');},
      addEventListener(n,f){events[n]=f;},
      setTimeout(fn,ms){timeouts.set(++tick,{fn,ms});return tick;},clearTimeout(id){timeouts.delete(id);}};
    const h=make((_slug,row)=>{calls.push(row);return true;},{host});
    h.record(quietId);h.record(collisionId);await h.flush();
    for(let i=0;i<12;i++)await Promise.resolve();
    const before=[localStorage.getItem(key(quietId)),...Array.from(timeouts.values(),x=>x.ms)];
    writable=true;
    const prior=JSON.stringify({startedAt:t-1,legacyAttempted:true});
    localStorage.setItem(key(collisionId),prior);
    for(const [id,x] of [...timeouts]){timeouts.delete(id);x.fn();}
    const retained=localStorage.getItem(key(quietId));
    const preserved=localStorage.getItem(key(collisionId));
    localStorage.removeItem(key(collisionId));
    events.pagehide();events.pagehide();
    const revived=localStorage.getItem(key(collisionId));
    return {before,retained,preserved,prior,revived,calls};
   },{quietId,collisionId,t});
   assert.deepEqual(trace.before,[null,1000]);
   assert.deepEqual(JSON.parse(trace.retained),{startedAt:t,legacyAttempted:false});
   assert.equal(trace.preserved,trace.prior);
   assert.equal(trace.revived,null,'do not recreate a same-id record after the other tab removed it');
   assert.deepEqual(trace.calls,[]);
   await quiet.close();
 } finally {await ending.close();}
 console.log(engine+': a failed module import and denied LocalStorage preserve an exact IndexedDB-only start across close, reopen and two concurrent tabs.');
}finally{await browser?.close();server.close();}
