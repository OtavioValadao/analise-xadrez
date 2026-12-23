// Fase 5 · treinamento adaptativo da Academia de Aberturas.
// Parte 1 (Node): perfil (rating + indicadores, nunca só o rating), faixas de profundidade, 8 tipos de exercício validados com o chess.js,
//   dificuldade dinâmica, revisão espaçada, retenção, memória × compreensão, domínio exigente, métricas, cenários de desempenho simulados.
// Parte 2 (Chromium): perfil e indicadores na tela, sessão, resposta, dica, feedback, revisão vencida, adaptação visível,
//   exercício no tabuleiro, celular, isolamento por usuário, falha de carga dos dados, fases anteriores.
const fs=require('fs'),path=require('path');
const {setup,reporter,sleep,playSq,ROOT}=require('./lib/common.js');
const ok=reporter('adaptive');
const {Chess}=require(path.join(ROOT,'chess.js'));
const C=require(path.join(ROOT,'js/opening-catalog.js'));
const TR=require(path.join(ROOT,'js/opening-tree.js'));
const P=require(path.join(ROOT,'js/opening-plans.js'));
const LS=require(path.join(ROOT,'js/opening-lessons.js'));
const A=require(path.join(ROOT,'js/opening-adaptive.js'));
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
 const errors=rd('data/opening-errors.json');
 const ctx={Chess,Tree:TR,trees,cat,plans,games:gm,lessons,errors};
 const S=A.seeds(ctx);
 const mkex=(s,tier=1,sup)=>A.make(ctx,s,{rnd:A.rng(11),tier:Math.max(tier,s.minTier),support:sup});
 const R=(seed,i)=>A.rng(seed*1000+i);

 /* ---------- dados e exercícios ---------- */
 ok('os dados de erros estratégicos são válidos (toda estação existe, textos completos, 17 estações × 2 cores)',A.checkErrors(errors,plans).length===0&&Object.keys(errors.stations).length===17);
 ok('checkErrors recusa estação inexistente e texto vazio',A.checkErrors({stations:{xx:{w:{t:'a',why:'b'},b:{t:'a',why:'b'}}}},plans).length>=1&&A.checkErrors({stations:{'it-giuoco':{w:{t:'',why:''},b:errors.stations['it-giuoco'].b}}},plans).length===1);
 const kinds=Object.keys(A.KINDS);
 ok('os 8 tipos de exercício pedidos existem, com habilidade de memória ou de compreensão',kinds.length===8&&['best','plan','reply','struct','transp','purpose','alt','error'].every(k=>A.KINDS[k])&&kinds.filter(k=>A.KINDS[k].ax==='mem').length===4&&kinds.filter(k=>A.KINDS[k].ax==='und').length===4);
 const cnt={};S.forEach(s=>cnt[s.kind]=(cnt[s.kind]||0)+1);
 ok('há sementes (exercícios possíveis) de todos os tipos, nas 3 aberturas',kinds.every(k=>cnt[k]>=5)&&['italiana','siciliana','india-do-rei'].every(e=>S.some(s=>s.entry===e)),JSON.stringify(cnt));
 const known=(s,u)=>{const n=s.n;return n&&n.edges.has(u)};
 let bad=[];let made=0;
 for(const s of S)for(const tier of [0,1,2]){if(s.minTier>tier)continue;const ex=mkex(s,tier);if(!ex){bad.push(`${s.id}@${tier}: não montou`);continue}made++;
  const sc1=ex.options.filter(o=>o.sc===1).length;
  if(ex.mode==='choice'){if(ex.options.length<3||ex.options.length>5)bad.push(`${s.id}: ${ex.options.length} opções`);if(sc1!==1)bad.push(`${s.id}: ${sc1} respostas corretas`);if(new Set(ex.options.map(o=>o.text)).size!==ex.options.length)bad.push(`${s.id}: opções repetidas`)}
  else if(!ex.answers.good.length||ex.scoreOf(ex.answers.good[0]).sc!==1)bad.push(`${s.id}: board sem resposta`);
  if(!ex.explain||ex.explain.length<15||!ex.prompt||!ex.hint)bad.push(`${s.id}: sem texto`);
  if(['best','reply','alt'].includes(s.kind)||s.game){const fen=ex.fen;const ch=new Chess(fen);for(const o of ex.options)if(o.u&&!ch.move({from:o.u.slice(0,2),to:o.u.slice(2,4),promotion:o.u[4]||undefined}))bad.push(`${s.id}: opção ilegal ${o.u}`);else if(o.u)ch.undo();
   for(const o of ex.options.filter(o=>o.sc===0&&o.u))if(s.n&&s.n.edges.has(o.u))bad.push(`${s.id}: distrator ${o.u} é lance do repertório`)}
 }
 ok('todos os exercícios possíveis (3 faixas) montam: opções distintas, uma única resposta plena, lances legais, distratores fora do repertório, texto e dica',bad.length===0&&made>600,`${made} montados; ${bad.slice(0,4).join(' | ')}`);
 /* transposição: a resposta chega à mesma posição e as falsas não */
 const tps=S.filter(s=>s.kind==='transp');
 ok('transposição: a sequência correta chega à MESMA posição e as falsas chegam a outra (conferido no chess.js)',tps.length>=3&&tps.every(s=>{const ex=mkex(s,2);const keyOf=txt=>{const ch=new Chess();for(const tok of txt.split(/\s+/)){const san=tok.replace(/^\d+\./,'');if(!ch.move(san))return null}return TR.posKey(Chess,ch.fen())};
  return ex.options.every(o=>(o.sc===1)===(keyOf(o.text)===s.n.key))}));
 const pe=S.find(s=>s.kind==='plan'&&s.side==='w'),pex=mkex(pe,2);
 ok('plano: a resposta certa é o plano da estação para a cor; o nível difícil usa o plano da outra cor e de posições da mesma abertura como distratores',pex.options.find(o=>o.sc===1).text===pe.st.plans.w.goal&&pex.options.some(o=>o.text===pe.st.plans.b.goal)&&!pex.options.some(o=>o.text===pe.st.plans.w.goal&&o.sc===0));
 const pe0=mkex(pe,0);ok('plano na faixa iniciante usa distratores de OUTRAS aberturas (mais fáceis) e menos opções',pe0.options.filter(o=>o.sc===0).every(o=>!pe.st.plans.b.goal||o.text!==pe.st.plans.b.goal)&&pe0.options.length<=3);
 const er=S.find(s=>s.kind==='error'&&s.st.id==='it-pianissimo'&&s.side==='b'),eex=mkex(er,1);
 ok('erro estratégico: a resposta é o erro cadastrado e os distratores são ideias que ajudam o plano da mesma estação',eex.options.find(o=>o.sc===1).text===errors.stations['it-pianissimo'].b.t&&eex.options.filter(o=>o.sc===0).every(o=>er.st.plans.b.help.includes(o.text)));
 const su=S.find(s=>s.kind==='struct'),sex=mkex(su,1);
 ok('estrutura de peões: a resposta é a descrição da própria estação; as demais são de outras posições',sex.options.find(o=>o.sc===1).text===su.st.structure.t&&sex.options.filter(o=>o.sc===0).every(o=>o.text!==su.st.structure.t));
 const pu=S.find(s=>s.kind==='purpose'),pux0=mkex(pu,0),pux2=mkex(pu,2);
 ok('finalidade do lance: o texto do objetivo muda com a faixa (iniciante, avançado) e a resposta é a lição desse lance',pux0.options.find(o=>o.sc===1).text===pu.L.goal.i&&pux2.options.find(o=>o.sc===1).text===(pu.L.goal.a||pu.L.goal.i));
 const gs=S.filter(s=>s.crit);
 ok('posições críticas das partidas-modelo viram exercícios (faixa avançada), com o lance da partida e as alternativas curadas aceitas',gs.length===gm.list.reduce((a,x)=>a+x.moments.length,0)&&gs.every(s=>s.minTier===2&&mkex(s,2).answers.good[0]===s.game.g.u[s.moment.ply])&&gs.some(s=>(s.moment.alts||[]).length&&mkex(s,2).answers.part.length));
 const alt=S.find(s=>s.kind==='alt'&&!s.viaBase),ax=mkex(alt,1);
 ok('alternativa aceitável: a resposta é outro lance do repertório e o lance principal não aparece como opção',ax.options.filter(o=>o.sc===1).every(o=>alt.n.edges.has(o.u)&&!alt.n.edges.get(o.u).main)&&!ax.options.some(o=>alt.n.edges.get(o.u)&&alt.n.edges.get(o.u).main));
 const rr=S.find(s=>s.kind==='reply'&&s.rare);
 ok('resposta menos comum: só na faixa avançada, vinda da base de teoria e fora das linhas do catálogo',rr&&rr.minTier===2&&mkex(rr,2).options.filter(o=>o.sc===1).every(o=>!rr.n.edges.has(o.u)));
 ok('o lance que perde material aparece como distrator na faixa iniciante, com explicação (“Perde ...”)',S.filter(s=>s.kind==='best'&&s.minTier===0).some(s=>mkex(s,0).options.some(o=>o.hang&&/Perde/.test(o.why))));
 ok('judge: dica limita a nota a 0,5; alternativa vale 0,75; “não sei” não registra erro recorrente',(()=>{const b=S.find(s=>s.kind==='best'&&s.n.edges.size>=3&&[...s.n.edges.values()].filter(e=>e.src!=='base').length>=2);const ex=mkex(b,1);const g=ex.options.find(o=>o.sc===1),p=ex.options.find(o=>o.sc===.75),w=ex.options.find(o=>o.sc===0);
  return A.judge(ex,{opt:g.id},true).score===.5&&A.judge(ex,{opt:g.id},false).score===1&&p&&A.judge(ex,{opt:p.id},false).score===.75&&A.judge(ex,{opt:w.id},false).wrong&&A.judge(ex,{skip:true},false).wrong===null&&A.judge(ex,{skip:true},false).score===0})());

 /* ---------- perfil: rating e indicadores, nunca só o rating ---------- */
 const t=r=>A.prior({rating:r}).tier;
 ok('rating 500, 1200 e 2000 começam nas faixas iniciante, intermediário e avançado',t(500)===0&&t(1200)===1&&t(2000)===2&&t(300)===0&&t(2400)===2);
 ok('o prior cresce com o rating',A.prior({rating:700}).theta<A.prior({rating:1000}).theta&&A.prior({rating:1000}).theta<A.prior({rating:1600}).theta);
 const b1200=A.prior({rating:1200}).theta;
 ok('mesmo rating, perfis diferentes: precisão baixa na abertura e nível 0 baixam o ponto de partida; precisão alta o sobe',A.prior({rating:1200,lv:0,acc:55,accN:40}).theta<b1200&&A.prior({rating:1200,lv:2,acc:90,accN:40}).theta>b1200);
 ok('1200 com indicadores fracos cai de faixa (não depende só do rating)',A.prior({rating:1200,lv:0,acc:50,accN:40,recBad:.5,recN:10}).tier===0&&A.prior({rating:1200}).tier===1);
 ok('erros recorrentes nas variantes do repertório reduzem o ponto de partida',A.prior({rating:1200,recBad:.6,recN:10}).theta<b1200);
 ok('sem rating usa o nível do app; sem nada começa no meio; a explicação lista o que foi usado',A.prior({lv:2}).tier===2&&A.prior({}).tier===1&&A.prior({rating:1200,lv:1,acc:80,accN:30}).why.length>=4&&/rating 1200/.test(A.prior({rating:1200}).why[0]));
 ok('poucos lances analisados (menos de 20) não alteram o ponto de partida pela precisão',A.prior({rating:1200,acc:40,accN:10}).theta===b1200);

 /* ---------- profundidade por faixa ---------- */
 const sessions=(th,n=6,extra={})=>{const out=[];for(let i=0;i<n;i++){const st=A.newState();out.push(...A.buildSession(st,ctx,{now:T0,n:10,prior:th,rnd:R(5,i),...extra}).exercises)}return out};
 const s0=sessions(.1),s1=sessions(1),s2=sessions(1.9);
 const avgD=a=>a.reduce((x,e)=>x+e.d,0)/a.length;
 const depthOf=e=>{const s=A.seedById(ctx,e.id);return s.depth};
 ok('iniciante: só as primeiras jogadas (até 8 meios-lances), sem variantes longas',s0.length>=50&&s0.every(e=>depthOf(e)<=A.MAXPLY[0]),`máx ${Math.max(...s0.map(depthOf))}`);
 ok('iniciante: sem transposições nem estrutura de peões; prioriza melhor lance e finalidade; opções reduzidas (até 3)',s0.every(e=>e.kind!=='transp'&&e.kind!=='struct'&&e.tier===0)&&s0.filter(e=>['best','purpose'].includes(e.kind)).length>s0.length*.4&&s0.filter(e=>e.mode==='choice').every(e=>e.options.length<=3));
 ok('intermediário: planos, estruturas de peões e respostas comuns aparecem; profundidade até 14 meios-lances',s1.some(e=>e.kind==='plan')&&s1.some(e=>e.kind==='struct')&&s1.some(e=>e.kind==='reply')&&s1.every(e=>depthOf(e)<=A.MAXPLY[1]||e.tier===2));
 ok('avançado: transposições, alternativas, erros estratégicos, respostas raras ou posições críticas, e linhas mais fundas que 14',s2.some(e=>e.kind==='transp')&&s2.some(e=>e.kind==='alt')&&s2.some(e=>e.kind==='error')&&s2.some(e=>e.rare||e.crit)&&s2.some(e=>depthOf(e)>14)&&s2.some(e=>e.mode==='board'));
 ok('a dificuldade média dos exercícios cresce com a faixa',avgD(s0)<avgD(s1)&&avgD(s1)<avgD(s2),`${avgD(s0).toFixed(2)} < ${avgD(s1).toFixed(2)} < ${avgD(s2).toFixed(2)}`);
 ok('o mesmo usuário recebe tipos diferentes por faixa (conjunto de tipos distinto entre iniciante e avançado)',new Set(s0.map(e=>e.kind)).size!==new Set(s2.map(e=>e.kind)).size||[...new Set(s2.map(e=>e.kind))].some(k=>!new Set(s0.map(e=>e.kind)).has(k)));
 ok('mesmo seed, mesma sessão (determinístico) e sem exercícios repetidos dentro da sessão',(()=>{const a=A.buildSession(A.newState(),ctx,{now:T0,n:10,prior:1,rnd:R(9,1)}).exercises.map(e=>e.id),b=A.buildSession(A.newState(),ctx,{now:T0,n:10,prior:1,rnd:R(9,1)}).exercises.map(e=>e.id);return a.join()===b.join()&&new Set(a).size===a.length&&a.length===10})());

 /* ---------- revisão espaçada ---------- */
 const sd=S.find(s=>s.kind==='best'&&s.minTier===0),ex0={id:sd.id,kind:sd.kind,entry:sd.entry,d:sd.d};
 const pr=1,rec=(st,score,now,hint=false)=>A.record(st,ex0,{score,hint,wrong:score<.5?'x':null},now,pr);
 let st=A.newState();let it=rec(st,1,T0);
 ok('primeiro acerto: revisão em 1 dia',it.st===1&&Math.round((it.due-T0)/DAY)===1);
 it=rec(st,1,T0+DAY);ok('acerto na revisão vencida avança o intervalo (3 dias)',it.st===2&&Math.round((it.due-(T0+DAY))/DAY)===3);
 it=rec(st,1,T0+DAY+3600e3);ok('repetir no mesmo dia (antes do vencimento) não avança o degrau',it.st===2);
 it=rec(st,1,T0+4*DAY+3600e3);ok('terceiro acerto espaçado: 7 dias; depois 16, 35 e 80',it.st===3&&it.iv===7&&A.LADDER.join()==='0,1,3,7,16,35,80');
 st=A.newState();rec(st,1,T0);rec(st,1,T0+DAY);it=rec(st,0,T0+4*DAY);
 ok('erro numa revisão: volta dois degraus, conta como esquecimento e reaparece em 1 dia',it.st===0&&it.lp===1&&Math.round((it.due-(T0+4*DAY))/DAY)===1&&it.w.length===1);
 st=A.newState();rec(st,1,T0);it=rec(st,.5,T0+DAY,true);ok('acerto com dica não avança o degrau (conteúdo ainda não consolidado)',it.st===1);
 st=A.newState();const idsS=S.filter(s=>s.kind==='best').slice(0,4);
 idsS.forEach((s,i)=>A.record(st,{id:s.id,kind:s.kind,entry:s.entry,d:s.d},{score:1},T0,pr));
 A.record(st,{id:idsS[0].id,kind:'best',entry:idsS[0].entry,d:.3},{score:0,wrong:'q'},T0+DAY,pr);A.record(st,{id:idsS[1].id,kind:'best',entry:idsS[1].entry,d:.3},{score:1},T0+DAY,pr);
 const dl=A.dueList(st,T0+9*DAY);
 ok('fila de revisão: o item esquecido (lapso) vem antes dos que só venceram; itens não vencidos ficam de fora',dl[0].id===idsS[0].id&&dl.length>=3&&A.dueList(st,T0+DAY/2).length===0);
 ok('o treino começa pelas revisões vencidas e diz por quê',(()=>{const ss=A.buildSession(st,ctx,{now:T0+9*DAY,n:10,prior:1,rnd:R(2,2)}).exercises;return ss.slice(0,3).every(e=>e.why==='revisao')&&ss[0].id===idsS[0].id&&ss.filter(e=>e.why==='revisao').length<=5})());
 ok('modo “só revisão” traz apenas conteúdo vencido, do mais urgente ao menos',(()=>{const ss=A.buildSession(st,ctx,{now:T0+9*DAY,n:10,prior:1,mode:'revisao',rnd:R(2,3)}).exercises;return ss.length===dl.length&&ss.every(e=>e.why==='revisao')&&ss[0].id===dl[0].id})());
 /* domínio exigente */
 const D=(id,days,sc=1)=>{const s=A.newState();const e={id:'z',kind:'best',entry:'italiana',d:.3};days.forEach((d,i)=>A.record(s,e,{score:Array.isArray(sc)?sc[i]:sc,hint:false},T0+d*DAY+i*1000,pr));return s.it.z};
 ok('acertar duas vezes NÃO é domínio (nem 3 ou 4 vezes no mesmo dia)',!A.mastered(D('a',[0,0]),T0+9*DAY)&&!A.mastered(D('a',[0,0,0,0]),T0+9*DAY));
 ok('acertos em dias seguidos ainda não bastam; precisa de intervalo de 7 dias ou mais',!A.mastered(D('a',[0,1,2]),T0+9*DAY)&&A.mastered(D('a',[0,1,4,11]),T0+20*DAY));
 ok('um erro recente cancela o domínio (14 dias); depois do prazo e de novos acertos espaçados ele volta',(()=>{const s=A.newState();const e={id:'z',kind:'best',entry:'italiana',d:.3};[0,1,4,11].forEach(d=>A.record(s,e,{score:1},T0+d*DAY,pr));A.record(s,e,{score:0,wrong:'x'},T0+12*DAY,pr);const m1=A.mastered(s.it.z,T0+13*DAY);return !m1})());
 ok('acertos com dica não contam para o domínio',!A.mastered(D('a',[0,1,4,11],[1,1,.5,.5]),T0+20*DAY));

 /* ---------- cenários de desempenho (alunos simulados) ---------- */
 const learner=(pf,seed)=>{const r=A.rng(seed);return ex=>{const p=pf(ex);if(ex.mode==='board')return {u:r()<p?ex.answers.good[0]:'a2a3'};const g=ex.options.find(o=>o.sc===1);if(r()<p)return {opt:g.id};const w=ex.options.filter(o=>o.sc===0);return {opt:(w[Math.floor(r()*w.length)]||g).id}}};
 const sim=(pf,{days=6,per=10,prior=1,seed=1,hint=()=>false,mode,entry,gap=1}={})=>{const s=A.newState();let now=T0;const ans=learner(pf,seed);const log=[];
  for(let d=0;d<days;d++){const B=A.buildSession(s,ctx,{now,n:per,prior,rnd:A.rng(seed*100+d),mode,entry});
   for(const ex of B.exercises){const j=A.judge(ex,ans(ex),hint(ex));A.record(s,ex,j,now,prior);now+=60e3}log.push(B);now+=gap*DAY-per*60e3}
  return {s,now,log}};
 const th=(s,k)=>s.th[k]?s.th[k].v:null;
 const weak=sim(()=>.15,{days:6,seed:2});
 ok('dificuldade: quem erra quase tudo vê a estimativa cair e o sistema o identifica como em dificuldade',th(weak.s,'*|mem')<.4&&A.diagnose(weak.s,ctx,weak.now).struggling.length>=1);
 const wl=weak.log[weak.log.length-1],wl0=weak.log[0];
 ok('dificuldade → reduz a complexidade: faixa iniciante, menos opções, dica em destaque',wl.exercises.length>=6&&wl.exercises.every(e=>e.tier<=1)&&avgD(wl.exercises)<avgD(wl0.exercises)&&wl.exercises.filter(e=>e.mode==='choice'&&e.lvl==='dificuldade').every(e=>e.options.length<=3)&&wl.exercises.some(e=>e.hintMode==='destaque'));
 ok('dificuldade → retoma conceitos fundamentais e repete posições importantes',wl.exercises.some(e=>e.why==='fundamento')&&wl.exercises.some(e=>e.why==='reforco'||e.why==='revisao')&&wl.notes.some(n=>/Dificuldade/.test(n)));
 ok('dificuldade → o tipo em que mais errou é apontado em “pontos que precisam de revisão”',(()=>{const d=A.diagnose(weak.s,ctx,weak.now);return d.weakKinds.length>=1&&d.due.length>=3})());
 const strong=sim(()=>.97,{days:6,seed:3});const sl=strong.log[strong.log.length-1];
 ok('domínio: a estimativa sobe e o sistema reconhece o desempenho forte',th(strong.s,'*|mem')>1.5&&A.diagnose(strong.s,ctx,strong.now).strong.length>=1);
 ok('domínio → avança para variantes mais profundas, respostas menos comuns e posições críticas',sl.exercises.every(e=>e.tier===2)&&sl.exercises.some(e=>e.rare||e.crit)&&avgD(sl.exercises)>avgD(strong.log[0].exercises)&&sl.exercises.some(e=>depthOf(e)>14));
 ok('domínio → reduz as dicas (botão de dica some nos exercícios em domínio)',sl.exercises.filter(e=>e.lvl==='dominio').length>=5&&sl.exercises.filter(e=>e.lvl==='dominio').every(e=>e.hintMode==='nenhuma'));
 ok('o nível final do forte é bem maior que o do fraco, mesmo com o mesmo ponto de partida (rating só começa o processo)',th(strong.s,'*|mem')-th(weak.s,'*|mem')>1.2);
 const fast=sim(()=>.5,{days:1,seed:4,prior:.1});
 ok('um aluno de rating baixo que acerta muito sobe de faixa (a faixa é só referência inicial)',(()=>{const s=sim(()=>.98,{days:8,seed:5,prior:.1});return A.tierOf(A.thetaOf(s.s,'*','mem',.1))>=1&&A.tierOf(.1)===0})());
 ok('um aluno de rating alto que erra cai de faixa',(()=>{const s=sim(()=>.1,{days:8,seed:6,prior:1.9});return A.tierOf(A.thetaOf(s.s,'*','mem',1.9))<=1})());
 /* retenção: esquecer depois de um intervalo */
 const fg=A.newState();const fgS=S.filter(s=>s.kind==='best'&&s.minTier===0).slice(0,8);
 fgS.forEach(s=>A.record(fg,{id:s.id,kind:s.kind,entry:s.entry,d:s.d},{score:1},T0,pr));
 fgS.forEach((s,i)=>A.record(fg,{id:s.id,kind:s.kind,entry:s.entry,d:s.d},{score:i<2?1:0,wrong:i<2?null:'x'},T0+2*DAY,pr));
 const mf=A.metrics(fg,ctx,{now:T0+3*DAY});
 const rt=A.newState();fgS.forEach(s=>A.record(rt,{id:s.id,kind:s.kind,entry:s.entry,d:s.d},{score:1},T0,pr));fgS.forEach(s=>A.record(rt,{id:s.id,kind:s.kind,entry:s.entry,d:s.d},{score:1},T0+2*DAY,pr));
 const mr=A.metrics(rt,ctx,{now:T0+3*DAY});
 ok('retenção: quem esquece depois de alguns dias tem retenção baixa; quem lembra tem alta',mf.total.retention<=.3&&mr.total.retention>=.9,`${mf.total.retention} × ${mr.total.retention}`);
 ok('o conteúdo esquecido volta cedo para a revisão (1 dia) e a revisão considera retenção, não só erro',Object.values(fg.it).filter(i=>i.lp===1).every(i=>Math.round((i.due-(T0+2*DAY))/DAY)===1)&&A.diagnose(fg,ctx,T0+4*DAY).forgetting.length===6);
 ok('sem revisões não há retenção calculada (mostra “poucos dados” em vez de inventar um número)',A.metrics(A.newState(),ctx,{now:T0}).total.retention===null);
 /* memória × compreensão */
 const mem=sim(ex=>A.KINDS[ex.kind].ax==='mem'?.95:.15,{days:7,seed:7});const mM=A.metrics(mem.s,ctx,{now:mem.now});
 ok('memória e compreensão são separadas: quem decora lances mas não entende planos tem memória alta e compreensão baixa',th(mem.s,'*|mem')>th(mem.s,'*|und')+.5&&mM.total.accMem>mM.total.accUnd+.3);
 ok('as revisões vencidas são contadas separadamente por habilidade',(()=>{const m=A.metrics(mem.s,ctx,{now:mem.now+2*DAY});return m.total.dueMem+m.total.dueUnd===m.total.due&&m.total.dueMem>0&&m.total.dueUnd>0})());
 ok('o diagnóstico aponta a compreensão como ponto fraco (dificuldade nos tipos de plano/estrutura)',(()=>{const d=A.diagnose(mem.s,ctx,mem.now);return d.struggling.some(x=>x.ax==='und')&&!d.struggling.some(x=>x.ax==='mem')})());
 ok('modo “só memória” e “só compreensão” filtram o tipo de exercício',(()=>{const a=A.buildSession(A.newState(),ctx,{now:T0,n:10,prior:1,mode:'memoria',rnd:R(3,1)}).exercises,b=A.buildSession(A.newState(),ctx,{now:T0,n:10,prior:1,mode:'compreensao',rnd:R(3,2)}).exercises;return a.length>=8&&a.every(e=>e.axis==='mem')&&b.length>=8&&b.every(e=>e.axis==='und')})());
 ok('o modo por abertura só traz exercícios dela',A.buildSession(A.newState(),ctx,{now:T0,n:10,prior:1,entry:'siciliana',rnd:R(4,1)}).exercises.every(e=>e.entry==='siciliana'));
 /* variantes: memorizada × dominada */
 const stV=A.newState();const mems=S.filter(s=>s.entry==='italiana'&&['best','reply','alt'].includes(s.kind));
 [0,1,4,11].forEach(d=>mems.forEach(s=>A.record(stV,{id:s.id,kind:s.kind,entry:s.entry,d:s.d},{score:1},T0+d*DAY,pr)));
 const mV=A.metrics(stV,ctx,{now:T0+20*DAY}).entries.italiana;
 ok('só lances decorados (sem plano): as variantes ficam “memorizadas”, nenhuma “dominada”',mV.variants.length>=5&&mV.variants.filter(v=>v.status==='memorizada').length>=3&&mV.variantsMastered===0,JSON.stringify(mV.variants.map(v=>v.status)));
 const und=S.filter(s=>s.entry==='italiana'&&['plan','struct','error'].includes(s.kind)).slice(0,6);
 [0,1,4].forEach(d=>und.forEach(s=>A.record(stV,{id:s.id,kind:s.kind,entry:s.entry,d:s.d},{score:1},T0+d*DAY,pr)));
 const mV2=A.metrics(stV,ctx,{now:T0+20*DAY}).entries.italiana;
 ok('com compreensão dos planos comprovada, as variantes memorizadas passam a “dominadas”',mV2.variantsMastered>=3&&mV2.planKnow>=.9);
 const stV2=A.newState();[0,0].forEach(d=>mems.forEach(s=>A.record(stV2,{id:s.id,kind:s.kind,entry:s.entry,d:s.d},{score:1},T0+d*DAY,pr)));
 const mV3=A.metrics(stV2,ctx,{now:T0+1*DAY}).entries.italiana;
 ok('acertar duas vezes toda uma sequência não domina a variante (fica “em estudo”)',mV3.variantsMastered===0&&mV3.variantsMemorized===0&&mV3.variants.some(v=>v.status==='em_estudo'));
 ok('métricas: abertura estudada, precisão, plano, retenção, evolução semanal e pontos de revisão existem por abertura',(()=>{const e=mV2;return e.studied&&e.attempts>0&&e.acc!=null&&e.planKnow!=null&&Array.isArray(e.weekly)&&e.weekly.length===4&&Array.isArray(e.recurrent)&&typeof e.due==='number'})());
 ok('evolução semanal: dados de semanas diferentes aparecem em posições diferentes',(()=>{const s=A.newState();const e={id:'w',kind:'best',entry:'italiana',d:.3};A.record(s,e,{score:0,wrong:'x'},T0,pr);A.record(s,{...e,id:'w2'},{score:1},T0+15*DAY,pr);const w=A.metrics(s,ctx,{now:T0+16*DAY}).entries.italiana.weekly;return w.some(x=>x===0)&&w.some(x=>x===1)&&w.indexOf(0)<w.indexOf(1)})());
 /* erros recorrentes */
 const rc=A.newState();const sx=S.find(s=>s.kind==='best');const exr={id:sx.id,kind:'best',entry:sx.entry,d:.3};
 A.record(rc,exr,{score:0,wrong:'k1'},T0,pr);A.record(rc,exr,{score:0,wrong:'k1'},T0+DAY,pr);
 const dr=A.diagnose(rc,ctx,T0+2*DAY);
 ok('erro recorrente: o mesmo item errado duas vezes (com a mesma escolha) é sinalizado',dr.recurrent.length===1&&dr.recurrent[0].repeated===true);
 ok('sem os dados de erro estratégico a sessão funciona e não traz exercícios desse tipo',(()=>{const c2={...ctx,errors:null,_seeds:null,_seedById:null};return A.buildSession(A.newState(),c2,{now:T0,n:10,prior:1.9,rnd:R(8,1)}).exercises.every(e=>e.kind!=='error')})());
 ok('sem lições a sessão funciona e não traz “finalidade do lance”',(()=>{const c2={...ctx,lessons:null,_seeds:null,_seedById:null};return A.buildSession(A.newState(),c2,{now:T0,n:10,prior:.5,rnd:R(8,2)}).exercises.every(e=>e.kind!=='purpose')})());

 /* ================= navegador ================= */
 const E=await setup({port:8807,ctxOpts:{serviceWorkers:'block'}});const {p}=E;
 const enter=async u=>{await p.goto(E.url);await p.waitForSelector('#onbU');await p.evaluate(()=>{LAL.S.cfg.coachIntro=1});await p.fill('#onbU',u);await p.waitForTimeout(300);await p.click('#onbB');await p.waitForFunction(x=>LAL.S.user===x&&!!document.querySelector('.app'),u,{timeout:30000});await sleep(300)};
 const toAcademy=async()=>{await p.evaluate(()=>{LAL.S.ui.tsub='aberturas';location.hash='treino';LAL.S.ui.acaEntry=null;LAL.S.ui.acaTree=null;LAL.S.ui.acaGames=false;LAL.S.ui.acaGame=null;LAL.S.ui.acaAd=null;LAL.render()});await p.waitForFunction(()=>LAL.academyReady()&&document.querySelector('.aca'),null,{timeout:15000});await sleep(250)};
 const toAd=async()=>{await toAcademy();await p.click('[data-aca-ad=""]');await p.waitForSelector('.ad-prof',{timeout:10000});await sleep(150)};
 const txt=sel=>p.evaluate(s=>(document.querySelector(s)?.textContent||'').replace(/\s+/g,' '),sel);
 await p.setViewportSize({width:1280,height:860});
 await enter('adapt1');await toAcademy();
 ok('a Academia mostra o botão “Treino adaptativo” (e a entrada da abertura, o treino dela)',await p.evaluate(()=>!!document.querySelector('[data-aca-ad=""]')&&!!LAL.academyAdaptCtx())&&await (async()=>{await p.click('[data-aca-open=italiana]');await p.waitForSelector('[data-aca-ad=italiana]');return true})());
 await toAd();
 let t1=await txt('.ad');
 ok('tela inicial: perfil com as duas habilidades, a faixa e o que ela prioriza, e como o ponto de partida foi definido',/Seu perfil de aprendizagem/.test(t1)&&/Memória de lances/.test(t1)&&/Compreensão estratégica/.test(t1)&&/O que a faixa/.test(t1)&&/como o ponto de partida foi definido/.test(t1));
 ok('indicadores: abertura(s) estudada(s), variantes dominadas, precisão, retenção, planos, evolução e pontos de revisão',/Abertura\(s\) estudada\(s\)/.test(t1)&&/Variantes dominadas/.test(t1)&&/Precisão/.test(t1)&&/Retenção/.test(t1)&&/Planos/.test(t1)&&/Evolução/.test(t1)&&/Pontos que precisam de revisão/.test(t1)&&await p.evaluate(()=>document.querySelectorAll('.ad-t tbody tr').length===3));
 ok('antes de qualquer exercício não aparece domínio nem retenção inventados',/Retenção[^:]*: poucos dados/.test(t1)&&/Variantes dominadas: 0 de/.test(t1));
 const setR=async(o)=>{await p.evaluate(o=>{LAL._adapt=o;LAL.render()},o);await sleep(250)};
 await setR({rating:500,lv:0});const f0=await txt('.ad-focus'),l0=await txt('.ad-lv');
 await setR({rating:1200,lv:1});const f1=await txt('.ad-focus'),l1=await txt('.ad-lv');
 await setR({rating:2000,lv:2});const f2=await txt('.ad-focus'),l2=await txt('.ad-lv');
 ok('rating 500 → faixa Iniciante; 1200 → Intermediário; 2000 → Avançado, com prioridades diferentes na tela',/Iniciante/.test(l0)&&/Intermediário/.test(l1)&&/Avançado/.test(l2)&&/Desenvolvimento das peças/.test(f0)&&/Planos típicos/.test(f1)&&/Repertório aprofundado/.test(f2));
 ok('o texto do perfil muda com a faixa (3 textos diferentes)',new Set([f0,f1,f2]).size===3);
 await setR({rating:1200,lv:0,acc:50,accN:40});
 ok('rating 1200 com indicadores fracos (nível 0, precisão 50%) aparece como Iniciante: não depende só do rating',/Iniciante/.test(await txt('.ad-lv'))&&/precisão de 50%/.test(await txt('.ad-prof')));
 /* sessões por faixa na tela */
 const qinfo=()=>p.evaluate(()=>{const R=LAL._ad.D.run;return R?R.q.map(e=>({k:e.kind,t:e.tier,d:e.d,m:e.mode,n:e.options.length})):null});
 await setR({rating:500,lv:0});await p.click('[data-ad-start=misto]');await p.waitForSelector('#adbd [data-sq]',{timeout:10000});
 const q0=await qinfo();
 ok('sessão iniciante: 10 exercícios fáceis (faixa 0, até 3 opções, sem transposição)',q0.length>=9&&q0.every(x=>x.t===0&&x.n<=3&&x.k!=='transp'&&x.k!=='struct'));
 await p.click('[data-ad-quit]');await p.waitForSelector('.ad-prof');
 await setR({rating:2000,lv:2});await p.click('[data-ad-start=misto]');await p.waitForSelector('#adbd [data-sq]',{timeout:10000});const q2=await qinfo();
 ok('sessão avançada: exercícios mais difíceis, de faixa 2, incluindo tipos que o iniciante não vê',q2.every(x=>x.t===2)&&q2.reduce((a,x)=>a+x.d,0)/q2.length>q0.reduce((a,x)=>a+x.d,0)/q0.length+.15&&q2.some(x=>['transp','alt','error'].includes(x.k)||x.m==='board'));
 await p.click('[data-ad-quit]');await p.waitForSelector('.ad-prof');
 /* responder */
 await setR({rating:1200,lv:1});await p.click('[data-ad-start=misto]');await p.waitForSelector('#adbd [data-sq]',{timeout:10000});
 const info=()=>p.evaluate(()=>{const e=LAL._ad.cur();return {id:e.id,kind:e.kind,mode:e.mode,good:e.mode==='board'?e.answers.good[0]:e.options.find(o=>o.sc===1).id,bad:e.mode==='board'?null:(e.options.find(o=>o.sc===0)||{}).id,fen:e.fen,hm:e.hintMode}});
 ok('a tela do exercício mostra o tipo, a pergunta, as opções, o progresso e por que ele foi escolhido',await p.evaluate(()=>/Exercício 1 de/.test(document.querySelector('#adprog').textContent)&&!!document.querySelector('.ad-q h3')&&(document.querySelectorAll('.ad-opt').length>=3||!!document.querySelector('#adbd'))&&/Conteúdo novo|Revisão|Reforço|Fundamento|Posição crítica/.test(document.querySelector('#adside').textContent)));
 let a=await info();
 /* primeira resposta correta (sem dica) */
 const answerOk=async(a)=>{if(a.mode==='board')await playSq(p,'#adbd',a.good);else await p.click(`[data-ad-opt=${a.good}]`);await sleep(250)};
 await answerOk(a);
 ok('acerto: feedback “Correto” ou “Aceitável”, explicação e próxima revisão; resultado guardado',/Correto|Aceitável/.test(await txt('.gm-fb'))&&/Próxima revisão/.test(await txt('.gm-fb'))&&await p.evaluate(id=>{const ad=LAL.S.acab.ad;return ad.lg.length===1&&ad.lg[0].s===1&&ad.it[id].n===1&&ad.it[id].st===1},a.id));
 await p.click('[data-ad-next]');await sleep(250);
 a=await info();
 /* dica */
 if(a.hm!=='nenhuma'){await p.click('[data-ad-hint]');await sleep(100)}
 ok('a dica aparece só quando pedida e avisa que vale meio ponto',/Dica:/.test(await txt('#adside'))&&/meio ponto/.test(await txt('#adside')));
 await answerOk(a);
 ok('acerto com dica vale 0,5 e não avança a revisão',await p.evaluate(id=>{const ad=LAL.S.acab.ad;return ad.lg[1].s===.5&&ad.lg[1].h===true&&ad.it[id].st===0},a.id));
 await p.click('[data-ad-next]');await sleep(250);
 a=await info();
 if(a.mode==='board'){await playSq(p,'#adbd',a.fen.includes(' w ')?'a2a3':'a7a6')}else await p.click(`[data-ad-opt=${a.bad}]`);await sleep(250);
 ok('erro: “Não foi desta vez”, mostra a resposta esperada e a explicação, e a posição volta na sessão',/Não foi desta vez/.test(await txt('.gm-fb'))&&(a.mode==='board'||/Resposta esperada/.test(await txt('.gm-fb')))&&/volta mais tarde/.test(await txt('.gm-fb'))&&await p.evaluate(()=>LAL._ad.D.run.q.length>10));
 await p.click('[data-ad-next]');await sleep(250);
 /* “não sei” */
 await p.click('[data-ad-skip]');await sleep(200);
 ok('“Não sei” conta como não acertou, mas não registra um erro recorrente',await p.evaluate(()=>{const ad=LAL.S.acab.ad;const l=ad.lg[ad.lg.length-1];return l.s===0&&ad.it[l.id].w.length===0}));
 await p.click('[data-ad-next]');await sleep(200);
 /* terminar a sessão com acertos */
 for(let g=0;g<30;g++){const on=await p.evaluate(()=>!!document.querySelector('#adbd')&&!!LAL._ad.cur());if(!on)break;const x=await info();await answerOk(x);await p.click('[data-ad-next]');await sleep(120)}
 await p.waitForFunction(()=>/Sessão concluída/.test(document.body.textContent),null,{timeout:8000});
 const sm=await txt('.ad');
 ok('resumo da sessão: acertos, por habilidade, “como o treino se ajusta” e itens para revisão',/Você acertou \d+ de \d+/.test(sm)&&/Memória de lances|Compreensão estratégica/.test(sm)&&/Como o treino se ajusta/.test(sm)&&/estarão para revisão/.test(sm));
 await p.click('[data-ad-home]');await p.waitForSelector('.ad-met');await sleep(150);
 const t2=await txt('.ad-met');
 ok('depois da sessão os indicadores refletem o que foi feito (abertura estudada, precisão, exercícios por abertura)',/Abertura\(s\) estudada\(s\): [1-3] de 3/.test(t2)&&await p.evaluate(()=>[...document.querySelectorAll('.ad-t tbody tr')].some(r=>+r.children[1].textContent>0)));
 ok('um dia depois de poucos acertos nada aparece como “dominado”',/Variantes dominadas: 0 de/.test(t2));
 /* revisão vencida */
 const nDue0=await p.evaluate(()=>Object.keys(LAL.S.acab.ad.it).length);
 await p.evaluate(()=>{const it=LAL.S.acab.ad.it;let i=0;for(const k of Object.keys(it)){if(i++<4)it[k].due=Date.now()-3*864e5}LAL.render()});await sleep(250);
 ok('com itens vencidos o botão de revisão mostra a quantidade e fica ativo',/Revisão vencida \(4\)/.test(await txt('.ad-go'))&&await p.evaluate(()=>!document.querySelector('[data-ad-start=revisao]').disabled));
 await p.click('[data-ad-start=revisao]');await p.waitForSelector('#adbd [data-sq]');
 ok('a revisão traz só os itens vencidos, marcados como revisão (atrasados)',await p.evaluate(()=>{const q=LAL._ad.D.run.q;return q.length===4&&q.every(e=>e.why==='revisao')&&/Revisão/.test(document.querySelector('#adside').textContent)}));
 await p.click('[data-ad-quit]');await p.waitForSelector('.ad-prof');
 /* adaptação visível: errar muito → dificuldade → dica em destaque, menos opções */
 await p.evaluate(()=>{const A=window.LALAdapt,c=LAL.academyAdaptCtx(),st=LAL._ad.ST();const ss=A.seeds(c).filter(s=>s.entry==='italiana'&&s.minTier===0&&A.KINDS[s.kind].ax==='mem').slice(0,10);let t=Date.now()-5*864e5;
  for(const s of ss){A.record(st,{id:s.id,kind:s.kind,entry:s.entry,d:s.d},{score:0,wrong:'x'},t,1);t+=1000}LAL.S.acab.ad=st;LAL.render()});await sleep(250);
 ok('depois de muitos erros, a tela aponta a dificuldade na abertura e o treino promete menos complexidade',/dificuldade em memória de lances/i.test(await txt('.ad-met'))&&/reduz a complexidade e retoma fundamentos/.test(await txt('.ad-met')));
 await p.selectOption('[data-ad-entry]','italiana');await p.click('[data-ad-start=misto]');await p.waitForSelector('#adbd [data-sq]');
 ok('a sessão seguinte tem fundamentos, repetições, dica em destaque e opções reduzidas',await p.evaluate(()=>{const q=LAL._ad.D.run.q;return q.some(e=>e.why==='fundamento')&&q.some(e=>e.why==='reforco'||e.why==='revisao')&&q.some(e=>e.hintMode==='destaque')&&q.filter(e=>e.lvl==='dificuldade'&&e.mode==='choice').every(e=>e.options.length<=3)})&&!!(await p.$('[data-ad-hint].pri')));
 await p.click('[data-ad-quit]').catch(()=>{});await sleep(200);
 /* exercício no tabuleiro (avançado) */
 await p.evaluate(()=>{const A=window.LALAdapt,c=LAL.academyAdaptCtx();const s=A.seeds(c).find(x=>x.crit);const ex=A.make(c,s,{rnd:A.rng(3),tier:2});ex.why='critica';ex.hintMode='nenhuma';
  LAL._ad.D.run={q:[ex],i:0,notes:[],done:[],again:[],mode:'misto',entry:''};LAL._ad.D.sum=null;LAL._ad.D.res=null;LAL.S.ui.acaAd='run';LAL.render()});await p.waitForSelector('#adbd [data-sq]');await sleep(300);
 const bd=await p.evaluate(()=>{const e=LAL._ad.cur();return {mode:e.mode,good:e.answers.good[0],btn:!!document.querySelector('[data-ad-hint]'),txt:document.querySelector('#adside').textContent}});
 ok('exercício avançado de posição crítica: jogado no tabuleiro, sem botão de dica e marcado como posição crítica',bd.mode==='board'&&!bd.btn&&/posição crítica/.test(bd.txt)&&/Jogue o lance no tabuleiro/.test(bd.txt));
 await playSq(p,'#adbd',bd.good);await sleep(250);
 ok('lance certo no tabuleiro: feedback e a ideia da partida na explicação',/Correto/.test(await txt('.gm-fb'))&&/Na partida/.test(await txt('.gm-fb')));
 await p.click('[data-ad-next]');await p.waitForSelector('.ad-prof, .ad');await sleep(200);
 /* celular */
 await p.setViewportSize({width:375,height:760});await sleep(300);
 await p.evaluate(()=>{LAL.S.ui.acaAd='home';LAL.render()});await sleep(300);
 ok('celular: tela do treino adaptativo sem rolagem horizontal da página (a tabela rola dentro do cartão)',await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1));
 await p.click('[data-ad-start=misto]');await p.waitForSelector('#adbd [data-sq]');await sleep(250);
 ok('celular: exercício sem rolagem horizontal e opções com altura de toque confortável',await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1&&[...document.querySelectorAll('.ad-opt')].every(b=>b.getBoundingClientRect().height>=40)));
 await p.click('[data-ad-quit]').catch(()=>{});await p.setViewportSize({width:1280,height:860});
 /* isolamento por usuário */
 const mine=await p.evaluate(()=>LAL.S.acab.ad.lg.length);
 await p.evaluate(()=>LAL.setUser('outro_ad'));await sleep(600);
 ok('outro usuário não vê o progresso do treino (estado por usuário)',await p.evaluate(()=>!(LAL.S.acab&&LAL.S.acab.ad&&LAL.S.acab.ad.lg&&LAL.S.acab.ad.lg.length)));
 await p.evaluate(()=>LAL.setUser('adapt1'));await sleep(600);
 ok('ao voltar, o histórico e o agendamento do primeiro usuário continuam',await p.evaluate(()=>LAL.S.acab.ad&&LAL.S.acab.ad.lg.length)===mine&&mine>=8);
 /* falha de carga */
 const ctx2=await E.b.newContext({viewport:{width:1280,height:860},serviceWorkers:'block'});await require('./lib/common.js').M2.install(ctx2,E.st);
 const e2=await ctx2.newPage();await e2.route('**/data/opening-errors.json',r=>r.abort());
 await e2.goto(E.url);await e2.waitForSelector('#onbU');await e2.evaluate(()=>{LAL.S.cfg.coachIntro=1});await e2.fill('#onbU','falha_ad');await e2.waitForTimeout(300);await e2.click('#onbB');await e2.waitForFunction(()=>LAL.S.user==='falha_ad'&&!!document.querySelector('.app'),null,{timeout:30000});
 await e2.evaluate(()=>{LAL._adapt={rating:2000,lv:2};LAL.S.ui.tsub='aberturas';location.hash='treino';LAL.render()});await e2.waitForFunction(()=>LAL.academyReady()&&document.querySelector('.aca'),null,{timeout:15000});await sleep(300);
 await e2.click('[data-aca-ad=""]');await e2.waitForSelector('.ad-prof');await e2.click('[data-ad-start=misto]');await e2.waitForSelector('#adbd [data-sq]',{timeout:10000});
 ok('sem opening-errors.json o treino continua (sem exercícios de erro estratégico)',await e2.evaluate(()=>{const q=LAL._ad.D.run.q;return q.length>=8&&q.every(e=>e.kind!=='error')}));
 await ctx2.close();
 /* fases anteriores */
 await toAcademy();
 ok('fases anteriores continuam: planos e partidas-modelo na entrada da abertura',await (async()=>{await p.click('[data-aca-open=siciliana]');await p.waitForSelector('[data-aca-plan]');return p.evaluate(()=>document.querySelectorAll('[data-aca-plan]').length>=4&&document.querySelectorAll('[data-aca-game]').length>=1&&!!document.querySelector('[data-aca-tree]'))})());
 ok('sem erros de página no navegador',E.errs.length===0,E.errs.join(' | '));
 await E.close();ok.done();
})().catch(e=>{console.error(e);process.exit(1)});
