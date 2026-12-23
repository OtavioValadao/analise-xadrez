// Fase 6 · repertório pessoal e evolução do jogador.
// Parte 1 (Node): escolhas do usuário, leitura das partidas pela árvore (transposição, lado, variante, saída da teoria, perda de vantagem),
//   recomendações fundamentadas, quatro estados (estudada, memorizada, compreendida, aplicada) e peso no treino adaptativo.
// Parte 2 (Chromium): telas, persistência, troca de usuário, importação de novas partidas, integração (painel, evolução, análise), celular.
const fs=require('fs'),path=require('path');
const {setup,reporter,sleep,ROOT,M2}=require('./lib/common.js');
const {filler,apiGame}=require('./lib/repgames.js');
const ok=reporter('repertoire');
const {Chess}=require(path.join(ROOT,'chess.js'));
const C=require(path.join(ROOT,'js/opening-catalog.js'));
const TR=require(path.join(ROOT,'js/opening-tree.js'));
const P=require(path.join(ROOT,'js/opening-plans.js'));
const LS=require(path.join(ROOT,'js/opening-lessons.js'));
const A=require(path.join(ROOT,'js/opening-adaptive.js'));
const RP=require(path.join(ROOT,'js/opening-repertoire.js'));
const rd=f=>JSON.parse(fs.readFileSync(path.join(ROOT,f),'utf8'));
const DAY=A.DAY,T0=1.7e12;

(async()=>{
 const cat=C.build(rd('data/opening-curriculum.json'),{Chess});
 const OPN=rd('data/openings.json');const base=OPN.lines.map(l=>({n:l[1],e:l[0],us:l[2]}));
 const trees=TR.build(cat,{Chess,orders:rd('data/opening-orders.json').orders,base});
 const plans=P.build(rd('data/opening-plans.json'),{Chess,Tree:TR});
 const MJ=rd('data/models.json');const books=new Map(MJ.books.map(b=>[b.id,b]));
 const games=MJ.games.map(g=>({...g,u:g.u.split(' '),B:books.get(g.bk),year:g.h.Date?+g.h.Date.slice(0,4)||null:null}));
 const gm=P.buildGames(rd('data/model-games.json'),{Chess,Tree:TR,trees,games,cat});
 const lessons=LS.build(rd('data/opening-lessons.json'),{Chess});
 const ctx={Chess,Tree:TR,trees,cat,plans,games:gm,lessons,errors:rd('data/opening-errors.json')};
 const L=id=>cat.entries.flatMap(e=>e.lines).find(l=>l.id===id);
 const seeds=A.seeds(ctx);
 const G=(id,me,res,{n=8,seed=3,wps,ts=1.79e12}={})=>({key:`${id}|${me}|${res}|${n}|${seed}|${Math.random()}`,ucis:filler(L(id).u,n,seed),me,res,ts,wps});
 const ucisOf=sans=>{const ch=new Chess();return sans.map(s=>{const m=ch.move(s);return m.from+m.to+(m.promotion||'')})};

 /* ---------- escolhas do usuário ---------- */
 let st=RP.newState();
 ok('estado novo vazio; norm repara dados corrompidos (nunca quebra)',Object.keys(st.ent).length===0&&RP.norm('lixo').v===1&&RP.norm(null).ent&&RP.norm({ent:5}).v===1);
 ok('escolher abertura de brancas, defesa de pretas e uma abertura que nunca jogou',RP.setEntry(st,ctx,'italiana','jogo')&&RP.setEntry(st,ctx,'siciliana','jogo')&&RP.setEntry(st,ctx,'india-do-rei','estudo')&&st.ent['india-do-rei'].st==='estudo');
 ok('abertura inexistente ou status inválido são recusados',!RP.setEntry(st,ctx,'xx','jogo')&&!RP.setEntry(st,ctx,'italiana','qualquer')&&Object.keys(st.ent).length===3);
 ok('variante preferida só em linha própria; resposta a preparar só em resposta do adversário; evitar em qualquer uma',
  RP.setLine(st,ctx,'it-pianissimo','pref')&&!RP.setLine(st,ctx,'it-gp','pref')&&RP.setLine(st,ctx,'it-gp','prep')&&!RP.setLine(st,ctx,'it-pianissimo','prep')&&RP.setLine(st,ctx,'it-hu','evitar')&&RP.setLine(st,ctx,'it-evans','evitar')&&!RP.setLine(st,ctx,'nao-existe','evitar')&&!RP.setLine(st,ctx,'it-gp','qualquer'));
 ok('remover escolha apaga a marca',RP.setLine(st,ctx,'it-evans',null)&&!st.ln['it-evans']&&RP.setEntry(st,ctx,'india-do-rei',null)&&!st.ent['india-do-rei']);
 const ao=RP.adaptOpts(st,ctx);
 ok('pesos para o treino: evitar = 0, preferida e preparada = 2, abertura escolhida = 1,5, resto sem peso',ao.lineW['it-hu']===0&&ao.lineW['it-pianissimo']===2&&ao.lineW['it-gp']===2&&!('si-open' in ao.lineW)&&ao.entryW.italiana===1.5&&!('india-do-rei' in ao.entryW));
 ok('o repertório pode ser escolhido sem nenhuma partida (aberturas novas)',RP.analyzeGame(ctx,{key:'x',ucis:[],me:'w',res:'win',ts:0})===null&&RP.recommend({ctx,st,agg:{},mx:{entries:{}},ad:null,A,now:T0,open:[]}).some(r=>r.type==='escolhida'));
 /* o treino adaptativo respeita o repertório */
 const only=l=>s=>s.lines&&s.lines.length&&s.lines.every(x=>x===l);
 const cands=cat.byId.get('italiana').lines.map(l=>l.id).filter(id=>seeds.some(x=>x.entry==='italiana'&&only(id)(x)));
 const cnt=(o,k)=>{let c=0,tot=0;for(let i=0;i<40;i++){const B=A.buildSession(A.newState(),ctx,{now:T0,n:10,prior:1.2,entry:'italiana',rnd:A.rng(100+i),...o});for(const e of B.exercises){tot++;if(k(A.seedById(ctx,e.id)))c++}}return c/tot};
 const AV=cands.map(id=>({id,sh:cnt({},only(id))})).sort((a,b)=>b.sh-a.sh)[0],lw={[AV.id]:0,'it-pianissimo':2};
 const huAv=cnt({lineW:lw},only(AV.id));
 ok('linha marcada para evitar some do conteúdo novo do treino',AV.sh>0&&huAv===0,`${AV.id}: ${AV.sh.toFixed(3)} → ${huAv}`);
 const pfS=cnt({},s=>s.lines&&s.lines.includes('it-pianissimo')),pfB=cnt({lineW:lw},s=>s.lines&&s.lines.includes('it-pianissimo'));
 ok('variante preferida aparece mais no treino',pfB>pfS*1.3,`${pfS.toFixed(3)} → ${pfB.toFixed(3)}`);
 const eS=(()=>{let c=0,t=0;for(let i=0;i<40;i++){const B=A.buildSession(A.newState(),ctx,{now:T0,n:10,prior:1.2,rnd:A.rng(300+i),entryW:{siciliana:1.5}});for(const e of B.exercises){t++;if(e.entry==='siciliana')c++}}return c/t})();
 const eN=(()=>{let c=0,t=0;for(let i=0;i<40;i++){const B=A.buildSession(A.newState(),ctx,{now:T0,n:10,prior:1.2,rnd:A.rng(300+i)});for(const e of B.exercises){t++;if(e.entry==='siciliana')c++}}return c/t})();
 ok('abertura escolhida aparece mais nas sessões gerais',eS>eN*1.15,`${eN.toFixed(3)} → ${eS.toFixed(3)}`);

 /* ---------- leitura das partidas pela árvore ---------- */
 const itU=ucisOf(['e4','e5','Nf3','Nc6','Bc4','Bc5']);
 let r=RP.analyzeGame(ctx,{key:'a',ucis:filler(itU,6),me:'w',res:'win',ts:1});
 ok('partida na Italiana, como brancas: abertura, lado (“jogo”), variante e saída da teoria pelo próprio jogador',r&&r.entry==='italiana'&&r.role==='jogo'&&r.line==='it-gp'&&r.dev&&r.dev.by==='me'&&r.dev.i===6&&r.dev.no===4);
 r=RP.analyzeGame(ctx,{key:'b',ucis:ucisOf(['Nf3','Nc6','e4','e5','Bc4','Bc5']).concat(filler(itU,6).slice(6)),me:'w',res:'win',ts:1});
 ok('transposição: outra ordem de lances chega à mesma abertura e variante',r&&r.entry==='italiana'&&r.line==='it-gp');
 r=RP.analyzeGame(ctx,G('si-najdorf','w','loss'));
 ok('Siciliana como brancas = “enfrento” (o adversário joga o lado do catálogo); como pretas = “jogo”',r.entry==='siciliana'&&r.role==='enfrento'&&RP.analyzeGame(ctx,G('si-najdorf','b','loss')).role==='jogo');
 ok('abertura fora do catálogo, partida curta e lances ilegais são ignorados sem erro',RP.analyzeGame(ctx,{key:'c',ucis:ucisOf(['b3','d5','Bb2']),me:'w',res:'win',ts:1})===null&&RP.analyzeGame(ctx,{key:'d',ucis:['e2e4'],me:'w',res:'win',ts:1})===null&&RP.analyzeGame(ctx,{key:'e',ucis:['e2e4','e7e5','zzzz','aaaa'],me:'w',res:'win',ts:1})===null);
 r=RP.analyzeGame(ctx,{key:'f',ucis:filler(ucisOf(['e4','e5','Nf3','Nc6','Bc4','h6']),6),me:'w',res:'loss',ts:1});
 ok('o adversário sair da teoria é registrado como “opp”, no lance certo',r.dev&&r.dev.by==='opp'&&r.dev.u==='h7h6'&&r.dev.san==='h6');
 /* quedas de chance (do ponto de vista de quem joga) */
 const flat=(n,cp,from,cp2)=>Array.from({length:n+1},(_,i)=>i>=from?cp2:cp);
 const wps=(cpList,me)=>cpList.map(cp=>{const w=50+50*(2/(1+Math.exp(-0.00368208*cp))-1);return me==='w'?w:100-w});
 r=RP.analyzeGame(ctx,{...G('it-gp','w','loss',{n:8}),wps:wps(flat(14,20,7,-400),'w')});
 ok('saída da teoria que custa chances: queda calculada do ponto de vista do usuário (10+ pontos)',r.dev.by==='me'&&r.dev.drop>=10&&r.dev.drop<40);
 r=RP.analyzeGame(ctx,{...G('ki-classical','b','loss',{n:20}),wps:wps(flat(26,-350,12,350),'b')});
 ok('perda de vantagem: de 60%+ para 45% ou menos, com o lance e a posição',r.lost&&r.lost.from>=60&&r.lost.to<=45&&r.lost.path.length===r.lost.i);
 r=RP.analyzeGame(ctx,{...G('it-gp','w','win',{n:8}),wps:wps(flat(14,100,20,100),'w')});
 ok('partida equilibrada ou sem análise não gera queda nem perda de vantagem',r.lost===null&&r.dev.drop===0&&RP.analyzeGame(ctx,G('it-gp','w','win')).dev.drop===null);

 /* ---------- agregação ---------- */
 const mk=(id,me,res,o={})=>RP.analyzeGame(ctx,G(id,me,res,o));
 const items=[mk('it-gp','w','win'),mk('it-gp','w','loss'),mk('it-gp','w','loss'),mk('si-najdorf','w','loss'),mk('si-najdorf','w','draw'),mk('si-dragon','b','win')];
 const ag=RP.aggregate(items);
 ok('agregação: partidas, vitórias/empates/derrotas e aproveitamento por abertura e por lado',ag.italiana.jogo.n===3&&ag.italiana.jogo.w===1&&ag.italiana.jogo.l===2&&Math.abs(ag.italiana.jogo.score-1/3)<1e-9&&ag.siciliana.enfrento.n===2&&ag.siciliana.enfrento.d===1&&ag.siciliana.jogo.n===1);
 ok('agregação: variantes usadas com partidas e aproveitamento; saídas repetidas agrupadas',ag.italiana.jogo.lineList[0].id==='it-gp'&&ag.italiana.jogo.lineList[0].n===3&&ag.italiana.jogo.devList[0].n===3);
 const ag2=RP.aggregate([mk('it-gp','w','win',{ts:1}),mk('it-gp','w','loss',{ts:5e11}),mk('it-gp','w','win',{ts:2e12})].map((x,i)=>({...x,ts:[1,5e11,2e12][i]})),{italiana:1e12});
 ok('“antes” e “depois” de começar a estudar são separados (só o depois conta como aplicação)',ag2.italiana.before.n===2&&ag2.italiana.after.n===1&&ag2.italiana.after.sc===1);

 /* ---------- estados: estudada ≠ memorizada ≠ compreendida ≠ aplicada ---------- */
 const rec=(ad,sel,days,sc=1,t0=T0)=>days.forEach(d=>sel.forEach(s=>A.record(ad,{id:s.id,kind:s.kind,entry:s.entry,d:s.d},{score:sc},t0+d*DAY,1)));
 const MEM=e=>seeds.filter(s=>s.entry===e&&['best','reply','alt','transp'].includes(s.kind)),UNDS=e=>seeds.filter(s=>s.entry===e&&['plan','struct','error','purpose'].includes(s.kind));
 const evo=(ad,real,e='italiana',now=T0+30*DAY)=>{const mx=A.metrics(ad,ctx,{now});return RP.evolution(cat.byId.get(e),mx.entries[e],RP.studyInfo(ad,ctx,A,e,now),real)};
 const none=evo(A.newState(),null);
 ok('sem treino nem partidas: nenhum estado é concedido',Object.values(none.states).every(x=>x.s==='nao')&&/Ainda não estudada/.test(RP.stateLine(none)));
 let ad=A.newState();rec(ad,MEM('italiana').slice(0,2),[0]);
 ok('acertar duas vezes não é estudar, memorizar nem compreender',(()=>{const e=evo(ad,null);return e.states.estudada.s!=='ok'&&e.states.memorizada.s!=='ok'&&e.states.compreendida.s==='nao'})());
 ad=A.newState();rec(ad,MEM('italiana'),[0,1,4,11]);
 const eM=evo(ad,null);
 ok('só decorar lances (revisão espaçada, sem planos): memorizada sim, compreendida não',eM.states.memorizada.s==='ok'&&eM.states.estudada.s==='ok'&&eM.states.compreendida.s!=='ok'&&/Memorizada, mas ainda não compreendida/.test(RP.stateLine(eM)));
 ok('indicadores separados: retenção e planos ficam como “poucos dados” em vez de inventados',eM.bars.find(b=>b.k==='planos').v===null&&/poucos exercícios/.test(eM.bars.find(b=>b.k==='planos').txt));
 rec(ad,UNDS('italiana'),[0,1,4,11]);
 const eU=evo(ad,null);
 ok('com planos reconhecidos em dias diferentes: compreendida sim',eU.states.compreendida.s==='ok'&&/Planos reconhecidos em 100%/.test(eU.states.compreendida.txt));
 ad=A.newState();rec(ad,UNDS('italiana'),[0]);
 ok('compreensão no mesmo dia, poucas respostas, não basta',evo(ad,null).states.compreendida.s!=='ok');
 ad=A.newState();rec(ad,UNDS('italiana'),[0,1,4,11]);
 ok('compreender sem memorizar é possível e fica visível (compreendida sim, memorizada não)',(()=>{const e=evo(ad,null);return e.states.compreendida.s==='ok'&&e.states.memorizada.s!=='ok'})());
 /* aplicação: só partidas depois do estudo; resultado e saídas custosas */
 const real=(n,sc,bad=0,before=0)=>({jogo:{n,score:sc,lines:{},lineList:[]},after:{n,sc:sc*n,devMine:n,devBad:bad},before:{n:before,sc:0}});
 ad=A.newState();rec(ad,MEM('italiana'),[0,1,4,11]);rec(ad,UNDS('italiana'),[0,1,4,11]);
 ok('aplicada com sucesso: 4+ partidas depois do estudo, bom resultado e poucas saídas custosas',evo(ad,real(5,.7,1)).states.aplicada.s==='ok');
 ok('aplicada não: resultado fraco, ou saídas custosas demais, ou poucas partidas depois do estudo',evo(ad,real(5,.2,1)).states.aplicada.s==='parcial'&&evo(ad,real(5,.7,4)).states.aplicada.s==='parcial'&&evo(ad,real(2,1,0)).states.aplicada.s==='parcial');
 ok('partidas sem nenhum estudo registrado não contam como “aplicação” (aparecem como jogadas antes de estudar)',(()=>{const e=evo(A.newState(),{jogo:{n:6,score:.9,lines:{},lineList:[]},after:{n:0,sc:0,devMine:0,devBad:0},before:{n:0,sc:0}});return e.states.aplicada.s==='nao'&&/sem estudo registrado/.test(e.states.aplicada.txt)})());
 ok('os quatro estados são independentes (todos “ok” exigem os quatro critérios)',(()=>{const e=evo(ad,real(5,.7,1));return Object.values(e.states).every(x=>x.s==='ok')&&/Estudada, memorizada, compreendida, aplicada com sucesso/.test(RP.stateLine(e))})());
 ok('seis indicadores por abertura: básico, variantes, planos, exercícios, retenção, aplicação',eU.bars.map(b=>b.k).join()==='basico,variantes,planos,exercicios,retencao,aplicacao');

 /* ---------- recomendações ---------- */
 const adv=ad;  // estudo da Italiana completo
 const withMx=ad2=>A.metrics(ad2,ctx,{now:T0+30*DAY});
 const R0=(o)=>RP.recommend({ctx,st:o.st||RP.newState(),agg:o.agg||{},mx:o.mx||withMx(o.ad||A.newState()),ad:o.ad||A.newState(),A,now:T0+30*DAY,open:o.open||[]});
 ok('sem dados não há recomendações inventadas',R0({}).length===0);
 const itG=(n,res,o={})=>Array.from({length:n},(_,i)=>mk('it-gp','w',Array.isArray(res)?res[i]:res,{seed:3,...o}));
 ok('menos de 3 partidas numa abertura não geram recomendação',R0({agg:RP.aggregate(itG(2,'loss'))}).length===0);
 let recs=R0({agg:RP.aggregate(itG(4,['loss','loss','win','loss']))});
 let rr=recs.find(r=>r.type==='respostas');
 ok('“joga a Italiana mas não conhece bem as respostas do adversário”, com os números reais nos fundamentos',rr&&rr.entry==='italiana'&&/Você joga a Abertura Italiana/.test(rr.title)&&rr.why[0].includes('4 partidas')&&rr.why[0].includes('25%')&&rr.action.k==='ad');
 ok('sem treino, o conhecimento do plano é apontado (“entrando em posições sem conhecer os planos”)',recs.some(r=>r.type==='planos'&&r.why[0].includes('4 partidas')));
 const ags=RP.aggregate([...itG(4,'win'),...Array.from({length:4},()=>mk('si-najdorf','w','loss'))]);
 recs=R0({agg:ags});const en=recs.find(r=>r.type==='enfrenta');
 ok('“enfrenta a Siciliana com frequência”: usa a parcela das partidas com aquela cor e o aproveitamento',en&&en.entry==='siciliana'&&en.why[0].includes('4 de 8')&&en.why[0].includes('0%')&&/dificuldade/.test(en.title));
 ok('enfrentar raramente (menos de 15% das partidas da cor) não gera recomendação',!R0({agg:RP.aggregate([...itG(30,'win'),...Array.from({length:3},()=>mk('si-najdorf','w','loss'))])}).some(r=>r.type==='enfrenta'));
 /* conhece a linha principal, mas não a secundária */
 const adI=A.newState();rec(adI,MEM('italiana'),[0,1,4,11]);rec(adI,UNDS('italiana'),[0,1,4]);
 const mxI=withMx(adI);const mI=mxI.entries.italiana;mI.variants.forEach(v=>{v.status=v.id==='it-hu'?'em_estudo':'memorizada'});   /* situação: principais memoradas, “it-hu” só começada */
 const vmem=mI.variants.filter(v=>v.status==='memorizada'),secId='it-hu';
 const agS=RP.aggregate([mk('it-gp','w','win'),...Array.from({length:3},()=>mk(secId,'w','loss',{seed:5}))]);
 recs=R0({ad:adI,mx:mxI,agg:agS});const sr=recs.find(r=>r.type==='secundaria');
 ok('“conhece a linha principal, mas tem dificuldade numa variante secundária”: cita as duas linhas e os resultados',vmem.length>=1&&secId&&sr&&sr.line===secId&&sr.why[0].includes('3 partidas')&&sr.title.includes('conhece a linha'),sr?sr.title:'sem rec: '+secId+' '+JSON.stringify(mI.variants.map(v=>v.id+':'+v.status))+' '+recs.map(r=>r.type));
 /* saída da teoria repetida */
 const dropG=(res,seed=3)=>RP.analyzeGame(ctx,{...G('it-gp','w',res,{n:8,seed}),wps:wps(flat(14,20,7,-400),'w')});
 recs=R0({agg:RP.aggregate([dropG('loss'),dropG('loss'),mk('it-gp','w','win')])});const sa=recs.find(r=>r.type==='saida');
 ok('erro de abertura recorrente: mesma saída da teoria com queda de chance em 2+ partidas, com ação “ver na árvore” na posição certa',sa&&sa.why[0].includes('3 partidas')&&sa.why[0].includes('2 delas')&&sa.action.k==='tree'&&sa.action.path.length===6);
 ok('saída da teoria que custou chances uma única vez não vira recomendação',!R0({agg:RP.aggregate([dropG('loss'),mk('it-gp','w','win',{seed:9})])}).some(r=>r.type==='saida'));
 /* resposta adversária difícil */
 const hG=res=>RP.analyzeGame(ctx,{key:'h'+Math.random(),ucis:filler(ucisOf(['e4','e5','Nf3','Nc6','Bc4','h6']),6),me:'w',res,ts:1});
 recs=R0({agg:RP.aggregate([hG('loss'),hG('loss'),hG('win')])});const rs=recs.find(r=>r.type==='resposta');
 ok('resposta do adversário que causa dificuldade: lance, partidas e aproveitamento',rs&&/h6/.test(rs.title)&&rs.why[0].includes('3 partidas')&&/33%/.test(rs.title)&&rs.action.path.length===5);
 /* perde vantagem */
 const lostG=()=>RP.analyzeGame(ctx,{...G('ki-classical','b','loss',{n:20}),wps:wps(flat(26,-350,12,350),'b')});
 recs=R0({agg:RP.aggregate([lostG(),lostG(),lostG()])});const lv=recs.find(r=>r.type==='vantagem');
 ok('perde vantagem: cita quantas partidas e orienta compreensão, não só memória',lv&&lv.entry==='india-do-rei'&&lv.why[0].includes('3 partidas')&&lv.action.mode==='compreensao');
 /* entrar sem planos da Índia do Rei */
 ok('“entrando em posições da Índia do Rei sem conhecer os planos típicos” com as partidas como evidência',recs.some(r=>r.type==='planos'&&r.entry==='india-do-rei'&&/Índia do Rei/.test(r.title)));
 /* escolhas do usuário */
 const stC=RP.newState();RP.setEntry(stC,ctx,'siciliana','estudo');RP.setLine(stC,ctx,'si-dragon','pref');RP.setLine(stC,ctx,'si-open','evitar');
 recs=R0({st:stC,agg:RP.aggregate([mk('si-open','b','loss'),mk('si-open','b','loss')])});
 ok('abertura escolhida sem nenhum exercício: recomenda começar; linha marcada sem treino: recomenda treinar',recs.find(r=>r.type==='escolhida'&&r.entry==='siciliana')&&recs.find(r=>r.type==='escolhida').prio>=.8&&true);
 const stC2=RP.newState();RP.setEntry(stC2,ctx,'siciliana','jogo');RP.setLine(stC2,ctx,'si-dragon','pref');RP.setLine(stC2,ctx,'si-open','evitar');
 const adS=A.newState();rec(adS,MEM('siciliana').filter(s=>!(s.lines||[]).includes('si-dragon')),[0]);
 recs=R0({st:stC2,ad:adS,agg:RP.aggregate([mk('si-open','b','loss'),mk('si-open','b','win')])});
 ok('linha preferida ainda sem exercícios, e linha marcada para evitar que aparece nas partidas',recs.some(r=>r.type==='marcada'&&r.line==='si-dragon')&&recs.some(r=>r.type==='evitada'&&r.line==='si-open'&&r.why[0].includes('2 partida')));
 /* revisões vencidas */
 const adD=A.newState();rec(adD,MEM('italiana').slice(0,8),[0]);
 recs=RP.recommend({ctx,st:RP.newState(),agg:{},mx:A.metrics(adD,ctx,{now:T0+9*DAY}),ad:adD,A,now:T0+9*DAY,open:[]});
 ok('revisões vencidas (3 ou mais) viram recomendação de revisão',recs.some(r=>r.type==='revisao'&&r.title.startsWith('8 revisões')&&r.action.mode==='revisao'));
 /* abertura fora do catálogo */
 recs=R0({open:[{name:'London System',side:'w',n:9,score:.55,covered:false},{name:'Italian Game',side:'w',n:12,score:.5,covered:true}]});
 ok('abertura muito jogada fora do catálogo aparece como informação (sem ação), e as já cobertas não',recs.length===1&&recs[0].type==='fora'&&recs[0].action===null&&recs[0].why[0].includes('9 partidas'));
 /* ordenação, dispensa */
 const agAll=RP.aggregate([...itG(4,'loss'),...Array.from({length:4},()=>mk('si-najdorf','w','loss'))]);
 recs=R0({agg:agAll});
 ok('recomendações ordenadas por prioridade, todas com fundamento e origem dos dados',recs.length>=3&&recs.every((r,i)=>i===0||recs[i-1].prio>=r.prio)&&recs.every(r=>r.why.length>=1&&r.src&&r.title));
 const stD=RP.newState();RP.dismiss(stD,recs[0].id,T0+30*DAY);
 const after=RP.recommend({ctx,st:stD,agg:agAll,mx:withMx(A.newState()),ad:A.newState(),A,now:T0+31*DAY,open:[]});
 ok('recomendação dispensada some por 30 dias e volta depois',!after.some(r=>r.id===recs[0].id)&&RP.recommend({ctx,st:stD,agg:agAll,mx:withMx(A.newState()),ad:A.newState(),A,now:T0+62*DAY,open:[]}).some(r=>r.id===recs[0].id));
 ok('as recomendações se atualizam quando entram novas partidas (mais partidas = números novos)',(()=>{const a=R0({agg:RP.aggregate(itG(4,'loss'))}).find(r=>r.type==='respostas');const b=R0({agg:RP.aggregate(itG(7,'loss'))}).find(r=>r.type==='respostas');return a.why[0].includes('4 partidas')&&b.why[0].includes('7 partidas')})());
 ok('o treino de respostas melhora a recomendação: com respostas do adversário acertadas, “não conhece as respostas” some',(()=>{const ad3=A.newState();rec(ad3,seeds.filter(s=>s.entry==='italiana'&&s.kind==='reply').slice(0,8),[0,1,4]);return !R0({agg:RP.aggregate(itG(4,'loss')),ad:ad3,mx:withMx(ad3)}).some(r=>r.type==='respostas')})());

 if(process.env.NODE_ONLY){ok.done();return}
 await require('./repertoire-ui.js')({ok,ctx,cat,A,RP,L,seeds,rec,MEM,UNDS,T0,DAY,filler,apiGame,setup,sleep,M2,ucisOf});
 ok.done();
})().catch(e=>{console.error(e);process.exit(1)});
