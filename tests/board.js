// Tabuleiro: lances normais, capturas, roque, en passant, promoção, arrastar, toque, desfazer/refazer,
// navegação, troca rápida de posições, animação e tempo de atualização (com CPU desacelerada por emulação).
const {setup,reporter,sleep}=require('./lib/common.js');
const ok=reporter('board');
(async()=>{
 const E=await setup({port:8791,viewport:{width:900,height:900}});const {p}=E;
 await p.goto(E.url);await p.waitForSelector('#onbU');
 /* bancada: um tabuleiro isolado, com histórico para desfazer/refazer, usando o mesmo componente do app */
 const H=()=>p.evaluate(()=>{const d=document.createElement('div');d.id='bench';d.style.cssText='position:fixed;left:20px;top:20px;width:480px;z-index:9999;background:#fff';document.body.appendChild(d);
  const W=window.__b={hist:[],i:0,moves:[],ch:null};
  W.reset=fen=>{W.ch=new Chess(fen);W.hist=[W.ch.fen()];W.i=0;W.moves=[];W.B.set({fen:W.ch.fen(),interactive:true,color:'both',last:[]},{anim:false})};
  W.B=new LAL.Board(d,{interactive:true,onMove:(u)=>{const m=W.ch.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]});if(!m)return;W.moves.push(u);W.hist=W.hist.slice(0,W.i+1);W.hist.push(W.ch.fen());W.i++}});
  W.go=k=>{W.i=Math.max(0,Math.min(W.hist.length-1,W.i+k));W.ch=new Chess(W.hist[W.i]);W.B.set({fen:W.hist[W.i],interactive:true,color:'both'})};
  /* estado visível: peças no DOM (sem as que estão saindo) comparadas com a posição */
  W.dom=()=>{const r={};for(const [sq,c] of W.B.pcs)r[sq]=c.k;return {n:W.B.pcL.querySelectorAll('.pc:not(.out)').length,map:r}};
  W.expect=()=>{const r={};const b=new Chess(W.B.fen).board();b.forEach((row,y)=>row.forEach((x,f)=>{if(x)r['abcdefgh'[f]+(8-y)]=x.color+x.type}));return r};
  W.consistent=()=>{const d=W.dom(),e=W.expect();return d.n===Object.keys(e).length&&JSON.stringify(Object.entries(d.map).sort())===JSON.stringify(Object.entries(e).sort())};
  W.reset('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');});
 await H();
 const click=async sq=>{await p.click(`#bench [data-sq=${sq}]`,{force:true})};
 const pcAt=sq=>p.evaluate(sq=>{const c=window.__b.B.pcs.get(sq);if(!c)return null;c.el.dataset.tid=c.el.dataset.tid||Math.random().toString(36).slice(2);return c.el.dataset.tid},sq);
 const W=(f,a)=>p.evaluate(f,a);

 /* 1. lance normal por clique: a mesma peça (mesmo elemento) desliza */
 const id=await pcAt('e2');await click('e2');const dests=await W(()=>window.__b.B.dests.length);await click('e4');await sleep(250);
 ok('lance normal por clique (e2-e4) aplicado',await W(()=>window.__b.moves.join())==='e2e4');
 ok('a peça desliza: o mesmo elemento passa de e2 para e4 (não some e reaparece)',await pcAt('e4')===id);
 ok('ao selecionar, casas de destino aparecem',dests===2,`${dests} destinos`);
 ok('estado visível coerente com a posição',await W(()=>window.__b.consistent()));
 const lat=await W(()=>window.__b.B.lastLatency);ok('resposta ao toque: posição atualizada em menos de 16 ms após o clique',lat<16,`${lat.toFixed(2)} ms (medido no navegador do teste)`);

 /* 2. captura: a peça capturada esmaece e sai; sem duplicadas */
 for(const u of ['d7d5'])await W(u=>window.__b.B.o.onMove(u)||window.__b.B.set({fen:window.__b.ch.fen()}),u);
 await click('e4');await click('d5');const mid=await W(()=>window.__b.B.pcL.querySelectorAll('.pc.out').length);await sleep(300);
 ok('captura: a peça capturada sai com transição discreta',mid===1,`${mid} peça saindo`);
 ok('captura: depois da transição não sobra peça duplicada',await W(()=>window.__b.consistent()),JSON.stringify(await W(()=>window.__b.dom().n)));

 /* 3. roque: rei e torre se movem juntos */
 await W(()=>window.__b.reset('r3k2r/pppq1ppp/2npbn2/2b1p3/2B1P3/2NPBN2/PPPQ1PPP/R3K2R w KQkq - 0 1'));
 const k0=await pcAt('e1'),r0=await pcAt('h1');await click('e1');await click('g1');
 const both=await W(()=>{const B=window.__b.B;return [B.pcs.get('g1')&&B.pcs.get('g1').el.style.transform,B.pcs.get('f1')&&B.pcs.get('f1').el.style.transform]});await sleep(250);
 ok('roque: rei e torre animados no mesmo quadro (mesmos elementos)',await pcAt('g1')===k0&&await pcAt('f1')===r0&&both[0]&&both[1],both.join(' | '));
 /* roque longo das pretas */
 await click('e8');await click('c8');await sleep(250);ok('roque longo das pretas aplicado e coerente',await W(()=>window.__b.moves.slice(-1)[0]==='e8c8'&&window.__b.consistent()));

 /* 4. en passant */
 await W(()=>window.__b.reset('rnbqkbnr/ppp1p1pp/8/3pPp2/8/8/PPPP1PPP/RNBQKBNR w KQkq f6 0 3'));
 await click('e5');await click('f6');await sleep(300);
 ok('en passant: peão capturado removido',await W(()=>!window.__b.B.pcs.get('f5')&&window.__b.B.pcs.get('f6').k==='wp'&&window.__b.consistent()));

 /* 5. promoção: seletor dentro do tabuleiro; cancelar não altera nada; escolher cavalo */
 await W(()=>window.__b.reset('8/4P2k/8/8/8/8/6K1/8 w - - 0 1'));
 await click('e7');await click('e8');const pp=await p.$('#bench .cb-promo');
 ok('promoção: seletor aparece dentro do tabuleiro',!!pp);
 await sleep(80);await p.keyboard.press('Escape');await sleep(100);
 ok('promoção: Escape cancela sem mudar a posição',await W(()=>!document.querySelector('#bench .cb-promo')&&window.__b.moves.length===0&&window.__b.B.pcs.get('e7')?.k==='wp'));
 await click('e7');await click('e8');await p.click('#bench .cb-promo [data-promo=n]');await sleep(300);
 ok('promoção para cavalo (subpromoção)',await W(()=>window.__b.moves[0]==='e7e8n'&&window.__b.B.pcs.get('e8')?.k==='wn'&&window.__b.consistent()));

 /* 6. arrastar e soltar */
 await W(()=>window.__b.reset('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'));
 const bx=async sq=>{const r=await (await p.$(`#bench [data-sq=${sq}]`)).boundingBox();return [r.x+r.width/2,r.y+r.height/2]};
 let [x1,y1]=await bx('g1'),[x2,y2]=await bx('f3');await p.mouse.move(x1,y1);await p.mouse.down();await p.mouse.move((x1+x2)/2,(y1+y2)/2,{steps:4});
 const dragging=await W(()=>!!window.__b.B.root.querySelector('.pc.drag'));await p.mouse.move(x2,y2,{steps:4});await p.mouse.up();await sleep(250);
 ok('arrastar: peça acompanha o ponteiro e o lance é aplicado ao soltar',dragging&&await W(()=>window.__b.moves[0]==='g1f3'&&window.__b.consistent()));
 [x1,y1]=await bx('b8');await p.mouse.move(x1,y1);await p.mouse.down();await p.mouse.move(x1+200,y1+300,{steps:5});
 const [ox,oy]=await bx('b8');await p.mouse.move(ox+3,oy+3,{steps:3});await p.mouse.up();await sleep(250);
 ok('arrastar e soltar de volta na origem não faz lance',await W(()=>window.__b.moves.length===1&&window.__b.B.pcs.get('b8')?.k==='bn'));

 /* 7. desfazer/refazer: as peças voltam deslizando */
 const selAfter=await W(()=>window.__b.B.sel);await W(()=>window.__b.B.select(null));await click('b8');await click('c6');await sleep(200);const nid=await pcAt('c6');
 ok('soltar na origem deixa a peça selecionada (pronta para tocar no destino)',selAfter==='b8',String(selAfter));
 await W(()=>window.__b.go(-1));await sleep(250);const back=await pcAt('b8');
 ok('desfazer: o cavalo volta para b8 (mesmo elemento)',nid&&back===nid&&await W(()=>window.__b.consistent()));
 await W(()=>window.__b.go(1));await sleep(250);ok('refazer: volta para c6',nid&&await pcAt('c6')===nid&&await W(()=>window.__b.consistent()));
 await W(()=>{window.__b.go(-2)});await sleep(250);ok('desfazer até o início: posição inicial coerente',await W(()=>window.__b.B.fen.startsWith('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP')&&window.__b.consistent()));

 /* 8. troca rápida de posições (60 posições em sequência, sem esperar a animação) */
 const r8=await W(async()=>{const W=window.__b;const ch=new Chess();const F=[];for(let i=0;i<60&&!ch.game_over();i++){const m=ch.moves();ch.move(m[(i*7)%m.length]);F.push(ch.fen())}
  const t=[];for(const f of F){const a=performance.now();W.B.set({fen:f});t.push(performance.now()-a)}await new Promise(r=>setTimeout(r,400));
  return {n:F.length,ok:W.consistent(),avg:t.reduce((s,x)=>s+x,0)/t.length,max:Math.max(...t),left:W.B.pcL.querySelectorAll('.pc').length}});
 ok('troca rápida: 60 posições seguidas terminam no estado certo, sem peças sobrando',r8.ok,`${r8.n} posições · ${r8.left} elementos no DOM`);
 ok('tempo de atualização do tabuleiro (média) abaixo de 4 ms',r8.avg<4,`média ${r8.avg.toFixed(2)} ms · máx ${r8.max.toFixed(2)} ms`);
 /* navegação para trás e para frente pela mesma lista */
 const r8b=await W(async()=>{const W=window.__b;const ch=new Chess();const F=[ch.fen()];for(let i=0;i<40;i++){const m=ch.moves();if(!m.length)break;ch.move(m[(i*5)%m.length]);F.push(ch.fen())}
  let bad=0;for(let i=F.length-1;i>=0;i--){W.B.set({fen:F[i]});if(!W.consistent())bad++}for(let i=0;i<F.length;i++){W.B.set({fen:F[i]});if(!W.consistent())bad++}await new Promise(r=>setTimeout(r,300));return {bad,ok:W.consistent()}});
 ok('navegação ida e volta: estado coerente a cada passo',r8b.bad===0&&r8b.ok,`${r8b.bad} passos incoerentes`);

 /* 9. animação: duração e quadros; movimento reduzido desliga transições */
 const dur=await W(()=>getComputedStyle(window.__b.B.pcL.querySelector('.pc')).transitionDuration);
 ok('animação curta (até 200 ms)',dur.split(',').every(x=>parseFloat(x)<=0.2),dur);
 const fr=await W(()=>new Promise(res=>{const W=window.__b;W.reset('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');let n=0,last=performance.now(),worst=0;const t0=performance.now();
  requestAnimationFrame(function f(t){n++;worst=Math.max(worst,t-last);last=t;if(t-t0<400)requestAnimationFrame(f);else res({n,worst})});W.B.set({fen:'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1',last:['e2','e4']})}));
 ok('durante a animação não há quadro travado (> 50 ms)',fr.worst<50,`${fr.n} quadros em 400 ms · pior intervalo ${fr.worst.toFixed(1)} ms`);
 await p.emulateMedia({reducedMotion:'reduce'});
 const rm=await W(()=>{const W=window.__b;W.B.set({fen:'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq - 0 1'});return W.B.root.classList.contains('na')});
 ok('movimento reduzido (prefers-reduced-motion): sem animação',rm);
 await p.emulateMedia({reducedMotion:'no-preference'});
 const off=await W(()=>{LAL.S.cfg.anim='off';const W=window.__b;W.B.set({fen:'rnbqkbnr/pppppppp/8/8/8/3P4/PPP1PPPP/RNBQKBNR b KQkq - 0 1'});const r=W.B.root.classList.contains('na');LAL.S.cfg.anim='on';return r});
 ok('opção "animações desligadas" respeitada',off);

 /* 10. teclado: setas + Enter movem sem mouse; anúncio para leitor de tela */
 await W(()=>window.__b.reset('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'));
 await p.focus('#bench .cb');for(const k of ['ArrowRight','ArrowRight','ArrowRight','ArrowRight'])await p.keyboard.press(k);
 const cur=await W(()=>window.__b.B.cursor);
 /* leva o cursor a d2 e joga d2-d4 */
 await W(()=>{window.__b.B.cursor='d2'});await p.keyboard.press('Enter');await p.keyboard.press('ArrowUp');await p.keyboard.press('ArrowUp');await p.keyboard.press('Enter');await sleep(200);
 const live=await W(()=>window.__b.B.live.textContent);
 ok('teclado: setas e Enter jogam d2-d4',await W(()=>window.__b.moves[0]==='d2d4'),`cursor inicial ${cur}`);
 ok('leitor de tela: lance anunciado em texto',/peão|d4/i.test(live),live);
 ok('acessibilidade: tabuleiro interativo tem role e rótulo',await W(()=>{const r=window.__b.B.root;return r.getAttribute('role')==='application'&&!!r.getAttribute('aria-label')}));

 /* 11. desempenho com CPU 4x mais lenta (emulação do Chrome DevTools, não é um aparelho real) */
 const cdp=await p.context().newCDPSession(p);await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
 const slow=await W(async()=>{const W=window.__b;W.reset('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');const ch=new Chess();const t=[];for(let i=0;i<30;i++){const m=ch.moves();ch.move(m[(i*3)%m.length]);const a=performance.now();W.B.set({fen:ch.fen()});t.push(performance.now()-a);await new Promise(r=>requestAnimationFrame(r))}
  return {avg:t.reduce((s,x)=>s+x,0)/t.length,max:Math.max(...t)}});
 await click('e2').catch(()=>{});
 ok('CPU 4x mais lenta: atualização média abaixo de 16 ms (um quadro)',slow.avg<16,`média ${slow.avg.toFixed(2)} ms · máx ${slow.max.toFixed(2)} ms`);
 const mem=await W(()=>performance.memory?Math.round(performance.memory.usedJSHeapSize/1048576):null);
 ok('memória do app com tabuleiro (informativo)',true,mem!=null?`${mem} MB de heap JS`:'indisponível');
 await cdp.send('Emulation.setCPUThrottlingRate',{rate:1});
 /* 12. toque (tela sensível ao toque emulada: hasTouch/isMobile do Playwright) */
 {const c2=await E.b.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:2});await require('./lib/mock2.js').install(c2,require('./lib/mock2.js').make());const q=await c2.newPage();await q.goto(E.url);await q.waitForSelector('#onbU');
  await q.evaluate(()=>{const d=document.createElement('div');d.id='bench';d.style.cssText='position:fixed;left:10px;top:10px;width:370px;z-index:9999';document.body.appendChild(d);const ch=new Chess();window.__m=[];const B=new LAL.Board(d,{interactive:true,onMove:u=>{ch.move({from:u.slice(0,2),to:u.slice(2,4)});window.__m.push(u)}});B.set({fen:ch.fen(),interactive:true,color:'both'});window.__B=B});
  await q.tap('#bench [data-sq=e2]');await q.tap('#bench [data-sq=e4]');await sleep(200);await q.tap('#bench [data-sq=e7]');await q.tap('#bench [data-sq=e5]');await sleep(200);
  ok('toque: dois toques (origem e destino) jogam o lance',await q.evaluate(()=>window.__m.join())==='e2e4,e7e5');
  ok('toque: o tabuleiro interativo bloqueia a rolagem só sobre ele (touch-action)',await q.evaluate(()=>getComputedStyle(window.__B.root).touchAction)==='none');
  await c2.close()}
 ok('sem erros de console',!E.errs.length,E.errs.slice(0,3).join(' | '));
 const f=ok.done();await E.close();process.exit(f?1:0);
})().catch(e=>{console.log('ERRO',e);process.exit(1)});
