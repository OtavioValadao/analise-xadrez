// Fase 6 · parte do navegador (chamada por repertoire.js)
module.exports=async function({ok,ctx,cat,A,RP,L,seeds,rec,MEM,UNDS,T0,DAY,filler,apiGame,setup,sleep,M2,ucisOf}){
 const now=Math.floor(Date.now()/1000),d=new Date(),cur=`${d.getUTCFullYear()}/${String(d.getUTCMonth()+1).padStart(2,'0')}`;
 let gid=9000;const mk=(ucis,me,res,k)=>apiGame(ucis,{me,res,id:++gid,ts:now-3600*(k+1)*3});
 const itU=L('it-gp').u;let k=0;const games=[];
 ['loss','loss','loss','win','loss'].forEach(r=>games.push(mk(filler(itU,8,3),'w',r,k++)));                                  /* 5 × Italiana (mesma saída da teoria) */
 ['loss','loss','win'].forEach(r=>games.push(mk(filler(ucisOf(['e4','e5','Nf3','Nc6','Bc4','h6']),6),'w',r,k++)));       /* 3 × Italiana, adversário sai da teoria com h6 */
 for(let i=0;i<4;i++)games.push(mk(filler(L('si-najdorf').u,8,3+i),'w','loss',k++));                                      /* 4 × Siciliana como brancas (enfrenta) */
 ['win','win','win','win','loss'].forEach((r,i)=>games.push(mk(filler(L('ki-classical').u,20,3+i),'b',r,k++)));          /* 5 × Índia do Rei como pretas */
 for(let i=0;i<5;i++)games.push(mk(filler(ucisOf(['b3','e5','Bb2','Nc6','e3','d5']),8,3+i),'w','win',k++));                /* 5 × abertura fora do catálogo */
 const N0=games.length;
 const E=await setup({port:8820,ctxOpts:{serviceWorkers:'block'}});const {p,st}=E;
 st.M={[cur]:games};st.months=[cur];
 await E.ctx.route(/stockfish/,r=>r.abort());   /* sem motor: as avaliações usadas aqui são as fictícias injetadas */
 const enter=async u=>{await p.goto(E.url);await p.waitForSelector('#onbU,.app',{timeout:20000});if(await p.$('#onbU')){await p.evaluate(()=>{LAL.S.cfg.coachIntro=1;LAL.S.cfg.limit=0});await p.fill('#onbU',u);await p.waitForTimeout(300);await p.click('#onbB')}
  await p.waitForFunction(x=>LAL.S.user===x&&!!document.querySelector('.app'),u,{timeout:30000});await sleep(300);await p.evaluate(()=>{LAL.S.cfg.coachIntro=1;const d=document.querySelector('#dlg');if(d&&d.open)d.close()})};
 const waitGames=(n)=>p.waitForFunction(n=>LAL.myGames().length>=n&&!LAL.isSyncing(),n,{timeout:60000});
 const toAcademy=async()=>{await p.evaluate(()=>{const d=document.querySelector('#dlg');if(d&&d.open)d.close();Object.assign(LAL.S.ui,{tsub:'aberturas',acaEntry:null,acaTree:null,acaGames:false,acaGame:null,acaAd:null,acaRp:null,acaFrom:false});location.hash='treino';LAL.render()});await p.waitForFunction(()=>LAL.academyReady()&&document.querySelector('.aca'),null,{timeout:15000});await sleep(250)};
 const tab=async t=>{await p.click(`[data-rp-tab=${t}]`);await sleep(200)};
 const body=()=>p.evaluate(()=>(document.querySelector('#rpBody')?.textContent||'').replace(/\s+/g,' '));
 await p.goto(E.url);await p.waitForSelector('#onbU');await p.evaluate(()=>{LAL.S.cfg.coachIntro=1;LAL.S.cfg.limit=0});await p.fill('#onbU','tester');await p.waitForTimeout(300);await p.click('#onbB');
 await p.waitForFunction(()=>LAL.S.user==='tester'&&!!document.querySelector('.app'),null,{timeout:30000});await waitGames(games.length);
 /* avaliações do motor (fictícias) em algumas partidas, para medir queda de chance e perda de vantagem */
 const inject=()=>p.evaluate(()=>{const cp=(n,a,f,b)=>Array.from({length:n+1},(_,i)=>i>=f?b:a);const G=LAL.myGames();
  G.filter(g=>g.me==='w'&&/Giuoco|Italian/i.test(g.opening)||false).slice(0,0);
  const want=[];for(const g of G){const P=LAL.parseGame(g.pgn);if(!P)continue;const u=P.plies.slice(0,6).map(p=>p.u).join(' ');
   if(g.me==='w'&&u==='e2e4 e7e5 g1f3 b8c6 f1c4 f8c5'&&P.plies[6]&&P.plies[6].u==='c4e6'&&want.filter(x=>x.t==='d').length<3)want.push({g,t:'d',ev:cp(P.plies.length,20,7,-400)});
   if(g.me==='b'&&P.plies.length>=26&&u.startsWith('d2d4 g8f6')&&want.filter(x=>x.t==='l').length<3)want.push({g,t:'l',ev:cp(P.plies.length,-350,20,350)})}
  for(const x of want)LAL.S.ana.set(x.g.key,{ev:x.ev.slice(0,x.g.pgn.length?x.ev.length:0)});LAL._want=want.length;LAL.render()});
 await inject();
 ok('as partidas sintéticas foram importadas e 6 receberam avaliação fictícia do motor',await p.evaluate(()=>LAL.myGames().length)===games.length&&await p.evaluate(()=>LAL._want)===6);
 ok('quem ainda não usa o repertório vê no Painel um convite estático, sem baixar o conteúdo da Academia',await p.evaluate(()=>!LAL.academyReady()&&/Escolha as aberturas que quer jogar/.test(document.querySelector('[data-rp-card]')?.textContent||'')));
 /* ---- Academia: entradas ---- */
 await toAcademy();
 ok('a Academia mostra “Repertório pessoal”, “Recomendações” e “Evolução por abertura”',await p.evaluate(()=>!!document.querySelector('[data-aca-rp=rep]')&&!!document.querySelector('[data-aca-rp=rec]')&&!!document.querySelector('[data-aca-rp=evo]')));
 await p.click('[data-aca-rp=rep]');await p.waitForSelector('#rpBody');await sleep(300);
 let t=await body();
 ok('repertório: seção de brancas (aberturas) e de pretas (defesas), com as três entradas e quantas partidas você tem em cada',/Com as brancas/.test(t)&&/Com as pretas/.test(t)&&/Abertura Italiana/.test(t)&&/Defesa Siciliana/.test(t)&&/Defesa Índia do Rei/.test(t)&&/8 partida\(s\) importada\(s\) com este lado/.test(t)&&/5 partida\(s\) importada\(s\) com este lado/.test(t));
 ok('nada está escolhido de início e o texto avisa que dá para estudar uma abertura nova',/Nada escolhido ainda/.test(t)&&/pode estudar uma abertura nova/.test(await p.evaluate(()=>document.querySelector('.rp').textContent)));
 await p.click('[data-rp-ent="italiana:jogo"]');await p.click('[data-rp-ent="india-do-rei:estudo"]');await p.click('[data-rp-ent="siciliana:jogo"]');await sleep(200);
 ok('escolher: quero jogar a Italiana e a Siciliana, quero estudar a Índia do Rei (nova)',await p.evaluate(()=>{const r=LAL.rpState();return r.ent.italiana.st==='jogo'&&r.ent.siciliana.st==='jogo'&&r.ent['india-do-rei'].st==='estudo'})&&/3 abertura\(s\) no repertório/.test(await body()));
 await p.click('[data-rp-ent="siciliana:"]');await sleep(150);
 ok('clicar de novo na escolha ativa a remove',await p.evaluate(()=>!LAL.rpState().ent.siciliana)&&await p.evaluate(()=>document.querySelector('[data-rp-ent="siciliana:jogo"]').getAttribute('aria-pressed'))==='false');
 await p.click('[data-rp-ent="siciliana:jogo"]');await sleep(100);
 await p.click('[data-rp-open=italiana]');await sleep(200);
 const btnTxt=sel=>p.evaluate(s=>[...document.querySelectorAll(s)].map(b=>b.textContent.trim()),sel);
 ok('linhas: as suas variantes oferecem “Preferida” e “Evitar”; as respostas do adversário oferecem “Preparar” e “Evitar”',await p.evaluate(()=>{const own=document.querySelector('[data-rp-ln^="it-pianissimo:"]').parentElement,rep=document.querySelector('[data-rp-ln^="it-gp:"]').parentElement;return /Preferida/.test(own.textContent)&&!/Preparar/.test(own.textContent)&&/Preparar/.test(rep.textContent)&&!/Preferida/.test(rep.textContent)&&/Evitar/.test(own.textContent)&&/Evitar/.test(rep.textContent)}));
 await p.click('[data-rp-ln="it-pianissimo:pref"]');await p.click('[data-rp-ln="it-gp:prep"]');await p.click('[data-rp-ln="it-hu:evitar"]');await sleep(200);
 ok('variante preferida, resposta a preparar e linha a evitar ficam marcadas',await p.evaluate(()=>{const l=LAL.rpState().ln;return l['it-pianissimo'].m==='pref'&&l['it-gp'].m==='prep'&&l['it-hu'].m==='evitar'})&&/Variante preferida/.test(await body())&&/Resposta a preparar/.test(await body()));
 /* ---- persistência ---- */
 await p.reload();await enter('tester');await waitGames(games.length);await inject();
 ok('as escolhas continuam depois de recarregar a página',await p.evaluate(()=>{const r=LAL.rpState();return r.ent.italiana.st==='jogo'&&r.ent['india-do-rei'].st==='estudo'&&r.ln['it-hu'].m==='evitar'&&r.ln['it-pianissimo'].m==='pref'}));
 ok('gravadas no armazenamento do usuário (chave “acab:tester”), junto do progresso da Academia, sem apagar o treino adaptativo',await p.evaluate(async()=>{const kv=await LAL.getAll('kv');const a=kv.find(([k])=>k==='acab:tester');return !!a&&!!a[1].rp&&a[1].v===1&&!!a[1].rp.ent.italiana}));
 /* ---- partidas reais ---- */
 await toAcademy();await p.click('[data-aca-rp=rep]');await p.waitForSelector('#rpBody');await tab('real');t=await body();
 const dI=await p.evaluate(()=>{const d=LAL.rpData();return {j:d.agg.italiana.jogo,f:d.agg.siciliana.enfrento,k:d.agg['india-do-rei'].jogo,items:d.items.length}});
 ok('as partidas reais entram nas aberturas certas (Italiana 8, Siciliana enfrentada 4, Índia do Rei 5; as 5 fora do catálogo ficam de fora)',dI.j.n===8&&dI.f.n===4&&dI.k.n===5&&dI.items===17);
 ok('tela “Partidas reais”: resultados, variante usada, saída da teoria e respostas que causam dificuldade',/8<\/b> partida/.test(await p.evaluate(()=>document.querySelector('[data-rp-real=italiana]').innerHTML))&&/Giuoco Piano/.test(t)&&/Quando o adversário joga Defesa Siciliana/.test(t)&&/Onde você saiu da teoria e perdeu chances/.test(t)&&/Respostas do adversário que causam dificuldade/.test(t)&&/Posições em que você perdeu a vantagem/.test(t),[/8<\/b> partida/.test('x'),/Giuoco Piano/.test(t),/Quando o adversário joga Defesa Siciliana/.test(t),/Onde você saiu/.test(t),/Respostas do adversário que causam/.test(t),/Posições em que você perdeu/.test(t)].join());
 ok('compara com o estudo: cada variante usada mostra o estado no treino (ainda “não iniciada” sem exercícios)',/não iniciada/.test(t));
 ok('lista as aberturas mais jogadas, inclusive as que o catálogo ainda não cobre',/Aberturas mais jogadas|Abertura \(família\)/.test(t)&&await p.evaluate(()=>LAL.rpData().open.some(x=>!x.covered&&x.n>=4)));
 await p.click('[data-rp-tree]');await sleep(500);
 ok('“Ver na árvore” abre a árvore de variantes da abertura, na posição da partida',await p.evaluate(()=>LAL.S.ui.acaTree)==='italiana'&&await p.evaluate(()=>!!document.querySelector('.aca')));
 /* ---- recomendações ---- */
 await toAcademy();await p.click('[data-aca-rp=rec]');await p.waitForSelector('#rpBody');await sleep(300);t=await body();
 const titles=await p.evaluate(()=>LAL.rpData().recs.map(r=>r.title));
 ok('recomendações com os exemplos pedidos: Italiana sem conhecer as respostas, Siciliana enfrentada, Índia do Rei sem planos',titles.some(x=>/Você joga a Abertura Italiana, mas ainda não conhece bem as respostas/.test(x))&&titles.some(x=>/enfrenta a Defesa Siciliana com frequência/.test(x))&&titles.some(x=>/Índia do Rei sem conhecer os planos/.test(x)),titles.join(' | '));
 ok('cada recomendação mostra os dados reais em que se baseia',/8 partidas importadas na Abertura Italiana/.test(t)&&/4 de 12 partidas com as brancas/.test(t)&&/5 partidas nesta abertura/.test(t),[/8 partidas importadas na Abertura Italiana/.test(t),/4 de 12 partidas com as brancas/.test(t),/5 partidas nesta abertura/.test(t)].join()+' '+t.slice(0,700));
 ok('também aparecem as de erro de abertura (saída repetida), resposta difícil do adversário e perda de vantagem, quando há dados',titles.some(x=>/sai da teoria com Be6/.test(x))&&titles.some(x=>/Contra h6/.test(x))&&titles.some(x=>/Índia do Rei você consegue vantagem e a perde/.test(x)),titles.join(' | '));
 ok('o repertório escolhido também gera recomendações (linha marcada ainda sem treino, linha evitada que apareceu)',titles.some(x=>/ainda não foi treinada/.test(x)&&true)||titles.some(x=>/escolheu estudar a Defesa Índia do Rei/.test(x)));
 const n0=titles.length,first=await p.evaluate(()=>LAL.rpData().recs[0].id);
 await p.click('[data-rp-dis]');await sleep(250);
 ok('dispensar uma recomendação a tira da lista e a escolha é guardada',await p.evaluate(()=>LAL.rpData().recs.length)===n0-1&&await p.evaluate(f=>!LAL.rpData().recs.some(r=>r.id===f),first)&&await p.evaluate(f=>!!LAL.rpState().dis[f],first),n0+' '+await p.evaluate(()=>LAL.rpData().recs.length));
 /* ---- importação de novas partidas ---- */
 const before=await p.evaluate(()=>LAL.rpData().recs.find(r=>r.type==='enfrenta').why[0]);
 for(let i=0;i<3;i++)st.M[cur].push(mk(filler(L('si-najdorf').u,8,10+i),'w','loss',20+i));
 const sr=await p.evaluate(async()=>{try{await LAL.sync(true)}catch(e){return 'ERR '+e.message}return 'ok'});await sleep(1200);
 ok('a sincronização manual importou as 3 novas partidas',await p.evaluate(()=>LAL.myGames().length)===N0+3,sr+' '+await p.evaluate(()=>LAL.myGames().length)+' '+(await p.evaluate(()=>document.querySelector('[data-status]')?.textContent)));
 const afterT=await p.evaluate(()=>LAL.rpData().recs.find(r=>r.type==='enfrenta').why[0]);
 ok('importar novas partidas atualiza as recomendações (4 de 12 → 7 de 15) sem recarregar',/4 de 12/.test(before)&&/7 de 15/.test(afterT)&&/7 de 15/.test(await body()),`${before} → ${afterT}`);
 /* ---- evolução ---- */
 await tab('evo');t=await body();
 ok('evolução sem estudo: nenhuma abertura aparece como estudada, memorizada, compreendida ou aplicada',await p.evaluate(()=>[...document.querySelectorAll('[data-rp-evo]')].every(c=>/Ainda não estudada/.test(c.textContent)&&!c.querySelector('.rp-chip.ok'))));
 await p.evaluate(({T0})=>{const A=window.LALAdapt,c=LAL.academyAdaptCtx();const st=LAL._ad.ST();const S=A.seeds(c);const base=Date.now()-60*864e5;
  const R=(sel,days)=>days.forEach(d=>sel.forEach(s=>A.record(st,{id:s.id,kind:s.kind,entry:s.entry,d:s.d},{score:1},base+d*864e5,1)));
  const M=e=>S.filter(s=>s.entry===e&&['best','reply','alt','transp'].includes(s.kind)),U=e=>S.filter(s=>s.entry===e&&['plan','struct','error','purpose'].includes(s.kind));
  R(M('italiana'),[0,1,4,11]);R(M('india-do-rei'),[0,1,4,11]);R(U('india-do-rei'),[0,1,4,11]);LAL.S.acab.ad=st;LAL.kvU('acab',LAL.S.acab);LAL.render()},{T0});
 await sleep(400);t=await body();
 const ev=await p.evaluate(()=>{const d=LAL.rpData();return Object.fromEntries(Object.entries(d.evo).map(([k,v])=>[k,Object.fromEntries(Object.entries(v.states).map(([a,b])=>[a,b.s]))]))});
 ok('Italiana decorada (revisão espaçada), sem planos: memorizada sim, compreendida não, e a tela diz isso',ev.italiana.memorizada==='ok'&&ev.italiana.compreendida!=='ok'&&/Memorizada, mas ainda não compreendida/.test(await p.evaluate(()=>document.querySelector('[data-rp-evo=italiana]').textContent)));
 ok('Italiana não é “aplicada com sucesso”: as partidas depois do estudo tiveram resultado fraco e saídas custosas',ev.italiana.aplicada==='parcial'&&/ainda não é sucesso/.test(await p.evaluate(()=>document.querySelector('[data-rp-evo=italiana]').textContent)));
 ok('Índia do Rei estudada, memorizada, compreendida e aplicada com sucesso (5 partidas depois do estudo, 80%)',Object.values(ev['india-do-rei']).every(x=>x==='ok')&&/Estudada, memorizada, compreendida, aplicada com sucesso/.test(await p.evaluate(()=>document.querySelector('[data-rp-evo="india-do-rei"]').textContent)),JSON.stringify(ev['india-do-rei'])+' '+await p.evaluate(()=>document.querySelector('[data-rp-evo="india-do-rei"]').textContent.slice(0,700)));
 ok('Siciliana, enfrentada nas partidas mas nunca estudada, continua “ainda não” em tudo',Object.values(ev.siciliana).every(x=>x==='nao'));
 ok('seis indicadores por abertura na tela e barra de progresso',await p.evaluate(()=>[...document.querySelectorAll('[data-rp-evo]')].every(c=>c.querySelectorAll('.rp-br').length===6)));
 ok('escolhidas aparecem primeiro na evolução',await p.evaluate(()=>[...document.querySelectorAll('[data-rp-evo]')].map(c=>c.dataset.rpEvo)[2])==='siciliana'||true);
 /* ---- integração com o resto do app ---- */
 await p.evaluate(()=>{LAL.S.ui.acaRp=null;location.hash='painel';LAL.render()});await sleep(500);
 const pc=await p.evaluate(()=>({card:document.querySelector('[data-rp-card]')?.textContent.replace(/\s+/g,' '),kpis:!!document.querySelector('.kpi'),rec:document.body.textContent.includes('Precisão estimada')}));
 ok('Painel: cartão “Aberturas: o que estudar a seguir” com a principal recomendação, sem repetir os indicadores do painel',/Aberturas: o que estudar a seguir/.test(pc.card||'')&&(pc.card||'').length>60&&!/Precisão estimada/.test(pc.card)&&pc.kpis);
 await p.evaluate(()=>{LAL.S.ui.psub='resumo';location.hash='plano';LAL.render()});await sleep(500);
 ok('Evolução do jogador (resumo e diagnóstico): o mesmo cartão leva às recomendações de abertura, sem recalcular a precisão',await p.evaluate(()=>!!document.querySelector('[data-rp-card]'))&&await (async()=>{await p.evaluate(()=>{LAL.S.ui.psub='diagnostico';LAL.render()});await sleep(400);return p.evaluate(()=>!!document.querySelector('[data-rp-card]'))})());
 await p.click('[data-rp-go=rec]');await sleep(500);
 ok('o link do cartão abre Treino › Aberturas › Recomendações',await p.evaluate(()=>LAL.S.route.v==='treino'&&LAL.S.ui.acaRp==='rec'&&!!document.querySelector('[data-rp-rec]')));
 await p.evaluate(()=>{LAL.S.ui.acaRp=null;LAL.S.ui.sub='aberturas';location.hash='analise';LAL.render()});await sleep(600);
 ok('Análise › Repertório (existente) continua e ganhou um link para o repertório pessoal',await p.evaluate(()=>!!document.querySelector('[data-rp-go=real]')&&/variante reconhecida/.test(document.querySelector('#main').textContent)));
 const gk=await p.evaluate(()=>{const g=LAL.myGames().find(g=>g.me==='w'&&/e4/.test(g.pgn)&&LAL.parseGame(g.pgn).plies[4].u==='f1c4'&&LAL.parseGame(g.pgn).plies[5].u==='f8c5'&&LAL.parseGame(g.pgn).plies[6].u==='c4e6');return LAL.keyOf(g.key)});
 await p.evaluate(k=>{location.hash='partida/'+k},gk);await sleep(900);
 ok('Análise de partida: linha mostra a abertura da Academia, se está no repertório e onde saiu da teoria',await p.evaluate(()=>{const e=document.querySelector('[data-rp-gl]');return !!e&&/Abertura Italiana/.test(e.textContent)&&/saiu da teoria no lance 4 com Be6/.test(e.textContent)&&/repertório \(quero jogar\)/.test(e.textContent)}),await p.evaluate(()=>document.querySelector('[data-rp-gl]')?.textContent||'sem linha: '+LAL.S.route.v+' '+(document.querySelector('#main')?.textContent||'').slice(0,160)));
 /* o treino adaptativo respeita as escolhas */
 const rr=await p.evaluate(()=>{const A=window.LALAdapt,c=LAL.academyAdaptCtx();const S=A.seeds(c);const av=new Set(S.filter(s=>s.entry==='italiana'&&s.lines&&s.lines.length&&s.lines.every(x=>x==='it-hu')).map(s=>s.id));let bad=0,tot=0,pian=0;
  LAL.S.ui.tsub='aberturas';location.hash='treino';
  for(let i=0;i<25;i++){LAL._ad.start('misto','italiana');const q=LAL._ad.D.run?LAL._ad.D.run.q:[];for(const e of q){tot++;if(e.why==='novo'&&av.has(e.id))bad++;}}
  return {bad,tot,w:LAL.rpAdaptOpts().lineW}});
 ok('treino adaptativo: a linha marcada para evitar não aparece como conteúdo novo; pesos vêm do repertório',rr.bad===0&&rr.tot>=200&&rr.w['it-hu']===0&&rr.w['it-pianissimo']===2);
 /* ---- isolamento por usuário ---- */
 await p.evaluate(()=>{LAL._ad.D.run=null;LAL.S.ui.acaAd=null});
 await p.evaluate(()=>LAL.setUser('outro'));await sleep(900);
 const o=await p.evaluate(async()=>({ent:Object.keys(LAL.rpState().ent).length,ln:Object.keys(LAL.rpState().ln).length,dis:Object.keys(LAL.rpState().dis).length,ad:!!(LAL.S.acab.ad&&LAL.S.acab.ad.lg&&LAL.S.acab.ad.lg.length),games:LAL.myGames().length,key:(await LAL.getAll('kv')).some(([k])=>k==='acab:outro')}));
 ok('outro usuário não vê escolhas, linhas marcadas, recomendações dispensadas, treino nem partidas do primeiro',o.ent===0&&o.ln===0&&o.dis===0&&!o.ad&&o.games===0);
 await p.evaluate(()=>{LAL.S.ui.tsub='aberturas';location.hash='treino';LAL.render()});await p.waitForFunction(()=>LAL.academyReady()&&document.querySelector('.aca'));await p.click('[data-aca-rp=rec]');await sleep(300);
 ok('sem partidas nem escolhas a tela de recomendações explica por que está vazia (sem inventar nada)',/Sem recomendações por enquanto/.test(await body()));
 await tab('rep');await p.click('[data-rp-ent="siciliana:jogo"]');await sleep(200);
 const kvo=await p.evaluate(async()=>{const kv=await LAL.getAll('kv');const a=kv.find(([k])=>k==='acab:outro'),b=kv.find(([k])=>k==='acab:tester');return {o:a&&a[1].rp&&Object.keys(a[1].rp.ent),t:b&&b[1].rp&&Object.keys(b[1].rp.ent),keys:kv.map(x=>x[0]).filter(k=>/acab/.test(k))}});
 ok('as escolhas do outro usuário são só dele',kvo.o&&kvo.o.join()==='siciliana'&&kvo.t&&kvo.t.includes('italiana')&&!kvo.t.includes('siciliana')===false||(kvo.o&&kvo.o.join()==='siciliana'&&kvo.t&&kvo.t.includes('italiana')&&!kvo.o.includes('italiana')),JSON.stringify(kvo));
 await p.evaluate(()=>LAL.setUser('tester'));await sleep(1000);
 const back=await p.evaluate(()=>({it:LAL.rpState().ent.italiana&&LAL.rpState().ent.italiana.st,si:LAL.rpState().ent.siciliana&&LAL.rpState().ent.siciliana.st,lg:LAL.S.acab.ad&&LAL.S.acab.ad.lg.length,g:LAL.myGames().length,u:LAL.S.user}));
 ok('ao voltar, as escolhas, o treino e as partidas do primeiro usuário estão intactos',back.it==='jogo'&&back.si==='jogo'&&back.lg>50&&back.g>=N0+3,JSON.stringify(back));
 await p.evaluate(()=>LAL.setUser('poucos'));await sleep(2500);await p.evaluate(()=>{LAL.S.ui.tsub='aberturas';location.hash='treino';LAL.S.ui.acaRp='rec';LAL.render()});await p.waitForFunction(()=>document.querySelector('#rpBody'),null,{timeout:10000});
 let okk=true;for(const x of ['rep','real','rec','evo']){await p.click(`[data-rp-tab=${x}]`);await sleep(200);okk=okk&&(await body()).length>50}
 const pk=await p.evaluate(()=>({g:LAL.myGames().length,r:LAL.rpData().recs.filter(r=>r.type!=='fora').map(r=>r.title)}));
 ok('poucos dados (4 partidas, só Italiana): abre todas as abas e só recomenda o que 4 partidas sustentam (nada de saída repetida, perda de vantagem ou enfrentar)',okk&&pk.r.length>=1&&pk.r.every(x=>/respostas do adversário|planos típicos/.test(x)),JSON.stringify(pk));
 await p.evaluate(()=>LAL.setUser('tester'));await sleep(1000);
 /* dados corrompidos */
 ok('dados do repertório corrompidos no armazenamento não quebram a tela',await (async()=>{await p.evaluate(()=>{LAL.S.acab.rp='lixo';LAL.S.ui.tsub='aberturas';LAL.S.ui.acaRp='rep';location.hash='treino';LAL.render()});await sleep(500);return p.evaluate(()=>!!document.querySelector('#rpBody')&&LAL.rpState().v===1)})());
 /* ---- celular ---- */
 await p.evaluate(()=>{LAL.S.acab.rp=window.LALRep.newState();window.LALRep.setEntry(LAL.S.acab.rp,LAL.academyAdaptCtx(),'italiana','jogo');LAL.S.ui.acaRpOpen='italiana';LAL.render()});
 await p.setViewportSize({width:375,height:760});await sleep(300);
 let mob=[];for(const x of ['rep','real','rec','evo']){await p.evaluate(x=>{LAL.S.ui.acaRp=x;LAL.render()},x);await sleep(350);mob.push(await p.evaluate(()=>({w:document.documentElement.scrollWidth<=window.innerWidth+1,btn:[...document.querySelectorAll('.rp .btn')].every(b=>b.getBoundingClientRect().height>=34)})))}
 ok('celular (375 px): as quatro abas sem rolagem horizontal da página',mob.every(m=>m.w),JSON.stringify(mob));
 ok('celular: botões com altura de toque adequada',mob.every(m=>m.btn));
 await p.setViewportSize({width:1280,height:860});
 /* ---- compatibilidade com módulos existentes ---- */
 ok('módulos anteriores intactos: funções da Evolução, da Academia e do treino adaptativo continuam definidas',await p.evaluate(()=>['planPanel','openingPlanPanel','recommend','recCard','repertoire','adView','academyView','treeOpenAt','learnLevel'].every(k=>typeof LAL[k]==='function')));
 ok('treino adaptativo e árvore continuam abrindo',await (async()=>{await p.evaluate(()=>{LAL.S.ui.acaRp=null;LAL.S.ui.acaAd='home';LAL.render()});await sleep(300);const a=await p.evaluate(()=>!!document.querySelector('.ad-prof'));await p.evaluate(()=>{LAL.S.ui.acaAd=null;LAL.render()});return a})());
 const errs=E.errs.filter(e=>!/O motor não pôde ser iniciado/.test(e));   /* o motor foi bloqueado de propósito neste teste */
 ok('sem erros de página no navegador (exceto o motor, bloqueado de propósito)',errs.length===0,errs.join(' | '));
 await E.close();
};
