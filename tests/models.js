// Partidas de referência (núcleo de aprendizado, etapa 3): arquivo com fonte, licença, data e versão; nada
// inventado (só cabeçalhos presentes na fonte, sem comentários de livro, lances legais, fatos conferidos de novo);
// relação real com o repertório do usuário (mesma variante, mesmo lado) e aviso honesto quando não há relação;
// estudo com fonte do livro; acompanhar com o nome do jogador; adivinhar lances: acerto, erro com o lance da
// partida, segunda chance para iniciante, comparação com o motor que falha sem registro, sessão salva; ligação
// com o estudo da variante e com a trilha; celular sem rolagem lateral; isolamento; queda quando o arquivo falha.
const fs=require('fs'),path=require('path');const {Chess}=require('../chess.js');
const {setup,reporter,sleep,onboard,playSq,ROOT}=require('./lib/common.js');
const ok=reporter('models');
(async()=>{
 /* conferência do arquivo, fora do navegador */
 const J=JSON.parse(fs.readFileSync(path.join(ROOT,'data/models.json'),'utf8'));
 ok('arquivo com fonte, licença CC0, data da coleta, versão da fonte e livros citados',J.source==='brianerdelyi/ChessPGN'&&/CC0/.test(J.license)&&/^\d{4}-\d\d-\d\d$/.test(J.fetched)&&!!J.rev&&J.books.length===2&&J.books.every(b=>b.title&&b.author&&b.pub),`${J.count} partidas · ${J.rev}`);
 const ALLOWED=['Event','Site','Date','Round','White','Black','Result','ECO','EventDate'];
 const hdrOk=J.games.every(g=>Object.keys(g.h).every(k=>ALLOWED.includes(k))&&Object.values(g.h).every(v=>v&&!/^\?+$/.test(v)));
 const noCmt=J.games.every(g=>/^[a-h][1-8][a-h][1-8][qrbn]?( [a-h][1-8][a-h][1-8][qrbn]?)*$/.test(g.u)&&Object.keys(g).every(k=>['id','bk','ix','h','u','side','f'].includes(k)))&&!/coment/i.test(JSON.stringify(J.games));
 ok('nada inventado: só cabeçalhos presentes na fonte (sem rating), sem comentários de livro',hdrOk&&noCmt&&!J.games.some(g=>g.h.WhiteElo||g.h.BlackElo));
 const damaged=J.games.find(g=>g.bk==='tal'&&g.h.Date==='1962.05.06');
 ok('cabeçalho danificado na fonte é descartado, não reconstruído',damaged&&!damaged.h.Event&&damaged.h.White==='Mikhail Tal',JSON.stringify(damaged&&damaged.h));
 let legal=0,factsOk=0;for(const g of J.games){const c=new Chess();let good=true,qOff=null,cas={};g.u.split(' ').forEach((u,i)=>{if(!good)return;const m=c.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||undefined});if(!m){good=false;return}if(m.flags.includes('k')||m.flags.includes('q'))cas[m.color]=m.flags.includes('k')?'curto':'longo';if(qOff==null&&!c.board().flat().some(p=>p&&p.type==='q'))qOff=Math.floor(i/2)+1});
  if(good)legal++;if(good&&qOff===g.f.qOff&&(cas.w||null)===(g.f.cas.w||null)&&(cas.b||null)===(g.f.cas.b||null)&&g.f.mate===c.in_checkmate()&&g.f.moves===Math.ceil(g.u.split(' ').length/2))factsOk++}
 ok('todas as partidas têm lances legais e os fatos (roques, damas, mate, tamanho) conferem ao refazer os lances',legal===J.count&&factsOk===J.count,`${legal}/${factsOk} de ${J.count}`);
 ok('cada partida tem o jogador do livro em um dos lados',J.games.every(g=>{const b=J.books.find(x=>x.id===g.bk);return (g.side==='w'?g.h.White:g.h.Black)===({fis60:'Robert James Fischer',tal:'Mikhail Tal'})[b.id]}));

 const E=await setup({port:8796,ctxOpts:{serviceWorkers:'block'}});const {p}=E;
 await onboard(p,E.url,{depth:8});
 const toTab=async()=>{await p.evaluate(()=>{LAL.S.ui.tsub='mestres';LAL.S.ui.modSel=null;location.hash='treino';LAL.render()});await sleep(300)};

 /* arquivo indisponível */
 await p.route('**/data/models.json',r=>r.fulfill({status:503,body:'x'}));
 await toTab();await p.waitForFunction(()=>LAL.modelsFailed(),null,{timeout:10000});await sleep(300);
 ok('arquivo indisponível: aviso claro e “Tentar de novo”, sem quebrar o treino',await p.evaluate(()=>!!document.querySelector('[data-mod-retry]')&&/não carregaram/.test(document.querySelector('#main').textContent)));
 await p.unroute('**/data/models.json');await p.click('[data-mod-retry]');await p.waitForFunction(()=>LAL.modelsReady()&&LAL.openingsReady(),null,{timeout:15000});await sleep(400);
 const lt=await p.evaluate(()=>({t:document.querySelector('#main').textContent,n:document.querySelectorAll('[data-mod]').length}));
 ok('aba Mestres: lista com fonte, licença, livros e limite da coleção explicados',lt.n>10&&/brianerdelyi\/ChessPGN/.test(lt.t)&&/CC0/.test(lt.t)&&/My 60 Memorable Games/.test(lt.t)&&/não cobre todas as aberturas/.test(lt.t),String(lt.n));

 /* relação real: partida do usuário na mesma variante, mesmo lado, de uma partida da coleção */
 const inj=await p.evaluate(()=>{const D=LAL._mddb();const g=D.games.find(x=>x.f.op&&x.f.opPly>=6&&x.side==='w');const ch=new Chess();const san=[];g.u.slice(0,g.f.opPly).forEach(u=>san.push(ch.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||undefined}).san));
  const pgn='[White "tester"]\n[Black "x"]\n\n'+san.map((s,i)=>(i%2===0?(i/2+1)+'. ':'')+s).join(' ')+' *';const S=LAL.S;
  const G={key:'tester|mdinj',id:'mdinj',user:'tester',ts:Date.now(),cls:'blitz',tc:'180',rated:true,me:'w',res:'win',how:'',opp:'x',oelo:1500,elo:1500,opening:'x',pgn};S.games.set(G.key,G);
  const rel=LAL.modelRelations(g);LAL.render();return {id:g.id,op:g.f.op,rel:rel.L,sg:LAL.modelSuggest()}});
 ok('relação com dados reais: mesma variante que você jogou, do mesmo lado do mestre',inj.rel.some(t=>/Mesma variante que você jogou em \d+ partida/.test(t)&&/joga do mesmo lado que você/.test(t)),inj.rel.join(' | '));
 const sg=await p.evaluate(()=>{const s=LAL.modelSuggest();return {id:s.g.id,L:s.L,rel:LAL.modelRelations(s.g).sc}});
 ok('partida sugerida tem relação com o seu repertório e diz qual',sg.rel>=2&&/Mesma variante|Mesma família/.test(sg.L.join(' ')),JSON.stringify(sg).slice(0,200));
 await p.click('[data-modf=sua]');await sleep(200);
 ok('filtro “Nas suas aberturas” inclui a partida da mesma variante',await p.evaluate(id=>!!document.querySelector(`[data-mod="${id}"]`),inj.id));
 await p.click('[data-modf=final]');await sleep(200);
 ok('filtro “Chegam ao final” só mostra partidas que chegam à fase de final',await p.evaluate(()=>{const D=LAL._mddb();return [...document.querySelectorAll('.op-list [data-mod]')].every(b=>D.byId.get(b.dataset.mod).f.endAt)}));

 /* estudo da partida */
 await p.evaluate(id=>{LAL.S.ui.modSel=id;LAL._md.g=null;LAL.render()},inj.id);await sleep(400);
 const st=await p.evaluate(()=>({t:document.querySelector('.md-study').textContent,b:!!document.querySelector('#mdbd .cb'),mv:document.querySelectorAll('#mdmv [data-md-ply]').length}));
 ok('estudo: jogadores, evento e data da fonte, livro citado, fatos calculados dos lances e “para você”',st.b&&st.mv>10&&/Do livro/.test(st.t)&&/comentários do livro não estão incluídos/.test(st.t)&&/Para você:/.test(st.t)&&/calculados a partir dos lances/.test(st.t),st.t.replace(/\s+/g,' ').slice(0,160));
 await p.click('[data-md-nav=next]');await sleep(150);
 const nx=await p.evaluate(()=>document.querySelector('#mdq').textContent);
 ok('acompanhar: cada lance identificado como lance da partida, narrado com o nome do jogador',/lance da partida/.test(nx)&&!/Você/.test(nx)&&/Fischer|Tal|[A-Z][a-z]+ (leva|captura|faz)/.test(nx),nx.replace(/\s+/g,' ').trim().slice(0,120));

 /* adivinhar: nível intermediário (uma tentativa) */
 const rating=r=>p.evaluate(r=>{LAL.S.stats={chess_blitz:{last:{rating:r}},chess_rapid:{last:{rating:r}},chess_bullet:{last:{rating:r}}}},r);
 await rating(1400);
 await p.click('[data-md-mode=adiv]');await sleep(300);
 const s0=await p.evaluate(()=>({i:LAL._md.i,out:LAL._md.g.f.out,side:LAL._md.g.side,K:LAL._md.K,lv:LAL.learnLevel().mei.lv}));
 const turnOk=await p.evaluate(()=>{const c=new Chess();LAL._md.g.u.slice(0,LAL._md.i).forEach(u=>c.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||undefined}));return c.turn()===LAL._md.g.side});
 ok('adivinhar começa depois da teoria, na vez do mestre, com quantidade de lances pelo nível',s0.i>=Math.min(s0.out,s0.i)&&s0.i>=6&&turnOk&&s0.K===[8,12,20][s0.lv],JSON.stringify(s0));
 const play=async u=>{await playSq(p,'#mdbd',u);await sleep(250)};
 const want=await p.evaluate(()=>LAL._md.g.u[LAL._md.i]);await play(want);await sleep(600);
 let m=await p.evaluate(()=>({hit:LAL._md.hit,n:LAL._md.n,i:LAL._md.i,q:document.querySelector('#mdq').textContent}));
 ok('lance igual ao do mestre conta como acerto e o adversário responde com o lance da partida',m.hit===1&&m.n===1&&m.i===s0.i+2&&/foi o lance de/.test(m.q),JSON.stringify({hit:m.hit,i:m.i}));
 const wrong=await p.evaluate(()=>{const M=LAL._md;const c=new Chess();M.g.u.slice(0,M.i).forEach(u=>c.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||undefined}));return c.moves({verbose:true}).filter(x=>!x.promotion).map(x=>x.from+x.to).find(u=>u!==M.g.u[M.i].slice(0,4))});
 await play(wrong);await sleep(300);
 m=await p.evaluate(()=>({res:!!LAL._md.res,ar:(LAL._md.B.st.arrows||[]).length,q:document.querySelector('#mdq').textContent,n:LAL._md.n,hit:LAL._md.hit}));
 ok('lance diferente: mostra o lance da partida com seta, sem chamar o seu de errado',m.res&&m.ar===1&&/Na partida, .* jogou/.test(m.q)&&!/errad/.test(m.q)&&m.n===2&&m.hit===1,m.q.replace(/\s+/g,' ').trim().slice(0,140));
 await p.evaluate(()=>{LAL._md.eng={ready:Promise.resolve(),go:()=>Promise.reject(new Error('teste')),restart:()=>Promise.reject(new Error('teste')),kill(){}}});
 await p.click('[data-md-cmp]');await sleep(500);
 ok('falha do motor na comparação: aviso claro e nada registrado',await p.evaluate(()=>/Não foi possível avaliar agora. Nada foi registrado/.test(document.querySelector('#mdev').textContent)&&!(LAL.S.mod[LAL._md.g.id])));
 await p.click('[data-md-next]');await sleep(700);
 await p.evaluate(()=>{LAL._md.K=LAL._md.n+1});
 for(let k=0;k<6;k++){const d=await p.evaluate(()=>{const M=LAL._md;const c=new Chess();M.g.u.slice(0,M.i).forEach(u=>c.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||undefined}));return {mine:c.turn()===M.g.side,u:M.g.u[M.i],done:!!M.saved}});if(d.done)break;if(d.mine&&d.u)await play(d.u);await sleep(600)}
 const fin=await p.evaluate(()=>({run:LAL.S.mod[LAL._md.g.id],q:document.querySelector('#mdq').textContent}));
 ok('sessão termina com o resumo e fica salva (lances iguais e tentados)',fin.run&&fin.run.runs.length===1&&fin.run.runs[0].n===3&&fin.run.runs[0].hit===2&&/2 de 3 lances iguais/.test(fin.q)&&/não é o único jeito certo/.test(fin.q),JSON.stringify(fin.run));
 /* iniciante: segunda chance antes de mostrar o lance */
 await rating(500);await p.evaluate(()=>{LAL.S.ui.modSel=LAL.S.ui.modSel;LAL.render()});await sleep(200);
 await p.click('[data-md-mode=adiv]');await sleep(300);
 const w2=await p.evaluate(()=>{const M=LAL._md;const c=new Chess();M.g.u.slice(0,M.i).forEach(u=>c.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||undefined}));return c.moves({verbose:true}).filter(x=>!x.promotion).map(x=>x.from+x.to).find(u=>u!==M.g.u[M.i].slice(0,4))});
 await play(w2);await sleep(300);
 m=await p.evaluate(()=>({res:!!LAL._md.res,q:document.querySelector('#mdq').textContent,K:LAL._md.K}));
 ok('iniciante: segunda tentativa antes de ver o lance da partida, e sessão mais curta',!m.res&&/Tente mais uma vez/.test(m.q)&&m.K===8,JSON.stringify({res:m.res,K:m.K}));
 await p.click('[data-md-mode=ver]');await rating(1200);

 /* ligação com o estudo da variante e com a trilha */
 const ol=await p.evaluate(()=>{const D=LAL._opdb();const g=LAL._mddb().byId.get(LAL.S.ui.modSel);const l=D.lines.find(x=>x.n===g.f.op);LAL.S.ui.repCor='w';LAL.S.ui.opSel=l.k;LAL._op.l=null;LAL.S.ui.sub='aberturas';location.hash='analise';LAL.render();return l.k});await sleep(500);
 const os=await p.evaluate(()=>({t:document.querySelector('.op-study')?.textContent||'',n:document.querySelectorAll('.op-study [data-mod]').length}));
 ok('estudo da variante mostra partidas de mestres na mesma variante',os.n>0&&/Partidas de mestres nesta abertura/.test(os.t)&&/Mesma variante/.test(os.t),String(os.n));
 await p.click('.op-study [data-mod]');await sleep(500);
 ok('abrir a partida pela variante leva ao estudo na aba Mestres',await p.evaluate(()=>location.hash.includes('treino')&&LAL.S.ui.tsub==='mestres'&&!!document.querySelector('.md-study #mdbd .cb')));
 await p.evaluate(()=>{LAL.S.ui.psub='trilha';LAL.S.ui.concept='fin_tecnica';location.hash='plano';LAL.render()});await sleep(400);
 const tr=await p.evaluate(()=>{const c=document.querySelector('.learn-c');const ids=[...c.querySelectorAll('[data-mod]')].map(b=>b.dataset.mod);const D=LAL._mddb();return {t:c.textContent,ok:ids.length>0&&ids.every(id=>{const g=D.byId.get(id);return g.f.endAt&&g.h.Result!=='1/2-1/2'&&((g.h.Result==='1-0')===(g.side==='w'))})}});
 ok('trilha (técnica de finais): partidas que chegam ao final e o mestre vence, com o motivo factual',tr.ok&&/Chega à fase de final no lance \d+/.test(tr.t));

 /* celular */
 await p.evaluate(()=>{location.hash='treino';LAL.S.ui.tsub='mestres';LAL.render()});await sleep(300);
 await p.setViewportSize({width:360,height:740});await sleep(400);
 const ov=await p.evaluate(()=>{document.querySelectorAll('.md-study details').forEach(d=>d.open=true);const cw=document.documentElement.clientWidth;return {sw:document.documentElement.scrollWidth,cw,out:[...document.querySelectorAll('.md-study *')].filter(e=>e.getBoundingClientRect().right>cw+1).length,bw:document.querySelector('#mdbd .cb').getBoundingClientRect().width,top:document.querySelector('.top')&&getComputedStyle(document.querySelector('.top')).display}});
 ok('celular (360 px): sem rolagem lateral, tabuleiro legível e modo estudo',ov.sw<=ov.cw+1&&!ov.out&&ov.bw>=240&&ov.top==='none',JSON.stringify(ov));
 await p.setViewportSize({width:1280,height:860});

 /* isolamento e usuário sem relação */
 await p.evaluate(()=>LAL.setUser('poucos'));await p.waitForFunction(()=>LAL.S.user==='poucos'&&!LAL.isSyncing(),null,{timeout:60000});await sleep(1500);
 const iso=await p.evaluate(()=>{LAL.S.ui.modSel=null;LAL.render();const s=LAL.modelSuggest();return {mod:Object.keys(LAL.S.mod||{}).length,L:s&&s.L.join(' ')}});
 ok('isolamento: o progresso com as partidas de referência é de cada usuário',iso.mod===0,JSON.stringify(iso).slice(0,200));
 await p.evaluate(()=>LAL.setUser('tester'));await p.waitForFunction(()=>LAL.S.user==='tester'&&LAL.analysed().length>0,null,{timeout:60000});await sleep(500);
 ok('de volta ao primeiro usuário, a sessão salva continua lá',await p.evaluate(id=>!!(LAL.S.mod&&LAL.S.mod[id]),inj.id));
 ok('sem erros de console',!E.errs.length,E.errs.slice(0,3).join(' | '));
 const f=ok.done();await E.close();process.exit(f?1:0);
})().catch(e=>{console.log('ERRO',e);process.exit(1)});
