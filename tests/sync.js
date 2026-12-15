// Sincronização e isolamento por perfil (API simulada com dados fictícios; nenhuma chamada à API real)
const {setup,reporter,sleep}=require('./lib/common.js');
const ok=reporter('sync');
(async()=>{
 const E=await setup({port:8792});const {p,st}=E;const cur=st.months[st.months.length-1];
 const idb=(store,u)=>p.evaluate(async([s,u])=>(await LAL.getAll(s)).filter(([k])=>k.startsWith(u+'|')).length,[store,u]);
 const waitSync=(t=120000)=>p.waitForFunction(()=>!LAL.isSyncing(),null,{timeout:t});
 const status=()=>p.evaluate(()=>document.querySelector('[data-status]')?.textContent||'');
 await p.goto(E.url);await p.waitForSelector('#onbU');await p.evaluate(()=>{LAL.S.cfg.depth=6;LAL.S.cfg.coachIntro=1});

 /* 1. troca de usuário durante a sincronização */
 st.delay=1200;await p.fill('#onbU','tester');await p.waitForTimeout(400);await p.click('#onbB');
 await p.waitForFunction(()=>/Sincronizando/.test(document.querySelector('[data-status]')?.textContent||''),null,{timeout:20000});
 const tS=Date.now();const before=await idb('games','tester');await p.evaluate(()=>LAL.setUser('outro'));await sleep(7000);
 const ui=await p.evaluate(()=>({u:LAL.S.user,g:LAL.myGames().length,h:document.querySelector('#main')?.textContent.slice(0,300)}));
 ok('troca durante a sincronização: perfil novo ativo, sem partidas do anterior',ui.u==='outro'&&ui.g===0);
 ok('troca durante a sincronização: nada do usuário antigo gravado depois',await idb('games','tester')===before);
 ok('troca durante a sincronização: nenhuma requisição nova do usuário antigo',st.log.filter(x=>x.t>tS+300&&/player\/tester/.test(x.u)).length===0);
 ok('troca durante a sincronização: tela sem dados do anterior',!/tester|Teste Silva/i.test(ui.h+await status()));

 /* 2. troca de usuário durante a análise */
 st.delay=0;await p.evaluate(()=>LAL.setUser('tester'));await waitSync();
 await p.waitForFunction(()=>LAL.analysed().length>=3,null,{timeout:120000});
 await p.evaluate(()=>LAL.setUser('outro'));const aSw=await idb('ana','tester');await sleep(4000);
 ok('troca durante a análise: análises antigas não continuam sendo gravadas',await idb('ana','tester')<=aSw,`${aSw} → ${await idb('ana','tester')}`);
 ok('troca durante a análise: nenhuma análise anexada ao usuário novo',await idb('ana','outro')===0&&await p.evaluate(()=>LAL.analysed().length)===0);
 await p.evaluate(()=>LAL.setUser('tester'));await waitSync();
 await p.waitForFunction(()=>LAL.analysed().length>=41&&!LAL.Q.running,null,{timeout:400000});
 ok('volta ao usuário: sincronização e análise completas',await idb('games','tester')===41&&await idb('ana','tester')>=41);

 /* 3. troca de usuário durante o treino (conferência do lance em andamento) */
 await p.evaluate(()=>{location.hash='treino';LAL.S.ui.tsub='livre';LAL.S.ui.tema='todos';LAL.resetTrainer();LAL.render()});await sleep(600);
 const tl0=await p.evaluate(()=>LAL.S.tlog.length);
 await p.evaluate(()=>{const T=LAL._dbg.TR;if(T.stage==='ask'){T.stage='move'}T.eng={ready:Promise.resolve(),go:()=>new Promise(r=>setTimeout(()=>r({t:'cp',v:0,pv:[]}),2500)),restart:()=>Promise.resolve(),kill(){}}});
 await p.evaluate(()=>{const T=LAL._dbg.TR;const c=new Chess(T.p.o.fen);const m=c.moves({verbose:true}).find(m=>m.from+m.to!==T.p.o.bu.slice(0,4));LAL._dbg.tryU=m.from+m.to;LAL.render()});
 await p.evaluate(()=>{const T=LAL._dbg.TR;T.stage='move';T.B&&T.B.o.onMove(LAL._dbg.tryU)});await sleep(200);
 await p.evaluate(()=>LAL.setUser('outro'));await sleep(3500);
 const r3=await p.evaluate(()=>({u:LAL.S.user,tl:LAL.S.tlog.length,tr:Object.keys(LAL.S.train).length}));
 ok('troca durante o treino: resultado pendente não vai para o perfil novo',r3.u==='outro'&&r3.tl===0&&r3.tr===0,JSON.stringify(r3));
 await p.evaluate(()=>LAL.setUser('tester'));await waitSync();await sleep(500);
 ok('troca durante o treino: histórico do perfil antigo preservado',await p.evaluate(()=>LAL.S.tlog.length)>=tl0);

 /* 4. precisão oficial nova sem reanálise; duplicadas; PGN alterado */
 const gi=st.M[cur].findIndex(g=>!g.accuracies&&!/777/.test(g.url));const G0=st.M[cur][gi];
 const key0=await p.evaluate(u=>LAL.myGames().find(g=>g.url===u).key,G0.url);const at0=await p.evaluate(k=>LAL.S.ana.get(k).at,key0);
 G0.accuracies={white:77.7,black:66.6};await p.evaluate(()=>LAL.sync(true));await waitSync();await sleep(300);
 const g2=await p.evaluate(k=>({off:LAL.S.games.get(k).offAcc,at:LAL.S.ana.get(k).at}),key0);
 ok('precisão oficial atualizada sem reanalisar',(g2.off===77.7||g2.off===66.6)&&g2.at===at0,JSON.stringify(g2));
 st.M[cur].push(JSON.parse(JSON.stringify(st.M[cur][0])));await p.evaluate(()=>LAL.sync(true));await waitSync();
 ok('partidas duplicadas não criam registros',await idb('games','tester')===41);
 const G1=st.M[cur][(gi+1)%st.M[cur].length];G1.pgn=G1.pgn.replace(/\n\n/,'\n[Annotator "corrigido"]\n\n');const key1=await p.evaluate(u=>LAL.myGames().find(g=>g.url===u).key,G1.url);const at1=await p.evaluate(k=>LAL.S.ana.get(k).at,key1);
 await p.evaluate(()=>LAL.sync(true));await waitSync();await p.waitForFunction(([k,a])=>{const x=LAL.S.ana.get(k);return x&&x.at>a},[key1,at1],{timeout:120000}).catch(()=>{});
 ok('PGN alterado: gravado e reanalisado',await p.evaluate(k=>{const g=LAL.S.games.get(k),a=LAL.S.ana.get(k);return /corrigido/.test(g.pgn)&&a.ph===LAL.keyOf(g.pgn)},key1));

 /* 5. API fora do ar: dados locais continuam e nenhum mês é marcado */
 const m0=await p.evaluate(()=>JSON.stringify(LAL.S.months));const ls0=await p.evaluate(()=>LAL.S.lastSync);st.offline=true;
 await p.evaluate(()=>LAL.sync(true));await waitSync(90000);await sleep(300);
 ok('sem API: meses não marcados, aviso exibido, partidas locais visíveis',await p.evaluate(()=>JSON.stringify(LAL.S.months))===m0&&/conex|internet/i.test(await status())&&await p.evaluate(()=>LAL.myGames().length)===41,await status());
 ok('sem API: sincronização não considerada completa',await p.evaluate(()=>LAL.S.lastSync)===ls0);st.offline=false;

 /* 6. 429 com Retry-After curto (3 s): espera e tenta de novo */
 st.fail={[`player/tester/games/${cur}`]:{status:429,retry:3,times:1}};let t=Date.now();
 await p.evaluate(()=>LAL.sync(true));await waitSync(90000);let H=st.log.filter(x=>x.t>=t&&x.u.endsWith(cur));
 ok('429 com Retry-After curto: espera o tempo pedido',H.length>=2&&H[1].t-H[0].t>=2900&&H[1].t-H[0].t<6000,`${H.length>=2?H[1].t-H[0].t:'?'} ms`);

 /* 7. 429 com Retry-After longo (120 s): para tudo, respeita o tempo inteiro, não marca o mês */
 const months=Object.keys(await p.evaluate(()=>LAL.S.months)).sort();const older=months[0].replace(/^/,'');
 await p.evaluate(m=>{LAL.S.months[m]&&(LAL.S.months[m].at=0);for(const k in LAL.S.months)LAL.S.months[k].at=0},null);
 st.fail={[`player/tester/games/${cur}`]:{status:429,retry:120,times:1}};t=Date.now();const ls1=await p.evaluate(()=>LAL.S.lastSync);
 await p.evaluate(()=>LAL.sync(true));await waitSync(30000);await sleep(300);
 H=st.log.filter(x=>x.t>=t);const after429=H.findIndex(x=>x.u.endsWith(cur));const more=after429>=0?H.slice(after429+1).length:-1;
 ok('429 longo: nenhuma outra consulta depois do 429',after429>=0&&more===0,`${more} consultas depois`);
 ok('429 longo: aviso com o tempo inteiro pedido pela API (2 min, sem limite de 5 min)',/2 min/.test(await status()),await status());
 ok('429 longo: sincronização não marcada como completa',await p.evaluate(()=>LAL.S.lastSync)===ls1);
 await sleep(4000);ok('429 longo: não tenta de novo antes do prazo',st.log.filter(x=>x.t>=t).length===H.length);

 /* 8. 429 sem Retry-After: não repete na hora; pausa padrão */
 await p.evaluate(()=>LAL.newSession&&0);st.fail={[`player/tester/games/${cur}`]:{status:429,times:1}};t=Date.now();
 await p.evaluate(()=>LAL.sync(true));await waitSync(30000);await sleep(300);H=st.log.filter(x=>x.t>=t&&x.u.endsWith(cur));
 ok('429 sem Retry-After: nenhuma repetição imediata',H.length===1,`${H.length} consultas ao mês · ${await status()}`);
 ok('429 sem Retry-After: aviso de nova tentativa em 60 s',/60 s/.test(await status()),await status());

 /* 9. 503 persistente: tentativas limitadas; mês não marcado */
 st.fail={[`player/tester/games/${cur}`]:{status:503}};t=Date.now();const mAt=await p.evaluate(c=>LAL.S.months[c]&&LAL.S.months[c].at,cur);
 await p.evaluate(()=>LAL.sync(true));await waitSync(120000);
 const n503=st.log.filter(x=>x.t>=t&&x.u.endsWith(cur)).length;
 ok('503 persistente: tentativas limitadas e mês não marcado',n503>=2&&n503<=4&&await p.evaluate(c=>LAL.S.months[c]&&LAL.S.months[c].at,cur)===mAt,`${n503} tentativas · ${await status()}`);

 /* 10. perfil e estatísticas: 503 e 429 propagam (não viram "perfil vazio") */
 st.fail={'player/tester':{status:503}};t=Date.now();await p.evaluate(()=>LAL.sync(true));await waitSync(120000);
 ok('perfil com 503: erro exibido e nenhum mês consultado',/503/.test(await status())&&st.log.filter(x=>x.t>=t&&/games\//.test(x.u)).length===0,await status());
 st.fail={'player/tester/stats':{status:429,retry:90,times:1}};t=Date.now();await p.evaluate(()=>LAL.sync(true));await waitSync(30000);
 ok('estatísticas com 429: sincronização para e respeita o prazo',/limitou/.test(await status())&&st.log.filter(x=>x.t>=t&&/games\//.test(x.u)).length===0,await status());
 st.fail={};
 ok('dados locais preservados ao longo das falhas',await idb('games','tester')===41&&await idb('ana','tester')>=41);
 ok('sem erros de console',!E.errs.length,E.errs.slice(0,3).join(' | '));
 const f=ok.done();await E.close();process.exit(f?1:0);
})().catch(e=>{console.log('ERRO',e);process.exit(1)});
