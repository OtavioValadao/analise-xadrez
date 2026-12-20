// Academia de Aberturas (Treino › Aberturas): catálogo global, busca e filtros, navegação, separação dos dados.
// Parte 1 (Node, sem navegador): o catálogo em si — conteúdo válido, lances legais, ligação com a base do Lichess,
//   busca por nome/ECO/lances, filtros, separação brancas × pretas e extensibilidade.
// Parte 2 (Chromium): a tela — entrada pelo Treino sem nova área de navegação, uso sem partidas importadas, navegação até o
//   estudo da linha e volta, filtros na tela, celular, isolamento do progresso entre usuários, persistência e falha de carga.
const fs=require('fs'),path=require('path');
const {setup,reporter,sleep,ROOT}=require('./lib/common.js');
const ok=reporter('academy');
const {Chess}=require(path.join(ROOT,'chess.js'));
const C=require(path.join(ROOT,'js/opening-catalog.js'));
const JSONF=path.join(ROOT,'data/opening-curriculum.json');
const J=JSON.parse(fs.readFileSync(JSONF,'utf8'));
const OPN=JSON.parse(fs.readFileSync(path.join(ROOT,'data/openings.json'),'utf8'));
function h32(s,seed){let h=seed>>>0;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)>>>0}return h}
const hkey=fen=>{const k=fen.split(' ').slice(0,4).join(' ');return h32(k,2166136261).toString(36)+'.'+h32(k,0x9747b28c).toString(36)};
const byK=new Map(OPN.lines.map(l=>[l[3],l]));
const ids=r=>r.map(x=>x.entry.id);

(async()=>{
 /* ================= parte 1: catálogo ================= */
 const cat=C.build(J,{Chess});
 ok('catálogo válido: nenhum erro de estrutura e todos os lances legais',cat.errors.length===0&&cat.entries.length>=3,cat.errors.join('; '));
 ok('coleção inicial: Italiana (brancas), Siciliana (pretas contra 1.e4) e Índia do Rei (pretas contra 1.d4)',
  ['italiana','siciliana','india-do-rei'].every(i=>cat.byId.has(i))&&cat.byId.get('italiana').side==='w'&&cat.byId.get('siciliana').side==='b'&&cat.byId.get('siciliana').vs==='e4'&&cat.byId.get('india-do-rei').vs==='d4');
 ok('toda entrada tem variantes do próprio lado e respostas do adversário, com subvariantes',cat.entries.every(e=>e.lines.some(l=>l.grp==='own')&&e.lines.some(l=>l.grp==='reply'))&&cat.entries.every(e=>e.lines.some(l=>l.parent)));
 ok('toda linha é popular, clássica ou menos comum, com nome, lances e ECO',cat.entries.every(e=>e.lines.every(l=>['popular','classica','secundaria'].includes(l.kind)&&l.name&&l.sans.length>=3&&/^[A-E]\d\d$/.test(l.eco))));
 ok('há linhas populares e linhas clássicas em cada entrada',cat.entries.every(e=>e.lines.some(l=>l.kind==='popular')&&e.lines.some(l=>l.kind==='classica')));
 /* ligação com a base de aberturas: cada linha termina numa posição nomeada, ou passa por uma (para o estudo e o treino reaproveitados) */
 let noBase=[],ecoDiff=[],exact=0;
 for(const e of cat.entries)for(const l of e.lines){const ch=new Chess();let best=null;l.u.forEach((u,i)=>{ch.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||undefined});if(i>=2){const b=byK.get(hkey(ch.fen()));if(b)best={b,exact:i===l.u.length-1}}});
  if(!best)noBase.push(l.id);else if(best.exact){exact++;if(best.b[0]!==l.eco)ecoDiff.push(`${l.id}:${l.eco}≠${best.b[0]}`)}}
 ok('toda linha se liga a uma posição nomeada da base de aberturas (estudo e treino reaproveitados)',noBase.length===0,noBase.join(','));
 ok('quando a linha termina numa posição nomeada, o código ECO do catálogo é o da base',ecoDiff.length===0&&exact>10,ecoDiff.join(', ')+` (${exact} exatas)`);
 ok('o código ECO de cada linha está dentro da faixa da entrada',cat.entries.every(e=>e.lines.every(l=>l.eco>=e.eco[0]&&l.eco<=e.eco[1])));
 const najd=cat.byId.get('siciliana').lineById;
 ok('subvariantes: o Ataque Inglês é filho da Najdorf, que é filha da Siciliana Aberta',najd.get('si-najdorf-ea').parent==='si-najdorf'&&najd.get('si-najdorf').parent==='si-open'&&najd.get('si-open').parent===null);
 ok('o catálogo global não contém dados de usuário (progresso, repertório, histórico)',!/"(progress|progresso|user|usuario|repertoire|rep|history|historico|runs|seen)"\s*:/.test(fs.readFileSync(JSONF,'utf8')));

 /* busca */
 const S=q=>ids(C.search(cat,q));
 ok('busca pelo nome da abertura, sem diferenciar maiúsculas e acentos',JSON.stringify(S({q:'ITALIANA'}))==='["italiana"]'&&JSON.stringify(S({q:'siciliana'}))==='["siciliana"]');
 ok('busca pelo nome da defesa em português e em inglês, com ou sem acento',JSON.stringify(S({q:'índia do rei'}))==='["india-do-rei"]'&&JSON.stringify(S({q:'indio'}))==='["india-do-rei"]'&&JSON.stringify(S({q:"king's indian"}))==='["india-do-rei"]'&&JSON.stringify(S({q:'sicilian defense'}))==='["siciliana"]');
 const najdorf=C.search(cat,{q:'najdorf'});
 ok('busca por variante encontra a entrada e mostra as linhas que casaram',najdorf.length===1&&najdorf[0].entry.id==='siciliana'&&najdorf[0].hits.some(h=>h.line.id==='si-najdorf')&&najdorf[0].hits.some(h=>h.line.id==='si-najdorf-ea'));
 ok('busca combinando entrada e variante (“siciliana dragão”)',C.search(cat,{q:'siciliana dragao'}).some(r=>r.hits.some(h=>h.line.id==='si-dragon')));
 ok('busca por código ECO exato, por prefixo e dentro da faixa',JSON.stringify(S({q:'B90'}))==='["siciliana"]'&&JSON.stringify(S({q:'b9'}))==='["siciliana"]'&&JSON.stringify(S({q:'e9'}))==='["india-do-rei"]'&&JSON.stringify(S({q:'B25'}))==='["siciliana"]');
 ok('ECO: “C54” acha a Italiana e as linhas C54; “E97” acha a Índia do Rei',JSON.stringify(S({q:'C54'}))==='["italiana"]'&&C.search(cat,{q:'C54'})[0].hits.some(h=>h.line.id==='it-pianissimo')&&JSON.stringify(S({q:'e97'}))==='["india-do-rei"]');
 ok('ECO fora de qualquer faixa não acha nada',S({q:'A00'}).length===0&&S({q:'D30'}).length===0);
 ok('busca por movimento inicial: 1.e4 → Italiana e Siciliana; d4 → Índia do Rei',JSON.stringify(S({q:'1.e4'}))==='["italiana","siciliana"]'&&JSON.stringify(S({q:'e4'}))==='["italiana","siciliana"]'&&JSON.stringify(S({q:'d4'}))==='["india-do-rei"]');
 ok('busca por sequência de lances: “1.e4 c5”, “e4 e5 Nf3”, “1. d4 Nf6 2. c4”',JSON.stringify(S({q:'1.e4 c5'}))==='["siciliana"]'&&JSON.stringify(S({q:'e4 e5 Nf3'}))==='["italiana"]'&&JSON.stringify(S({q:'1. d4 Nf6 2. c4'}))==='["india-do-rei"]');
 ok('busca por lance de resposta isolado (“c5”, “Nf6”) e por lances profundos',S({q:'c5'}).includes('siciliana')&&S({q:'Nf6'}).includes('india-do-rei')&&JSON.stringify(S({q:'e4 c5 Nf3 d6 d4 cxd4'}))==='["siciliana"]');
 ok('lance que não existe no catálogo não acha nada',S({q:'1.h4'}).length===0&&S({q:'zzzz'}).length===0);
 ok('busca vazia lista tudo, na ordem do catálogo',JSON.stringify(S({q:''}))===JSON.stringify(cat.entries.map(e=>e.id)));

 /* filtros e separação por lado */
 ok('filtro de lado: brancas só tem entradas de brancas; pretas só de pretas',JSON.stringify(S({side:'w'}))==='["italiana"]'&&JSON.stringify(S({side:'b'}))==='["siciliana","india-do-rei"]');
 ok('filtro de pretas por ataque: contra 1.e4, contra 1.d4, outras estruturas',JSON.stringify(S({side:'b',vs:'e4'}))==='["siciliana"]'&&JSON.stringify(S({side:'b',vs:'d4'}))==='["india-do-rei"]'&&S({side:'b',vs:'outras'}).length===0);
 ok('filtro de categoria: aberturas × defesas × sistemas',JSON.stringify(S({cat:'abertura'}))==='["italiana"]'&&JSON.stringify(S({cat:'defesa'}))==='["siciliana","india-do-rei"]'&&S({cat:'sistema'}).length===0);
 ok('filtros combinados com a busca (lado + ECO; lado errado não acha)',JSON.stringify(S({q:'B90',side:'b'}))==='["siciliana"]'&&S({q:'B90',side:'w'}).length===0&&S({q:'italiana',side:'b'}).length===0);
 ok('filtro de tipo de linha (popular/clássica) mantém só entradas com esse tipo',S({kind:'classica'}).length===3&&C.entryLines(cat.byId.get('siciliana'),'classica').own.lines.every(l=>l.kind==='classica'));
 const fa=C.facets(cat,{});
 ok('contagens dos filtros refletem o catálogo (3 no total; 1 de brancas; 2 de pretas)',fa.side.all===3&&fa.side.w===1&&fa.side.b===2&&fa.vs.e4===1&&fa.vs.d4===1&&fa.vs.outras===0);
 const sec=C.sections(C.search(cat,{}));
 ok('seções separam brancas e pretas; pretas agrupadas por ataque; sem misturar lados',sec.length===2&&sec[0].key==='w'&&sec[1].key==='b'&&sec[0].groups.every(g=>g.items.every(r=>r.entry.side==='w'))&&sec[1].groups.map(g=>g.title).join('|')==='Contra 1.e4|Contra 1.d4');
 const ew=C.entryLines(cat.byId.get('italiana')),eb=C.entryLines(cat.byId.get('siciliana'));
 ok('títulos dos grupos mudam com o lado: “respostas das pretas” × “respostas das brancas”',/pretas/i.test(ew.reply.title)&&/brancas/i.test(eb.reply.title)&&ew.own.title!==eb.own.title);

 /* extensibilidade e validação */
 const extra={...J,entries:[...J.entries,
  {id:'londres',name:'Sistema de Londres',alt:['London System'],side:'w',cat:'sistema',vs:null,eco:['D00','D02'],moves:'1.d4 d5 2.Bf4',level:'iniciante',summary:'x',ideas:[],lines:[{id:'lo-1',name:'Londres',grp:'own',kind:'popular',eco:'D02',san:'1.d4 d5 2.Bf4 Nf6 3.e3'},{id:'lo-r',name:'Resposta',grp:'reply',kind:'classica',eco:'D02',san:'1.d4 d5 2.Bf4 c5'}]},
  {id:'caro',name:'Defesa Caro-Kann',alt:['Caro-Kann'],side:'b',cat:'defesa',vs:'e4',eco:['B10','B19'],moves:'1.e4 c6',level:'iniciante',summary:'x',ideas:[],lines:[{id:'ck-1',name:'Avanço',grp:'reply',kind:'popular',eco:'B12',san:'1.e4 c6 2.d4 d5 3.e5'}]},
  {id:'ruim',name:'Quebrada',side:'w',cat:'abertura',eco:['A00','A00'],moves:'1.e4',lines:[{id:'r1',name:'Lance ilegal',grp:'own',kind:'popular',san:'1.e4 e5 2.Qh6'}]}]};
 const ex=C.build(extra,{Chess});
 ok('adicionar entradas só no JSON basta: Londres (sistema) e Caro-Kann aparecem na busca, nos filtros e nas seções',ex.entries.length===6&&ids(C.search(ex,{cat:'sistema'})).join()==='londres'&&ids(C.search(ex,{q:'caro',side:'b',vs:'e4'})).join()==='caro'&&C.sections(C.search(ex,{side:'b',vs:'e4'}))[0].groups[0].items.length===2&&C.facets(ex,{}).cat.sistema===1);
 ok('linha com lance ilegal é rejeitada e registrada, sem derrubar o resto do catálogo',ex.errors.some(e=>/ruim\/r1.*ilegal/.test(e))&&ex.byId.get('ruim').lines.length===0&&ex.byId.get('italiana').lines.length===9);
 ok('entrada de pretas sem “contra o quê” é recusada',C.build({entries:[{id:'x',name:'x',side:'b',cat:'defesa',eco:[],moves:'1.e4',lines:[]}]},{Chess}).errors.length===1);
 const pr=C.progress(cat.byId.get('siciliana'),l=>l.id==='si-najdorf'?'dominado':l.id==='si-dragon'?'desenv':'novo');
 ok('progresso é calculado de fora (por usuário): o catálogo só soma estados',pr.n===18&&pr.dominado===1&&pr.desenv===1&&pr.trained===2&&pr.pct===6);

 /* ================= parte 2: tela ================= */
 const E=await setup({port:8801,ctxOpts:{serviceWorkers:'block'}});const {p}=E;
 const idleSync=()=>p.waitForFunction(()=>!LAL.isSyncing()&&!LAL.Q.running&&/Tudo em dia|Pronto|em dia/i.test(document.querySelector('[data-status]')?.textContent||'Pronto'),null,{timeout:60000});
 const enter=async u=>{await p.goto(E.url);await p.waitForSelector('#onbU');await p.evaluate(()=>{LAL.S.cfg.coachIntro=1});await p.fill('#onbU',u);await p.waitForTimeout(300);await p.click('#onbB');await p.waitForFunction(x=>LAL.S.user===x&&!!document.querySelector('.app'),u,{timeout:30000});await idleSync();await sleep(300)};
 const toAcademy=async()=>{await p.evaluate(()=>{LAL.S.ui.tsub='aberturas';location.hash='treino';LAL.render()});await p.waitForFunction(()=>LAL.academyReady()&&document.querySelector('.aca'),null,{timeout:15000});await sleep(150)};
 const txt=()=>p.evaluate(()=>document.querySelector('#main').textContent.replace(/\s+/g,' '));
 const cards=()=>p.evaluate(()=>[...document.querySelectorAll('[data-aca-open]')].map(b=>b.dataset.acaOpen));
 const kvKeys=()=>p.evaluate(()=>LAL.getAll('kv').then(a=>a.map(([k])=>k)));

 await enter('outro');/* usuário sem nenhuma partida */
 const g0=await p.evaluate(()=>({games:LAL.myGames().length,nav:LAL.NAV.map(n=>n[0]).join(',')}));
 ok('usuário sem partidas importadas (0 partidas)',g0.games===0,JSON.stringify(g0));
 ok('a Academia fica dentro do Treino: a navegação principal continua com as mesmas 5 áreas',g0.nav==='painel,partidas,analise,treino,plano'&&await p.evaluate(()=>document.querySelectorAll('[data-nav]').length)>=5&&await p.evaluate(()=>![...document.querySelectorAll('[data-nav]')].some(a=>/academia|abertura/i.test(a.textContent))));
 await p.evaluate(()=>{location.hash='treino';LAL.render()});await sleep(300);
 const tab=await p.evaluate(()=>{const b=document.querySelector('[data-tsub=aberturas]');return b&&{t:b.textContent,tab:b.getAttribute('role')}});
 ok('acesso pela aba “Aberturas” da seção Treino',tab&&tab.t==='Aberturas'&&tab.tab==='tab',JSON.stringify(tab));
 await p.click('[data-tsub=aberturas]');await p.waitForSelector('.aca',{timeout:15000});await sleep(200);
 ok('sem partidas, o catálogo funciona: lista as 3 aberturas e não pede importação',JSON.stringify(await cards())==='["italiana","siciliana","india-do-rei"]'&&!/nenhuma partida|importe/i.test(await txt()));
 ok('brancas e pretas aparecem em seções separadas, pretas por ataque',await p.evaluate(()=>{const h=[...document.querySelectorAll('.aca-h')].map(x=>x.textContent.trim());const g=[...document.querySelectorAll('.aca-g')].map(x=>x.textContent.trim());return h.join('|')==='Jogando de brancas|Jogando de pretas'&&g.join('|')==='Aberturas|Contra 1.e4|Contra 1.d4'}));
 ok('aba Treino > Hoje continua funcionando depois de visitar a Academia',await (async()=>{await p.click('[data-tsub=sessao]');await sleep(300);const t=await txt();const sel=await p.evaluate(()=>document.querySelector('[data-tsub=sessao]').getAttribute('aria-selected'));await p.click('[data-tsub=aberturas]');await p.waitForSelector('.aca');return sel==='true'&&/Treino/.test(t)&&!(await p.$('.aca-filters'))===false})());

 /* busca e filtros na tela */
 const typeQ=async q=>{await p.fill('#acaQ',q);await sleep(150)};
 await typeQ('B90');ok('tela: ECO B90 → Siciliana (com a linha Najdorf)',JSON.stringify(await cards())==='["siciliana"]'&&/Najdorf/.test(await txt()));
 await typeQ('indio');ok('tela: “indio” → Índia do Rei',JSON.stringify(await cards())==='["india-do-rei"]');
 await typeQ('e4');ok('tela: movimento “e4” → Italiana e Siciliana',JSON.stringify(await cards())==='["italiana","siciliana"]');
 await typeQ('1.e4 c5');ok('tela: “1.e4 c5” → Siciliana',JSON.stringify(await cards())==='["siciliana"]');
 await typeQ('xyz');ok('tela: sem resultado mostra aviso e botão de limpar',/Nada encontrado/.test(await txt())&&!!(await p.$('[data-aca-clear]')));
 await p.click('[data-aca-clear]');await p.waitForSelector('.aca');await sleep(150);
 ok('tela: “Limpar busca e filtros” restaura a lista completa',(await cards()).length===3&&(await p.inputValue('#acaQ'))==='');
 await p.click('[data-aca-side=b]');await sleep(100);
 ok('tela: filtro “Jogando de pretas” esconde a Italiana e mostra os filtros contra 1.e4/1.d4',JSON.stringify(await cards())==='["siciliana","india-do-rei"]'&&!!(await p.$('[data-aca-vs=d4]')));
 await p.click('[data-aca-vs=d4]');await sleep(100);
 ok('tela: contra 1.d4 → só Índia do Rei; “Outras estruturas” fica desabilitada (vazia)',JSON.stringify(await cards())==='["india-do-rei"]'&&await p.evaluate(()=>document.querySelector('[data-aca-vs=outras]').disabled));
 await p.click('[data-aca-side=w]');await sleep(100);
 ok('tela: “Jogando de brancas” → só Italiana e some o filtro de ataque',JSON.stringify(await cards())==='["italiana"]'&&!(await p.$('[data-aca-vs=d4]')));
 ok('tela: com brancas, a categoria “Defesas” fica desabilitada (lados não se misturam)',await p.evaluate(()=>document.querySelector('[data-aca-cat=defesa]').disabled&&!document.querySelector('[data-aca-cat=abertura]').disabled));
 await p.click('[data-aca-side=all]');await p.click('[data-aca-vs=all]').catch(()=>{});await sleep(100);

 /* navegação: catálogo → entrada → linha (estudo) → volta */
 await p.click('[data-aca-open=siciliana]');await p.waitForSelector('.aca-lines',{timeout:5000});
 const en=await p.evaluate(()=>({h:document.querySelector('.aca h2').textContent,side:document.querySelector('.aca-side').textContent,grp:[...document.querySelectorAll('.aca .aca-g')].map(x=>x.textContent),rows:document.querySelectorAll('.aca-row[data-op]').length,deep:[...document.querySelectorAll('.aca-lines li')].some(li=>parseInt(li.style.paddingLeft)>0)}));
 ok('entrada da Siciliana: avisa que você joga de pretas, separa seus sistemas das respostas das brancas e mostra subvariantes',/Defesa Siciliana/.test(en.h)&&/joga de pretas/.test(en.side)&&/1\.e4/.test(en.side)&&en.grp.join('|')==='Seus sistemas e variantes de defesa|Respostas possíveis das brancas'&&en.rows>=15&&en.deep,JSON.stringify(en));
 await p.click('[data-aca-kind=classica]');await sleep(150);
 ok('filtro popular/clássica dentro da entrada',await p.evaluate(()=>[...document.querySelectorAll('.aca-row .tag')].filter(t=>/Popular/.test(t.textContent)).length===0&&document.querySelectorAll('.aca-row').length>0));
 await p.click('[data-aca-kind=all]');await sleep(150);
 await p.click('[data-op=\"'+await p.evaluate(()=>LAL._aca.baseOf(LAL._aca.cat().byId.get('siciliana').lineById.get('si-najdorf')).line.k)+'\"]');
 await p.waitForSelector('#opbd [data-sq]',{timeout:15000});await sleep(300);
 const stu=await p.evaluate(()=>({hash:location.hash,tsub:LAL.S.ui.tsub,title:document.querySelector('.op-study h2')?.textContent,back:document.querySelector('[data-op-back]')?.textContent.trim(),pieces:document.querySelectorAll('#opbd .pc, #opbd img, #opbd svg, #opbd [data-p]').length>0,cor:LAL.S.ui.acaCor,repCor:LAL.S.ui.repCor}));
 ok('estudo da linha abre dentro do Treino, com o tabuleiro e voltando para a Academia',stu.hash==='#treino'&&stu.tsub==='aberturas'&&/Najdorf/.test(stu.title)&&/Academia/.test(stu.back)&&stu.cor==='b',JSON.stringify(stu));
 ok('o estudo das pretas usa o tabuleiro virado para quem joga de pretas e não altera a aba do repertório',await p.evaluate(()=>LAL.S.ui.repCor==='w'&&!!document.querySelector('#opbd [data-sq=a8]')&&document.querySelector('#opbd [data-sq=a8]').getBoundingClientRect().top>document.querySelector('#opbd [data-sq=a1]').getBoundingClientRect().top));
 await p.click('[data-op-mode=treino]');await sleep(300);
 ok('treino da linha funciona a partir da Academia (você joga as pretas; as brancas respondem sozinhas)',await p.evaluate(()=>LAL._op.mode==='treino')&&await p.waitForFunction(()=>LAL._op.i>=1,null,{timeout:5000}).then(()=>true).catch(()=>false));
 await p.click('[data-op-back]');await p.waitForSelector('.aca-lines',{timeout:5000});
 ok('“Academia de Aberturas” volta para a entrada',/Defesa Siciliana/.test(await p.evaluate(()=>document.querySelector('.aca h2').textContent)));
 await p.click('[data-aca-back]');await p.waitForSelector('#acaQ');
 ok('voltar leva ao catálogo',(await cards()).length===3);

 /* Italiana: o lado das brancas e o aviso de não confundir com enfrentá-la de pretas */
 await p.click('[data-aca-open=italiana]');await p.waitForSelector('.aca-lines');
 const it=await p.evaluate(()=>({side:document.querySelector('.aca-side').textContent,grp:[...document.querySelectorAll('.aca .aca-g')].map(x=>x.textContent),go:!!document.querySelector('[data-aca-goside=b]')}));
 ok('entrada da Italiana: você joga de brancas; “Respostas possíveis das pretas”; aponta para as defesas em Jogando de pretas',/joga de brancas/.test(it.side)&&it.grp.join('|')==='Seus sistemas e variantes|Respostas possíveis das pretas'&&it.go,JSON.stringify(it));
 await p.click('[data-aca-goside=b]');await p.waitForSelector('#acaQ');await sleep(150);
 ok('o atalho leva ao catálogo filtrado em “Jogando de pretas”',JSON.stringify(await cards())==='["siciliana","india-do-rei"]');
 await p.click('[data-aca-side=all]');await p.waitForSelector('#acaQ');

 /* a navegação existente continua funcionando */
 await p.evaluate(()=>{LAL.S.ui.sub='aberturas';location.hash='analise';LAL.render()});await sleep(400);
 ok('Análise › Aberturas (repertório) continua abrindo e não herda o estudo da Academia',await p.evaluate(()=>!document.querySelector('.op-study')&&LAL.S.ui.acaFrom!==true&&!!document.querySelector('#main')));
 for(const h of ['painel','partidas','plano','treino'])await p.evaluate(x=>{location.hash=x},h),await sleep(150);
 await toAcademy();
 ok('as outras áreas abrem sem erro e a Academia segue funcionando depois',(await cards()).length===3);

 /* isolamento e persistência do progresso */
 const a1=await p.evaluate(()=>({seen:Object.keys(LAL.S.acab.seen||{}).sort(),f:LAL.S.acab.f}));
 ok('abrir entradas registra o progresso do usuário (S.acab)',a1.seen.join()==='italiana,siciliana',JSON.stringify(a1));
 await p.evaluate(()=>{LAL.S.ui.acaSide='b';LAL.S.acab.f={side:'b',vs:'e4',cat:'all',kind:'all'};LAL.S.ui.acaVs='e4';LAL.render();LAL.kvU('acab',LAL.S.acab)});await sleep(300);
 const ks1=await kvKeys();
 ok('progresso gravado só na chave do usuário atual (acab:outro)',ks1.includes('acab:outro')&&!ks1.some(k=>k.startsWith('acab:')&&k!=='acab:outro'),ks1.filter(k=>/acab|rep/.test(k)).join());
 /* histórico de treino do usuário (S.rep) */
 const rk=await p.evaluate(()=>{const l=LAL._aca.baseOf(LAL._aca.cat().byId.get('siciliana').lineById.get('si-najdorf')).line;LAL.S.rep=LAL.S.rep||{};LAL.S.rep[l.k]={runs:[{t:Date.now(),clean:true,len:8}]};LAL.kvU('rep',LAL.S.rep);return l.k});await sleep(300);
 ok('o progresso da linha aparece na Academia (Najdorf: “Começando”/em desenvolvimento) e no resumo da entrada',await p.evaluate(()=>{LAL.S.ui.acaEntry='siciliana';LAL.render();return /Em desenvolvimento|Começando/.test(document.querySelector('.aca').textContent)&&/1 treinada/.test(document.querySelector('.aca').textContent)}));
 const before=await p.evaluate(()=>JSON.stringify(Object.keys(LAL.S.acab.seen)));
 await p.evaluate(()=>LAL.setUser('poucos'));await p.waitForFunction(()=>LAL.S.user==='poucos'&&!!document.querySelector('.app'));await idleSync();await sleep(300);
 const iso=await p.evaluate(()=>({seen:Object.keys(LAL.S.acab.seen||{}),rep:Object.keys(LAL.S.rep||{}).length,side:LAL.S.ui.acaSide,entry:LAL.S.ui.acaEntry,games:LAL.myGames().length}));
 ok('outro usuário não vê o progresso, o histórico nem os filtros do primeiro',iso.seen.length===0&&iso.rep===0&&iso.games>0,JSON.stringify(iso));
 await toAcademy();
 ok('para o outro usuário o catálogo é o mesmo (global) e vem sem filtros, mesmo com partidas',JSON.stringify(await cards())==='["italiana","siciliana","india-do-rei"]'&&await p.evaluate(()=>LAL.S.ui.acaSide)==='all'&&!/Em desenvolvimento/.test(await txt()));
 await p.click('[data-aca-open=india-do-rei]');await p.waitForSelector('.aca-lines');await sleep(300);
 const ks2=await kvKeys();
 ok('cada usuário tem a sua chave: acab:outro e acab:poucos coexistem sem se misturar',ks2.includes('acab:outro')&&ks2.includes('acab:poucos')&&await p.evaluate(()=>JSON.stringify(Object.keys(LAL.S.acab.seen))==='["india-do-rei"]'));
 await p.evaluate(()=>LAL.setUser('outro'));await p.waitForFunction(()=>LAL.S.user==='outro'&&!!document.querySelector('.app'));await idleSync();await sleep(300);
 const back=await p.evaluate(()=>({seen:JSON.stringify(Object.keys(LAL.S.acab.seen)),side:LAL.S.acab.f&&LAL.S.acab.f.side,rep:Object.keys(LAL.S.rep||{}).length}));
 ok('ao voltar ao primeiro usuário o progresso, os filtros e o histórico estão intactos',back.seen===before&&back.side==='b'&&back.rep===1,JSON.stringify(back));
 ok('nenhum dado existente foi apagado: as partidas do segundo usuário seguem salvas',await p.evaluate(()=>LAL.getAll('games').then(a=>a.length>0)));

 /* recarregar a página: preferências voltam */
 await p.reload();await p.waitForSelector('.app',{timeout:30000});await idleSync();await toAcademy();
 const rl=await p.evaluate(()=>({user:LAL.S.user,side:LAL.S.ui.acaSide,vs:LAL.S.ui.acaVs,seen:Object.keys(LAL.S.acab.seen||{}).length}));
 ok('depois de recarregar, o progresso e os filtros do usuário voltam',rl.user==='outro'&&rl.side==='b'&&rl.vs==='e4'&&rl.seen===2&&JSON.stringify(await cards())==='["siciliana"]',JSON.stringify(rl));

 /* notação por extenso (padrão) e opção de voltar à notação curta */
 const nw=await p.evaluate(()=>{const W=(f,m)=>LAL.wordsOf(f,m);const st='rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  return {open:W(st,'e4'),kn:W(st,'Nf3'),cap:W('rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 2','exd5'),
   cs:W('r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1','O-O'),cl:W('r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1','O-O-O'),
   ep:W('rnbqkbnr/ppp1p1pp/8/3pPp2/8/8/PPPP1PPP/RNBQKBNR w KQkq f6 0 3','exf6'),pr:W('8/P6k/8/8/8/8/8/K7 w - - 0 1','a8=Q+'),
   on:LAL.wordsOn()}});
 ok('lances por extenso: “Peão de e2 para e4”, “Cavalo de g1 para f3”, captura, roques, en passant e promoção',nw.on&&nw.open==='Peão de e2 para e4'&&nw.kn==='Cavalo de g1 para f3'&&nw.cap==='Peão de e4 captura em d5'&&nw.cs==='Roque curto'&&nw.cl==='Roque longo'&&nw.ep==='Peão de e5 captura en passant em f6'&&nw.pr==='Peão de a7 para a8 e vira Dama',JSON.stringify(nw));
 const nt=await p.evaluate(()=>{LAL.S.ui.acaEntry='italiana';LAL.render();const a=document.querySelector('.aca-san').textContent;LAL.S.cfg.notation='san';LAL.render();const b=document.querySelector('.aca-san').textContent;LAL.S.cfg.notation='words';LAL.render();return {a,b}});
 ok('a opção de notação curta (Nf3) vale para a Academia e volta ao normal',/^1\. Peão de e2 para e4 · /.test(nt.a)&&/^1\. e4 e5 2\. Nf3 Nc6/.test(nt.b),JSON.stringify(nt).slice(0,200));
 /* celular */
 await p.setViewportSize({width:390,height:844});await p.evaluate(()=>{LAL.S.ui.acaEntry=null;LAL.render()});await sleep(300);
 const mob=await p.evaluate(()=>{const d=document.documentElement;const small=[...document.querySelectorAll('#main .chip,#main .aca-card,#main input,#main [data-aca-open]')].filter(e=>e.getBoundingClientRect().height<34).length;return {over:d.scrollWidth>d.clientWidth+1,small,inp:document.querySelector('#acaQ').getBoundingClientRect().width,fs:getComputedStyle(document.querySelector('#acaQ')).fontSize}});
 ok('celular (390 px): catálogo sem rolagem horizontal, alvos de toque confortáveis e campo de busca com 16 px (sem zoom no iOS)',!mob.over&&mob.small===0&&mob.inp>300&&mob.fs==='16px',JSON.stringify(mob));
 await p.screenshot({path:path.join(__dirname,'results','academy-mobile-home.png')}).catch(()=>{});
 await p.evaluate(()=>{LAL.S.ui.acaVs='all';LAL.S.ui.acaSide='all';LAL.S.ui.acaEntry='siciliana';LAL.render()});await sleep(300);
 const mob2=await p.evaluate(()=>{const d=document.documentElement;const bad=[...document.querySelectorAll('.aca-row')].filter(r=>r.scrollWidth>r.clientWidth+1).length;return {over:d.scrollWidth>d.clientWidth+1,bad,rows:document.querySelectorAll('.aca-row').length}});
 ok('celular: entrada da Siciliana com 18 linhas sem estourar a largura',!mob2.over&&mob2.bad===0&&mob2.rows===18,JSON.stringify(mob2));
 await p.evaluate(()=>document.querySelector('.aca-lines').scrollIntoView());await p.screenshot({path:path.join(__dirname,'results','academy-mobile.png')}).catch(()=>{});
 await p.setViewportSize({width:1280,height:860});

 /* falha de carga do catálogo */
 await p.route('**/data/opening-curriculum.json',r=>r.fulfill({status:503,body:'x'}));
 await p.reload();await p.waitForSelector('.app',{timeout:30000});await idleSync();
 await p.evaluate(()=>{LAL.S.ui.tsub='aberturas';location.hash='treino';LAL.render()});await p.waitForSelector('[data-aca-retry]',{timeout:15000});
 ok('catálogo indisponível: aviso claro com “Tentar de novo”, sem quebrar o Treino',/não carregou/.test(await txt())&&!!(await p.$('[data-tsub=sessao]')));
 await p.unroute('**/data/opening-curriculum.json');await p.click('[data-aca-retry]');await p.waitForSelector('.aca-card',{timeout:15000});
 ok('depois de “Tentar de novo” o catálogo aparece',(await cards()).length>=1);
 ok('sem erros de console',!E.errs.length,E.errs.slice(0,3).join(' | '));
 const f=ok.done();await E.close();process.exit(f?1:0);
})().catch(e=>{console.log('ERRO',e);process.exit(1)});
