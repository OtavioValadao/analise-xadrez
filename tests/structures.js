// Etapa 4 (v3.6): estruturas de peões e colunas no meio-jogo, e novos finais teóricos.
// - reconhecimento por regra em posições conhecidas (peão isolado, dobrado, passado, colunas, posto avançado);
// - o treinador usa a estrutura na explicação do melhor lance e no motivo do exercício;
// - conceitos novos da trilha só pegam posições das partidas em que o melhor lance tem o motivo;
// - cada posição nova da academia é legal e conferida com o Stockfish (vitória para quem deve ganhar,
//   empate para quem defende, e o erro típico da defesa realmente perde);
// - progresso salvo de lições antigas continua valendo.
const {setup,reporter,sleep,onboard,playSq}=require('./lib/common.js');
const ok=reporter('structures');
(async()=>{
 const E=await setup({port:8799,ctxOpts:{serviceWorkers:'block'}});const {p}=E;
 await onboard(p,E.url,{depth:8});

 /* 1. reconhecimento em posições conhecidas */
 const R=await p.evaluate(()=>{
  const S=LAL.pawnStruct('r1bq1rk1/pp2bppp/2n2n2/3p4/3P4/2NB1N2/PP3PPP/R1BQ1RK1 w - - 0 10');
  const m=(f,u)=>LAL.structMove(f,u)||{};
  return {
   iqp:[S.w.isolated.join(),S.b.isolated.join(),S.open.join(),LAL.iqp(S,'w'),S.w.islands],
   dbl:LAL.pawnStruct('rnbqkbnr/ppp2ppp/8/4P3/4P3/8/PPP2PPP/RNBQKBNR b KQkq - 0 3').w.doubled.join(),
   pas:[LAL.pawnStruct('8/p7/8/2P5/8/8/8/K6k w - - 0 1').w.passed.join(),LAL.pawnStruct('8/8/1p6/kPP5/8/8/8/K7 w - - 0 1').w.passed.join()],
   push:m('8/5k2/8/3P4/8/8/5K2/8 w - - 0 1','d5d6').pushPassed,
   made:m('8/8/1p6/kPP5/8/8/8/K7 w - - 0 1','c5c6').newPassed,
   block:m('8/4k3/8/3P4/8/8/5K2/8 b - - 0 1','e7d6').blockPassed,
   open:m('r5k1/pp3ppp/8/8/8/8/PP3PPP/4R1K1 w - - 0 1','e1d1').rookOpen,
   semi:m('r5k1/pp3ppp/8/8/3p4/2P5/PP3PPP/4R1K1 w - - 0 1','e1e7').rookOpen||null,
   post:m('r1bqkb1r/1p3ppp/p1np1n2/4p3/4P3/N1N5/PPP2PPP/R1BQKB1R w KQkq - 0 8','c3d5').outpost,
   notPost:m('r4rk1/pp3ppp/3p4/2pPp3/2P1P3/2N5/PP3PPP/R4RK1 w - - 0 1','c3b5').outpost||null,
   isoBlock:(m('r1bq1rk1/pp2bppp/2n1pn2/8/3P4/2NB1N2/PP3PPP/R1BQ1RK1 b - - 0 10','f6d5').isoTarget||{}).how,
   weak:m('rnbqkbnr/ppp2ppp/8/3pp3/3PP3/8/PPP2PPP/RNBQKBNR w KQkq - 0 3','d4e5').weak,
   none:Object.keys(m('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1','g1f3')).filter(k=>m('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1','g1f3')[k]).join()
  }});
 ok('isolado da dama dos dois lados, colunas abertas e ilhas',R.iqp[0]==='d4'&&R.iqp[1]==='d5'&&R.iqp[2]==='c,e'&&R.iqp[3]===true&&R.iqp[4]===3,JSON.stringify(R.iqp));
 ok('peões dobrados e passados',R.dbl==='e'&&R.pas[0]==='c5'&&R.pas[1]==='',`${R.dbl} · ${R.pas.join('/')} (peão vizinho à frente impede)`);
 ok('lance: avança passado, cria passado, bloqueia o passado adversário',R.push===true&&R.made==='c6'&&R.block==='d5',JSON.stringify([R.push,R.made,R.block]));
 ok('lance: torre na coluna aberta; torre que só anda na mesma coluna não conta',R.open==='aberta'&&R.semi===null,JSON.stringify([R.open,R.semi]));
 ok('posto avançado só quando nenhum peão adversário pode atacar a casa',R.post==='d5'&&R.notPost===null,JSON.stringify([R.post,R.notPost]));
 ok('bloqueio do peão isolado e fraqueza criada na própria estrutura',R.isoBlock==='bloqueio'&&R.weak&&R.weak.dbl===true,JSON.stringify([R.isoBlock,R.weak]));
 ok('lance comum de abertura não ganha rótulo de estrutura',R.none==='',R.none);

 /* 2. o treinador usa a estrutura: motivo, ideia do melhor lance e dica */
 const T=await p.evaluate(()=>{
  const o={fen:'r1bq1rk1/pp2bppp/2n1pn2/8/3P4/2NB1N2/PP3PPP/R1BQ1RK1 b - - 0 10',bu:'f6d5',u:'a7a6',best:'Nd5',mv:'a6',drop:12,ph:'m',tags:[]};
  const X=LAL.explainMove(o);
  const o2={fen:'r5k1/pp3ppp/8/8/8/8/PP3PPP/4R1K1 w - - 0 1',bu:'e1d1',u:'g1f1',ph:'m',tags:[]};
  return {mo:LAL.motifs(o.fen,o.bu),idea:X.idea,mot:X.motifs,names:X.motifs.map(m=>LAL.MOTIF[m]),h:LAL.hint(o2,1),idea2:LAL.explainMove(o2).idea,pt:LAL.posText('8/p7/8/2P5/8/8/8/K6k w - - 0 1',{cp:300},'w')}});
 ok('motivos de estrutura com nome legível',T.mo.includes('isolado')&&T.mo.includes('posto')&&T.names.every(Boolean),JSON.stringify(T.names));
 ok('ideia do melhor lance explica o bloqueio do peão isolado',/bloquear o peão isolado/.test(T.idea),T.idea);
 ok('dica e ideia da torre na coluna aberta',/coluna sem peões/.test(T.h)&&/coluna aberta/.test(T.idea2),`${T.h} | ${T.idea2}`);

 ok('explorar: a descrição da posição traz a estrutura',/<b>Estrutura<\/b><span>Peão passado seu em c5/.test(T.pt),T.pt.replace(/<[^>]+>/g,' ').slice(0,160));

 /* 3. conceitos novos da trilha: só posições das suas partidas em que o melhor lance tem o motivo */
 const C=await p.evaluate(()=>{
  const ids=['mei_passado','mei_fraquezas','mei_colunas','mei_posto','mei_isolado'];const B=LAL.learnBank();
  const need={mei_passado:'passado',mei_colunas:'coluna',mei_posto:'posto',mei_isolado:'isolado'};
  return ids.map(id=>{const c=LAL.CURRICULUM.find(x=>x.id===id);if(!c)return {id,miss:true};const L=B.filter(p=>{try{return c.m(p)}catch(e){return 'erro'}});
   const bad=L.filter(p=>{if(id==='mei_fraquezas'){const s=LAL.structMove(p.o.fen,p.o.u);return p.src!=='erro'||!s||!s.weak}return !LAL.motifs(p.o.fen,p.o.bu).includes(need[id])});
   return {id,n:L.length,bad:bad.length,err:L.some(x=>x==='erro'),f:c.f,tema:c.tema,M:LAL.conceptMastery(id).st}})});
 ok('cinco conceitos de estrutura no currículo, no meio-jogo',C.every(c=>!c.miss&&c.f==='mei'&&c.tema==='Estrutura'),JSON.stringify(C.map(c=>c.id)));
 ok('material vem do banco de posições, sem posição fora do critério',C.every(c=>!c.bad&&!c.err),C.map(c=>`${c.id}:${c.n}`).join(' '));
 ok('as partidas de teste têm material para ao menos um tema de estrutura',C.some(c=>c.n>0),C.map(c=>`${c.id}:${c.n}`).join(' '));
 ok('sem exercícios feitos, os temas novos começam como não estudados',C.every(c=>c.M==='novo'),C.map(c=>c.M).join());

 /* 4. novas posições da academia: legais e conferidas com o Stockfish */
 const L=await p.evaluate(()=>LAL.ALL_L.filter(l=>['c1','c2','b1','b2'].includes(l.id)).map(l=>({id:l.id,fen:l.fen,goal:l.goal,side:l.side||'w',max:l.max,track:l.track,como:l.como.length,valid:new Chess().validate_fen(l.fen).valid,turn:l.fen.split(' ')[1]})));
 ok('quatro posições novas em duas trilhas',L.length===4&&new Set(L.map(l=>l.track)).size===2,L.map(l=>l.id+':'+l.track).join(' '));
 ok('FEN legal, vez de quem treina e dicas de como fazer',L.every(l=>l.valid&&l.turn===l.side&&l.como>=3),JSON.stringify(L.map(l=>[l.id,l.valid,l.turn,l.side])));
 const V=await p.evaluate(async()=>{
  const eng=new LAL.Engine();await eng.ready;const out={};
  const ev=async(fen,side)=>{const r=await eng.go(fen,22,60000);const stm=fen.split(' ')[1];const s=stm===side?1:-1;return r.t==='mate'?{mate:r.v*s}:{cp:r.v*s}};
  for(const l of LAL.ALL_L.filter(l=>['c1','c2','b1','b2'].includes(l.id)))out[l.id]=await ev(l.fen,l.side||'w');
  /* o erro típico da defesa perde: o rei sai do quadrado / sai do canto */
  const after=(fen,u)=>{const c=new Chess(fen);c.move({from:u.slice(0,2),to:u.slice(2,4)});return c.fen()};
  out.c1x=await ev(after('8/8/8/8/1P3k2/8/8/7K b - - 0 1','f4g4'),'b');
  out.b2x=await ev(after('1k6/8/1K6/P7/8/8/8/2B5 b - - 0 1','b8c8'),'b');
  eng.kill();return out});
 const win=e=>e.mate>0||e.cp>=300,draw=e=>e.mate==null&&e.cp>=-100,lost=e=>e.mate<0||e.cp<=-300;
 ok('regra do quadrado: com o rei entrando no quadrado, o motor vê empate',draw(V.c1),JSON.stringify(V.c1));
 ok('regra do quadrado: se o rei sai do quadrado, perde',lost(V.c1x),JSON.stringify(V.c1x));
 ok('peão passado afastado: vitória para quem treina',win(V.c2),JSON.stringify(V.c2));
 ok('bispo da cor certa: vitória para quem treina',win(V.b1),JSON.stringify(V.b1));
 ok('bispo da cor errada: no canto o motor vê empate',draw(V.b2),JSON.stringify(V.b2));
 ok('bispo da cor errada: saindo do canto, perde',lost(V.b2x),JSON.stringify(V.b2x));

 /* 5. trilha: conceitos de final novos, progresso antigo preservado */
 const F=await p.evaluate(()=>{const S=LAL.S;const d=Date.now();
  ['m1','m2','m3'].forEach(id=>S.acad[id]={done:true,tries:1,w:[d-2*864e5,d]});
  return {mates:LAL.conceptMastery('fin_mates').st,cor:LAL.conceptMastery('fin_corrida').st,men:LAL.conceptMastery('fin_menores').st,
   les:['fin_corrida','fin_menores'].map(id=>LAL.CURRICULUM.find(c=>c.id===id).lessons.join()).join('|'),
   old:['fin_mates','fin_peoes','fin_torres'].map(id=>LAL.CURRICULUM.find(c=>c.id===id).lessons.join()).join('|')}});
 ok('lições antigas mantêm os mesmos ids, e o domínio delas continua contando',F.old==='m1,m2,m3|p1,p2,p3|r1,r2'&&F.mates==='dominado',`${F.old} · ${F.mates}`);
 ok('conceitos de final novos ligados às lições novas',F.les==='c1,c2|b1,b2'&&F.cor==='novo'&&F.men==='novo',`${F.les} · ${F.cor}/${F.men}`);

 /* 6. telas: academia com as trilhas novas, lição jogável, conceito na trilha */
 await p.evaluate(()=>{LAL.S.ui.tsub='finais';location.hash='treino';LAL.render()});await sleep(400);
 const ac=await p.evaluate(()=>document.querySelector('#main').textContent);
 ok('academia mostra as trilhas novas',/Corrida de peões/.test(ac)&&/Bispo e peão/.test(ac)&&/Regra do quadrado/.test(ac));
 await p.click('[data-lesson=c1]');await p.waitForSelector('#abd [data-sq=f4]');
 await playSq(p,'#abd','f4e5');
 await p.waitForFunction(()=>!LAL._dbg.AC.thinking,null,{timeout:30000});await sleep(300);
 const A1=await p.evaluate(()=>{const A=LAL._dbg.AC;return {moves:A.moves,h:A.hist.length,over:A.over,side:A.L.side,tries:LAL.S.acad.c1.tries,txt:document.querySelector('#amsg').textContent}});
 ok('lição nova: você joga de pretas e o motor responde',A1.side==='b'&&A1.moves===1&&A1.h===2&&(!A1.over||A1.over.ok)&&A1.tries===1,JSON.stringify(A1));
 await p.click('[data-acexit]');await sleep(200);
 /* cada lição nova jogada até o fim pela interface, com o motor escolhendo os lances de quem treina:
    a meta é alcançável dentro do limite de lances e as regras da academia não acusam erro sem motivo */
 await p.evaluate(()=>{window.__H=new LAL.Engine()});
 for(const id of ['c1','c2','b1','b2']){
  await p.click(`[data-lesson=${id}]`);await p.waitForSelector('#abd [data-sq=a1]');
  let guard=0;
  while(guard++<60){
   await p.waitForFunction(()=>!LAL._dbg.AC.thinking,null,{timeout:30000});
   const st=await p.evaluate(()=>({over:LAL._dbg.AC.over,fen:LAL._dbg.AC.fen}));if(st.over)break;
   const u=await p.evaluate(async f=>{await window.__H.ready;return (await window.__H.go(f,16,20000)).best},st.fen);
   await playSq(p,'#abd',u);await sleep(120);
  }
  const r=await p.evaluate(()=>{const A=LAL._dbg.AC;return {over:A.over,moves:A.moves,max:A.L.max,done:!!LAL.S.acad[A.L.id].done}});
  ok(`lição ${id} jogada até o fim com lances do motor: meta cumprida dentro do limite`,r.over&&r.over.ok&&r.done&&r.moves<=r.max,JSON.stringify(r));
  await p.click('#main [data-acexit]');await sleep(200);
 }
 await p.evaluate(()=>{window.__H.kill()});
 await p.evaluate(()=>{LAL.S.ui.concept='mei_passado';LAL.S.ui.psub='trilha';location.hash='plano';LAL.render()});await sleep(400);
 const cv=await p.evaluate(()=>document.querySelector('#main').textContent);
 ok('tela do conceito de estrutura com explicação e aviso de que é texto do app',/Peões passados/.test(cv)&&/explicação didática do Lance a Lance/.test(cv));
 await p.evaluate(()=>{LAL.S.ui.concept=null;LAL.render()});await sleep(300);
 const tl=await p.evaluate(()=>document.querySelector('#main').textContent);
 ok('trilha lista os temas novos e não diz mais que estruturas estão de fora',/Torres nas colunas abertas/.test(tl)&&/Bispo e peão de torre/.test(tl)&&!/ainda não fazem parte da trilha/.test(tl));
 ok('sem erros de console',!E.errs.length,E.errs.slice(0,3).join(' | '));
 const fl=ok.done();await E.close();process.exit(fl?1:0);
})().catch(e=>{console.log('ERRO',e);process.exit(1)});
