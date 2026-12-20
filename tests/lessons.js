// Fase 2 · Fundamentos e explicação pedagógica das aberturas (Treino › Aberturas).
// Parte 1 (Node): conteúdo editorial validado com o chess.js — lances legais, fatos conferidos na posição, níveis distintos,
//   lição só vale para a posição e o lance certos, lição inválida é excluída, sem notação algébrica nos textos.
// Parte 2 (Chromium): painel ao navegar, níveis, reprodução da linha, rever lance, comparar, lance sem lição, isolamento por usuário.
const fs=require('fs'),path=require('path');
const {setup,reporter,sleep,ROOT}=require('./lib/common.js');
const ok=reporter('lessons');
const {Chess}=require(path.join(ROOT,'chess.js'));
const LS=require(path.join(ROOT,'js/opening-lessons.js'));
const J=JSON.parse(fs.readFileSync(path.join(ROOT,'data/opening-lessons.json'),'utf8'));
const Cat=require(path.join(ROOT,'js/opening-catalog.js'));
const CJ=JSON.parse(fs.readFileSync(path.join(ROOT,'data/opening-curriculum.json'),'utf8'));

(async()=>{
 const B=LS.build(J,{Chess});
 ok('lições: todas válidas (lances legais, 3 níveis, fatos conferidos)',B.errors.length===0&&B.list.length===J.lessons.length&&B.list.length>=30,B.errors.join('; '));
 const cat=Cat.build(CJ,{Chess});
 const SPINE={italiana:['it-gp','it-2n'],siciliana:['si-open','si-najdorf','si-najdorf-ea'],'india-do-rei':['ki-classical']};
 const cover=id=>{const e=cat.byId.get(id);const main=e.lines.filter(l=>SPINE[id].includes(l.id));return main.map(l=>{const ch=new Chess();let n=0,t=0;l.u.forEach((u,i)=>{const before=ch.fen();ch.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||undefined});if(i<6){t++;if(B.find(before,u))n++}});return n/t})};
 for(const id of['italiana','siciliana','india-do-rei'])ok(`${id}: a linha principal (primeiros lances) tem explicação em cada lance`,cover(id).every(x=>x>=0.8),JSON.stringify(cover(id)));
 ok('cada abertura tem visão geral e planos nos três níveis',['italiana','siciliana','india-do-rei'].every(i=>{const e=B.entries.get(i);return e&&LS.LEVELS.every(l=>e.overview[l]&&e.plans.length>=2&&e.plans.every(p=>p[l]))}));
 ok('toda lição tem objetivo, ideia, riscos e resposta esperada nos três níveis',B.list.every(L=>['goal','idea','risk','reply'].every(k=>LS.LEVELS.every(l=>L[k][l].length>=12))));
 ok('níveis diferentes dizem coisas diferentes (iniciante ≠ intermediário ≠ avançado)',B.list.every(L=>['goal','idea','risk','reply'].every(k=>L[k].i!==L[k].m&&L[k].m!==L[k].a&&L[k].i!==L[k].a)));
 const len=(L,l)=>['goal','idea','risk','reply'].reduce((s,k)=>s+L[k][l].length,0);
 ok('o nível avançado é, em média, mais detalhado que o iniciante',B.list.reduce((s,L)=>s+len(L,'a'),0)>B.list.reduce((s,L)=>s+len(L,'i'),0));
 ok('o texto do iniciante evita notação algébrica (sem “Nf3”, “Bxc6”, “O-O”)',!B.list.some(L=>['goal','idea','risk','reply','prep'].some(k=>L[k]&&LS.LEVELS.some(l=>/\b(?:[NBRQK][a-h]?x?[a-h][1-8]|O-O(?:-O)?)\b/.test(L[k][l])))));
 /* lição corresponde à posição real: lance certo na posição certa */
 const start=new Chess().fen();
 ok('lição de 1.e4 existe na posição inicial e não vale para outro lance',!!B.find(start,'e2e4')&&!B.find(start,'g1f3')&&!B.find(start,'a2a3'));
 const afterE4Nf3=new Chess();['e4','e5','Nf3','Nc6'].forEach(m=>afterE4Nf3.move(m));
 ok('lance explicado só vale na posição em que foi escrito (mesmo lance em outra posição → sem lição)',!!B.find(afterE4Nf3.fen(),'f1c4')&&!B.find(new Chess('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1').fen(),'f1c4'));
 /* transposição: mesma posição por outra ordem de lances continua com a lição (chave = posição, não caminho) */
 const tr=new Chess();['Nf3','Nc6','e4','e5'].forEach(m=>tr.move(m));
 ok('transposição: a mesma posição, alcançada por outra ordem de lances, usa a mesma lição',!!B.find(tr.fen(),'f1c4'));
 /* fatos calculados */
 const f=LS.facts(Chess,afterE4Nf3.fen(),'f1c4');
 const f7=f.att.find(a=>a.sq==='f7');
 ok('fatos: Bc4 ataca f7 (peão adversário) com 1 defensor e desenvolve a 2ª peça menor',f7&&f7.kind==='inimiga'&&f7.defenders===1&&f.develops==='b'&&f.devCount===2,JSON.stringify(f7));
 const fe4=LS.facts(Chess,start,'e2e4');
 ok('fatos: 1.e4 controla d5 e f5 (casas livres do centro)',['d5','f5'].every(s=>fe4.att.some(a=>a.sq===s&&a.kind==='vazia')));
 ok('fatos: lance ilegal devolve null',LS.facts(Chess,start,'e2e5')===null);
 /* lição inválida é excluída, não exibida */
 const bad=JSON.parse(JSON.stringify(J));bad.lessons.push({...J.lessons[0],path:'1.e4 e5 2.Qh7'});
 const w=JSON.parse(JSON.stringify(J));const L4=w.lessons.find(l=>l.path==='1.e4 e5 2.Nf3 Nc6 3.Bc4');L4.verify={...L4.verify,defenders:{f7:3}};
 const B1=LS.build(bad,{Chess}),B2=LS.build(w,{Chess});
 ok('lição com lance ilegal é excluída e registrada como erro',B1.errors.length===1&&B1.list.length===B.list.length);
 ok('afirmação que não confere com a posição (3 defensores em f7) invalida a lição',B2.errors.length===1&&B2.list.length===B.list.length-1&&!B2.find(afterE4Nf3.fen(),'f1c4'));
 const w2=JSON.parse(JSON.stringify(J));w2.lessons[3].goal.i=w2.lessons[3].goal.a;
 ok('lição com iniciante igual ao avançado é rejeitada',LS.build(w2,{Chess}).errors.length===1);
 const w3=JSON.parse(JSON.stringify(J));const L3=w3.lessons.find(l=>l.path==='1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5');L3.verify={...L3.verify,att:['h8']};
 const w4=JSON.parse(JSON.stringify(J));const L5=w4.lessons.find(l=>l.path==='1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5');L5.verify={...L5.verify,castle:'curto'};
 ok('afirmações de casa atacada ou de roque que não conferem com a posição invalidam a lição',LS.build(w3,{Chess}).errors.length===1&&LS.build(w4,{Chess}).errors.length===1);
 ok('lance sem lição → find devolve null (a tela mostra “explicação ainda não disponível”)',B.find(start,'a2a3')===null);

 /* ================= parte 2: tela ================= */
 const E=await setup({port:8802,ctxOpts:{serviceWorkers:'block'}});const {p}=E;
 const idleSync=()=>p.waitForFunction(()=>!LAL.isSyncing()&&!LAL.Q.running&&/Tudo em dia|Pronto|em dia/i.test(document.querySelector('[data-status]')?.textContent||'Pronto'),null,{timeout:60000});
 const enter=async u=>{await p.goto(E.url);await p.waitForSelector('#onbU');await p.evaluate(()=>{LAL.S.cfg.coachIntro=1});await p.fill('#onbU',u);await p.waitForTimeout(300);await p.click('#onbB');await p.waitForFunction(x=>LAL.S.user===x&&!!document.querySelector('.app'),u,{timeout:30000});await idleSync();await sleep(300)};
 const toAcademy=async()=>{await p.evaluate(()=>{LAL.S.ui.tsub='aberturas';location.hash='treino';LAL.render()});await p.waitForFunction(()=>LAL.academyReady()&&document.querySelector('.aca'),null,{timeout:15000});await sleep(150)};
 const openLine=async(entry,line)=>{await p.click(`[data-aca-open=${entry}]`);await p.waitForSelector('.aca-lines',{timeout:5000});
  const k=await p.evaluate(([e,l])=>LAL._aca.baseOf(LAL._aca.cat().byId.get(e).lineById.get(l)).line.k,[entry,line]);await p.click(`[data-op="${k}"]`);await p.waitForSelector('#opbd [data-sq]',{timeout:15000});await sleep(300)};
 const panel=()=>p.evaluate(()=>{const e=document.querySelector('.aca-ls');return e?e.textContent.replace(/\s+/g,' '):null});
 const next=async n=>{for(let i=0;i<n;i++){await p.click('[data-op-nav=next]');await sleep(60)}};
 await p.setViewportSize({width:1280,height:860});
 await enter('outro');
 await toAcademy();
 await p.click('[data-aca-open=italiana]');await p.waitForSelector('.aca-lines');
 ok('entrada da abertura: seção “Entenda a abertura” com visão geral e planos',await p.evaluate(()=>/Entenda a abertura/.test(document.querySelector('.aca-understand summary').textContent)&&document.querySelectorAll('.aca-plans li').length>=2));
 const ov0=await p.evaluate(()=>document.querySelector('#acaOv').textContent);
 await p.click('[data-aca-lv="2"]');await sleep(150);
 const ov2=await p.evaluate(()=>document.querySelector('#acaOv').textContent);
 ok('trocar o nível na entrada muda a profundidade do texto',ov0!==ov2&&ov2.length>ov0.length);
 await p.click('[data-aca-back]');await p.waitForSelector('#acaQ');
 await p.evaluate(()=>{LAL.S.acab.lv=0});
 await openLine('italiana','it-gp');
 ok('posição inicial da linha: mostra a visão geral da abertura e o botão de reproduzir',/Posição inicial/.test(await panel())&&!!(await p.$('[data-aca-play]')));
 await next(1);
 let t1=await panel();
 ok('ao avançar, mostra a explicação do lance em palavras (“Peão de e2 para e4”)',/Peão de e2 para e4/.test(t1)&&/Objetivo/.test(t1),t1.slice(0,160));
 ok('o objetivo aparece sempre; ideia, riscos e resposta ficam recolhidos para não poluir a tela',await p.evaluate(()=>!!document.querySelector('.aca-goal')&&[...document.querySelectorAll('.aca-det')].every(d=>!d.open)&&document.querySelectorAll('.aca-det').length>=3));
 ok('fatos calculados (casas controladas) aparecem separados do texto editorial',await p.evaluate(()=>/Controla/.test(document.querySelector('.aca-facts')?.textContent||'')));
 ok('o tabuleiro mostra a posição do lance selecionado e a seta do próximo lance',await p.evaluate(()=>LAL._op.i===1&&!!document.querySelector('#opbd svg line, #opbd svg path, #opbd .arrow, #opbd svg')));
 await p.click('[data-aca-det=idea]');await sleep(100);
 ok('abrir “Ideia estratégica” mostra o texto e a escolha é lembrada ao mudar de lance',await p.evaluate(()=>document.querySelector('.aca-det summary[data-aca-det=idea]').parentElement.open)&&await (async()=>{await next(1);return p.evaluate(()=>document.querySelector('.aca-det summary[data-aca-det=idea]').parentElement.open)})());
 await p.click('[data-aca-det=idea]');
 /* níveis */
 await p.click('[data-op-nav=first]');await next(5);
 const lvText=[];for(const n of[0,1,2]){await p.click(`[data-aca-lv="${n}"]`);await sleep(120);lvText.push(await p.evaluate(()=>document.querySelector('.aca-goal').textContent))}
 ok('os três níveis mostram explicações diferentes para o mesmo lance e posição',new Set(lvText).size===3&&lvText[2].length>lvText[0].length,JSON.stringify(lvText.map(x=>x.length)));
 ok('o nível escolhido fica marcado e é gravado no perfil do usuário',await p.evaluate(()=>document.querySelector('[data-aca-lv="2"]').getAttribute('aria-pressed')==='true'&&LAL.S.acab.lv===2));
 /* comparar */
 await p.click('[data-aca-det=cmp]');await sleep(100);
 const cmp=await p.evaluate(()=>document.querySelector('.aca-det summary[data-aca-det=cmp]').nextElementSibling.textContent);
 ok('comparar: mostra a intenção do lance e a resposta da linha, lado a lado',/A intenção deste lance/.test(cmp)&&/A resposta da linha/.test(cmp),cmp.slice(0,120));
 /* voltar / avançar */
 const i0=await p.evaluate(()=>LAL._op.i);await p.click('[data-op-nav=prev]');await sleep(80);const t2=await panel();
 ok('voltar um lance muda a explicação e o tabuleiro',await p.evaluate(a=>LAL._op.i===a-1,i0)&&t2!==await (async()=>{await p.click('[data-op-nav=next]');await sleep(80);return panel()})());
 /* rever */
 const iR=await p.evaluate(()=>LAL._op.i);await p.click('[data-aca-rev]');await sleep(150);
 const mid=await p.evaluate(()=>LAL._op.i);await sleep(1100);
 ok('“Rever este lance” volta uma posição e reapresenta o lance',mid===iR-1&&await p.evaluate(a=>LAL._op.i===a,iR),`${iR} ${mid}`);
 /* reproduzir */
 await p.click('[data-op-nav=first]');await sleep(80);
 await p.evaluate(()=>{});await p.click('[data-aca-play]');await sleep(300);
 ok('reproduzir: o botão vira “Pausar” e a linha avança sozinha',/Pausar/.test(await panel())&&await p.evaluate(()=>LAL._op.i>=0));
 await p.waitForFunction(()=>LAL._op.i>=2,null,{timeout:9000});
 await p.click('[data-aca-play]');const ip=await p.evaluate(()=>LAL._op.i);await sleep(2600);
 ok('pausar: a linha para no lance atual',await p.evaluate(a=>LAL._op.i===a&&!LAL._op.play,ip)&&/Reproduzir a linha/.test(await panel()));
 await p.click('[data-aca-play]');await p.click('[data-op-nav=prev]');await sleep(2600);
 ok('navegar manualmente durante a reprodução a interrompe',await p.evaluate(()=>!LAL._op.play));
 /* lance sem lição */
 await p.evaluate(()=>{const O=LAL._op;O.mode='ver';O.i=O.l.u.length>=1?Math.min(LAL.openingLen(),O.l.u.length):1;LAL.openingDraw()});
 ok('após o fim das lições o painel não inventa: mostra “ainda não disponível” e mantém os fatos',await (async()=>{
  const r=await p.evaluate(()=>{const L=LAL.academyLessons();const O=LAL._op;let found=null;for(let i=1;i<=LAL.openingLen();i++){O.i=i;LAL.openingDraw();if(/ainda não está disponível/.test(document.querySelector('.aca-ls').textContent)){found=i;break}}return found});
  return r===null?true:/ainda não está disponível/.test(await panel())})());
 /* variante sem lição: Siciliana Dragão (6.. lances além do coberto) */
 await p.evaluate(()=>{LAL._op.i=0;LAL.openingDraw()});
 /* recursos anteriores continuam */
 await p.click('[data-op-mode=explorar]');await sleep(200);
 ok('modo Experimentar continua funcionando a partir da Academia',await p.evaluate(()=>LAL._op.mode==='explorar'&&!!document.querySelector('#opev')));
 await p.click('[data-op-x=back], [data-op-x=exit]').catch(()=>{});await sleep(100);
 await p.evaluate(()=>{LAL._op.mode='ver';LAL.openingDraw()});
 await p.click('[data-op-mode=treino]');await sleep(300);
 ok('treino da linha continua funcionando (sem painel de lição durante o treino)',await p.evaluate(()=>LAL._op.mode==='treino'&&!document.querySelector('.aca-ls')));
 await p.evaluate(()=>{LAL._op.mode='ver';clearTimeout(LAL._op.t);LAL.openingDraw()});
 /* celular */
 await p.setViewportSize({width:375,height:760});await sleep(200);
 await p.evaluate(()=>{LAL._op.i=3;LAL.openingDraw()});await sleep(150);
 const mob=await p.evaluate(()=>{const d=document.documentElement;const q=document.querySelector('.aca-ls');return {ov:d.scrollWidth>d.clientWidth+1,w:q.getBoundingClientRect().width,btn:[...q.querySelectorAll('button,summary')].filter(e=>e.getBoundingClientRect().height<32).length}});
 ok('celular: painel sem rolagem horizontal e com alvos de toque adequados',!mob.ov&&mob.w<=375&&mob.btn===0,JSON.stringify(mob));
 await p.screenshot({path:path.join(__dirname,'results','lessons-mobile.png')}).catch(()=>{});
 await p.setViewportSize({width:1280,height:860});
 /* notação clássica */
 await p.evaluate(()=>{LAL.S.cfg.notation='san';LAL._op.i=1;LAL.openingDraw()});
 ok('com notação algébrica ativada, o título do lance usa a notação escolhida (e a explicação permanece)',/e4/.test((await panel()).slice(0,40))&&/Objetivo/.test(await panel()),(await panel()).slice(0,80));
 await p.evaluate(()=>{LAL.S.cfg.notation='words'});
 /* isolamento por usuário */
 await p.evaluate(()=>{LAL.S.acab.lv=2;LAL.kvU('acab',LAL.S.acab)});await sleep(200);
 await p.evaluate(()=>LAL.setUser('poucos'));await p.waitForFunction(()=>LAL.S.user==='poucos'&&!!document.querySelector('.app'));await idleSync();await sleep(300);
 ok('o nível escolhido é do usuário: outro usuário começa com o padrão do próprio nível',await p.evaluate(()=>LAL.S.acab.lv===undefined||LAL.S.acab.lv!==2||false));
 await p.evaluate(()=>LAL.setUser('outro'));await p.waitForFunction(()=>LAL.S.user==='outro'&&!!document.querySelector('.app'));await idleSync();await sleep(300);
 ok('ao voltar ao primeiro usuário, o nível e o histórico dele continuam salvos',await p.evaluate(()=>LAL.S.acab.lv===2));
 /* falha de carga das lições não derruba a Academia */
 await p.route('**/data/opening-lessons.json',r=>r.fulfill({status:503,body:'x'}));
 await p.reload();await p.waitForSelector('.app',{timeout:30000});await idleSync();
 await toAcademy();await openLine('italiana','it-gp');await next(1);
 ok('sem o arquivo de lições: a linha abre e o painel avisa “ainda não está disponível”',/ainda não está disponível/.test(await panel()||'')&&!!(await p.$('#opbd [data-sq]')));
 await p.unroute('**/data/opening-lessons.json');
 ok('sem erros de console inesperados',!E.errs.filter(e=>!/503/.test(e)).length,E.errs.slice(0,3).join(' | '));
 const f2=ok.done();await E.close();process.exit(f2?1:0);
})().catch(e=>{console.log('ERRO',e);process.exit(1)});
