// Atualização v3.1.0 → versão atual no mesmo navegador (mesma origem): partidas, análises, treino,
// revisões, ciclo e configurações preservados; nada reanalisado sem necessidade; nenhum dado apagado.
const {chromium}=require('playwright');const {execSync}=require('child_process');const fs=require('fs'),os=require('os'),path=require('path');
const serve=require('./lib/serve.js');const M2=require('./lib/mock2.js');const {reporter,sleep,ROOT}=require('./lib/common.js');
const ok=reporter('upgrade');
(async()=>{
 const old=fs.mkdtempSync(path.join(os.tmpdir(),'lal-v31-'));execSync(`git -C "${ROOT}" archive v3.1.0 | tar -x -C "${old}"`);
 const PORT=8795;let srv=await serve(old,PORT);
 const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1280,height:860}});const p=await ctx.newPage();const st=M2.make();await M2.install(ctx,st);
 const errs=[];p.on('pageerror',e=>errs.push('PE '+e.message));
 await p.goto(`http://localhost:${PORT}/`);await p.waitForSelector('#onbU');await p.evaluate(()=>{LAL.S.cfg.depth=8});
 await p.fill('#onbU','tester');await p.waitForTimeout(400);await p.click('#onbB');
 await p.waitForFunction(()=>LAL.analysed().length>=41&&!LAL.Q.running,null,{timeout:400000});
 await p.evaluate(()=>{location.hash='treino';LAL.S.ui.tsub='sessao';LAL.render()});await sleep(800);
 for(let i=0;i<3;i++){await p.click('[data-tr=show]');await sleep(200);await p.click('[data-tr=next]');await sleep(300)}
 await p.evaluate(()=>{LAL.S.ui.psub='diagnostico';location.hash='plano';LAL.render()});await sleep(800);/* cria o ciclo da v3.1 */
 await p.evaluate(()=>LAL.kv('cfg',LAL.S.cfg));/* profundidade escolhida pelo usuário (8) gravada, como faria o botão Salvar */
 await sleep(800);
 const A=await p.evaluate(async()=>({ver:document.querySelector('meta[name=version]')?.content||'',a:LAL.analysed().length,at:LAL.analysed().map(x=>x.a.at).sort().join(),t:Object.keys(LAL.S.train).length,l:LAL.S.tlog.length,cyc:JSON.stringify(LAL.S.cycle&&LAL.S.cycle.ids),cfg:JSON.stringify(LAL.S.cfg),kv:(await LAL.getAll('kv')).length,games:(await LAL.getAll('games')).length,ana:(await LAL.getAll('ana')).length}));
 ok('v3.1.0 preparada com dados (análises, treino, ciclo)',A.a>=41&&A.l>=3&&A.cyc,`${A.a} análises · ${A.l} registros · ciclo ${A.cyc}`);
 await p.goto('about:blank');srv.close();await sleep(300);srv=await serve(ROOT,PORT);
 await p.goto(`http://localhost:${PORT}/`);await sleep(1500);await p.reload();await sleep(2500);
 const B=await p.evaluate(async()=>({v32:typeof LAL.planSession==='function',a:LAL.analysed().length,at:LAL.analysed().map(x=>x.a.at).sort().join(),need:LAL.myGames().filter(g=>LAL.needsAnalysis(LAL.S.ana.get(g.key),g)).length,t:Object.keys(LAL.S.train).length,l:LAL.S.tlog.length,cyc:JSON.stringify(LAL.S.cycle&&LAL.S.cycle.ids),cfg:LAL.S.cfg,kv:(await LAL.getAll('kv')).length,games:(await LAL.getAll('games')).length,ana:(await LAL.getAll('ana')).length}));
 ok('versão nova carregada sobre os dados da v3.1',B.v32);
 ok('nenhuma partida ou análise apagada',B.games===A.games&&B.ana===A.ana,`partidas ${A.games}→${B.games} · análises ${A.ana}→${B.ana}`);
 ok('análises preservadas, nenhuma reanálise necessária',B.at===A.at&&B.need===0,`${B.need} na fila`);
 ok('treino e histórico preservados',B.t===A.t&&B.l===A.l);
 ok('ciclo do diagnóstico preservado',B.cyc===A.cyc,B.cyc);
 ok('configurações preservadas',B.cfg.depth===8&&B.cfg.months===JSON.parse(A.cfg).months);
 await p.evaluate(()=>{LAL.S.cfg.coachIntro=1;location.hash='treino';LAL.S.ui.tsub='sessao';LAL.resetTrainer();LAL.render()});await sleep(800);
 ok('sessão de treino do dia continua de onde parou',await p.evaluate(()=>{const s=LAL.sessionInfo();return s&&s.done>=3}),await p.evaluate(()=>{const s=LAL.sessionInfo();return s&&`${s.done}/${s.total}`}));
 await p.evaluate(()=>{LAL.S.ui.psub='plano';location.hash='plano';LAL.render()});await sleep(800);
 ok('plano personalizado funciona com o ciclo antigo',/Plano da semana/.test(await p.textContent('#main')));
 const C=await p.evaluate(()=>LAL.S.cycle);ok('ciclo antigo passa a medir a melhora a partir de agora (gravidade inicial registrada)',C&&C.sev&&Object.keys(C.sev).length>=1);
 ok('sem erros de página',!errs.length,errs.slice(0,3).join(' | '));
 const f=ok.done();await b.close();srv.close();fs.rmSync(old,{recursive:true,force:true});process.exit(f?1:0);
})().catch(e=>{console.log('ERRO',e);process.exit(1)});
