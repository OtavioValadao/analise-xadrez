// Precisão da partida (v3.5.1): erros graves pesam (média ponderada pela volatilidade + média harmônica, como o
// método público do Lichess), lances com a partida já decidida ficam fora da média, partidas limpas não mudam,
// análises salvas são recalculadas das avaliações guardadas, sem motor e sem reanálise, e o texto explica o método.
const {setup,reporter,sleep,onboard}=require('./lib/common.js');
const ok=reporter('accuracy');
(async()=>{
 const E=await setup({port:8795,ctxOpts:{serviceWorkers:'block'}});const {p}=E;
 await onboard(p,E.url,{depth:8});

 /* casos sintéticos: chance de vencer das brancas lance a lance (o usuário joga de brancas) */
 const R=await p.evaluate(()=>{
  const sim=steps=>{const W=[50],plies=[];let w=50;steps.forEach((d,k)=>{const c=k%2?'b':'w';w=Math.max(0,Math.min(100,c==='w'?w-d:w+d));W.push(w);plies.push({c,ph:k<24?'o':k<70?'m':'e'})});
   const my=plies.map((p,k)=>p.c==='w'?Math.max(0,Math.min(100,103.1668*Math.exp(-0.04354*Math.max(0,W[k]-W[k+1]))-3.1669)):null).filter(x=>x!=null);
   const r=LAL.accFrom(W,plies,'w');return {old:my.reduce((a,b)=>a+b,0)/my.length,acc:r.acc,out:r.decided,total:r.total}};
  const clean=[];for(let i=0;i<50;i++)clean.push(i%2?1:2);
  const loss=[];for(let i=0;i<50;i++)loss.push(i%2?0:(i===24?47:2));for(let i=0;i<40;i++)loss.push(0);
  const errs=[];for(let i=0;i<60;i++)errs.push(i%2?0:([10,20,30,40].includes(i)?15:3));
  return {clean:sim(clean),loss:sim(loss),errs:sim(errs)}});
 const f=x=>`${x.old.toFixed(1)} → ${x.acc.toFixed(1)}`;
 ok('partida sem erros: o número não muda',Math.abs(R.clean.acc-R.clean.old)<.5,f(R.clean));
 ok('derrota com erro grave: lances com a partida decidida saem da média e a precisão cai de forma clara',R.loss.acc<R.loss.old-8&&R.loss.out>15,`${f(R.loss)} · ${R.loss.out} de ${R.loss.total} lances fora`);
 ok('várias imprecisões pesam mais que na média simples',R.errs.acc<R.errs.old,f(R.errs));

 /* análises novas já saem com o método novo */
 const all=await p.evaluate(()=>LAL.analysed().map(({a})=>({am:a.sum.am,acc:a.sum.acc})));
 ok('análises feitas nesta versão usam o método novo',all.length>0&&all.every(x=>x.am===2&&x.acc>=0&&x.acc<=100),`${all.length} análises`);

 /* migração: análise salva no formato antigo é recalculada das avaliações guardadas, sem motor e sem reanálise */
 const before=await p.evaluate(async()=>{const L=LAL.analysed().slice(0,6);const out=[];for(const {g,a} of L){const old=JSON.parse(JSON.stringify(a));old.sum.acc=99.9;delete old.sum.am;delete old.sum.accOut;await LAL.put('ana',g.key,old);out.push({k:g.key,at:a.at,acc:a.sum.acc,ev:a.ev.length})}return out});
 let engines=0;await p.exposeFunction('__eng',()=>{engines++});
 await p.addInitScript(()=>{const W=window.Worker;window.Worker=function(...a){window.__eng&&window.__eng();return new W(...a)}});
 await p.evaluate(()=>LAL.kv('cfg',LAL.S.cfg));
 await p.reload();await p.waitForFunction(()=>LAL.S.user==='tester'&&LAL.analysed().length>0);await sleep(1500);
 const after=await p.evaluate(async keys=>{const db={};for(const [k,v] of await LAL.getAll('ana'))db[k]=v;return keys.map(k=>({k,am:db[k].sum.am,acc:db[k].sum.acc,at:db[k].at,ev:db[k].ev.length,q:LAL.Q.running?1:0}))},before.map(x=>x.k));
 ok('análises antigas recalculadas e gravadas com o método novo',after.every((x,i)=>x.am===2&&Math.abs(x.acc-before[i].acc)<.01),JSON.stringify(after.map((x,i)=>[x.am,+x.acc.toFixed(2),+before[i].acc.toFixed(2)])));
 ok('sem reanálise: mesmas avaliações e data da análise, fila do motor vazia',after.every((x,i)=>x.at===before[i].at&&x.ev===before[i].ev)&&after.every(x=>!x.q),`motores criados ao abrir: ${engines}`);

 /* o texto explica o método e a diferença para a precisão oficial */
 await p.evaluate(()=>{location.hash='partidas';LAL.render()});await sleep(300);
 const t=await p.evaluate(()=>document.querySelector('#main').textContent);
 ok('lista de partidas explica como a precisão é estimada e por que difere da oficial',/erros graves pesam mais/.test(t)&&/partida já decidida ficam fora da média/.test(t)&&/não é público/.test(t));
 const k=await p.evaluate(()=>LAL.keyOf(LAL.analysed()[0].g.key));await p.evaluate(k=>{location.hash='partida/'+k},k);await sleep(600);
 ok('na partida, a etiqueta de precisão traz a explicação',await p.evaluate(()=>{const t=document.querySelector('.vhd .acc-h');return !!t&&/precisão \d/.test(t.textContent)&&/Lichess/.test(t.title)}));
 ok('sem erros de console',!E.errs.length,E.errs.slice(0,3).join(' | '));
 const fl=ok.done();await E.close();process.exit(fl?1:0);
})().catch(e=>{console.log('ERRO',e);process.exit(1)});
