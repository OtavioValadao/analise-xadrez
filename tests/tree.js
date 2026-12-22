// Fase 3 · árvore de variantes, transposições, comparação e treino de respostas (Treino › Aberturas › Árvore de variantes).
// Parte 1 (Node): estrutura da árvore validada com o chess.js, identidade de posição (lado, roque, en passant), transposições,
//   divergência entre variantes, classificação de respostas (principal, alternativa, ordem, transposição, base, livre, ilegal).
// Parte 2 (Chromium): navegar e voltar, alternar ramos, comparar, transposição na tela, lance fora do banco, treino com feedback.
const fs=require('fs'),path=require('path');
const {setup,reporter,sleep,playSq,ROOT}=require('./lib/common.js');
const ok=reporter('tree');
const {Chess}=require(path.join(ROOT,'chess.js'));
const C=require(path.join(ROOT,'js/opening-catalog.js'));
const TR=require(path.join(ROOT,'js/opening-tree.js'));
const J=JSON.parse(fs.readFileSync(path.join(ROOT,'data/opening-curriculum.json'),'utf8'));
const O=JSON.parse(fs.readFileSync(path.join(ROOT,'data/opening-orders.json'),'utf8')).orders;
const OPN=JSON.parse(fs.readFileSync(path.join(ROOT,'data/openings.json'),'utf8'));
const BASE=OPN.lines.map(l=>({n:l[1],e:l[0],us:l[2]}));
const mv=(ch,u)=>ch.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||undefined});
const fenAfter=(sans,from)=>{const ch=from?new Chess(from):new Chess();for(const s of sans)if(!ch.move(s))throw new Error('ilegal '+s);return ch.fen()};
const key=f=>TR.posKey(Chess,f);

(async()=>{
 const cat=C.build(J,{Chess});
 const B=TR.build(cat,{Chess,orders:O,base:BASE});
 const B0=TR.build(cat,{Chess,orders:[],base:BASE});
 ok('árvores montadas para as 3 aberturas, sem erros e com todas as ordens válidas',B.errors.length===0&&B.trees.size===3&&O.length>=6,B.errors.join('; '));
 ok('consistência: todo ramo é legal, leva a um nó existente e reproduz a posição; todo caminho chega ao nó',[...B.trees.values()].every(t=>TR.check(t,Chess).length===0),[...B.trees.values()].map(t=>TR.check(t,Chess).join(',')).join(';'));
 ok('toda linha do catálogo é um caminho da árvore',cat.entries.every(e=>{const t=B.get(e.id);return e.lines.every(l=>{let k=t.root;for(const u of l.u){const n=t.nodes.get(k);const ed=n&&n.edges.get(u);if(!ed)return false;k=ed.to}return true})}));
 const it=B.get('italiana');
 const afterBc4=key(fenAfter(['e4','e5','Nf3','Nc6','Bc4']));
 const k3=TR.children(it,afterBc4).map(e=>e.san);
 ok('Italiana: depois de 3.Bc4 a árvore se ramifica em 3...Bc5, 3...Nf6 e outras respostas',['Bc5','Nf6','Be7'].every(s=>k3.includes(s)),k3.join(','));
 ok('cada ramo abre a sua própria continuação (Bc5 → 4.c3, 4.b4, 4.d3…; Nf6 → 4.Ng5, 4.d3…)',(()=>{const a=TR.children(it,key(fenAfter(['e4','e5','Nf3','Nc6','Bc4','Bc5']))).map(e=>e.san),b=TR.children(it,key(fenAfter(['e4','e5','Nf3','Nc6','Bc4','Nf6']))).map(e=>e.san);return a.includes('c3')&&a.includes('b4')&&b.includes('Ng5')&&b.includes('d3')&&JSON.stringify(a)!==JSON.stringify(b)})());
 ok('cada posição tem no máximo um ramo principal e ele é do catálogo',[...B.trees.values()].every(t=>[...t.nodes.values()].every(n=>[...n.edges.values()].filter(e=>e.main).length<=1&&[...n.edges.values()].every(e=>!e.main||e.src==='catalog'))));
 ok('entradas das brancas e das pretas: quem escolhe é o lado certo (exercícios só em posições de quem estuda)',[...B.trees.values()].every(t=>TR.exercises(t).every(x=>x.fen.split(' ')[1]===t.side)&&TR.exercises(t).length>=5));

 /* ---- identidade da posição ---- */
 const S0='rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR';
 ok('posição inclui o lado a jogar (mesmo tabuleiro, outro lado → posição diferente)',key(`${S0} w KQkq - 0 1`)!==key(`${S0} b KQkq - 0 1`));
 ok('posição inclui direitos de roque (mesmo tabuleiro e lado, sem o roque → posição diferente)',key(`${S0} w KQkq - 0 1`)!==key(`${S0} w Kkq - 0 1`));
 const afterE4=fenAfter(['e4']);
 ok('en passant que não pode ser jogado não separa posições (1.e4 com ou sem a casa e3 no FEN)',key(afterE4)===key(afterE4.replace(' e3 ',' - ')));
 const ep=fenAfter(['e4','a6','e5','d5']);
 ok('en passant legal separa posições (peão branco em e5 pode capturar d6)',/ d6 /.test(ep)&&key(ep)!==key(ep.replace(' d6 ',' - '))&&/ d6$/.test(key(ep)));
 const lost=fenAfter(['e4','e5','Ke2','Ke7','Ke1','Ke8']);
 ok('mesmo tabuleiro depois de perder o direito de roque NÃO é a mesma posição (nem entra na árvore por parecer igual)',lost.split(' ')[0]===fenAfter(['e4','e5']).split(' ')[0]&&key(lost)!==key(fenAfter(['e4','e5']))&&!it.nodes.has(key(lost)));
 /* ---- transposições ---- */
 const tps=TR.transpositions(it);
 ok('Italiana: transposições reconhecidas (mesma posição por ordens diferentes)',tps.length>=3&&tps.every(t=>t.paths.length>=2));
 const dkey=key(fenAfter(['e4','e5','Nf3','Nc6','Bc4','Bc5','c3','Nf6','d3']));
 const dn=it.nodes.get(dkey);
 ok('4.c3 Nf6 5.d3 e 4.d3 Nf6 5.c3 são o MESMO nó (duas ordens de lances)',dn&&dn.paths.size>=2&&dn.paths.has('e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 d2d3 g8f6 c2c3')&&dn.paths.has('e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 c2c3 g8f6 d2d3'));
 ok('1.Nf3 Nc6 2.e4 e5 chega ao nó de 1.e4 e5 2.Nf3 Nc6; Dois Cavalos 4.d3 Bc5 chega ao de Giuoco 4.d3 Nf6',it.nodes.get(key(fenAfter(['Nf3','Nc6','e4','e5']))).paths.size>=2&&it.nodes.get(key(fenAfter(['e4','e5','Nf3','Nc6','Bc4','Nf6','d3','Bc5']))).paths.size>=2);
 ok('Siciliana e Índia do Rei também têm transposições (Najdorf por 4...a6; 1.Nf3 e 1.d4)',TR.transpositions(B.get('siciliana')).length>=1&&TR.transpositions(B.get('india-do-rei')).length>=2);
 ok('sem as ordens alternativas essas posições não têm segundo caminho (as transposições vêm de dados verificáveis)',TR.transpositions(B0.get('italiana')).length<tps.length);
 const f1=fenAfter(['Nf3','Nc6','e4']);
 ok('lance que repete uma posição já conhecida por outra ordem é classificado como transposição (sem a ordem cadastrada)',TR.classify(B0.get('italiana'),Chess,f1,'e7e5').kind==='transp');
 ok('com a ordem cadastrada o mesmo lance é “ordem alternativa”',TR.classify(it,Chess,f1,'e7e5').kind==='ordem');
 /* ---- divergência ---- */
 const gp=cat.byId.get('italiana').lineById.get('it-gp').u,tn=cat.byId.get('italiana').lineById.get('it-2n').u;
 const dv=TR.divergence(Chess,gp,tn);
 ok('divergência: Giuoco Piano e Dois Cavalos se separam no 3º lance das pretas (Bc5 × Nf6) e não voltam a se encontrar',dv.index===5&&dv.aNext==='f8c5'&&dv.bNext==='g8f6'&&dv.rejoin===null,JSON.stringify(dv));
 const a=['e2e4','e7e5','g1f3','b8c6','f1c4','f8c5','c2c3','g8f6','d2d3'].map(String),b=['e2e4','e7e5','g1f3','b8c6','f1c4','f8c5','d2d3','g8f6','c2c3'];
 const dv2=TR.divergence(Chess,a,b);
 ok('divergência com transposição: separam-se no 4º lance das brancas e voltam à mesma posição depois de 9 lances',dv2.index===6&&dv2.rejoin&&dv2.rejoin.ia===9&&dv2.rejoin.ib===9,JSON.stringify(dv2));
 ok('linhas idênticas: sem ponto de separação',TR.divergence(Chess,a,a).same===true);
 /* ---- continuação ---- */
 const cont=TR.continuation(it,it.root,'e2e4',12);const ch=new Chess();
 ok('continuação pelo ramo principal: só lances legais, a partir do lance pedido',cont[0]==='e2e4'&&cont.length>=6&&cont.every(u=>mv(ch,u)));
 /* ---- classificação de respostas ---- */
 const fGP=fenAfter(['e4','e5','Nf3','Nc6','Bc4','Bc5']);const nGP=it.nodes.get(key(fGP));
 const princ=TR.children(it,nGP.key).find(e=>e.main);
 const cl=u=>TR.classify(it,Chess,fGP,u);
 ok('lance principal da posição é reconhecido',cl(princ.uci).kind==='principal'&&cl(princ.uci).edge===princ);
 ok('outro lance do catálogo (4.b4, Gambito Evans) é uma ALTERNATIVA aceitável, não erro',cl('b2b4').kind==='alt'&&cl('d2d3').kind==='ordem');
 const lv=cl('h2h3');
 ok('lance legal fora do banco (4.h3) é “livre”: não é marcado como erro e não tem alerta tático',lv.kind==='livre'&&lv.hang===null);
 const hg=cl('c4e6');
 ok('lance legal que perde material (4.Be6 fxe6) é “livre” com alerta tático calculado',hg.kind==='livre'&&hg.hang&&hg.hang.sq==='e6'&&hg.hang.piece==='b',JSON.stringify(hg.hang));
 ok('lance ilegal é rejeitado',cl('e2e5').kind==='ilegal'&&TR.classify(it,Chess,'lixo','e2e4').kind==='ilegal');
 /* ---- base de aberturas ---- */
 const bx=TR.expand(it,Chess,afterBc4,6);const extra=bx.filter(e=>e.src==='base');
 ok('continuações da base do Lichess entram como ramos “base” (legais, ligadas a nós, com nome)',extra.length>=1&&extra.every(e=>e.baseName&&it.nodes.has(e.to))&&TR.check(it,Chess).length===0,extra.map(e=>e.san+':'+e.baseName).join(' | '));
 ok('ramos da base nunca viram exercício nem ramo principal',TR.exercises(it).every(x=>x.accepted.every(u=>it.nodes.get(x.key).edges.get(u).src!=='base'))&&[...it.nodes.values()].every(n=>[...n.edges.values()].every(e=>e.src!=='base'||!e.main)));
 const bx2=TR.expand(it,Chess,afterBc4,6);ok('expandir duas vezes não duplica ramos',bx2.length===bx.length);

 /* ================= parte 2: tela ================= */
 const E=await setup({port:8803,ctxOpts:{serviceWorkers:'block'}});const {p}=E;
 const idleSync=()=>p.waitForFunction(()=>!LAL.isSyncing()&&!LAL.Q.running&&/Tudo em dia|Pronto|em dia/i.test(document.querySelector('[data-status]')?.textContent||'Pronto'),null,{timeout:60000});
 const enter=async u=>{await p.goto(E.url);await p.waitForSelector('#onbU');await p.evaluate(()=>{LAL.S.cfg.coachIntro=1});await p.fill('#onbU',u);await p.waitForTimeout(300);await p.click('#onbB');await p.waitForFunction(x=>LAL.S.user===x&&!!document.querySelector('.app'),u,{timeout:30000});await idleSync();await sleep(300)};
 const toAcademy=async()=>{await p.evaluate(()=>{LAL.S.ui.tsub='aberturas';location.hash='treino';LAL.render()});await p.waitForFunction(()=>LAL.academyReady()&&document.querySelector('.aca'),null,{timeout:15000});await sleep(150)};
 const openTree=async id=>{await p.click(`[data-aca-open=${id}]`);await p.waitForSelector('[data-aca-tree]',{timeout:5000});await p.click('[data-aca-tree]');await p.waitForSelector('#trbd [data-sq]',{timeout:10000});await sleep(200)};
 const side=()=>p.evaluate(()=>document.querySelector('#trside').textContent.replace(/\s+/g,' '));
 const go=async u=>{await p.click(`[data-tr-go="${u}"]`);await sleep(80)};
 const pathLen=()=>p.evaluate(()=>LAL._tree.T.path.length);
 await p.setViewportSize({width:1280,height:860});
 await enter('outro');await toAcademy();
 ok('a entrada da abertura tem o botão “Árvore de variantes”',await p.evaluate(()=>{LAL.S.ui.acaTree=null;return true})&&!!(await p.click('[data-aca-open=italiana]').then(()=>p.waitForSelector('[data-aca-tree]',{timeout:5000}))));
 await p.click('[data-aca-tree]');await p.waitForSelector('#trbd [data-sq]',{timeout:10000});await sleep(200);
 ok('a árvore abre dentro do Treino (sem nova área) com tabuleiro, modos e ramos da posição inicial',await p.evaluate(()=>location.hash==='#treino'&&LAL.S.ui.tsub==='aberturas'&&!!document.querySelector('[data-tr-mode=explorar]')&&document.querySelectorAll('.tr-opt').length>=1)&&/Peão de e2 para e4/.test(await side()));
 for(const u of['e2e4','e7e5','g1f3','b8c6','f1c4'])await go(u);
 let sd=await side();
 ok('Italiana depois de 3.Bc4: respostas Bc5, Nf6 e outras, cada uma com a sua marca (principal/alternativa/base)',/Bispo de f8 para c5/.test(sd)&&/Cavalo de g8 para f6/.test(sd)&&await p.evaluate(()=>document.querySelectorAll('.tr-opt').length>=3&&[...document.querySelectorAll('.tr-opt .tag')].some(t=>/Principal/.test(t.textContent))),sd.slice(0,200));
 ok('o caminho percorrido aparece e marca onde havia outras opções',await p.evaluate(()=>document.querySelectorAll('#trpath button').length===5&&document.querySelectorAll('#trpath .tr-fork').length>=1));
 ok('lição da fase 2 aparece para o último lance (Objetivo)',await p.evaluate(()=>/Objetivo/.test(document.querySelector('.tr-lesson')?.textContent||'')));
 /* voltar e alternar ramos */
 await p.click('[data-tr-goto="2"]');await sleep(100);
 ok('voltar para uma posição anterior pelo caminho',await pathLen()===2&&/Depois de/.test(await side()));
 await p.click('[data-tr-nav=prev]');await sleep(80);ok('botão voltar um lance',await pathLen()===1);
 await go('e7e5');await go('g1f3');await go('b8c6');await go('f1c4');
 await go('f8c5');const fenBc5=await p.evaluate(()=>LAL._tree.cur().fen);
 await p.click('[data-tr-nav=prev]');await sleep(80);await go('g8f6');const fenNf6=await p.evaluate(()=>LAL._tree.cur().fen);
 ok('alternar entre ramificações: voltar e escolher outra resposta muda a posição e as continuações',fenBc5!==fenNf6&&/Ng5|Cavalo de f3 para g5/.test(await side()));
 /* comparar */
 await p.click('[data-tr-nav=prev]');await sleep(80);
 await p.click('[data-tr-cmp="f8c5"]');await p.click('[data-tr-cmp="g8f6"]');await sleep(120);
 const cmp=await p.evaluate(()=>document.querySelector('.tr-cmp')?.textContent.replace(/\s+/g,' ')||'');
 ok('comparar duas respostas: mostra onde se separam, a ideia de cada uma e como continuam',/Comparar duas respostas/.test(cmp)&&/As variantes se separam aqui/.test(cmp)&&/Bispo de f8 para c5/.test(cmp)&&/Cavalo de g8 para f6/.test(cmp)&&/Continua assim/.test(cmp)&&/Ideia/.test(cmp),cmp.slice(0,200));
 ok('a comparação diz se as duas voltam à mesma posição',/(não voltam|transposição)/.test(cmp));
 ok('comparar mostra as duas colunas e o tabuleiro destaca as duas setas',await p.evaluate(()=>document.querySelectorAll('.tr-col').length===2));
 await p.click('[data-tr-cmp="f8c5"]');await sleep(80);
 ok('desmarcar uma resposta tira a comparação',await p.evaluate(()=>!document.querySelector('.tr-cmp')));
 /* separação de duas linhas do catálogo */
 await p.click('[data-tr-linesum]');await sleep(100);
 await p.selectOption('[data-tr-ln="0"]','it-gp');await p.selectOption('[data-tr-ln="1"]','it-2n');await sleep(120);
 const ln=await p.evaluate(()=>document.querySelector('.tr-lines')?.textContent.replace(/\s+/g,' ')||'');
 ok('duas linhas do catálogo: mostra o trecho comum e o ponto exato em que se separam',/As duas começam iguais/.test(ln)&&/Bispo de f8 para c5/.test(ln)&&/Cavalo de g8 para f6/.test(ln),ln.slice(0,260));
 await p.click('[data-tr-goline]');await sleep(100);
 ok('“Ver o ponto de separação no tabuleiro” leva à posição em que as linhas se separam',await pathLen()===5);
 /* transposição na tela */
 await p.evaluate(()=>{LAL._tree.T.path=[];LAL.treeDraw()});await sleep(100);
 for(const u of['g1f3','b8c6','e2e4','e7e5'])await playSq(p,'#trbd',u),await sleep(150);
 const tp=await p.evaluate(()=>document.querySelector('.tr-tp')?.textContent.replace(/\s+/g,' ')||'');
 ok('transposição reconhecida na tela: 1.Nf3 Nc6 2.e4 e5 mostra que a posição também vem de 1.e4 e5 2.Nf3 Nc6',/Transposição/.test(tp)&&/Peão de e2 para e4/.test(tp)&&/mesma/.test(tp),tp.slice(0,200));
 ok('as opções da posição transposta são as da mesma posição (3.Bc4 está disponível)',/Bispo de f1 para c4/.test(await side()));
 /* lance fora do banco */
 await p.evaluate(()=>{LAL._tree.T.path=[];LAL.treeDraw()});await sleep(100);
 await playSq(p,'#trbd','h2h3');await sleep(150);
 ok('lance fora do banco: aviso claro, sem chamar de erro, e a posição continua explorável',/Fora do banco de variantes/.test(await p.evaluate(()=>document.querySelector('#trnote').textContent))&&!/erro\b/.test((await p.evaluate(()=>document.querySelector('#trnote').textContent)).replace('não quer dizer que seja um erro',''))&&/fora do banco de variantes/.test(await side()));
 await p.click('[data-tr-nav=first]');await sleep(80);
 /* ================= treino ================= */
 await p.click('[data-tr-mode=treino]');await sleep(200);
 ok('modo treino: apresenta a posição e pergunta qual lance jogar, sem mostrar a resposta',/Qual lance você joga\?/.test(await side())&&await p.evaluate(()=>document.querySelector('.tr-q')&&!document.querySelector('.tr-fb')));
 const setEx=async path=>{await p.evaluate(pp=>{const L=LAL._tree.exList();const ex=L.find(x=>x.path.join(' ')===pp);LAL._tree.startDrill(ex);LAL._tree.drawDrill()},path.join(' '));await sleep(120)};
 const GPP=['e2e4','e7e5','g1f3','b8c6','f1c4','f8c5'];
 const fb=()=>p.evaluate(()=>document.querySelector('.tr-fb')?.textContent.replace(/\s+/g,' ')||'');
 await setEx(GPP);
 ok('há exercício na posição do Giuoco Piano (quem estuda joga) com mais de um lance aceito',await p.evaluate(()=>LAL._tree.T.drill.ex.accepted.length>=3));
 await p.click('[data-tr-hint]');await sleep(80);
 ok('dica: mostra a ideia sem revelar o lance',await p.evaluate(()=>/Dica/.test(document.querySelector('.tr-hint')?.textContent||''))&&!await p.evaluate(()=>document.querySelector('.tr-fb')));
 const princU=await p.evaluate(()=>LAL._tree.T.drill.ex.principal.uci);
 await playSq(p,'#trbd',princU);await sleep(150);
 let f=await fb();ok('lance principal: confirma e explica a ideia',/Lance principal/.test(f)&&/Ideia/.test(f),f.slice(0,160));
 await p.click('[data-tr-next]');await sleep(100);await setEx(GPP);
 await playSq(p,'#trbd','b2b4');await sleep(150);f=await fb();
 ok('alternativa do repertório (Evans): “Alternativa aceitável”, mostra o principal e a ideia, não trata como erro',/Alternativa aceitável/.test(f)&&/lance principal seria/.test(f)&&!/erro/i.test(f.replace('Não é um erro','')),f.slice(0,240));
 ok('é possível continuar estudando a linha alternativa na árvore',await p.click('[data-tr-cont]').then(()=>sleep(150)).then(()=>p.evaluate(()=>LAL._tree.T.mode==='explorar'&&LAL._tree.T.path.slice(-1)[0]==='b2b4')));
 await p.click('[data-tr-mode=treino]');await sleep(150);await setEx(GPP);
 await playSq(p,'#trbd','d2d3');await sleep(150);f=await fb();
 ok('outra ordem de lances: aceita e explica',/Outra ordem de lances/.test(f)&&/lance principal seria/.test(f),f.slice(0,160));
 await p.click('[data-tr-next]');await setEx(GPP);
 await playSq(p,'#trbd','h2h3');await sleep(150);f=await fb();
 ok('lance legal fora do repertório: explica que é válido, que não é necessariamente erro, e mostra a ideia do principal',/Lance válido, fora do repertório/.test(f)&&/Isso não o torna um erro/.test(f)&&/lance principal do repertório/.test(f)&&/Ideia/.test(f),f.slice(0,260));
 ok('o feedback lista o que o lance faz no tabuleiro (fatos calculados)',/calculado/.test(f));
 await p.click('[data-tr-retry]');await sleep(100);
 await playSq(p,'#trbd','c4e6');await sleep(150);f=await fb();
 ok('lance que perde material: alerta tático concreto (peça e casa) calculado pelo chess.js',/Atenção tática/.test(f)&&/bispo/.test(f)&&/e6/.test(f),f.slice(0,300));
 await p.click('[data-tr-retry]');await playSq(p,'#trbd','c4f7');await sleep(150);f=await fb();
 ok('sacrifício que está na base (Jerome Gambit) é aceito como conhecido, com aviso de que o material é dado de propósito',/Conhecido na teoria/.test(f)&&/gambitos/.test(f),f.slice(0,300));
 ok('depois do feedback é possível tentar outro lance ou continuar a linha na árvore',await p.evaluate(()=>!!document.querySelector('[data-tr-retry]')&&!!document.querySelector('[data-tr-cont]')));
 const dr=await p.evaluate(()=>LAL.S.acab.dr.italiana);
 ok('o histórico do treino de respostas é gravado por abertura (principal, alternativas, fora do repertório)',dr&&dr.n===6&&dr.p===1&&dr.a===3&&dr.l===2,JSON.stringify(dr));
 /* o treino não depende de uma sequência única: vários lances aceitos em posições diferentes */
 ok('treino aceita lances diferentes em posições de pretas (Siciliana: quem estuda joga de pretas)',await (async()=>{await p.click('[data-tr-back]');await p.waitForSelector('[data-aca-tree]');await p.click('[data-aca-back]');await p.waitForSelector('#acaQ');await p.click('[data-aca-open=siciliana]');await p.waitForSelector('[data-aca-tree]');await p.click('[data-aca-tree]');await p.waitForSelector('#trbd [data-sq]');await p.click('[data-tr-mode=treino]');await sleep(200);
  return p.evaluate(()=>LAL._tree.exList().every(x=>x.fen.split(' ')[1]==='b')&&LAL._tree.T.tree.side==='b')})());
 await p.evaluate(()=>{const L=LAL._tree.exList();LAL._tree.startDrill(L.find(x=>x.path.join(' ')==='e2e4'));LAL._tree.drawDrill()});await sleep(120);
 await playSq(p,'#trbd','e7e5');await sleep(150);f=await fb();
 ok('Siciliana: 1.e4 e5 não é a Siciliana, mas é legal e vira “fora do repertório”, sem tratar como erro grave',/Lance válido, fora do repertório/.test(f));
 await p.click('[data-tr-retry]');await playSq(p,'#trbd','c7c5');await sleep(150);f=await fb();
 ok('Siciliana: 1...c5 é o lance principal',/Lance principal/.test(f));
 /* isolamento por usuário */
 await p.evaluate(()=>LAL.setUser('poucos'));await p.waitForFunction(()=>LAL.S.user==='poucos'&&!!document.querySelector('.app'));await idleSync();await sleep(300);
 ok('o histórico do treino é por usuário (outro usuário não herda)',await p.evaluate(()=>!(LAL.S.acab.dr&&LAL.S.acab.dr.italiana)&&!LAL.S.ui.acaTree));
 await p.evaluate(()=>LAL.setUser('outro'));await p.waitForFunction(()=>LAL.S.user==='outro'&&!!document.querySelector('.app'));await idleSync();await sleep(300);
 ok('ao voltar, o histórico do primeiro usuário continua salvo',await p.evaluate(()=>LAL.S.acab.dr&&LAL.S.acab.dr.italiana&&LAL.S.acab.dr.italiana.n===6));
 /* celular */
 await toAcademy();await p.setViewportSize({width:375,height:760});await p.click('[data-aca-open=italiana]');await p.waitForSelector('[data-aca-tree]');await p.click('[data-aca-tree]');await p.waitForSelector('#trbd [data-sq]');
 for(const u of['e2e4','e7e5','g1f3','b8c6','f1c4'])await go(u);
 await p.click('[data-tr-cmp="f8c5"]');await p.click('[data-tr-cmp="g8f6"]');await sleep(150);
 const mob=await p.evaluate(()=>{const d=document.documentElement;const small=[...document.querySelectorAll('#main .chip,#main .lrow,#main [data-tr-nav],#main summary')].filter(e=>e.getBoundingClientRect().height<32&&e.getBoundingClientRect().width>0).length;return {ov:d.scrollWidth>d.clientWidth+1,small,cols:getComputedStyle(document.querySelector('.tr-cols')).gridTemplateColumns.split(' ').length}});
 ok('celular: sem rolagem horizontal, alvos de toque adequados e comparação em uma coluna',!mob.ov&&mob.small===0&&mob.cols===1,JSON.stringify(mob));
 await p.screenshot({path:path.join(__dirname,'results','tree-mobile.png')}).catch(()=>{});
 await p.setViewportSize({width:1280,height:860});
 /* recursos anteriores */
 await p.click('[data-tr-back]');await p.waitForSelector('[data-aca-tree]');
 const k=await p.evaluate(()=>LAL._aca.baseOf(LAL._aca.cat().byId.get('italiana').lineById.get('it-gp')).line.k);await p.click(`[data-op="${k}"]`);await p.waitForSelector('#opbd [data-sq]',{timeout:15000});await sleep(300);
 await p.click('[data-op-nav=next]');await sleep(100);
 ok('estudo de linha da fase 1 e painel de lição da fase 2 continuam funcionando',/Objetivo/.test(await p.evaluate(()=>document.querySelector('.aca-ls')?.textContent||'')));
 ok('sem erros de console',!E.errs.length,E.errs.slice(0,3).join(' | '));
 const fz=ok.done();await E.close();process.exit(fz?1:0);
})().catch(e=>{console.log('ERRO',e);process.exit(1)});
