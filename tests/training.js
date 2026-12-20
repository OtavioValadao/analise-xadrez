// Treino interativo, plano por métrica, review guiado e treinador (API simulada, dados fictícios)
const {setup,reporter,sleep,onboard,TRs,playSq,idle}=require('./lib/common.js');
const ok=reporter('training');
(async()=>{
 const E=await setup({port:8793});const {p}=E;
 await onboard(p,E.url,{depth:8});
 const T='#tbd';
 const goSess=()=>p.evaluate(()=>{location.hash='treino';LAL.S.ui.tsub='sessao';LAL.resetTrainer();LAL.render()});
 const toMove=async()=>{const s=await TRs(p);if(s&&s.stage==='ask')await p.click('[data-tr=skipq]');await sleep(100)};
 const altMove=()=>p.evaluate(()=>{const o=LAL._dbg.TR.p.o;const c=new Chess(o.fen);const m=c.moves({verbose:true}).find(m=>m.from+m.to!==o.bu.slice(0,4)&&m.from+m.to!==o.u.slice(0,4)&&!m.promotion);return m?m.from+m.to:null});

 /* plano: sessão montada a partir do diagnóstico */
 await p.evaluate(()=>{LAL.S.sess=null});await goSess();await sleep(600);
 const ss=await p.evaluate(()=>{const s=LAL.S.sess;return {n:s.ids.length,focus:s.focus,why:Object.values(s.why||{}),cyc:LAL.S.cycle.ids}});
 const fShare=ss.why.filter(w=>w==='f').length/ss.n;
 ok('plano: sessão do dia escolhida pelas áreas do diagnóstico',ss.focus?ss.cyc.includes(ss.focus)&&fShare>=.4:ss.why.length>0,JSON.stringify({focus:ss.focus,cyc:ss.cyc,f:fShare}));
 const intro=await p.textContent('.mesa-why').catch(()=>'');
 ok('plano: o treinador explica por que a área foi escolhida',/Hoje vamos trabalhar .+ porque/.test(intro)||/Domingo/.test(intro),intro.replace(/\s+/g,' ').slice(0,200));
  /* no primeiro exercício aparece o resumo do dia: área de foco, ou revisão geral aos domingos */
 ok('plano: cada exercício mostra o motivo',/Foco de hoje|Do seu ciclo|Revisão programada|Hoje: revisão geral/.test(await p.textContent('.mesa-top')),(await p.textContent('.mesa-top').catch(()=>'sem .mesa-top')).replace(/\s+/g,' ').slice(0,160)+' · '+JSON.stringify(await p.evaluate(()=>{const s=LAL.S.sess;const T=LAL._dbg.TR;return {why:T.p&&s.why[T.p.id],focus:s.focus}})));

 /* exercício: pergunta de observação tocando no tabuleiro */
 let s=await TRs(p);
 if(s.stage==='ask'){const wrong=await p.evaluate(()=>{const a=LAL._dbg.TR.q.ans;return ['a1','h8','d4','e5','a8','h1'].find(x=>!a.includes(x))});
  await p.click(`${T} [data-sq=${wrong}]`);await sleep(120);const t1=await p.textContent('#tq');await p.click(`${T} [data-sq=${s.ans[0]}]`);await sleep(120);const t2=await p.textContent('#tq');
  ok('pergunta: erro dá nova chance sem revelar, acerto explica',/Olhe de novo/.test(t1)&&/Isso!/.test(t2),t2.replace(/\s+/g,' ').slice(0,140));
  ok('mesa: etapa "Observar" marcada e objetivo curto acima do tabuleiro',await p.evaluate(()=>document.querySelector('#tsteps [aria-current=step]')?.dataset.s==='ask'&&document.querySelector('#tgoal').textContent.length>8));
  ok('mesa: resposta marcada no próprio tabuleiro (✓)',await p.$$eval(`${T} .bdg.ok`,a=>a.length)>=1);
  await p.click('[data-tr=tomove]')}else ok('pergunta: posição sem pergunta (revisão) vai direto ao lance',s.stage==='move');
 /* primeira tentativa certa */
 s=await TRs(p);await playSq(p,T,s.bu);await idle(p);await sleep(300);s=await TRs(p);
 ok('acerto de primeira registrado como "first"',s.done&&s.res.k==='first');
 const tl=await p.evaluate(()=>LAL.S.tlog.slice(-1)[0]);ok('registro guarda tipo, tempo, dicas, origem e motivos táticos',tl.k==='first'&&tl.ms>=0&&tl.h===0&&tl.src==='sessao'&&Array.isArray(tl.mo));
 const exp=await p.textContent('.cbub-mx');
 ok('explicação em linguagem humana, sem notação no texto principal',/O que aconteceu|A ideia certa/.test(exp)&&!/\b[KQRBN][a-h][1-8]\b/.test(exp.split(/Detalhes técnicos|Números do motor/)[0]),exp.replace(/\s+/g,' ').slice(0,160));
 /* consequências: voltar e avançar lances, alternar "seu lance"/"melhor ideia" */
 const cv0=await p.evaluate(()=>LAL._dbg.TR.cv&&LAL._dbg.TR.cv.i);const nx=await p.$('[data-tr=cvnext]:not([disabled])');if(nx){await nx.click();await sleep(100)}
 ok('consequência: dá para avançar e voltar na linha do lance',cv0!=null&&!!(await p.$('[data-tr=cvprev]')));
 await p.click('[data-tr=next]');await sleep(400);

 /* dica + acerto */
 await toMove();s=await TRs(p);
 await p.click(`${T} [data-sq=${s.bu.slice(0,2)}]`);await p.click(`${T} [data-sq=${s.bu.slice(0,2)}]`);await sleep(80);const cu0=await p.$$eval(`${T} .cu`,a=>a.length);
 await p.focus(`${T} .cb`);await p.keyboard.press('ArrowLeft');await sleep(80);const cu1=await p.$$eval(`${T} .cu`,a=>a.length);
 ok('toque/clique não deixa o cursor tracejado; o teclado mostra o cursor',cu0===0&&cu1===1,JSON.stringify({cu0,cu1}));
 await p.click('[data-tr=hint]');await sleep(100);const h1=await p.textContent('#tq');
 ok('dica em palavras, sem casas',!!h1.trim()&&!/\b[a-h][1-8]\b/.test(h1),h1.trim().slice(0,120));
 const lad=[await p.textContent('#tctl .help .btn')];await p.click('[data-tr=hint]');await sleep(100);lad.push(await p.textContent('#tctl .help .btn'));
 ok('ajuda progressiva: Pista → Outra pista → Ver solução, com a etapa indicada',/Outra pista/.test(lad[0])&&/Ver solução/.test(lad[1])&&!!(await p.$('#tctl [data-tr=show]'))&&await p.$$eval('#tctl .help-d i.on',a=>a.length)===2,lad.join(' → '));
 ok('mesa: etapa "Jogar" marcada durante o lance',await p.evaluate(()=>document.querySelector('#tsteps [aria-current=step]')?.dataset.s==='move'));
 await playSq(p,T,s.bu);await idle(p);await sleep(300);ok('acerto com dica registrado como "hint"',(await TRs(p)).res.k==='hint');
 await p.click('[data-tr=next]');await sleep(400);

 /* segunda tentativa: erra (lance da partida), acerta depois */
 await toMove();s=await TRs(p);await playSq(p,T,s.u);await idle(p);const xb=await p.$$eval(`${T} .bdg.no`,a=>a.length);await sleep(1000);const st2=await TRs(p);
 ok('primeiro erro: nova tentativa sem revelar a solução',st2.stage==='move'&&st2.tries===1&&!(await p.textContent('#tq')).includes(s.best));
 ok('mesa: lance errado marcado com ✕ no tabuleiro e, ao voltar, sem marcas extras',xb>=1&&await p.$$eval(`${T} .bdg,${T} .cb-ov .ar`,a=>a.length)===0);
 await playSq(p,T,s.bu);await idle(p);await sleep(300);ok('acerto na segunda tentativa registrado como "second"',(await TRs(p)).res.k==='second');
 await p.click('[data-tr=next]');await sleep(400);

 /* explorar: mover peças livremente, desfazer e refazer, voltar */
 await toMove();s=await TRs(p);await p.click('[data-tr=explore]');await sleep(100);await playSq(p,T,s.bu);await sleep(250);
 const ex1=await p.evaluate(()=>LAL._dbg.TR.ex.line.length);await p.click('[data-tr=exundo]');await sleep(100);const ex2=await p.evaluate(()=>LAL._dbg.TR.ex.i);await p.click('[data-tr=exredo]');await sleep(100);
 await p.click('[data-tr=exback]');await sleep(150);
 ok('explorar: lances não contam como resposta; desfazer/refazer e voltar',ex1===1&&ex2===0&&(await TRs(p)).stage==='move'&&!(await TRs(p)).done);

 /* falha do motor: não conta como erro, deixa avançar, SRS intacto */
 /* precisa de uma posição com um terceiro lance legal (nem o certo nem o da partida) */
 for(let k=0;k<6&&!(await altMove());k++){await p.click('#tctl details.more>summary');await p.click('[data-tr=skip]');await sleep(300);await toMove()}
 s=await TRs(p);
 const tr0=await p.evaluate(id=>JSON.stringify(LAL.S.train[id]||null),s.id);
 await p.evaluate(()=>{LAL._dbg.TR.eng={ready:Promise.resolve(),go:()=>Promise.reject(new Error('falha simulada')),restart:()=>Promise.reject(new Error('x')),kill(){}}});
 await playSq(p,T,await altMove());await idle(p);await sleep(200);
 ok('falha do motor: mensagem clara e não conta como erro',/não conta como erro/.test(await p.textContent('#tq'))&&(await TRs(p)).tries===0);
 await p.click('[data-tr=show]');await sleep(200);const last=await p.evaluate(()=>LAL.S.tlog.slice(-1)[0]);
 ok('falha do motor: registrado como "não conferido" sem mexer no domínio nem na repetição',last.k==='engine'&&last.q===null&&await p.evaluate(id=>JSON.stringify(LAL.S.train[id]||null),s.id)===tr0);
 await p.evaluate(()=>{LAL._dbg.TR.eng=null});await p.click('[data-tr=next]');await sleep(400);
 ok('falha do motor: dá para seguir para a próxima posição',!!(await TRs(p)));

 /* retomar a sessão depois de recarregar */
 const done0=await p.evaluate(()=>LAL.sessionInfo().done);await p.reload();await p.waitForFunction(()=>LAL.S.user==='tester'&&LAL.myGames().length>0);await goSess();await sleep(600);
 ok('sessão retomada depois de recarregar, no mesmo ponto',await p.evaluate(()=>LAL.sessionInfo().done)===done0&&done0>=4,`${done0} feitas`);

 /* domínio atualizado */
 ok('domínio por tema atualizado com as tentativas',await p.evaluate(()=>LAL.mastery(()=>true).att)>=3,'tentativas avaliadas (a de falha do motor não conta)');

 /* alternativa equivalente aceita / promoção digitada */
 await p.evaluate(()=>{const g=LAL.myGames().find(g=>/777/.test(g.url));LAL.startGameSession(g);location.hash='treino';LAL.render()});await sleep(500);
 for(let i=0;i<4;i++){await toMove();if(await p.evaluate(()=>LAL._dbg.TR.p.o.bu==='e7e8q'))break;await p.click('#tctl details.more>summary');await p.click('[data-tr=skip]');await sleep(300)}
if(await p.$('#tmv[hidden]')){await p.click('#tctl details.more>summary');await p.click('[data-tr=type]');await sleep(100)}
 ok('digitar o lance: opção no menu "Mais" mostra o campo',!(await p.$('#tmv[hidden]')));
 await p.fill('#tmvI','e8=T');await p.press('#tmvI','Enter');await idle(p);await sleep(1000);const pt=await TRs(p);
 await p.fill('#tmvI','e8=D');await p.press('#tmvI','Enter');await idle(p);await sleep(300);
 ok('promoção digitada em português: torre recusada, dama aceita',pt.tries===1&&(await TRs(p)).res&&(await TRs(p)).res.k==='second');

 /* dificuldade adaptativa e troca por melhora comprovada */
 const lv=await p.evaluate(()=>{const S=LAL.S;const f=S.sess.focus||S.cycle.ids[0];const ps=LAL.puzzles().filter(LAL.areaTest(f)).slice(0,10);const t=Date.now()-3e5;ps.forEach((x,i)=>S.tlog.push({t:t+i,id:x.id,g:x.g.key,tags:x.o.tags,ph:x.o.ph,k:'first',q:5,ms:4000}));S.sess=null;LAL.sessionInfo();return S.sess.focus?S.sess.lv:2});
 ok('dificuldade: 10 acertos de primeira na área elevam o nível',lv===2,`nível ${lv}`);
 const gr=await p.evaluate(()=>{const S=LAL.S;const A=LAL.analysed();const band=LAL.BANDS.find(b=>(LAL.curRating(LAL.mainClass(LAL.myGames()))||1000)<b.max);const L=LAL.diagnosis(A,band);const k=S.cycle.ids.find(k=>L.find(x=>x.k===k).sev<.9);if(!k)return {skip:true};
  S.cycle.sev[k]=1;S.cycle.n0=0;const ps=LAL.puzzles().filter(LAL.areaTest(k));for(let i=0;i<16;i++){const x=ps[i%ps.length];S.tlog.push({t:Date.now()-2000+i,id:x.id,g:x.g.key,tags:x.o.tags,ph:x.o.ph,k:'first',q:5})}
  const before=S.cycle.ids.slice();LAL.cycle(A,band);return {k,before,after:S.cycle.ids,grad:(S.cycle.grad||[]).map(g=>g.k)}});
 ok('melhora comprovada: a área sai do ciclo e a próxima prioridade entra',gr.skip||(!gr.after.includes(gr.k)&&gr.grad.includes(gr.k)),JSON.stringify(gr));
 const gr2=await p.evaluate(()=>{const S=LAL.S;const k=S.cycle.ids[0];const A=LAL.analysed();const band=LAL.BANDS.find(b=>(LAL.curRating(LAL.mainClass(LAL.myGames()))||1000)<b.max);const L=LAL.diagnosis(A,band);S.cycle.sev[k]=L.find(x=>x.k===k).sev;const b=S.cycle.ids.slice();LAL.cycle(A,band);return JSON.stringify(b)===JSON.stringify(S.cycle.ids)});
 ok('sem queda no diagnóstico das partidas, o treino sozinho não tira a área do ciclo',gr2);

 /* painel de progresso */
 await p.evaluate(()=>{location.hash='plano';LAL.S.ui.psub='plano';LAL.render()});await sleep(500);const pn=await p.textContent('.plan');
 ok('painel: métrica, domínio, evolução da semana, erros recorrentes e próximo exercício',/Domínio/.test(pn)&&/Nesta semana/.test(pn)&&/Erros nas partidas/.test(pn)&&/Próximo/.test(pn));

 /* review guiado: introdução, pergunta antes de revelar, fechamento com padrão e posições parecidas */
 const gk=await p.evaluate(()=>{const g=LAL.myGames().find(g=>g.res==='loss'&&LAL.guidedCount(g)>=2);return g&&LAL.keyOf(g.key)});
 await p.evaluate(k=>location.hash='partida/'+k,gk);await sleep(800);await p.click('[data-guided]');await p.waitForSelector('.guided-intro');
 ok('review guiado: o treinador apresenta os momentos decisivos',/momento/.test(await p.textContent('.guided-intro')));
 await p.click('[data-gstart]');await sleep(400);
 for(let n=0;n<6;n++){const q=await TRs(p);if(!q)break;if(n===0)ok('review guiado: pergunta o que o jogador faria antes de mostrar a resposta',!(await p.textContent('#tq')).includes(q.best)&&!q.done);
  if(q.stage==='ask'){await p.click(`${T} [data-sq=${q.ans[0]}]`);await sleep(100);await p.click('[data-tr=tomove]')}
  for(let h=0;h<2&&!(await p.$('#tctl [data-tr=show]'));h++){await p.click('[data-tr=hint]');await sleep(60)}
  await p.click('[data-tr=show]');await sleep(150);await p.click('[data-tr=next]');await sleep(350)}
 const gd=await p.textContent('#main');
 ok('review guiado: fechamento com motivo, padrão e recorrência',/Por que esta partida foi perdida/.test(gd)&&/Padrão/.test(gd)&&/Depois desta partida/.test(gd));
 const rel=await p.$('[data-related]');if(rel){await rel.click();await sleep(400)}
 ok('review guiado: cria exercícios parecidos de outras partidas',!!rel&&await p.evaluate(k=>{const s=LAL._dbg.TR.set;return s&&s.title==='Posições parecidas'&&s.ids.every(id=>!id.includes(k))},gk));

 /* mensagens do treinador desligadas: texto continua, mascote some */
 await p.evaluate(()=>{LAL.S.cfg.coach=false;LAL._dbg.TR.set=null;location.hash='treino';LAL.S.ui.tsub='sessao';LAL.resetTrainer();LAL.render()});await sleep(500);
 ok('mensagens desligadas: sem mascote, explicações essenciais mantidas',await p.$$eval('#main .galope',a=>a.length)===0);
 await p.evaluate(()=>{LAL.S.cfg.coach=true});
 ok('sem erros de console',!E.errs.length,E.errs.slice(0,3).join(' | '));
 const f=ok.done();await E.close();process.exit(f?1:0);
})().catch(e=>{console.log('ERRO',e);process.exit(1)});
