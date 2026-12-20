'use strict';
/* Lance a Lance · núcleo de aprendizado (etapa 1)
   - currículo global: conceitos por fase, nível, pré-requisitos, material de prática e critério de domínio;
   - nível por fase: rating é só o ponto de partida; precisão, erros e treino ajustam;
   - diagnóstico independente de abertura, meio-jogo e final, com aviso quando faltam dados;
   - banco de posições além dos erros: erros do adversário que você podia punir e princípios de abertura;
   - domínio por conceito: várias posições, em dias diferentes, com revisão;
   - recomendação: uma prioridade principal e até duas secundárias, cada uma com o quê, por quê e como.
   Conhecimento global (currículo, textos) fica neste arquivo; dados individuais ficam por usuário (tlog, acad, learn). */
{
const {S,TAGS,BANDS,PH,analysed,myGames,mainClass,curRating,fmt,kvU,esc,ico,parseGame,wpW,dec,MIN,phaseStats,clamp,day}=LAL;

/* ---------- configuração (ajustável, sem regras para um jogador específico) ---------- */
const CFG={
 /* faixas de referência por rating: só o ponto de partida do nível */
 lvRating:[1000,1700],
 /* precisão na fase que sobe ou desce um nível em relação ao rating */
 accUp:[80,87],accDown:[62,72],
 minPhaseMoves:MIN.phase,
 /* domínio de um conceito */
 dom:{att:6,pos:4,days:2,first:.7,recent:3,stale:30},
 weights:{need:.6,proactive:.4},
 recentGames:40
};
const LV=['Iniciante','Intermediário','Avançado'];
const FASES=[['abe','o','Abertura'],['mei','m','Meio-jogo'],['fin','e','Final']];

/* ---------- currículo global ----------
   Cada conceito: fase, tema, nível indicado [mín, máx], pré-requisitos, texto curto (explicação didática do app),
   o que ganha nas partidas, sinais nas suas partidas (tags / áreas do diagnóstico), e como praticar:
   posições (match) ou lições de final (lessons). Conceitos sem material de prática não entram. */
const has=(p,...t)=>(p.o.tags||[]).some(x=>t.includes(x));
const mo=p=>{if(!p._mo){try{p._mo=LAL.motifs(p.o.fen,p.o.bu)||[]}catch(e){p._mo=[]}}return p._mo};
const hm=(p,...t)=>mo(p).some(x=>t.includes(x));
const stU=p=>{if(p._su===undefined){p._su=p.o.u&&LAL.structMove?LAL.structMove(p.o.fen,p.o.u):null}return p._su};
const fz=p=>{if(p._f===undefined){try{p._f=LAL.features(p.o.fen,p.o.bu)}catch(e){p._f=null}}return p._f};
const C=[
 {id:'abe_desenv',f:'abe',tema:'Princípios',n:'Desenvolver as peças',lv:[0,1],pre:[],
  txt:'Nas primeiras jogadas, cada lance deve trazer uma peça nova para o jogo: cavalos e bispos antes de sair com a dama ou mover a mesma peça duas vezes.',
  gain:'Peças desenvolvidas defendem umas às outras e deixam o ataque do adversário mais lento.',
  areas:['abe'],tags:['sem_roque'],m:p=>p.o.ph==='o'&&(p.o.kind==='ideia'&&!!(fz(p)&&fz(p).develop)||hm(p,'desenvolvimento'))},
 {id:'abe_rei',f:'abe',tema:'Princípios',n:'Proteger o rei com o roque',lv:[0,1],pre:[],
  txt:'O rei no centro fica exposto quando as colunas se abrem. Rocar cedo leva o rei para um canto protegido e liga as torres.',
  gain:'Menos partidas perdidas por ataques rápidos ao rei.',
  areas:['rei'],tags:['sem_roque','mate_permitido'],m:p=>(p.o.ph!=='e')&&(hm(p,'roque')||(p.o.ph==='o'&&has(p,'mate_permitido')))},
 {id:'abe_centro',f:'abe',tema:'Princípios',n:'Disputar o centro',lv:[0,1],pre:['abe_desenv'],
  txt:'As casas centrais são as mais importantes: uma peça no centro alcança os dois lados do tabuleiro. Peões e peças devem ocupar ou vigiar o centro.',
  gain:'Mais espaço para as suas peças e menos para as do adversário.',
  areas:['abe'],tags:[],m:p=>p.o.ph==='o'&&!!(fz(p)&&(fz(p).center||fz(p).bigCenter&&fz(p).t==='p'))},
 {id:'abe_ameacas',f:'abe',tema:'Princípios',n:'Ameaças nos primeiros lances',lv:[0,1],pre:[],
  txt:'Muitas partidas se decidem cedo por uma peça deixada sem defesa ou por uma ameaça não vista. A cada lance do adversário, pergunte: o que ele quer fazer agora?',
  gain:'Evita perder material antes de a partida começar de verdade.',
  areas:['pec','tat'],tags:['deixou_peca','tatica_perdida'],m:p=>p.o.ph==='o'&&(has(p,'deixou_peca','tatica_perdida')||p.o.kind==='chance')},
 {id:'abe_repert',f:'abe',tema:'Repertório',n:'As posições das suas aberturas',lv:[1,2],pre:['abe_desenv'],
  txt:'Conhecer as ideias das aberturas que você joga ajuda a sair delas com uma posição boa. Aqui entram posições da sua abertura mais frequente.',
  gain:'Menos desvantagem logo depois da abertura nas linhas que você mais joga.',
  areas:['abe'],tags:[],repert:true,m:p=>p.o.ph==='o'&&p.g&&LAL.family(p.g.opening)===topFamily(p.g.me)},
 {id:'mei_pecas',f:'mei',tema:'Tática',n:'Peças desprotegidas',lv:[0,1],pre:[],
  txt:'Uma peça sem defesa pode ser capturada de graça. Antes de soltar a peça, confira se ela fica protegida; e procure as peças soltas do adversário.',
  gain:'É o erro que mais decide partidas nos níveis iniciais.',
  areas:['pec'],tags:['deixou_peca'],m:p=>has(p,'deixou_peca')||hm(p,'peca_solta')},
 {id:'mei_ameacas',f:'mei',tema:'Tática',n:'Xeques, capturas e ameaças',lv:[0,2],pre:[],
  txt:'Antes de cada lance, liste os xeques, as capturas e as ameaças dos dois lados. É a checagem que evita a maioria dos erros táticos.',
  gain:'Menos táticas não vistas, a favor e contra você.',
  areas:['tat'],tags:['tatica_perdida','mate_permitido'],m:p=>has(p,'tatica_perdida','mate_permitido')},
 {id:'mei_garfo',f:'mei',tema:'Tática',n:'Ataque duplo (garfo)',lv:[0,2],pre:['mei_pecas'],
  txt:'Um único lance que ataca duas peças ao mesmo tempo: o adversário só consegue salvar uma.',
  gain:'Ganha material em posições que parecem calmas.',
  areas:['tat'],tags:['tatica_perdida'],m:p=>hm(p,'garfo')},
 {id:'mei_cravada',f:'mei',tema:'Tática',n:'Cravada',lv:[1,2],pre:['mei_garfo'],
  txt:'Uma peça não pode sair do lugar sem expor outra mais valiosa atrás dela. A peça cravada vira alvo.',
  gain:'Reconhecer e usar cravadas abre ganhos de material e ataques.',
  areas:['tat'],tags:['tatica_perdida'],m:p=>hm(p,'cravada')},
 {id:'mei_descoberto',f:'mei',tema:'Tática',n:'Ataque descoberto',lv:[1,2],pre:['mei_garfo'],
  txt:'Ao mover uma peça, você libera a linha de outra que estava atrás. Duas ameaças com um lance só.',
  gain:'Táticas mais difíceis de ver, para os dois lados.',
  areas:['tat'],tags:['tatica_perdida'],m:p=>hm(p,'descoberto')},
 {id:'mei_mate',f:'mei',tema:'Tática',n:'Padrões de mate',lv:[0,2],pre:['mei_ameacas'],
  txt:'Mates seguem padrões: o rei sem casas de fuga, xeques que tiram casas, peças que cortam linhas. Reconhecer o padrão encurta o cálculo.',
  gain:'Fechar partidas ganhas e encontrar o caminho mais curto.',
  areas:['tat','rei'],tags:['mate_perdido','mate_lento'],m:p=>!!p.o.n||hm(p,'mate')},
 {id:'mei_punir',f:'mei',tema:'Tática',n:'Punir os erros do adversário',lv:[0,2],pre:[],
  txt:'Quando o adversário erra, quase sempre existe um lance que aproveita. Estas posições vêm das suas partidas, logo depois de um erro dele.',
  gain:'Transformar os erros do adversário em vantagem em vez de deixá-los passar.',
  areas:['tat'],tags:[],m:p=>p.o.kind==='chance'&&p.o.ph!=='o'},
 {id:'mei_defesa',f:'mei',tema:'Estratégia',n:'Defesa e prevenção',lv:[1,2],pre:['mei_ameacas'],
  txt:'Às vezes o melhor lance não ataca nada: ele desfaz a ameaça do adversário antes que ela funcione.',
  gain:'Menos mates e ganhos de material contra você.',
  areas:['rei'],tags:['mate_permitido'],m:p=>has(p,'mate_permitido')||hm(p,'defesa')},
 {id:'mei_conversao',f:'mei',tema:'Estratégia',n:'Converter a vantagem',lv:[1,2],pre:['mei_ameacas'],
  txt:'Com vantagem, simplifique: troque peças, elimine o contra-jogo e evite riscos desnecessários.',
  gain:'Mais vitórias nas partidas em que você já estava ganhando.',
  areas:['cnv'],tags:['vitoria_escapou'],m:p=>p.o.ph!=='o'&&p.o.kind!=='chance'&&(p.wb!=null?p.wb>=75:false)},
 /* etapa 4: estrutura de peões e colunas. O reconhecimento é por regra (js/struct.js); o melhor lance é o do Stockfish. */
 {id:'mei_passado',f:'mei',tema:'Estrutura',n:'Peões passados',lv:[0,2],pre:[],
  txt:'Um peão passado não tem peões adversários à frente, nem na coluna dele nem nas vizinhas. O seu deve avançar com apoio das peças; o do adversário deve ser bloqueado por uma peça na casa da frente.',
  gain:'Peões passados decidem muitos finais e prendem as peças do adversário ainda no meio-jogo.',
  areas:['mei','fin','cnv'],tags:[],m:p=>p.o.ph!=='o'&&hm(p,'passado')},
 {id:'mei_fraquezas',f:'mei',tema:'Estrutura',n:'Não criar fraquezas nos peões',lv:[0,2],pre:[],
  txt:'Peões não andam para trás. Um peão isolado (sem peões nas colunas vizinhas) ou dobrado (dois na mesma coluna) só pode ser defendido por peças. Antes de trocar ou avançar um peão, veja como a sua estrutura fica.',
  gain:'Menos alvos fixos para o adversário atacar no resto da partida.',
  areas:['mei'],tags:[],m:p=>p.src==='erro'&&!!p.o.u&&(p.o.drop||0)>=10&&!!(stU(p)&&stU(p).weak)&&!(fz(p)&&fz(p).st&&fz(p).st.weak)},
 {id:'mei_colunas',f:'mei',tema:'Estrutura',n:'Torres nas colunas abertas',lv:[1,2],pre:['mei_ameacas'],
  txt:'A torre precisa de caminho livre. Numa coluna aberta (sem peões) ou semiaberta (só com peão adversário) ela pressiona, invade as últimas fileiras e liga o jogo das duas alas.',
  gain:'Torres ativas no meio-jogo e no final, em vez de presas atrás dos próprios peões.',
  areas:['mei'],tags:[],m:p=>p.o.ph!=='o'&&hm(p,'coluna')},
 {id:'mei_posto',f:'mei',tema:'Estrutura',n:'Casas fortes para o cavalo',lv:[1,2],pre:['mei_colunas'],
  txt:'Uma casa no campo adversário que nenhum peão dele consegue atacar, defendida por um peão seu, é um posto avançado. Um cavalo ali fica estável e controla casas importantes.',
  gain:'Peças bem colocadas sem precisar de tática: a vantagem cresce sozinha.',
  areas:['mei'],tags:[],m:p=>hm(p,'posto')},
 {id:'mei_isolado',f:'mei',tema:'Estrutura',n:'Peão isolado como alvo',lv:[1,2],pre:['mei_fraquezas'],
  txt:'Contra um peão isolado: bloqueie a casa da frente dele com uma peça e ataque-o com várias. Sem peões vizinhos, ele só pode ser defendido por peças, que ficam presas à defesa.',
  gain:'Um plano claro em posições que parecem calmas.',
  areas:['mei'],tags:[],m:p=>hm(p,'isolado')},
 {id:'fin_mates',f:'fin',tema:'Fundamentos',n:'Mates básicos',lv:[0,1],pre:[],
  txt:'Dama e rei, torre e rei, duas torres: técnicas curtas que todo jogador precisa fazer sem pensar.',
  gain:'Nunca mais empatar ou perder no relógio com material de sobra.',
  areas:['fin','cnv'],tags:['vitoria_escapou'],lessons:['m1','m2','m3']},
 {id:'fin_peoes',f:'fin',tema:'Finais de peões',n:'Rei e peão: oposição',lv:[0,2],pre:['fin_mates'],
  txt:'No final de rei e peão, quem tem a oposição (reis frente a frente com uma casa entre eles) decide se o peão promove.',
  gain:'Saber quando a troca para um final de peões ganha ou empata.',
  areas:['fin'],tags:[],lessons:['p1','p2','p3']},
 {id:'fin_torres',f:'fin',tema:'Finais de torres',n:'Lucena e Philidor',lv:[1,2],pre:['fin_peoes'],
  txt:'As duas posições de torre mais importantes: como ganhar com o peão quase promovido (Lucena) e como defender (Philidor).',
  gain:'Finais de torre são os mais comuns; estas duas posições resolvem boa parte deles.',
  areas:['fin'],tags:[],lessons:['r1','r2']},
 {id:'fin_corrida',f:'fin',tema:'Finais de peões',n:'Regra do quadrado e peão afastado',lv:[0,2],pre:['fin_peoes'],
  txt:'Para saber se o rei alcança um peão passado sem calcular lance a lance, imagine o quadrado entre o peão e a casa de promoção. E um peão passado afastado atrai o rei adversário para longe, deixando os outros peões dele sem defesa.',
  gain:'Decidir rápido se uma troca para final de peões ganha ou perde.',
  areas:['fin'],tags:[],lessons:['c1','c2']},
 {id:'fin_menores',f:'fin',tema:'Peças menores',n:'Bispo e peão de torre',lv:[1,2],pre:['fin_peoes'],
  txt:'Com bispo e peão da coluna da torre, tudo depende da cor do bispo. Se ele controla a casa de promoção, o peão promove; se não controla, o rei defensor no canto garante o empate, mesmo com uma peça a menos.',
  gain:'Saber quando a vantagem de material basta e quando o final é empate.',
  areas:['fin','cnv'],tags:[],lessons:['b1','b2']},
 {id:'fin_tecnica',f:'fin',tema:'Técnica',n:'Decisões no final',lv:[1,2],pre:['fin_peoes'],
  txt:'No final, o rei é uma peça de ataque, peões passados valem muito e cada tempo conta. Estas posições vêm dos finais das suas partidas.',
  gain:'Menos meio pontos perdidos depois de uma boa partida.',
  areas:['fin','cnv'],tags:['vitoria_escapou'],m:p=>p.o.ph==='e'}
];
const CBY=new Map(C.map(c=>[c.id,c]));

/* ---------- banco de posições: erros + chances + princípios ---------- */
let BK={sig:null,list:[],map:new Map()};
function topFamily(c){const G=myGames().filter(g=>g.me===c);const f={};G.forEach(g=>{const k=LAL.family(g.opening);f[k]=(f[k]||0)+1});return Object.keys(f).sort((a,b)=>f[b]-f[a])[0]||null}
const posKey=fen=>fen.split(' ').slice(0,4).join(' ');
function bank(){
 const A=analysed();const sig=`${S.user}|${S.ana.size}|${A.length}|${LAL.puzzles().length}`;if(BK.sig===sig)return BK.list;
 const seen=new Set();const out=[];
 for(const p of LAL.puzzles()){const q={...p,src:'erro'};q.wb=wbOf(p.a,p.o.i,p.g.me);out.push(q);seen.add(posKey(p.o.fen))}
 for(const {g,a} of A.slice(0,60)){
  let P=null;try{P=parseGame(g.pgn)}catch(e){}if(!P||!a.ev||!a.best)continue;const me=g.me;
  const wu=k=>{const w=wpW(a.ev[k]);return me==='w'?w:100-w};
  for(let j=0;j<P.plies.length-1;j++){
   const p=P.plies[j],nx=P.plies[j+1];if(!nx||nx.c!==me)continue;const bu=a.best[j+1];if(!bu)continue;
   /* chance: o adversário acabou de errar (sua chance subiu 20+ pontos) e você ficou com vantagem */
   const gain=wu(j+1)-wu(j);let kind=null;
   if(p.c!==me&&gain>=20&&wu(j+1)>=60)kind='chance';
   /* princípio: abertura, o melhor lance desenvolve ou roca e o lance jogado foi outro */
   else if(nx.ph==='o'&&nx.u!==bu&&j<24){const F=LAL.features(nx.fen,bu);if(F&&(F.develop||F.castle))kind='ideia'}
   if(!kind)continue;const k=posKey(nx.fen);if(seen.has(k))continue;seen.add(k);
   const e=dec(a.ev[j+1]);const mate=e.mate!=null&&(me==='w'?e.mate>0:e.mate<0)?Math.abs(e.mate):null;
   const found=nx.u===bu;const bs=LAL.uciSan(nx.fen,bu);
   const o={i:j+1,mv:LAL.label(nx),san:nx.san,best:bs,u:found?null:nx.u,bu,cls:null,drop:Math.max(0,Math.round(wu(j+1)-wu(j+2))),ph:nx.ph,fen:nx.fen,tags:[],pv:[bu],rpv:found||!a.best[j+2]?[]:[a.best[j+2]],kind,found};
   if(mate&&mate<=6)o.n=mate;
   out.push({id:g.key+'#'+kind[0]+(j+1),g,a,o,src:kind,wb:wu(j+1)});
  }
 }
 BK={sig,list:out,map:new Map(out.map(p=>[p.id,p]))};return out;
}
function wbOf(a,i,me){if(!a||!a.ev||a.ev[i]==null)return null;const w=wpW(a.ev[i]);return me==='w'?w:100-w}
/* o treino encontra posições extras pelo id */
LAL.extraP=id=>{bank();return BK.map.get(id)||null};
function material(c){if(c.lessons)return {n:c.lessons.length,lessons:c.lessons};const L=bank().filter(c.m);return {n:L.length,list:L,own:L.filter(p=>p.src==='erro').length,chance:L.filter(p=>p.src==='chance').length,ideia:L.filter(p=>p.src==='ideia').length}}

/* ---------- nível por fase ---------- */
function bandOf(){const G=myGames();const mc=mainClass(G);const cur=curRating(mc);return {cur,mc,band:BANDS.find(b=>(cur||1000)<b.max)}}
function level(){
 const A=analysed().slice(0,CFG.recentGames);const {cur}=bandOf();
 const base=cur==null?null:cur<CFG.lvRating[0]?0:cur<CFG.lvRating[1]?1:2;
 const out={};
 for(const [k,ph] of FASES){
  const st=phaseStats(A,ph);const tl=trainPhase(ph);let lv=base==null?1:base;const why=[];
  if(cur!=null)why.push(`rating ${cur}`);else why.push('sem rating oficial');
  if(st.n>=CFG.minPhaseMoves){
   if(lv<2&&st.acc>=CFG.accUp[lv]){lv++;why.push(`precisão de ${fmt(st.acc,1)}% nesta fase, acima do esperado`)}
   else if(lv>0&&st.acc<CFG.accDown[lv-1]){lv--;why.push(`precisão de ${fmt(st.acc,1)}% nesta fase, abaixo do esperado`)}
   else why.push(`precisão de ${fmt(st.acc,1)}% nesta fase`)}
  else why.push('poucos lances analisados nesta fase');
  if(tl&&tl.n>=8){if(tl.first<.35&&lv>0){lv--;why.push(`${fmt(tl.first*100)}% de primeira nos exercícios desta fase`)}else why.push(`${fmt(tl.first*100)}% de primeira nos exercícios desta fase`)}
  out[k]={lv,why,st,tl};
 }
 return out;
}
function trainPhase(ph){const since=Date.now()-60*864e5;const E=S.tlog.filter(e=>e.t>since&&e.q!=null&&e.ph===ph);return E.length?{n:E.length,first:E.filter(e=>e.k==='first').length/E.length}:null}

/* ---------- diagnóstico por fase ---------- */
const AREA_F={abe:['abe'],rei:['abe','mei'],tat:['mei'],pec:['mei'],cnv:['mei','fin'],tmp:[],mei:['mei'],fin:['fin']};
function phases(){
 const A=analysed();const {band}=bandOf();const L=LAL.diagnosis?LAL.diagnosis(A,band):[];const LVL=level();
 return FASES.map(([k,ph,n])=>{
  const ar=L.filter(a=>(AREA_F[a.k]||[]).includes(k));const okA=ar.filter(a=>a.ok);
  const st=LVL[k].st;const enough=st.n>=CFG.minPhaseMoves&&okA.length>0;
  const weak=okA.filter(a=>a.sev>=.33).sort((a,b)=>b.sev-a.sev);const strong=okA.filter(a=>a.sev<.15);
  /* áreas da própria fase pesam inteiras; as compartilhadas com outra fase pesam 70% */
  const own=a=>(AREA_F[a.k]||[]).length===1;const sev=okA.length?Math.max(...okA.map(a=>a.sev*(own(a)?1:.7))):null;
  const status=!enough?'sem':sev>=.66?'precisa':sev>=.33?'atencao':'bem';
  return {k,ph,n,status,sev,weak,strong,acc:st.n?st.acc:null,moves:st.n,games:A.length,lv:LVL[k]};
 });
}

/* ---------- domínio por conceito ---------- */
function entriesOf(c){
 const out=[];
 if(c.lessons){for(const id of c.lessons){const a=S.acad[id];if(a&&a.w)a.w.forEach(t=>out.push({t,k:'first',id,q:5}))}return out}
 for(const e of S.tlog){if(e.q==null)continue;if(e.c===c.id){out.push(e);continue}if(e.c)continue;
  const p=LAL.extraP(e.id);if(p&&safe(c.m,p))out.push(e)}
 return out;
}
const safe=(f,p)=>{try{return !!f(p)}catch(e){return false}};
function mastery(c){
 const E=entriesOf(c);const D=CFG.dom;
 if(c.lessons){const done=c.lessons.filter(id=>S.acad[id]&&S.acad[id].done).length;const days=new Set(E.map(e=>day(e.t))).size;const last=E.length?Math.max(...E.map(e=>e.t)):0;
  const st=!done&&!E.length?'novo':done<c.lessons.length?'estudo':days<2?'desenv':Date.now()-last>D.stale*864e5?'revisar':'dominado';
  return {st,n:E.length,pos:done,days,first:null,last,done,total:c.lessons.length}}
 const n=E.length;if(!n)return {st:'novo',n:0};
 const base=L=>{const n=L.length,pos=new Set(L.map(e=>e.id)).size,days=new Set(L.map(e=>day(e.t))).size,first=n?L.filter(e=>e.k==='first').length/n:0;
  return {n,pos,days,first,st:n<D.att||pos<D.pos?'estudo':first<D.first||days<D.days?'desenv':'dominado'}};
 const srt=E.slice().sort((a,b)=>a.t-b.t);const all=base(srt);const last=srt[n-1].t;const rec=srt.slice(-D.recent);const recOk=rec.filter(e=>e.k==='first'||e.k==='hint').length;
 let st=all.st;const weakRecent=recOk<Math.ceil(D.recent/2);
 /* já dominado antes dos exercícios recentes, e agora falhou ou ficou muito tempo sem praticar: revisar */
 const before=base(srt.slice(0,-D.recent)).st==='dominado';
 if((st==='dominado'||before)&&(Date.now()-last>D.stale*864e5||weakRecent))st='revisar';
 return {...all,st,last,recOk};
}
const STN={novo:['Ainda não estudado','n'],estudo:['Começando','y'],desenv:['Em desenvolvimento','y'],dominado:['Dominado','g'],revisar:['Revisar','r']};

/* ---------- recomendação ---------- */
function evidence(c,A){
 /* sinais reais nas suas partidas recentes: quantas partidas tiveram uma posição deste conceito com erro seu */
 const R=A.slice(0,CFG.recentGames);const keys=new Set(R.map(x=>x.g.key));
 const own=c.m?bank().filter(p=>p.src==='erro'&&keys.has(p.g.key)&&safe(c.m,p)):[];
 const gs=new Set(own.map(p=>p.g.key)).size;
 return {games:gs,of:R.length,n:own.length};
}
function recommend(){
 const A=analysed();const PH_=phases();const LVL=level();const {band}=bandOf();const L=LAL.diagnosis?LAL.diagnosis(A,band):[];
 const rows=C.map(c=>{
  const mat=material(c);if(!mat.n)return null;/* sem material de prática não recomenda */
  const M=mastery(c);if(M.st==='dominado')return null;
  const lv=LVL[c.f].lv;const fit=lv>=c.lv[0]&&lv<=c.lv[1]?1:Math.abs(lv-(lv<c.lv[0]?c.lv[0]:c.lv[1]))===1?.45:0;
  const ev=evidence(c,A);const ar=L.filter(a=>c.areas.includes(a.k)&&a.ok);const sev=ar.length?Math.max(...ar.map(a=>a.pri||0)):0;
  const freq=ev.of?clamp(ev.games/Math.max(4,ev.of*.3),0,1):0;
  const need=Math.max(sev,freq*.9);
  const pend=c.pre.filter(id=>{const pc=CBY.get(id);return pc&&mastery(pc).st!=='dominado'&&material(pc).n}).length;
  const pro=({novo:.6,estudo:.5,desenv:.55,revisar:.7})[M.st]*fit*(pend?.6:1)*(c.lessons&&lv===0?1.1:1);
  if(!fit&&need<.33)return null;
  const s=CFG.weights.need*need+CFG.weights.proactive*pro;
  return {c,M,mat,ev,sev,need,pro,fit,s,lv,pend};
 }).filter(Boolean).sort((a,b)=>b.s-a.s);
 /* variedade: a principal não repete a última por mais de 3 dias seguidos se houver outra quase tão importante */
 const L0=S.learn&&S.learn.main;if(L0&&rows[0]&&rows[0].c.id===L0.id&&Date.now()-L0.since>3*864e5&&rows[1]&&rows[1].s>=rows[0].s*.85)rows.unshift(rows.splice(1,1)[0]);
 const main=rows[0]||null;const sec=[];
 for(const r of rows.slice(1)){if(sec.length>=2)break;if(main&&r.c.f===main.c.f&&rows.some(x=>x!==r&&x!==main&&x.c.f!==main.c.f&&!sec.includes(x)&&x.s>=r.s*.7))continue;sec.push(r)}
 if(main&&(!S.learn||!S.learn.main||S.learn.main.id!==main.c.id)){S.learn={...(S.learn||{}),main:{id:main.c.id,since:Date.now()}};kvU('learn',S.learn)}
 return {main,sec,phases:PH_,lv:LVL};
}
/* o quê / por quê / como, só com dados reais */
function whyOf(r){
 const c=r.c,lvN=LV[r.lv].toLowerCase(),fase=FASES.find(x=>x[0]===c.f)[2].toLowerCase();
 const parts=[];
 if(r.ev.games>=2)parts.push(`Posições com esse tema apareceram com erro seu em ${r.ev.games} das suas últimas ${r.ev.of} partidas analisadas.`);
 else if(r.sev>=.33){const a=c.areas.map(k=>(LAL.diagnosis(analysed(),bandOf().band)||[]).find(x=>x.k===k)).find(a=>a&&a.ok&&a.sev>=.33);if(a)parts.push(`No seu diagnóstico, “${a.n}” está acima da referência da sua faixa (${a.fmt(a.v)}).`)}
 if(!parts.length)parts.push(r.M.st==='novo'?`É um fundamento indicado para o seu nível na ${fase} (${lvN}) e ainda não há registro de estudo seu sobre isso.`:`Você já começou este tema; falta consolidar em posições diferentes e em outro dia.`);
 if(r.M.st==='revisar')parts.push('Você já dominou este tema, mas faz tempo ou os últimos exercícios não foram bem: hora de revisar.');
 return parts.join(' ');
}
function howOf(r){const m=r.mat;if(m.lessons)return `${m.n} ${m.n>1?'lições':'lição'} contra o motor, em que você joga a posição até o fim.`;
 const bits=[];if(m.own)bits.push(`${m.own} com erro seu`);if(m.chance)bits.push(`${m.chance} em que o adversário errou e você podia aproveitar`);if(m.ideia)bits.push(`${m.ideia} de princípios de abertura`);
 return `Uma sessão de até 8 posições das suas partidas, escolhidas entre ${m.n}: ${bits.join(', ')}. Primeiro as que você já viu, depois posições novas.`}

/* ---------- sessão de um conceito: praticar (posições já conhecidas) → aplicar (posições novas) ---------- */
function conceptSet(c){
 const L=material(c).list||[];const now=Date.now();
 const seen=p=>!!S.train[p.id];const due=p=>{const s=S.train[p.id];return s&&s.due<=now};
 const pr=L.filter(due).concat(L.filter(p=>!seen(p)&&p.src==='erro'));const ap=L.filter(p=>!seen(p)&&p.src!=='erro');
 const pick=[];const add=p=>{if(p&&!pick.includes(p)&&pick.length<8)pick.push(p)};
 /* variedade: no máximo 2 por partida */
 const cnt={};const okG=p=>(cnt[p.g.key]=(cnt[p.g.key]||0)+1)<=2;
 pr.filter(okG).slice(0,4).forEach(add);ap.filter(okG).forEach(add);L.filter(p=>!pick.includes(p)).forEach(add);
 return pick.map(p=>p.id);
}
function startConcept(id){
 const c=CBY.get(id);if(!c)return;
 if(c.lessons){const nl=c.lessons.find(l=>!(S.acad[l]&&S.acad[l].done))||c.lessons[0];S.ui.tsub='finais';LAL.go('treino');setTimeout(()=>LAL.startLessonById&&LAL.startLessonById(nl),30);return}
 const ids=conceptSet(c);if(!ids.length){LAL.toast('Ainda não há posições para este tema.');return}
 LAL.startConceptSet&&LAL.startConceptSet(c.id,ids,c.n);LAL.go('treino');
}

/* ---------- telas ---------- */
const chip=(st)=>{const [t,k]=STN[st];return `<span class="tag ${k==='n'?'n':k==='g'?'g':''}" ${k==='r'?'style="color:var(--loss)"':k==='y'?'style="color:var(--warn)"':''}>${t}</span>`};
function recCard(R,opt={}){
 const r=R.main;if(!r)return opt.empty?`<div class="card empty"><h3>Nenhuma prioridade agora</h3><p>Os temas com material de prática para o seu nível já estão dominados, ou ainda faltam partidas analisadas. Continue com o treino de hoje.</p></div>`:'';
 const fase=FASES.find(x=>x[0]===r.c.f)[2];
 return `<section class="card learn-main" aria-label="Prioridade de estudo">
  <div class="sm" style="color:var(--accink);font-weight:700">Prioridade de estudo · ${esc(fase)}</div>
  <h2 style="margin:4px 0 6px">${esc(r.c.n)}</h2>
  ${opt.compact?`<p class="sm" style="margin:0 0 12px">${esc(whyOf(r))}</p>`:`<dl class="lq"><div><dt>Por quê</dt><dd>${esc(whyOf(r))}</dd></div><div><dt>Nas suas partidas</dt><dd>${esc(r.c.gain)}</dd></div><div><dt>Como</dt><dd>${esc(howOf(r))}</dd></div></dl>`}
  <div class="learn-x"><button class="btn pri" data-learn-go="${r.c.id}">${ico('target')}Começar</button><button class="btn ghost sm" data-learn-open="${r.c.id}">Entender o tema</button></div>
  ${R.sec.length&&!opt.compact?`<div class="learn-sec"><span class="sm mut">Depois:</span> ${R.sec.map(s=>`<button class="lnk sm" data-learn-open="${s.c.id}">${esc(s.c.n)}</button>`).join(' · ')}</div>`:''}
 </section>`;
}
const PST={sem:['Dados insuficientes','n'],bem:['Indo bem','g'],atencao:['Pede atenção','y'],precisa:['Prioridade','r']};
function phaseCards(P){
 return `<div class="grid g3 learn-ph">${P.map(x=>{const [t,k]=PST[x.status];
  const body=x.status==='sem'?`<p class="sm mut">${x.moves<CFG.minPhaseMoves?`Só ${x.moves} lances seus analisados nesta fase (mínimo ${CFG.minPhaseMoves}).`:'Ainda faltam partidas analisadas para uma conclusão.'} ${x.k==='fin'?'Um começo: as lições de final mostram onde você está.':'Um começo: resolva algumas posições desta fase.'}</p><button class="btn sm" data-learn-place="${x.k}">${ico('target')}Diagnóstico inicial</button>`
   :`<p class="sm" style="margin:0 0 6px">${x.acc!=null?`Precisão ${fmt(x.acc,1)}%`:''}</p>${x.weak.length?`<p class="sm mut" style="margin:0">Pede atenção: ${x.weak.map(a=>esc(a.n.toLowerCase())).join(', ')}.</p>`:''}${x.strong.length?`<p class="sm mut" style="margin:4px 0 0">Ponto forte: ${x.strong.map(a=>esc(a.n.toLowerCase())).join(', ')}.</p>`:''}`;
  return `<div class="card"><div class="card-h"><h3>${x.n}</h3><span class="tag ${k==='g'?'g':k==='n'?'n':''}" ${k==='r'?'style="color:var(--loss)"':k==='y'?'style="color:var(--warn)"':''}>${t}</span></div>
   <div class="sm" style="margin:-4px 0 8px"><b>Nível: ${LV[x.lv.lv]}</b> <details class="lvwhy"><summary>como foi definido</summary><span class="sm mut">${esc(x.lv.why.join(' · '))}. O rating é só o ponto de partida.</span></details></div>${body}</div>`}).join('')}</div>`;
}
function conceptList(){
 return FASES.map(([k,,n])=>{const L=C.filter(c=>c.f===k);return `<div class="card learn-list"><h3 style="margin-bottom:6px">${n}</h3><ul>${L.map(c=>{const M=mastery(c);const mat=material(c);
  return `<li><button class="lrow" data-learn-open="${c.id}"><span><b>${esc(c.n)}</b><span class="sm faint"> · ${esc(c.tema)}</span></span>${mat.n?chip(M.st):'<span class="tag n">sem posições ainda</span>'}</button></li>`}).join('')}</ul></div>`}).join('');
}
function conceptView(id){
 const c=CBY.get(id);if(!c)return '';const M=mastery(c);const mat=material(c);const A=analysed();const ev=evidence(c,A);const fase=FASES.find(x=>x[0]===c.f)[2];
 const pre=c.pre.map(i=>CBY.get(i)).filter(Boolean);
 const domTxt=c.lessons?`Dominado quando as ${c.lessons.length} lições estiverem concluídas e repetidas com sucesso em outro dia.`:`Dominado com ${CFG.dom.att}+ exercícios em ${CFG.dom.pos}+ posições diferentes, em ${CFG.dom.days}+ dias, ${fmt(CFG.dom.first*100)}%+ de primeira e os últimos exercícios bem resolvidos. Sem prática por ${CFG.dom.stale} dias, volta para revisão.`;
 const prog=c.lessons?`${M.done||0} de ${M.total} lições concluídas`:M.n?`${M.n} exercícios · ${M.pos} posições · ${M.days} ${M.days===1?'dia':'dias'} · ${fmt(M.first*100)}% de primeira`:'nenhum exercício ainda';
 return `<div class="learn-c"><button class="lnk sm" data-learn-back>${ico('back','',14)}Trilha</button>
  <h2 style="margin:6px 0 2px">${esc(c.n)}</h2><p class="sm mut" style="margin:0 0 12px">${esc(fase)} · ${esc(c.tema)} · indicado para ${c.lv.map(i=>LV[i]).filter((v,i,a)=>a.indexOf(v)===i).join(' a ').toLowerCase()} · ${chip(M.st)}</p>
  <ol class="lsteps">
   <li><b>Entender</b>${LAL.bubble?LAL.bubble({mood:'explica',text:c.txt}):`<p>${esc(c.txt)}</p>`}<p class="sm mut" style="margin:6px 0 0">${esc(c.gain)}</p>${ev.games?`<p class="sm" style="margin:6px 0 0">Nas suas partidas: erro com este tema em ${ev.games} das últimas ${ev.of} analisadas.</p>`:''}</li>
   <li><b>Praticar</b><p class="sm mut" style="margin:2px 0 8px">${mat.n?esc(c.lessons?`${mat.n} lições de final contra o motor.`:`${mat.n} posições disponíveis: ${[mat.own&&`${mat.own} com erro seu`,mat.chance&&`${mat.chance} em que o adversário errou`,mat.ideia&&`${mat.ideia} de princípios de abertura`].filter(Boolean).join(', ')}.`):'Ainda não há posições para este tema nas suas partidas analisadas.'}</p>${mat.n?`<button class="btn pri" data-learn-go="${c.id}">${ico('target')}${M.n?'Continuar':'Começar'}</button>`:''}</li>
   <li><b>Aplicar</b><p class="sm mut" style="margin:2px 0 0">${c.lessons?'Repita as lições em outro dia, sem olhar o “Como fazer”.':'Cada sessão termina com posições novas, de outras partidas, que você ainda não viu. Elas voltam em revisão espaçada.'}</p></li>
  </ol>${c.id==='abe_repert'?repLinks():''}${c.f==='fin'&&c.id==='fin_tecnica'?mdLinks():''}
  <div class="card" style="margin-top:12px"><h3 style="margin-bottom:6px">Seu progresso</h3><p class="sm" style="margin:0">${esc(prog)}.</p><p class="sm faint" style="margin:6px 0 0">${esc(domTxt)}</p>${pre.length?`<p class="sm" style="margin:8px 0 0">Antes: ${pre.map(p=>`<button class="lnk sm" data-learn-open="${p.id}">${esc(p.n)}</button> ${chip(mastery(p).st)}`).join(' ')}</p>`:''}
  <p class="sm faint" style="margin:8px 0 0">O texto do tema é uma explicação didática do Lance a Lance. As posições vêm das suas partidas; o melhor lance é o indicado pelo Stockfish.</p></div></div>`;
}
/* etapa 2: liga o conceito de repertório às variantes mais jogadas (js/openings.js) */
function repLinks(){
 if(!LAL.openingsReady){return ''}
 if(!LAL.openingsReady()){LAL.openingsLoad().then(()=>{if(S.route.v==='plano'&&S.ui.concept==='abe_repert')LAL.render()}).catch(()=>{});return `<p class="sm mut" style="margin:10px 0 0">Carregando a base de aberturas…</p>`}
 const T=['w','b'].map(c=>[c,LAL.topLine(c)]).filter(x=>x[1]);if(!T.length)return '';
 return `<div class="card" style="margin-top:12px"><h3 style="margin-bottom:6px">Estudar a linha</h3><p class="sm mut" style="margin:0 0 8px">As variantes que você mais jogou, reconhecidas pela posição. Veja a linha da base, onde suas partidas saíram dela e treine jogando o seu lado.</p><ul class="op-list">${T.map(([c,r])=>`<li><button class="lrow" data-op="${esc(r.line.k)}" data-opc="${c}"><span><b>${esc(r.name)}</b><span class="sm faint"> · com ${c==='w'?'brancas':'pretas'} · ${r.n} ${r.n>1?'partidas':'partida'}</span></span>${ico('next','',16)}</button></li>`).join('')}</ul></div>`;
}
/* etapa 3: partidas de referência que chegam ao final (js/models.js) */
function mdLinks(){
 if(!LAL.modelsReady)return '';
 if(!LAL.modelsReady()){if(!LAL.modelsFailed())LAL.modelsLoad().then(()=>{if(S.route.v==='plano'&&S.ui.concept==='fin_tecnica')LAL.render()}).catch(()=>{});return ''}
 const L=LAL.modelsForEndgames();if(!L.length)return '';
 return `<div class="card" style="margin-top:12px"><h3 style="margin-bottom:6px">Partidas de referência</h3><p class="sm mut" style="margin:0 0 8px">Partidas de mestres decididas depois de chegar à fase de final. Acompanhe lance a lance como a partida foi conduzida até o fim, ou tente adivinhar os lances.</p>${LAL.modelRefList(L)}</div>`;
}
function trilha(){
 if(S.ui.concept&&CBY.has(S.ui.concept))return conceptView(S.ui.concept);
 const R=recommend();
 return recCard(R,{empty:true})+`<h3 style="margin:18px 0 10px">Por fase da partida</h3>${phaseCards(R.phases)}<h3 style="margin:18px 0 10px">Trilha de conceitos</h3><div class="grid g3">${conceptList()}</div>
 <p class="sm faint" style="margin-top:10px">Variantes de abertura: Análise › Repertório. Partidas de referência: Treino › Mestres. Os temas de estrutura (peões passados, colunas, casas fortes, peão isolado) são reconhecidos por regras do Lance a Lance; o melhor lance continua sendo o do Stockfish.</p>`;
}
/* diagnóstico inicial: poucas posições de uma fase, quando faltam dados */
function placement(k){
 if(k==='fin'){S.ui.tsub='finais';LAL.go('treino');return}
 const ph=FASES.find(x=>x[0]===k)[1];const L=bank().filter(p=>p.o.ph===ph);const cnt={};const ids=[];
 for(const p of L){if(ids.length>=5)break;if((cnt[p.g.key]=(cnt[p.g.key]||0)+1)>1)continue;ids.push(p.id)}
 if(!ids.length){LAL.toast('Ainda não há posições desta fase nas partidas analisadas.');return}
 LAL.startConceptSet(null,ids,'Diagnóstico inicial · '+FASES.find(x=>x[0]===k)[2]);LAL.go('treino');
}

document.addEventListener('click',e=>{
 const g=e.target.closest('[data-learn-go]');if(g){startConcept(g.dataset.learnGo);return}
 const o=e.target.closest('[data-learn-open]');if(o){S.ui.concept=o.dataset.learnOpen;S.ui.psub='trilha';if(S.route.v!=='plano')LAL.go('plano');else{LAL.render();window.scrollTo(0,0)}return}
 if(e.target.closest('[data-learn-back]')){S.ui.concept=null;LAL.render();return}
 const pl=e.target.closest('[data-learn-place]');if(pl){placement(pl.dataset.learnPlace);return}
});

Object.assign(LAL,{LEARN_CFG:CFG,CURRICULUM:C,learnBank:bank,learnLevel:level,learnPhases:phases,conceptMastery:id=>mastery(CBY.get(id)),recommend,whyOf,howOf,recCard,trilha,conceptSet,startConcept});
}
