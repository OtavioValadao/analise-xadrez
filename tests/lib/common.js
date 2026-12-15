// utilitários comuns: servidor, navegador, API simulada, entrada do usuário e registro de resultados
const path=require('path');const {chromium}=require('playwright');const serve=require('./serve.js');const M2=require('./mock2.js');
const ROOT=path.resolve(__dirname,'../..');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function reporter(name){const R=[];const ok=(n,c,d='')=>{R.push({n,c:!!c,d:String(d)});console.log(c?'OK   ':'FALHA',n,d?'· '+String(d).slice(0,240):'')};
 ok.done=()=>{const f=R.filter(r=>!r.c);console.log(`\n${name}: ${R.length-f.length} de ${R.length} OK`);require('fs').mkdirSync(path.join(__dirname,'../results'),{recursive:true});require('fs').writeFileSync(path.join(__dirname,'../results',name+'.json'),JSON.stringify({name,at:new Date().toISOString(),results:R},null,1));return f.length};return ok}
async function setup({port=8790,viewport={width:1280,height:860},root=ROOT,ctxOpts={}}={}){
 const srv=await serve(root,port);const b=await chromium.launch();const ctx=await b.newContext({viewport,...ctxOpts});const p=await ctx.newPage();
 const errs=[];p.on('pageerror',e=>errs.push('PE '+e.message+' '+((e.stack||'').split('\n')[1]||'')));p.on('console',m=>{if(m.type()==='error'&&!/fonts|Failed to load resource|net::ERR/.test(m.text()))errs.push(m.text())});
 const st=M2.make();await M2.install(ctx,st);
 const url=`http://localhost:${port}/`;
 return{b,ctx,p,st,errs,url,close:async()=>{await b.close();srv.close()}};
}
/* entra com o usuário fictício e espera a análise terminar (profundidade baixa para acelerar) */
async function onboard(p,url,{user='tester',depth=8,intro=false}={}){
 await p.goto(url);await p.waitForSelector('#onbU');await p.evaluate(([d,i])=>{LAL.S.cfg.depth=d;if(!i)LAL.S.cfg.coachIntro=1},[depth,intro]);
 await p.fill('#onbU',user);await p.waitForTimeout(400);await p.click('#onbB');
 await p.waitForFunction(()=>!LAL.isSyncing()&&!LAL.Q.running&&LAL.analysed().length>0&&/Tudo em dia/.test(document.querySelector('[data-status]')?.textContent||''),null,{timeout:600000});
}
const TRs=p=>p.evaluate(()=>{const T=LAL._dbg.TR;return T.p?{stage:T.stage,id:T.p.id,bu:T.p.o.bu,u:T.p.o.u,best:T.p.o.best,ans:T.q&&T.q.ans,done:T.done,res:T.res&&{ok:T.res.ok,k:T.res.k},tries:T.tries}:null});
async function playSq(p,sel,u){await p.click(`${sel} [data-sq=${u.slice(0,2)}]`);await p.click(`${sel} [data-sq=${u.slice(2,4)}]`);if(u.length===5)await p.click(`${sel} .cb-promo [data-promo=${u[4]}]`)}
const idle=p=>p.waitForFunction(()=>!LAL._dbg.TR.checking,null,{timeout:40000});
module.exports={ROOT,sleep,reporter,setup,onboard,TRs,playSq,idle,M2};
