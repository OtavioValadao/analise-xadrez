// Aberturas e variantes (núcleo de aprendizado, etapa 2): base de aberturas carregada e citada, reconhecimento
// pela posição (inclusive transposição), repertório com aviso de amostra pequena, saída da linha, treino da
// linha (acerto, erro, nova tentativa, seta depois de dois erros), experimentar e voltar ao ponto de decisão,
// profundidade por nível, falha do motor sem efeito no domínio, domínio em dias diferentes, ligação com a
// trilha, isolamento entre usuários e queda para o resumo antigo quando a base não carrega.
// Partidas extras são injetadas só em memória (nada é gravado) e a página é recarregada quando preciso.
const {setup,reporter,sleep,onboard,playSq}=require('./lib/common.js');
const ok=reporter('openings');
(async()=>{
 const E=await setup({port:8798,ctxOpts:{serviceWorkers:'block'}});const {p}=E;
 await onboard(p,E.url,{depth:8});
 const toRep=async()=>{await p.evaluate(()=>{LAL.S.ui.sub='aberturas';location.hash='analise';LAL.render()});await sleep(300)};

 /* base indisponível: o resumo antigo continua funcionando, com aviso e nova tentativa */
 await p.route('**/data/openings.json',r=>r.fulfill({status:503,body:'indisponível'}));
 await toRep();await p.waitForFunction(()=>LAL.openingsFailed(),null,{timeout:10000});await sleep(200);
 const fb=await p.evaluate(()=>({txt:document.querySelector('#main').textContent,retry:!!document.querySelector('[data-op-retry]'),table:!!document.querySelector('#main table, #main .card')}));
 ok('base de aberturas indisponível: mostra o resumo por família, com aviso e “Tentar de novo”',fb.retry&&fb.table&&/não carregou/.test(fb.txt),fb.txt.replace(/\s+/g,' ').slice(0,120));
 await p.unroute('**/data/openings.json');
 await p.click('[data-op-retry]');await p.waitForFunction(()=>LAL.openingsReady(),null,{timeout:15000});await sleep(300);

 /* base carregada e citada */
 const meta=await p.evaluate(()=>({m:LAL.openingsMeta(),src:document.querySelector('#main').textContent}));
 ok('base carregada com origem, licença, data e versão registradas',meta.m&&meta.m.count>3000&&/CC0/.test(meta.m.license)&&/^\d{4}-\d\d-\d\d$/.test(meta.m.fetched)&&!!meta.m.rev,JSON.stringify(meta.m));
 ok('a tela cita a fonte e a licença dos nomes e lances',/base de aberturas do Lichess/.test(meta.src)&&/CC0/.test(meta.src));

 /* reconhecimento: pela posição, inclusive por transposição; pega a posição nomeada mais profunda */
 const rc=await p.evaluate(()=>{const R=(pgn,me='w')=>{const r=LAL.recognizeOpening({key:'t|'+pgn,pgn,me});return r&&{n:r.line.n,ply:r.ply,dev:r.dev&&{i:r.dev.i,mine:r.dev.mine,san:r.dev.san,alts:r.dev.alts.length}}};
  return {a:R('1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. Nf3 Be7 5. Bg5 h6'),b:R('1. Nf3 d5 2. d4 Nf6 3. c4 e6 4. Nc3 a6'),it:R('1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 4. Ng5 d5 5. exd5 Nxd5 6. a3'),none:R('1. h4 h5 2. Rh3 Rh6 3. Ra3'.replace('Ra3','Rg3'))}});
 ok('transposição: ordens de lances diferentes que chegam à mesma posição recebem a mesma variante',rc.b&&/Queen's Gambit Declined/.test(rc.b.n)&&rc.b.ply===7,JSON.stringify(rc.b));
 ok('reconhece a posição nomeada mais profunda alcançada',rc.it&&/Two Knights Defense, Knight Attack, Normal Variation/.test(rc.it.n)&&rc.it.ply===8,JSON.stringify(rc.it));
 ok('saída da linha: segue os lances intermediários da base (5.exd5 Nxd5 não contam como saída) e aponta o lance e o lado de quem saiu',rc.it&&rc.it.dev&&rc.it.dev.san==='a3'&&rc.it.dev.i===10&&rc.it.dev.mine===true&&rc.it.dev.alts>0,JSON.stringify(rc.it&&rc.it.dev));

 /* repertório com as partidas analisadas */
 await toRep();
 const rp=await p.evaluate(()=>{const R=LAL.repertoire('w');return {rows:R.rows.length,known:R.known,total:R.total,small:R.rows.filter(r=>r.n<LAL.MIN.open).length,txt:document.querySelector('#main').textContent,btn:document.querySelectorAll('[data-op]').length,stats:R.rows.slice(0,3).map(r=>[r.name,r.n,Math.round(r.sc)])}});
 ok('repertório por cor e variante, com frequência e resultado',rp.rows>0&&rp.known>0&&rp.known<=rp.total&&rp.btn>0,JSON.stringify(rp.stats));
 ok('amostra pequena sinalizada e aviso contra conclusão causal pelo resultado',(!rp.small||/amostra pequena/.test(rp.txt))&&/não mostra, sozinho, que ela é boa ou ruim/.test(rp.txt));
 const nb=await p.evaluate(()=>{LAL.S.ui.repCor='b';LAL.render();return {pressed:document.querySelector('[data-rep=b]').getAttribute('aria-pressed'),rows:LAL.repertoire('b').rows.length}});
 ok('troca para as pretas',nb.pressed==='true'&&nb.rows>=0);

 /* partida injetada: saiu da linha com um lance ruim → aparece em “onde suas partidas saíram da linha” */
 const inj=await p.evaluate(()=>{const S=LAL.S;S.ui.repCor='w';const pgn='[White "tester"]\n[Black "x"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 4. Ng5 d5 5. exd5 Nxd5 6. a3 Nxa3 *'.replace(' Nxa3','');
  const g={key:'tester|inj1',id:'inj1',user:'tester',ts:Date.now(),cls:'blitz',tc:'180',rated:true,me:'w',res:'loss',how:'',opp:'x',oelo:1500,elo:1500,opening:'Italian',pgn};S.games.set(g.key,g);
  const P=LAL.parseGame(pgn);const ev=P.plies.map(()=>40);ev.push(40);ev[10]=60;ev[11]=-250;
  S.ana.set(g.key,{schema:LAL.SCHEMA,ev,best:P.plies.map(x=>x.u),sum:{phase:{o:{n:6,acc:500,b:0,m:0,i:0},m:{n:0,acc:0,b:0,m:0,i:0},e:{n:0,acc:0,b:0,m:0,i:0}},errs:[],evalOpen:-250}});
  const R=LAL.repertoire('w');const row=R.rows.find(r=>r.G.some(x=>x.key===g.key));return row&&{name:row.name,k:row.line.k,bad:row.badDev,dev:row.devs.filter(d=>d.g.key===g.key).map(d=>({i:d.d.i,drop:Math.round(d.drop)}))}});
 ok('lance ruim ao sair da linha é contado no repertório (queda da chance de vencer)',inj&&inj.dev.length&&inj.dev[0].drop>=10&&inj.bad>=1,JSON.stringify(inj));
 await p.evaluate(k=>{LAL.S.ui.opSel=k;LAL.render()},inj.k);await sleep(300);
 const sv=await p.evaluate(()=>({t:document.querySelector('.op-study').textContent,b:!!document.querySelector('#opbd .cb'),mv:document.querySelectorAll('#opmv [data-op-ply]').length}));
 ok('estudo da variante: tabuleiro, lances da linha e onde a sua partida saiu, com base e motor identificados',sv.b&&sv.mv>0&&/Onde suas partidas saíram da linha/.test(sv.t)&&/Você jogou Peão de a2 para a3/.test(sv.t)&&/Base:|A base não continua/.test(sv.t)&&/Motor:/.test(sv.t),sv.t.replace(/\s+/g,' ').slice(0,200));

 /* profundidade por nível */
 const rating=r=>p.evaluate(r=>{LAL.S.stats={chess_blitz:{last:{rating:r}},chess_rapid:{last:{rating:r}},chess_bullet:{last:{rating:r}}}},r);
 const pickLine=name=>p.evaluate(n=>{const D=LAL._opdb();const l=D.lines.filter(x=>x.n===n).sort((a,b)=>b.u.length-a.u.length)[0];LAL.S.ui.repCor='w';LAL.S.ui.opSel=l.k;LAL._op.l=null;LAL.render();return {k:l.k,len:l.u.length}},name);
 await rating(600);let L=await pickLine('Ruy Lopez: Closed');await sleep(200);
 const d0=await p.evaluate(()=>({n:document.querySelectorAll('#opmv [data-op-ply]').length,more:/níveis mais altos/.test(document.querySelector('#opmv').textContent)}));
 await rating(2200);await p.evaluate(()=>{LAL._op.l=null;LAL.render()});await sleep(200);
 const d2=await p.evaluate(()=>document.querySelectorAll('#opmv [data-op-ply]').length);
 const lv2=await p.evaluate(()=>LAL.learnLevel().abe.lv);
 ok('profundidade da linha depende do nível: menos lances para iniciante, mais para níveis acima',d0.n===8&&d0.more&&lv2>0&&d2===Math.min(L.len,[8,14,40][lv2]),JSON.stringify({ini:d0,avc:d2,lv2,len:L.len}));
 await rating(1200);

 /* treino da linha: você joga o seu lado, o adversário responde sozinho */
 L=await pickLine('Italian Game: Two Knights Defense');await sleep(200);
 const line=await p.evaluate(()=>LAL._op.l.u);
 await p.click('[data-op-mode=treino]');await sleep(150);
 const st=()=>p.evaluate(()=>({i:LAL._op.i,miss:LAL._op.miss,clean:LAL._op.clean,mode:LAL._op.mode,ar:(LAL._op.B.st.arrows||[]).length,q:document.querySelector('#opq').textContent}));
 await playSq(p,'#opbd',line[0]);await sleep(700);let s=await st();
 ok('treino: lance certo aceito e o adversário responde sozinho',s.i===2&&s.miss===0&&/lance da linha/.test(s.q),JSON.stringify(s));
 /* erro: avisa, volta ao ponto de decisão e permite nova tentativa; seta depois de dois erros */
 const wrong=await p.evaluate(()=>{const ch=new Chess();LAL._op.l.u.slice(0,LAL._op.i).forEach(u=>ch.move({from:u.slice(0,2),to:u.slice(2,4)}));const want=LAL._op.l.u[LAL._op.i];return ch.moves({verbose:true}).map(m=>m.from+m.to).filter(u=>u!==want&&u!=='b1c3'&&u!=='d2d4').slice(0,2)});
 await playSq(p,'#opbd',wrong[0]);await sleep(1100);s=await st();
 const fenBack=await p.evaluate(()=>{const ch=new Chess();LAL._op.l.u.slice(0,LAL._op.i).forEach(u=>ch.move({from:u.slice(0,2),to:u.slice(2,4)}));return LAL._op.B.fen.split(' ')[0]===ch.fen().split(' ')[0]});
 ok('lance errado: avisa que não é o lance da linha e devolve a posição do ponto de decisão',s.i===2&&s.miss===1&&!s.clean&&/não é o (lance )?d/.test(s.q)&&fenBack&&s.ar===0,JSON.stringify(s));
 await playSq(p,'#opbd',wrong[1]);await sleep(1100);s=await st();
 ok('depois de dois erros, a seta mostra o lance da linha',s.miss===2&&s.ar===1);
 /* experimentar a partir do ponto de decisão e voltar */
 await p.click('#opctl [data-op-mode=explorar]');await sleep(150);
 await p.evaluate(()=>{LAL._op.eng={ready:Promise.resolve(),go:()=>Promise.reject(new Error('teste')),restart:()=>Promise.reject(new Error('teste'))}});
 await playSq(p,'#opbd',wrong[0]);await sleep(900);
 const ex=await p.evaluate(()=>({mode:LAL._op.mode,n:LAL._op.ex&&LAL._op.ex.line.length,ev:document.querySelector('#opev')?.textContent||''}));
 ok('experimentar: joga uma alternativa no tabuleiro',ex.mode==='explorar'&&ex.n===1,JSON.stringify(ex));
 ok('falha do motor ao avaliar: aviso claro, sem quebrar o estudo',/Não foi possível avaliar/.test(ex.ev),ex.ev);
 await p.click('[data-op-x=back]');await sleep(200);s=await st();
 ok('“Voltar ao ponto de decisão” retoma o treino no mesmo lance, sem recomeçar',s.mode==='treino'&&s.i===2&&s.miss===2,JSON.stringify(s));
 /* termina a linha */
 for(let k=0;k<20;k++){s=await st();const N=await p.evaluate(()=>Math.min(LAL._op.l.u.length,[8,14,40][LAL.learnLevel().abe.lv]));if(s.i>=N)break;const u=line[s.i];await playSq(p,'#opbd',u);await sleep(750)}
 const fin=await p.evaluate(k=>({q:document.querySelector('#opq').textContent,rep:LAL.S.rep[k],M:LAL.openingMastery(LAL._op.l),i:LAL._op.i,mode:LAL._op.mode,k,lk:LAL._op.l.k,keys:Object.keys(LAL.S.rep||{})}),L.k);
 if(!fin.rep)console.log('DEP',JSON.stringify(fin),JSON.stringify(await st()));
 ok('linha completa com ajuda: registrada sem contar como execução limpa',!!fin.rep&&fin.rep.runs.length===1&&fin.rep.runs[0].clean===false&&/Linha completa/.test(fin.q)&&fin.M.st==='estudo',JSON.stringify(fin.rep));
 ok('falha do motor não entra no registro da linha',!!fin.rep&&fin.rep.runs.every(r=>'clean' in r&&!('engine' in r)));
 /* domínio: duas execuções limpas em dias diferentes */
 await p.click('[data-op-mode=treino]');await sleep(150);
 for(let k=0;k<20;k++){s=await st();const N=await p.evaluate(()=>Math.min(LAL._op.l.u.length,[8,14,40][LAL.learnLevel().abe.lv]));if(s.i>=N)break;if(await p.evaluate(()=>LAL._op.l.u.length)&&s.i%2===1){await sleep(600);continue}await playSq(p,'#opbd',line[s.i]);await sleep(750)}
 const m1=await p.evaluate(()=>LAL.openingMastery(LAL._op.l));
 const m2=await p.evaluate(k=>{const R=LAL.S.rep[k];R.runs.unshift({t:Date.now()-2*864e5,clean:true,len:8});return LAL.openingMastery(LAL._op.l)},L.k);
 ok('execução limpa num dia só não dá domínio; em dois dias diferentes, sim',m1.st==='desenv'&&m1.clean===1&&m2.st==='dominado',JSON.stringify({m1,m2}));
 ok('progresso das linhas guardado por usuário (chave rep)',await p.evaluate(()=>{return LAL.S.rep&&Object.keys(LAL.S.rep).length>0}));

 /* exercícios das suas partidas nesta abertura */
 const exr=await p.evaluate(()=>{const R=LAL.repertoire('w');for(const r of R.rows){LAL.S.ui.opSel=r.line.k;LAL._op.l=null;LAL.render();const b=document.querySelector('[data-op-ex]');if(b)return {k:r.line.k}}return null});
 if(exr){await p.click('[data-op-ex]');await sleep(700);const t=await p.evaluate(()=>({h:location.hash,c:LAL._dbg.TR.set&&LAL._dbg.TR.set.c,ids:LAL._dbg.TR.set&&LAL._dbg.TR.set.ids.length,lab:document.querySelector('.mesa-k')?.textContent||''}));
  ok('exercícios com posições das suas partidas nesta abertura abrem na mesa, ligados ao tema de repertório',/treino/.test(t.h)&&t.c==='abe_repert'&&t.ids>0&&/Abertura/.test(t.lab),JSON.stringify(t))}
 else ok('exercícios com posições das suas partidas nesta abertura (nenhuma variante com posições no banco desta amostra)',true,'sem posições');

 /* ligação com a trilha */
 await p.evaluate(()=>{LAL.S.ui.psub='trilha';LAL.S.ui.concept='abe_repert';location.hash='plano';LAL.render()});await sleep(400);
 const tl=await p.evaluate(()=>({t:document.querySelector('.learn-c').textContent,n:document.querySelectorAll('.learn-c [data-op]').length}));
 ok('trilha: o tema de repertório leva ao estudo das variantes mais jogadas',tl.n>0&&/Estudar a linha/.test(tl.t),String(tl.n));
 await p.click('.learn-c [data-op]');await sleep(500);
 ok('abrir a variante pela trilha vai para o estudo com tabuleiro',await p.evaluate(()=>location.hash.includes('analise')&&!!document.querySelector('.op-study #opbd .cb')));

 /* celular: sem rolagem horizontal no estudo */
 await p.setViewportSize({width:360,height:740});await sleep(300);
 const ov=await p.evaluate(()=>{document.querySelectorAll('.op-study details').forEach(d=>d.open=true);const cw=document.documentElement.clientWidth;const out=[...document.querySelectorAll('.op-study *')].filter(e=>e.getBoundingClientRect().right>cw+1).map(e=>e.className||e.tagName).slice(0,3);return {sw:document.documentElement.scrollWidth,cw,out,bw:document.querySelector('#opbd .cb').getBoundingClientRect().width}});
 ok('celular (360 px): estudo sem rolagem horizontal e tabuleiro legível',ov.sw<=ov.cw+1&&!ov.out.length&&ov.bw>=240,JSON.stringify(ov));
 await p.setViewportSize({width:1280,height:860});

 /* isolamento: outro usuário não vê as linhas treinadas nem as partidas do anterior */
 await p.evaluate(()=>LAL.setUser('poucos'));await p.waitForFunction(()=>LAL.S.user==='poucos'&&!LAL.isSyncing(),null,{timeout:60000});await sleep(1500);
 const iso=await p.evaluate(()=>({rep:Object.keys(LAL.S.rep||{}).length,games:['w','b'].every(c=>LAL.repertoire(c).rows.every(r=>r.G.every(g=>g.user==='poucos')))}));
 ok('isolamento entre usuários: linhas treinadas e repertório separados',iso.rep===0&&iso.games,JSON.stringify(iso));
 await p.evaluate(()=>LAL.setUser('tester'));await p.waitForFunction(()=>LAL.S.user==='tester'&&LAL.analysed().length>0,null,{timeout:60000});await sleep(500);
 ok('de volta ao primeiro usuário, o progresso das linhas continua lá',await p.evaluate(k=>!!(LAL.S.rep&&LAL.S.rep[k]),L.k));
 ok('sem erros de console',!E.errs.length,E.errs.slice(0,3).join(' | '));
 const f=ok.done();await E.close();process.exit(f?1:0);
})().catch(e=>{console.log('ERRO',e);process.exit(1)});
