// Núcleo de aprendizado (etapa 1): perfis simulados de nível, diagnóstico por fase, dados insuficientes,
// banco além dos erros, recomendação com justificativa, domínio e retenção, falha do motor, sessão de um
// conceito e isolamento entre usuários. Perfis são simulados alterando dados em memória (nada é gravado),
// e a página é recarregada entre os grupos.
const {setup,reporter,sleep,onboard,TRs,playSq,idle}=require('./lib/common.js');
const ok=reporter('learn');
(async()=>{
 const E=await setup({port:8797});const {p}=E;
 await onboard(p,E.url,{depth:8});
 const reload=async()=>{await p.reload();await p.waitForFunction(()=>LAL.S.user==='tester'&&LAL.analysed().length>0)};
 const rating=r=>p.evaluate(r=>{LAL.S.stats={chess_blitz:{last:{rating:r}},chess_rapid:{last:{rating:r}},chess_bullet:{last:{rating:r}}}},r);

 /* banco: não fica limitado aos erros importados */
 const bk=await p.evaluate(()=>{const b=LAL.learnBank();const by={};b.forEach(x=>by[x.src]=(by[x.src]||0)+1);const ch=b.find(x=>x.src==='chance');return {by,ok:ch?(()=>{const c=new Chess(ch.o.fen);return !!c.move({from:ch.o.bu.slice(0,2),to:ch.o.bu.slice(2,4),promotion:ch.o.bu[4]||undefined})})():false}});
 ok('banco além dos erros: posições em que o adversário errou e princípios de abertura, com lance válido',bk.by.chance>0&&bk.by.ideia>0&&bk.ok,JSON.stringify(bk.by));
 const prof=await p.evaluate(()=>LAL.CURRICULUM.filter(c=>!c.areas.some(a=>LAL.analysed().length&&0)&&(c.lessons||c.id==='mei_punir'||c.id==='abe_desenv')).map(c=>c.id));
 ok('currículo próprio: conceitos com fase, tema, nível, pré-requisitos e prática, incluindo temas que não dependem de erro seu',await p.evaluate(()=>LAL.CURRICULUM.every(c=>c.f&&c.tema&&c.lv&&Array.isArray(c.pre)&&(c.m||c.lessons)&&c.txt&&c.gain)&&LAL.CURRICULUM.every(c=>c.pre.every(id=>LAL.CURRICULUM.some(x=>x.id===id))))&&prof.length>=4,prof.join(', '));

 /* recomendação: uma principal, no máximo duas secundárias, cada uma com o quê, por quê e como */
 const R=await p.evaluate(()=>{const r=LAL.recommend();return {main:r.main&&{id:r.main.c.id,why:LAL.whyOf(r.main),how:LAL.howOf(r.main),gain:r.main.c.gain},sec:r.sec.length}});
 ok('recomendação: uma prioridade principal e até duas secundárias',!!R.main&&R.sec<=2,JSON.stringify(R).slice(0,240));
 ok('recomendação responde o quê, por quê (com dados reais) e como',R.main&&/\d+ das suas últimas \d+|diagnóstico|fundamento|começou/.test(R.main.why)&&/posições|lições/.test(R.main.how)&&!!R.main.gain);
 await p.evaluate(()=>{location.hash='painel'});await sleep(400);
 ok('painel mostra a prioridade de estudo com botão de começar',!!(await p.$('.learn-main [data-learn-go]')));

 /* perfis por nível: o rating é só o ponto de partida */
 await rating(500);const ini=await p.evaluate(()=>{const L=LAL.learnLevel();const r=LAL.recommend();return {lv:Object.values(L).map(x=>x.lv),main:r.main&&r.main.c.lv,all:[r.main,...r.sec].filter(Boolean).map(x=>x.c.lv)}});
 ok('iniciante (500): nível inicial e recomendações de fundamentos',ini.lv.every(v=>v<=1)&&ini.all.every(l=>l[0]===0),JSON.stringify(ini));
 await rating(2100);const avc=await p.evaluate(()=>{const L=LAL.learnLevel();const r=LAL.recommend();return {lv:Object.values(L).map(x=>x.lv),rows:[r.main,...r.sec].filter(Boolean).map(x=>({id:x.c.id,lv:x.c.lv,need:x.need,why:LAL.whyOf(x)}))}});
 ok('avançado (2100): conteúdo só para iniciantes aparece apenas com evidência nas partidas',avc.rows.every(x=>x.lv[1]>=2||(x.need>=.33&&/das suas últimas|diagnóstico/.test(x.why))),JSON.stringify(avc.rows.map(x=>[x.id,x.lv,+x.need.toFixed(2)])));
 await rating(1200);
 /* mesmo rating, fases diferentes: finais muito precisos sobem o nível só no final */
 const ph=await p.evaluate(()=>{LAL.analysed().forEach(({a})=>{const P=a.sum.phase.e;if(P.n)P.acc=P.n*96});const L=LAL.learnLevel();return {abe:L.abe.lv,fin:L.fin.lv,why:L.fin.why}});
 ok('com o mesmo rating, o nível muda por fase conforme o desempenho',ph.fin>ph.abe,JSON.stringify(ph));
 await reload();

 /* diagnóstico por fase: boa abertura e final fraco */
 const bf=await p.evaluate(()=>{LAL.analysed().forEach(({a})=>{a.sum.evalOpen=120;const o=a.sum.phase.o;o.acc=o.n*92;const e=a.sum.phase.e;e.acc=e.n*55});const P=LAL.learnPhases();return P.map(x=>[x.k,x.status,x.sev==null?null:+x.sev.toFixed(2),x.acc==null?null:Math.round(x.acc)])});
 const fx=Object.fromEntries(bf.map(x=>[x[0],x]));
 ok('diagnóstico separado por fase: abertura boa e final fraco aparecem diferentes',fx.fin[2]>fx.abe[2]&&fx.abe[3]>fx.fin[3],JSON.stringify(bf));
 await reload();
 /* dados insuficientes numa fase: aviso claro e diagnóstico inicial por exercícios */
 await p.evaluate(()=>{LAL.analysed().forEach(({a})=>{a.sum.phase.e={n:0,acc:0,b:0,m:0,i:0}});LAL.S.ui.psub='trilha';LAL.S.ui.concept=null;location.hash='plano';LAL.render()});await sleep(400);
 const ins=await p.evaluate(()=>{const P=LAL.learnPhases().find(x=>x.k==='fin');return {st:P.status,btn:!!document.querySelector('[data-learn-place=fin]'),txt:document.querySelector('.learn-ph').textContent}});
 ok('fase sem dados suficientes: diz que faltam dados e oferece diagnóstico inicial',ins.st==='sem'&&ins.btn&&/Dados insuficientes/.test(ins.txt),JSON.stringify({st:ins.st,btn:ins.btn}));
 await reload();

 /* domínio: um acerto não basta; prática em posições e dias diferentes; retenção */
 const dm=await p.evaluate(()=>{const S=LAL.S;const c=LAL.CURRICULUM.find(x=>x.id==='mei_pecas');const L=LAL.learnBank().filter(c.m).slice(0,6);const now=Date.now();
  const add=(id,t,k,q)=>S.tlog.push({t,id,g:'',tags:[],ph:'m',k,q,c:'mei_pecas'});
  add(L[0].id,now-1000,'first',5);const one=LAL.conceptMastery('mei_pecas').st;
  L.slice(1,6).forEach((x,i)=>add(x.id,now-3*864e5+i,'first',5));add(L[1].id,now-500,'first',5);add(L[2].id,now-400,'hint',4);const dom=LAL.conceptMastery('mei_pecas').st;
  const inRec=(()=>{const r=LAL.recommend();return [r.main,...r.sec].filter(Boolean).some(x=>x.c.id==='mei_pecas')})();
  add(L[3].id,now-300,'fail',1);add(L[4].id,now-200,'shown',0);add(L[5].id,now-100,'fail',1);const rev=LAL.conceptMastery('mei_pecas').st;
  S.tlog.push({t:now,id:L[0].id,g:'',tags:[],ph:'m',k:'engine',q:null,c:'mei_pecas'});const eng=LAL.conceptMastery('mei_pecas').n;
  return {one,dom,inRec,rev,eng,len:S.tlog.filter(e=>e.c==='mei_pecas'&&e.q!=null).length}});
 ok('domínio não é dado depois de um único acerto',dm.one==='estudo',dm.one);
 ok('quem melhora: domínio com posições diferentes, em dias diferentes, e o tema sai das recomendações',dm.dom==='dominado'&&!dm.inRec,JSON.stringify(dm));
 ok('quem não retém: erros recentes devolvem o tema para revisão',dm.rev==='revisar');
 ok('falha do motor não conta no domínio',dm.eng===dm.len,`${dm.eng} de ${dm.len}`);
 const fin=await p.evaluate(()=>{const S=LAL.S;const d=Date.now();['m1','m2','m3'].forEach(id=>S.acad[id]={done:true,tries:1,w:[d-1000]});const a=LAL.conceptMastery('fin_mates').st;['m1','m2','m3'].forEach(id=>S.acad[id].w.unshift(d-2*864e5));return [a,LAL.conceptMastery('fin_mates').st]});
 ok('finais: lições feitas num dia só não contam como domínio; repetidas em outro dia, sim',fin[0]==='desenv'&&fin[1]==='dominado',fin.join(' → '));
 await reload();

 /* sessão de um conceito pela trilha: praticar e aplicar no tabuleiro, registro com o conceito */
 await p.evaluate(()=>{LAL.S.ui.psub='trilha';LAL.S.ui.concept='mei_punir';location.hash='plano';LAL.render()});await sleep(300);
 const cv=await p.textContent('.learn-c');ok('tela do tema: Entender, Praticar e Aplicar, com progresso e critério de domínio',/Entender/.test(cv)&&/Praticar/.test(cv)&&/Aplicar/.test(cv)&&/Dominado com/.test(cv));
 await p.click('[data-learn-go]');await sleep(600);
 const st=await p.evaluate(()=>({c:LAL._dbg.TR.set&&LAL._dbg.TR.set.c,n:LAL._dbg.TR.set&&LAL._dbg.TR.set.ids.length,lab:document.querySelector('.mesa-k')?.textContent}));
 ok('“Começar” abre a mesa com as posições do tema',st.c==='mei_punir'&&st.n>0&&/Trilha/.test(st.lab||''),JSON.stringify(st));
 let s=await TRs(p);if(s.stage==='ask'){await p.click(`#tbd [data-sq=${s.ans[0]}]`);await p.click('[data-tr=tomove]')}
 s=await TRs(p);await playSq(p,'#tbd',s.bu);await idle(p);await sleep(400);s=await TRs(p);
 const le=await p.evaluate(()=>LAL.S.tlog.slice(-1)[0]);
 ok('posição em que o adversário errou: melhor lance aceito e registrado com o conceito e a origem',s.done&&s.res.ok&&le.c==='mei_punir'&&le.ks==='chance',JSON.stringify({k:s.res&&s.res.k,c:le.c,ks:le.ks}));
 const ex=await p.textContent('#tq');ok('explicação da chance não trata como erro seu',/Erro do adversário|encontrou|adversário/.test(ex)&&!/Peça desprotegida/.test(ex.split('Números do motor')[0]),ex.replace(/\s+/g,' ').slice(0,160));

 /* isolamento: outro usuário não vê banco, domínio nem recomendação do anterior */
 await p.evaluate(()=>LAL.setUser('poucos'));await p.waitForFunction(()=>LAL.S.user==='poucos'&&!LAL.isSyncing(),null,{timeout:60000});await sleep(1500);
 const iso=await p.evaluate(()=>({bank:LAL.learnBank().every(x=>x.id.startsWith('poucos|')),tl:LAL.S.tlog.length,learn:LAL.S.learn&&LAL.S.learn.main?LAL.S.learn.main.id:null}));
 ok('isolamento entre usuários: banco, histórico e recomendação separados',iso.bank&&iso.tl===0&&iso.learn!=='mei_punir',JSON.stringify(iso));
 await p.evaluate(()=>{LAL.S.ui.psub='trilha';LAL.S.ui.concept=null;location.hash='plano';LAL.render()});await sleep(400);
 ok('poucos dados: a trilha não inventa conclusões',await p.evaluate(()=>{const t=document.querySelector('#main').textContent;return /Dados insuficientes|aparece com as primeiras partidas/.test(t)}));
 await p.evaluate(()=>LAL.setUser('tester'));await p.waitForFunction(()=>LAL.S.user==='tester'&&LAL.analysed().length>0,null,{timeout:60000});
 ok('de volta ao primeiro usuário, o registro do conceito continua lá',await p.evaluate(()=>LAL.S.tlog.some(e=>e.c==='mei_punir')));
 ok('sem erros de console',!E.errs.length,E.errs.slice(0,3).join(' | '));
 const f=ok.done();await E.close();process.exit(f?1:0);
})().catch(e=>{console.log('ERRO',e);process.exit(1)});
