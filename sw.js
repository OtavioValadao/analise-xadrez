/* Lance a Lance · service worker
   - Arquivos do app: rede primeiro (sempre a versão mais nova quando há internet), cópia local sem internet.
   - Motor (Stockfish): baixado uma vez e guardado; não muda entre versões do app.
   - API pública de partidas: nunca interceptada nem guardada aqui (o app guarda os dados no IndexedDB). */
const VERSION='v3.11.0';
const SHELL='lal-shell-'+VERSION,ENGINE='lal-engine-1',FONTS='lal-fonts-1';
const FILES=['./','index.html','chess.js','js/core.js','js/coach.js','js/ui.js','js/train.js','js/dev.js','js/plan.js','js/learn.js','js/openings.js','data/openings.json','js/opening-catalog.js','js/opening-lessons.js','js/opening-tree.js','js/academy-tree.js','js/opening-plans.js','js/academy-games.js','js/opening-adaptive.js','js/academy-adaptive.js','js/opening-repertoire.js','js/academy-repertoire.js','data/opening-errors.json','data/opening-plans.json','data/model-games.json','data/models.json','data/opening-orders.json','data/opening-lessons.json','js/academy.js','data/opening-curriculum.json','js/models.js','data/models.json','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png'];
const ENGINE_FILES=/stockfish[^/]*\.(js|wasm)$/;

self.addEventListener('install',e=>{e.waitUntil(caches.open(SHELL).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('lal-shell-')&&k!==SHELL).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});

function timeout(ms,p){return new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('timeout')),ms);p.then(v=>{clearTimeout(t);res(v)},e=>{clearTimeout(t);rej(e)})})}

self.addEventListener('fetch',e=>{
 const r=e.request;if(r.method!=='GET')return;
 const u=new URL(r.url);
 if(u.origin===location.origin){
  if(ENGINE_FILES.test(u.pathname)){
   e.respondWith(caches.open(ENGINE).then(async c=>{const hit=await c.match(r);if(hit)return hit;const res=await fetch(r);if(res.ok)c.put(r,res.clone());return res}));
   return;
  }
  e.respondWith((async()=>{
   const c=await caches.open(SHELL);
   try{const res=await timeout(6000,fetch(r));if(res.ok)c.put(r,res.clone());return res}
   catch(err){const hit=await c.match(r,{ignoreSearch:r.mode==='navigate'})||(r.mode==='navigate'?await c.match('index.html'):null);if(hit)return hit;throw err}
  })());
  return;
 }
 if(u.hostname==='fonts.googleapis.com'||u.hostname==='fonts.gstatic.com'){
  e.respondWith(caches.open(FONTS).then(async c=>{const hit=await c.match(r);const net=fetch(r).then(res=>{if(res.ok||res.type==='opaque')c.put(r,res.clone());return res}).catch(()=>hit);return hit||net}));
 }
});
