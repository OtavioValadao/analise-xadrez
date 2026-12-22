// Fase 4 · planos estratégicos por posição e partidas-modelo (Treino › Aberturas).
// Parte 1 (Node): estações de plano validadas com o chess.js (peças, colunas, demo, rupturas), cobertura por abertura e lado,
//   plano muda com a posição, transposição recebe o mesmo plano, estação inválida é descartada; curadoria das partidas
//   (existem na biblioteca CC0, momentos legais e ordenados, alternativas legais, facetas, filtros, fonte).
// Parte 2 (Chromium): painel de plano na árvore, níveis, demo, coleção com filtros, estudo guiado com pausa e pergunta,
//   fonte e aviso de autoria, celular, isolamento por usuário, falha de carga dos JSON, fases anteriores seguem funcionando.
const fs=require('fs'),path=require('path');
const {setup,reporter,sleep,playSq,ROOT,M2}=require('./lib/common.js');
const ok=reporter('plans');
const {Chess}=require(path.join(ROOT,'chess.js'));
const C=require(path.join(ROOT,'js/opening-catalog.js'));
const TR=require(path.join(ROOT,'js/opening-tree.js'));
const P=require(path.join(ROOT,'js/opening-plans.js'));
const rd=f=>JSON.parse(fs.readFileSync(path.join(ROOT,f),'utf8'));
const J=rd('data/opening-curriculum.json'),O=rd('data/opening-orders.json').orders,PJ=rd('data/opening-plans.json'),GJ=rd('data/model-games.json'),MJ=rd('data/models.json');
const mv=(ch,u)=>ch.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||undefined});
const ucis=sans=>{const ch=new Chess();return sans.map(s=>{const m=ch.move(s);return m.from+m.to+(m.promotion||'')})};

(async()=>{
 const cat=C.build(J,{Chess}),B=TR.build(cat,{Chess,orders:O});
 const pl=P.build(PJ,{Chess,Tree:TR});
 ok('todas as estações de plano são válidas (peças, colunas, casas, demo e rupturas conferidas no chess.js)',pl.errors.length===0&&pl.list.length===PJ.stations.length&&pl.list.length>=15,pl.errors.join(' | '));
 const cov={};for(const s of pl.list){cov[s.entry]=cov[s.entry]||{n:0,w:0,b:0};cov[s.entry].n++;if(s.plans.w.goal)cov[s.entry].w++;if(s.plans.b.goal)cov[s.entry].b++}
 ok('as 3 aberturas têm estações, cada uma com plano das brancas E das pretas',['italiana','siciliana','india-do-rei'].every(e=>cov[e]&&cov[e].n>=5&&cov[e].w===cov[e].n&&cov[e].b===cov[e].n),JSON.stringify(cov));
 ok('toda estação tem os 8 elementos pedidos (estrutura, casas, trocas, rupturas, ataques, transição, plano das duas cores)',pl.list.every(s=>s.structure.t&&s.squares.length>=2&&s.trades.exchange&&s.trades.preserve&&s.breaks.length>=1&&s.attacks&&s.transition&&s.plans.w.help.length>=2&&s.plans.b.help.length>=2));
 ok('cada plano explica o que quer alcançar, por que faz sentido, o que ajuda e o que o adversário faz para dificultar',pl.list.every(s=>['w','b'].every(c=>{const p=s.plans[c];return p.goal.length>20&&p.why.length>30&&p.counter.length>20&&p.demo.length>=3})));
 ok('os planos das brancas e das pretas são textos diferentes (não é uma lista genérica copiada)',pl.list.every(s=>s.plans.w.goal!==s.plans.b.goal&&s.plans.w.why!==s.plans.b.why));
 ok('não há dois textos de “goal” iguais entre estações (o plano muda conforme a posição)',new Set(pl.list.map(s=>s.plans.w.goal)).size===pl.list.length);
 /* plano por posição */
 const it=(...a)=>ucis(a);
 const f0=pl.forPath('italiana',it('e4','e5','Nf3','Nc6','Bc4','Bc5'));
 const f1=pl.forPath('italiana',it('e4','e5','Nf3','Nc6','Bc4','Bc5','c3','Nf6','d3'));
 const f2=pl.forPath('italiana',it('e4','e5','Nf3','Nc6','Bc4','Bc5','b4','Bxb4','c3','Ba5','d4'));
 ok('na posição de 3...Bc5 o plano é do Giuoco; depois de 4.c3 Nf6 5.d3 vira o Pianissimo; no Evans vira o do gambito',f0&&f0.station.id==='it-giuoco'&&f1&&f1.station.id==='it-pianissimo'&&f2&&f2.station.id==='it-evans',[f0,f1,f2].map(f=>f&&f.station.id).join(','));
 ok('os três planos são realmente diferentes (objetivo das brancas)',new Set([f0,f1,f2].map(f=>f.station.plans.w.goal)).size===3);
 ok('a estação pega é a mais recente do caminho; depois de lances extras a estação continua e informa a distância',(()=>{const f=pl.forPath('italiana',it('e4','e5','Nf3','Nc6','Bc4','Bc5','c3','Nf6','d3','d6','O-O'));return f&&f.station.id==='it-pianissimo'&&f.at===9&&f.exact===false})());
 ok('transposição recebe o mesmo plano (4.d3 Nf6 5.c3 por outra ordem → Pianissimo)',(()=>{const f=pl.forPath('italiana',it('e4','e5','Nf3','Nc6','Bc4','Bc5','d3','Nf6','c3'));return f&&f.station.id==='it-pianissimo'})());
 ok('posição fora de qualquer estação não recebe plano inventado',pl.forPath('italiana',it('e4','e5','Nf3','Nc6','Bb5'))===null||pl.forPath('italiana',it('e4','e5','Nf3','Nc6','Bb5'))===undefined);
 const kg=pl.forPath('india-do-rei',ucis(['d4','Nf6','c4','g6','Nc3','Bg7','e4','d6','Nf3','O-O','Be2','e5','O-O','Nc6','d5','Ne7','Ne1','Nd7','Be3','f5']));
 ok('Índia do Rei: com …f5 já jogado o plano é o da corrida (outro texto que o de antes de …f5)',kg&&kg.station.id==='ki-mdp-f5'&&kg.station.plans.w.goal!==pl.forPath('india-do-rei',ucis(['d4','Nf6','c4','g6','Nc3','Bg7','e4','d6','Nf3','O-O','Be2','e5','O-O','Nc6','d5','Ne7'])).station.plans.w.goal);
 ok('níveis: iniciante vê menos que intermediário e avançado',P.LEVEL_SHOW[0].length<P.LEVEL_SHOW[1].length&&P.LEVEL_SHOW[1].length<P.LEVEL_SHOW[2].length&&P.LEVEL_SHOW[0].includes('goal')&&!P.LEVEL_SHOW[0].includes('attacks')&&P.LEVEL_SHOW[2].includes('transition'));
 /* validação: estações inválidas */
 const base=PJ.stations.find(s=>s.id==='it-pianissimo');
 const bad=(patch,msg)=>{const s=JSON.parse(JSON.stringify(base));s.id='x';patch(s);const r=P.build({stations:[s]},{Chess,Tree:TR});return r.list.length===0&&r.errors.length===1};
 ok('estação com peça que não está na posição é descartada',bad(s=>{s.verify.pieces.h5='wq'}));
 ok('estação com lance de demonstração ilegal é descartada',bad(s=>{s.plans.w.demo=['Qh5','Nf6','Qxf7']}));
 ok('estação com ruptura “agora” ilegal é descartada',bad(s=>{s.breaks=[{san:'Qh5',t:'x',now:true}]}));
 ok('estação com caminho ilegal é descartada',bad(s=>{s.path='1.e4 e5 2.Ke3 Nc6'}));
 ok('estação sem plano das pretas é descartada',bad(s=>{delete s.plans.b}));
 ok('estação sem casas importantes é descartada',bad(s=>{s.squares=[]}));
 ok('estação de abertura inexistente é descartada nas partidas/planos (entry não vazio)',bad(s=>{s.entry=''}));

 /* ---- partidas-modelo ---- */
 const books=new Map(MJ.books.map(b=>[b.id,b]));
 const games=MJ.games.map(g=>({...g,u:g.u.split(' '),B:books.get(g.bk),year:g.h.Date?+g.h.Date.slice(0,4)||null:null}));
 const gm=P.buildGames(GJ,{Chess,Tree:TR,trees:B,games,cat});
 ok('curadoria válida: todas as partidas curadas existem na biblioteca CC0 e passam na validação',gm.errors.length===0&&gm.list.length===GJ.games.length&&gm.list.length>=10,gm.errors.join(' | '));
 ok('as partidas reaproveitam a biblioteca existente (mesmos ids, mesma fonte CC0, mesma revisão)',gm.list.every(x=>MJ.games.some(g=>g.id===x.id))&&/CC0/.test(MJ.license)&&MJ.rev&&MJ.url);
 ok('todo momento: lance legal, ordem crescente, na vez do lado de estudo, com ideia explicada e (se houver) alternativas legais e diferentes do lance da partida',gm.list.every(x=>x.moments.length>=2&&x.moments.every((m,i)=>{const ch=new Chess(x.fens[m.ply]);const want=x.g.u[m.ply];return ch.turn()===x.g.side&&m.idea.length>=40&&(i===0||m.ply>x.moments[i-1].ply)&&(m.alts||[]).every(a=>{const mm=ch.move(a.san);ch.undo();return mm&&mm.from+mm.to+(mm.promotion||'')!==want&&a.why.length>20})})));
 ok('cada partida tem abertura, variante (por posição), jogador, época, temas e dificuldade',gm.list.every(x=>x.entry&&x.players.length===2&&x.era&&x.themes.length>=1&&[1,2,3].includes(x.diff)&&x.themes.every(t=>P.THEMES[t]))&&gm.list.filter(x=>x.variant).length>=9);
 const fc=gm.facets();
 ok('facetas: abertura, variante, jogador, época, tema e dificuldade (com contagens)',['entry','variant','player','era','theme','diff'].every(k=>fc[k]&&fc[k].size>=2)&&['italiana','siciliana','india-do-rei'].every(e=>fc.entry.get(e)>=3));
 ok('filtros combinam (abertura + dificuldade; jogador; tema; busca)',gm.filter({entry:'italiana'}).length===fc.entry.get('italiana')&&gm.filter({entry:'siciliana',diff:'3'}).every(x=>x.entry==='siciliana'&&x.diff===3)&&gm.filter({player:'Fischer'}).length>=8&&gm.filter({theme:'gambito'}).length>=2&&gm.filter({entry:'italiana',diff:'3'}).length===0);
 ok('a variante é calculada pelas posições da partida (Fischer–Fine = Gambito Evans; Fischer–Larsen = Dragão: Ataque Iugoslavo)',/Evans/.test(gm.get('fis60-ua8tte').variant.name)&&/Iugoslavo/.test(gm.get('fis60-esd7te').variant.name));
 ok('Italiana tem poucas partidas (3): a limitação é real e documentada, não escondida',gm.byEntry('italiana').length===3);
 ok('só o texto próprio do aplicativo: nenhuma ideia contém marcas de comentário de livro (notas “!”, “?”, aspas de autor)',gm.list.every(x=>x.moments.every(m=>!/[“”"]/.test(m.idea)&&!/\b(diz|escreve|comenta|segundo)\s+(Fischer|Tal)/i.test(m.idea))));
 ok('o JSON das partidas-modelo não repete lances nem cabeçalhos (só ids e curadoria)',GJ.games.every(g=>!g.u&&!g.h&&!g.pgn)&&/próprios/.test(GJ.note));

 /* ================= navegador ================= */
 const E=await setup({port:8806,ctxOpts:{serviceWorkers:'block'}});const {p}=E;
 const enter=async u=>{await p.goto(E.url);await p.waitForSelector('#onbU');await p.evaluate(()=>{LAL.S.cfg.coachIntro=1});await p.fill('#onbU',u);await p.waitForTimeout(300);await p.click('#onbB');await p.waitForFunction(x=>LAL.S.user===x&&!!document.querySelector('.app'),u,{timeout:30000});await sleep(300)};
 const toAcademy=async()=>{await p.evaluate(()=>{LAL.S.ui.tsub='aberturas';location.hash='treino';LAL.S.ui.acaEntry=null;LAL.S.ui.acaTree=null;LAL.S.ui.acaGames=false;LAL.S.ui.acaGame=null;LAL.render()});await p.waitForFunction(()=>LAL.academyReady()&&document.querySelector('.aca'),null,{timeout:15000});await sleep(250)};
 await p.setViewportSize({width:1280,height:860});
 await enter('plano1');await toAcademy();
 ok('a Academia carrega planos e partidas-modelo e mostra o botão da coleção',await p.evaluate(()=>!!LAL.academyPlans()&&LAL.academyPlans().list.length>=15&&!!LAL.academyGames()&&LAL.academyGames().list.length>=10&&!!document.querySelector('[data-aca-games-of=""]')));
 await p.click('[data-aca-open=italiana]');await p.waitForSelector('[data-aca-plan]');
 ok('a entrada da abertura lista os planos estratégicos e as partidas-modelo dela',await p.evaluate(()=>document.querySelectorAll('[data-aca-plan]').length>=4&&document.querySelectorAll('[data-aca-game]').length===3));
 await p.click('[data-aca-plan=it-pianissimo]');await p.waitForSelector('#trbd [data-sq]',{timeout:10000});await sleep(250);
 const planTxt=()=>p.evaluate(()=>(document.querySelector('.tr-plan')?.textContent||'').replace(/\s+/g,' '));
 let pt=await planTxt();
 ok('o botão do plano abre a árvore já na posição âncora, com o plano das duas cores e a explicação',await p.evaluate(()=>LAL._tree.T.path.length===9)&&/Pianissimo/.test(pt)&&/Plano das brancas/.test(pt)&&/Plano das pretas/.test(pt)&&/O que quer alcançar/.test(pt)&&/Por que faz sentido/.test(pt),pt.slice(0,200));
 await p.evaluate(()=>{LAL.S.cfg.acaLv=0;LAL.S.acab=LAL.S.acab||{v:1,seen:{},f:{}};LAL.S.acab.lv=0;LAL.render()});await p.waitForSelector('#trbd [data-sq]');await sleep(250);
 const t0=await planTxt();
 await p.evaluate(()=>{LAL.S.acab.lv=2;LAL.render()});await p.waitForSelector('#trbd [data-sq]');await sleep(250);
 const t2=await planTxt();
 ok('o nível muda a profundidade: iniciante sem ataques/transição; avançado com “Ataques típicos” e “Transição”',!/Ataques típicos/.test(t0)&&/Ataques típicos/.test(t2)&&/Transição para o meio-jogo/.test(t2)&&t2.length>t0.length*1.4,`${t0.length} → ${t2.length}`);
 await p.evaluate(()=>{LAL.S.acab.lv=1;LAL.render()});await p.waitForSelector('#trbd [data-sq]');await sleep(250);
 const changePlan=async(path)=>{await p.evaluate(x=>{LAL._tree.T.path=x;LAL._tree.T.sel=[];LAL.treeDraw()},path);await sleep(200);return planTxt()};
 const pg=await changePlan(ucis(['e4','e5','Nf3','Nc6','Bc4','Bc5']));
 ok('mudando de posição na árvore o plano muda (Giuoco ≠ Pianissimo)',/Giuoco Piano/.test(pg)&&!/Pianissimo/.test(pg.split('Plano das brancas')[0]));
 const pe=await changePlan(ucis(['e4','e5','Nf3','Nc6','Bc4','Bc5','b4','Bxb4','c3','Ba5','d4']));
 ok('no Gambito Evans o plano é outro e fala do gambito',/Evans/.test(pe)&&/peão/.test(pe));
 const pn=await changePlan(ucis(['e4','e5','Nf3','Nc6','Bb5']));
 ok('posição sem estação diz com honestidade que não há plano cadastrado',/Ainda não há um plano/.test(pn));
 await changePlan(ucis(['e4','e5','Nf3','Nc6','Bc4','Bc5','c3','Nf6','d3']));
 await p.click('[data-aca-det=pl-squares]');await sleep(100);await p.click('[data-pl-marks]');await sleep(150);
 ok('“Mostrar as casas” destaca no tabuleiro as casas importantes do plano',await p.evaluate(()=>LAL._tree.T.marks===true&&/Esconder as casas/.test(document.querySelector('.tr-plan').textContent)));
 await p.click('[data-pl-demo=w]');await sleep(250);
 ok('“Ver o plano em jogo” leva a árvore pelos lances de exemplo, avisando que é só um exemplo',await p.evaluate(()=>LAL._tree.T.path.length>9)&&/Exemplo de execução/.test(await p.evaluate(()=>document.querySelector('#trnote').textContent)));
 /* coleção */
 await toAcademy();await p.click('[data-aca-games-of=""]');await p.waitForSelector('.gm-list');
 const rows=()=>p.evaluate(()=>document.querySelectorAll('.gm-list [data-aca-game]').length);
 ok('coleção: lista todas as partidas curadas, com abertura, variante, jogadores, época, tema, dificuldade e pausas',await rows()===11&&await p.evaluate(()=>{const t=document.querySelector('.gm-list').textContent;return /Fischer – Fine/.test(t)&&/Gambito Evans/.test(t)&&/Fácil de seguir/.test(t)&&/pausas/.test(t)&&/1960/.test(t)}));
 ok('coleção: seis filtros (abertura, variante, jogador, época, tema, dificuldade)',await p.evaluate(()=>document.querySelectorAll('.gm-filters select').length===6));
 await p.selectOption('[data-gf=entry]','siciliana');await sleep(200);
 ok('filtro por abertura mostra só as partidas dela',await rows()===4);
 await p.selectOption('[data-gf=diff]','3');await sleep(200);
 ok('filtros combinados (Siciliana + avançada) restringem a lista',await rows()===3);
 await p.selectOption('[data-gf=diff]','');await p.selectOption('[data-gf=entry]','');await p.selectOption('[data-gf=player]','Tal');await sleep(200);
 ok('filtro por jogador (Tal) mostra as partidas dele',await rows()===2);
 await p.click('[data-gf-clear]');await sleep(200);
 ok('limpar filtros volta à lista completa',await rows()===11);
 ok('a fonte e a licença aparecem na coleção, com o aviso de que os comentários são do aplicativo',await p.evaluate(()=>{const t=document.querySelector('.gm').textContent;return /CC0/.test(t)&&/brianerdelyi/.test(t)&&/próprios do aplicativo/.test(t)&&/Italiana, Siciliana e Índia do Rei/.test(t)}));
 /* estudo */
 await p.click('[data-aca-game=fis60-ua8tte]');await p.waitForSelector('#gmbd [data-sq]');await sleep(250);
 ok('abrir uma partida mostra cabeçalho, resumo, fonte/licença/livro e o modo acompanhar',await p.evaluate(()=>{const t=document.querySelector('.gm-study').textContent;return /Fischer – Reuben Fine/.test(t)&&/Gambito Evans/.test(t)&&/My 60 Memorable Games/.test(t)&&/CC0/.test(t)&&/Os comentários do livro não estão incluídos/.test(t)}));
 const idx=()=>p.evaluate(()=>LAL._gm.G.i);
 await p.click('[data-gm-nav=next]');await p.click('[data-gm-nav=next]');await sleep(150);
 ok('avançar lance a lance mostra o lance por extenso e o plano da posição',await idx()===2&&await p.evaluate(()=>/(Peão|Cavalo|Bispo)/.test(document.querySelector('#gmside').textContent)&&!!document.querySelector('.gm-plan .pln')));
 await p.click('[data-gm-nav=prev]');await sleep(100);
 ok('voltar um lance funciona',await idx()===1);
 await p.click('[data-gm-nav=first]');await sleep(100);
 ok('ir ao início funciona',await idx()===0);
 ok('o próximo momento importante é anunciado e leva até ele',await p.evaluate(()=>/Próximo momento importante: lance 8/.test(document.querySelector('#gmside').textContent)));
 await p.click('[data-gm-to="14"]');await sleep(150);
 ok('“Ir até lá” leva à posição do momento importante',await idx()===14);
 await p.click('[data-gm-nav=next]');await sleep(150);
 ok('depois do lance do momento aparece “Momento importante” com a ideia e a nota de autoria',await p.evaluate(()=>{const t=document.querySelector('#gmside').textContent;return /Momento importante/.test(t)&&/Comentário próprio do aplicativo, não do jogador nem de livro/.test(t)}));
 /* guiado */
 await p.click('[data-gm-mode=guiado]');await sleep(200);
 ok('estudo guiado reinicia na posição inicial',await idx()===0);
 for(let k=0;k<14;k++){await p.click('[data-gm-nav=next]');await sleep(40)}
 await sleep(150);
 ok('na posição do momento a partida PARA e pergunta “O que você jogaria?”, sem mostrar o plano nem a resposta',await idx()===14&&await p.evaluate(()=>{const t=document.querySelector('#gmside').textContent;return /o que você jogaria\?/i.test(t)&&!document.querySelector('.gm-plan')&&!/Qb3|Dama de d1 para b3/.test(t)&&!document.querySelector('[data-gm-nav=next]')}),await p.evaluate(()=>JSON.stringify([LAL._gm.G.i,!!document.querySelector('.gm-plan'),document.querySelector('#gmside').textContent.slice(0,150),!!document.querySelector('[data-gm-nav=next]')])));
 ok('o tabuleiro aceita o lance do usuário nessa pausa e há dica opcional',await p.evaluate(()=>!!document.querySelector('[data-gm-hint]')&&!!document.querySelector('[data-gm-skip]')));
 await p.click('[data-gm-hint]');await sleep(100);
 ok('a dica aparece só quando pedida',await p.evaluate(()=>/Dica:/.test(document.querySelector('#gmside').textContent)));
 await playSq(p,'#gmbd','d1b3');await sleep(300);
 let fb=await p.evaluate(()=>document.querySelector('#gmside').textContent.replace(/\s+/g,' '));
 ok('lance igual ao da partida: “Igual ao lance da partida”, ideia do lance, o que faz no tabuleiro, plano e botão continuar',/Igual ao lance da partida/.test(fb)&&/A ideia do lance da partida/.test(fb)&&/Comentário próprio do aplicativo/.test(fb)&&await p.evaluate(()=>!!document.querySelector('[data-gm-cont]')));
 ok('o resultado fica registrado só para este usuário (1 pausa, 1 igual)',await p.evaluate(()=>{const r=LAL.S.acab.gm['fis60-ua8tte'];return r&&r.n===1&&r.hit===1}));
 await p.click('[data-gm-cont]');await sleep(200);
 ok('continuar volta a acompanhar a partida (lance seguinte)',await idx()===15);
 for(let k=0;k<3;k++){await p.click('[data-gm-nav=next]');await sleep(40)}await sleep(200);
 ok('segunda pausa (10.Nd5, lance 18) também para e pergunta',await idx()===18&&await p.evaluate(()=>/o que você jogaria\?/i.test(document.querySelector('#gmside').textContent)));
 const fenQ=await p.evaluate(()=>LAL._gm.cur().fens[18]);
 const ch0=new Chess(fenQ);const other=ch0.moves({verbose:true}).find(m=>m.san==='Bg5'||m.san==='Nb5'||m.san==='Qd3')||ch0.moves({verbose:true})[0];
 await playSq(p,'#gmbd',other.from+other.to);await sleep(300);
 fb=await p.evaluate(()=>document.querySelector('#gmside').textContent.replace(/\s+/g,' '));
 ok('lance diferente: não é chamado de erro, mostra o lance da partida, a ideia e oferece comparar com o motor',/Lance diferente do da partida/.test(fb)&&/Ser diferente não quer dizer que seja pior/.test(fb)&&/A ideia do lance da partida/.test(fb)&&await p.evaluate(()=>!!document.querySelector('[data-gm-eng]')));
 ok('a ideia mostrada é a curada (menciona o ataque à dama e ao cavalo)',/dama/.test(fb)&&/cavalo/.test(fb));
 ok('mostra a posição depois do lance do usuário e volta para a da partida',await p.evaluate(()=>!!document.querySelector('[data-gm-view=mine]'))&&(await p.click('[data-gm-view=mine]'),await sleep(150),await p.evaluate(()=>!!document.querySelector('[data-gm-view=game]'))));
 ok('o progresso conta as pausas (2) e os acertos (1)',await p.evaluate(()=>{const r=LAL.S.acab.gm['fis60-ua8tte'];return r.n===2&&r.hit===1}));
 await p.click('[data-gm-cont]');await sleep(150);
 /* alternativa curada */
 await p.click('[data-gm-list]');await p.waitForSelector('.gm-list');await p.click('[data-aca-game=fis60-ua8tte]');await p.waitForSelector('#gmbd [data-sq]');await p.click('[data-gm-mode=guiado]');
 for(let k=0;k<14;k++){await p.click('[data-gm-nav=next]');await sleep(30)}await sleep(150);
 const alt=await p.evaluate(()=>{const x=LAL._gm.cur(),ch=new Chess(x.fens[14]);return ch.moves({verbose:true}).some(m=>m.san==='Nxc3')});
 ok('(preparação) a alternativa curada Nxc3 é um lance legal nessa posição',alt);
 /* celular */
 await p.setViewportSize({width:375,height:760});await sleep(300);
 ok('celular: estudo guiado sem rolagem horizontal',await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1));
 await toAcademy();await p.click('[data-aca-games-of=""]');await p.waitForSelector('.gm-list');await sleep(200);
 ok('celular: coleção sem rolagem horizontal e filtros acessíveis',await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1&&[...document.querySelectorAll('.gm-filters select')].every(s=>s.getBoundingClientRect().height>=36)));
 await toAcademy();await p.click('[data-aca-open=italiana]');await p.waitForSelector('[data-aca-tree]');await p.click('[data-aca-tree]');await p.waitForSelector('#trbd [data-sq]');await sleep(300);
 ok('celular: árvore com painel de plano sem rolagem horizontal',await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1));
 await p.setViewportSize({width:1280,height:860});
 /* isolamento por usuário */
 const mine=await p.evaluate(()=>JSON.stringify(LAL.S.acab.gm));
 await p.evaluate(()=>LAL.setUser('poucos'));await sleep(500);
 ok('outro usuário não vê o progresso das partidas (cada usuário separado)',await p.evaluate(()=>!(LAL.S.acab&&LAL.S.acab.gm&&Object.keys(LAL.S.acab.gm).length)));
 await p.evaluate(()=>LAL.setUser('plano1'));await sleep(500);
 ok('ao voltar, o progresso do primeiro usuário continua',await p.evaluate(()=>JSON.stringify(LAL.S.acab.gm))===mine);
 /* falha de carga */
 const ctx2=await E.b.newContext({viewport:{width:1280,height:860},serviceWorkers:'block'});await M2.install(ctx2,E.st);const e2=await ctx2.newPage();await e2.route('**/data/opening-plans.json',r=>r.abort());await e2.route('**/data/model-games.json',r=>r.abort());
 await e2.goto(E.url);await e2.waitForSelector('#onbU');await e2.evaluate(()=>{LAL.S.cfg.coachIntro=1});await e2.fill('#onbU','falha');await e2.waitForTimeout(300);await e2.click('#onbB');await e2.waitForFunction(()=>LAL.S.user==='falha'&&!!document.querySelector('.app'),null,{timeout:30000});
 await e2.evaluate(()=>{LAL.S.ui.tsub='aberturas';location.hash='treino';LAL.render()});await e2.waitForFunction(()=>LAL.academyReady()&&document.querySelector('.aca'),null,{timeout:15000});await sleep(300);
 await e2.click('[data-aca-open=italiana]');await e2.waitForSelector('[data-aca-tree]');
 ok('sem os JSON de planos e partidas a Academia continua funcionando (as seções somem, sem erro)',await e2.evaluate(()=>!document.querySelector('[data-aca-plan]')&&!document.querySelector('[data-aca-game]')&&!!document.querySelector('[data-aca-tree]')&&!document.querySelector('[data-aca-games-of]')));
 await e2.click('[data-aca-tree]');await e2.waitForSelector('#trbd [data-sq]');await sleep(300);
 ok('sem os planos a árvore continua funcionando e não mostra plano inventado',await e2.evaluate(()=>!!document.querySelector('#trside')&&/Ainda não há um plano|^$/.test((document.querySelector('.tr-plan')?.textContent||'').replace(/\s+/g,' ').replace(/^.*(Ainda não há um plano).*$/,'$1')||'')));
 await ctx2.close();
 /* fases anteriores */
 await toAcademy();
 ok('fases anteriores: catálogo, entrada e árvore continuam (busca, lições, árvore)',await p.evaluate(()=>!!document.querySelector('.aca-search')&&LAL.academyTrees().get('italiana').side==='w'));
 ok('o painel de planos não sobrescreve o painel do plano personalizado da Evolução (nomes distintos)',await p.evaluate(()=>typeof LAL.planPanel==='function'&&typeof LAL.openingPlanPanel==='function'&&LAL.planPanel!==LAL.openingPlanPanel));
 ok('sem erros de página no navegador',E.errs.length===0,E.errs.join(' | '));
 await E.close();ok.done();
})().catch(e=>{console.error(e);process.exit(1)});
