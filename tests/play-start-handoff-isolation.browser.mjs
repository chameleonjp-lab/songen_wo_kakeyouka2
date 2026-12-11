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
     addEventListener(){},setTimeout(){return 1},clearTimeout(){},...io.host};
   return createSongen2StartHandoff(host,{enabled:true,now:()=>${t},load:io.load??(async()=>({PLAY_START_DURABLE_HANDOFF:1,recordPlayStart:write})), ...io.clock});
 };
 </script>`));
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;
try {
 browser=await engines[engine].launch(engine==='chromium'?{...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']}:undefined);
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
 const reload=await compound.newPage();
 await reload.goto(origin);
 const opened=await reload.evaluate(async()=>{
   const received=[];
   const receiver=Object.assign(()=>false,{durable:async(slug,record)=>{received.push({slug,...record});return true;}});
   const client=make(receiver,{host:{indexedDB,IDBKeyRange}});
   await client.flush();
   await client.flush();
   return received;
 });
 assert.deepEqual(opened,[{slug:'songen_wo_kakeyouka2',id:key.split(':').at(-1),mode:'default',startedAt:t,legacyOwned:true}]);
 assert.deepEqual(await saved(reload),[]);
 await compound.close();
 console.log(engine+': a failed module import and denied LocalStorage preserve an exact IndexedDB-only start across close and reopen.');
}finally{await browser?.close();server.close();}
