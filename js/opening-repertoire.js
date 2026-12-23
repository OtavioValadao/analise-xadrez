'use strict';
/* Lance a Lance · Academia de Aberturas, fase 6: repertório pessoal e evolução do jogador (módulo puro, testado em Node).
   Junta três fontes que já existem, sem criar indicadores novos de precisão:
   - o que o jogador ESCOLHEU (brancas, pretas, variantes preferidas, respostas a preparar, linhas a evitar);
   - o que ele JOGA nas partidas importadas (aberturas, variantes, saídas da teoria, perda de vantagem), lido da árvore da Academia;
   - o que ele ESTUDOU (métricas do treino adaptativo: LALAdapt.metrics).
   Estado do usuário: S.acab.rp = {v:1, ent:{entrada:{st,at}}, ln:{linha:{m,at}}, dis:{recomendação:t}} (kvU 'acab').
   Tudo aqui é função pura: recebe o contexto (Chess, Tree, trees, cat), as partidas já convertidas em lances UCI e o estado. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.LALRep=factory()})(typeof self!=='undefined'?self:this,function(){
const DAY=864e5;
/* limiares explícitos (também mostrados ao usuário no README) */
const CFG={minGames:3,badDrop:10,lostFrom:60,lostTo:45,lostWin:10,lostMaxPly:40,maxPly:80,
 mem:{share:.6,acc:.7},und:{plan:.7,acc:.65,n:8,days:2},basic:{n:4,acc:.7},app:{n:4,score:.5,bad:.3},faceShare:.15,dismissDays:30,top:6};
const ENT={jogo:'Quero jogar',estudo:'Quero estudar'};
const MARK={pref:'Variante preferida',prep:'Resposta a preparar',evitar:'Evitar'};
const mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
const pc=x=>Math.round(x*100);
const plural=(n,s,p)=>n===1?s:p;

/* ---------- estado ---------- */
const newState=()=>({v:1,ent:{},ln:{},dis:{}});
function norm(st){if(!st||typeof st!=='object')return newState();st.v=1;st.ent=st.ent||{};st.ln=st.ln||{};st.dis=st.dis||{};return st}
function setEntry(st,ctx,id,status,now=Date.now()){
 norm(st);if(!ctx.cat.byId.has(id))return false;
 if(!status){delete st.ent[id];return true}
 if(!ENT[status])return false;st.ent[id]={st:status,at:st.ent[id]?st.ent[id].at:now};return true}
/* marcas por linha: variante preferida só em linhas “own” (as suas escolhas); resposta a preparar só em “reply” (as do adversário); evitar em qualquer uma */
function lineOf(ctx,id){for(const e of ctx.cat.entries){const l=e.lines.find(x=>x.id===id);if(l)return {e,l}}return null}
function allowed(ctx,id,m){const f=lineOf(ctx,id);if(!f)return false;if(m==='evitar')return true;if(m==='pref')return f.l.grp==='own';if(m==='prep')return f.l.grp==='reply';return false}
function setLine(st,ctx,id,m,now=Date.now()){
 norm(st);if(!m){delete st.ln[id];return true}
 if(!MARK[m]||!allowed(ctx,id,m))return false;st.ln[id]={m,at:now};return true}
const isChosen=(st,id)=>!!(st&&st.ent&&st.ent[id]);
/* pesos para o treino adaptativo: linha evitada = 0; preferida/preparada = 2; abertura escolhida = 1,5 */
function adaptOpts(st,ctx){
 norm(st);const lineW={},entryW={};
 for(const [id,x] of Object.entries(st.ln)){if(!lineOf(ctx,id))continue;lineW[id]=x.m==='evitar'?0:2}
 for(const id of Object.keys(st.ent))if(ctx.cat.byId.has(id))entryW[id]=1.5;
 return {lineW,entryW};
}

/* ---------- partidas reais ---------- */
const anchorOf=(ctx,e)=>{ctx._anc=ctx._anc||{};if(ctx._anc[e.id])return ctx._anc[e.id];const ch=new ctx.Chess();let n=0;for(const s of e.moves){if(!ch.move(s))break;n++}return ctx._anc[e.id]={n,key:ctx.Tree.posKey(ctx.Chess,ch.fen())}};
const lineKey=(ctx,l)=>{ctx._lk=ctx._lk||{};if(ctx._lk[l.id])return ctx._lk[l.id];const k=ctx.Tree.keysOf(ctx.Chess,l.u);return ctx._lk[l.id]={n:k.length-1,key:k[k.length-1]}};
const score=r=>r==='win'?1:r==='draw'?.5:0;
const moveNo=i=>Math.floor(i/2)+1;
function sanPath(ctx,ucis){const ch=new ctx.Chess();const out=[];for(const u of ucis){const m=ch.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||undefined});if(!m)break;out.push(m.san)}return out}
/* g = {key, ucis[], me:'w'|'b', res:'win'|'loss'|'draw', ts, wps?:[] (chance de vitória do usuário, em %, após cada meio-lance; índice 0 = posição inicial)} */
function analyzeGame(ctx,g){
 const U=g.ucis.slice(0,CFG.maxPly),keys=ctx.Tree.keysOf(ctx.Chess,U);
 for(const T of ctx.trees.trees.values()){
  const e=T.entry,an=anchorOf(ctx,e);if(!an.n||keys.length<=an.n||keys[an.n]!==an.key)continue;
  let depth=0,cat=0,catOn=true;
  for(let i=0;i<U.length;i++){const n=T.nodes.get(keys[i]);const ed=n&&n.edges.get(U[i]);if(!ed)break;depth++;if(catOn&&ed.src!=='base')cat++;else catOn=false}
  const r={key:g.key,ts:g.ts||0,entry:e.id,role:g.me===e.side?'jogo':'enfrento',me:g.me,res:g.res,score:score(g.res),depth,catDepth:cat,plies:U.length,dev:null,line:null,lost:null};
  if(depth<U.length){const col=depth%2===0?'w':'b',by=col===g.me?'me':'opp',w=g.wps;
   const before=w&&w[depth]!=null?w[depth]:null,after=w&&w[depth+1]!=null?w[depth+1]:null;
   const sp=sanPath(ctx,U.slice(0,depth+1));
   r.dev={i:depth,no:moveNo(depth),by,u:U[depth],san:sp[depth]||U[depth],key:keys[depth],path:U.slice(0,depth),
    drop:by==='me'&&before!=null&&after!=null?Math.max(0,before-after):null,
    swing:by==='opp'&&before!=null&&after!=null?after-before:null}}
  let best=-1;for(const L of e.lines){const lk=lineKey(ctx,L);if(lk.n===L.u.length&&lk.n>best&&keys.indexOf(lk.key)>=0){best=lk.n;r.line=L.id}}
  const w=g.wps;if(w){for(let j=1;j<=Math.min(CFG.lostMaxPly,w.length-1)&&!r.lost;j++){if(w[j]==null||w[j]>CFG.lostTo)continue;
    let hi=null;for(let i=Math.max(0,j-CFG.lostWin);i<j;i++)if(w[i]!=null&&w[i]>=CFG.lostFrom&&(hi==null||w[i]>w[hi]))hi=i;
    if(hi!=null){const sp=sanPath(ctx,U.slice(0,j));const mine=((j-1)%2===0?'w':'b')===g.me;r.lost={i:j-1,no:moveNo(j-1),from:Math.round(w[hi]),to:Math.round(w[j]),mine,u:U[j-1],san:sp[j-1]||U[j-1],path:U.slice(0,j-1)}}}}
  return r}
 return null;
}
/* agrega por abertura: jogo (você escolhe esse lado) e enfrento (o adversário joga esse lado) */
function aggregate(items,since={}){
 const out={};
 const mk=()=>({n:0,sc:0,w:0,d:0,l:0,depth:[],devMine:0,devBad:0,lines:{},devs:{},oppDevs:{},lost:[],first:null,last:null});
 for(const r of items){if(!r)continue;const E=out[r.entry]=out[r.entry]||{entry:r.entry,jogo:mk(),enfrento:mk(),total:0,after:{n:0,sc:0,devMine:0,devBad:0},before:{n:0,sc:0}};
  const A=E[r.role];A.n++;A.sc+=r.score;A[r.res==='win'?'w':r.res==='draw'?'d':'l']++;A.depth.push(r.depth);E.total++;
  A.first=A.first==null?r.ts:Math.min(A.first,r.ts);A.last=A.last==null?r.ts:Math.max(A.last,r.ts);
  if(r.line){const L=A.lines[r.line]=A.lines[r.line]||{id:r.line,n:0,sc:0,devBad:0};L.n++;L.sc+=r.score}
  if(r.dev){const k=r.dev.key+'|'+r.dev.u;
   if(r.dev.by==='me'){A.devMine++;const bad=r.dev.drop!=null&&r.dev.drop>=CFG.badDrop;if(bad){A.devBad++;if(r.line&&A.lines[r.line])A.lines[r.line].devBad++}
    const D=A.devs[k]=A.devs[k]||{key:r.dev.key,u:r.dev.u,san:r.dev.san,no:r.dev.no,path:r.dev.path,n:0,bad:0,drops:[],sc:0,line:r.line};D.n++;D.sc+=r.score;if(bad)D.bad++;if(r.dev.drop!=null)D.drops.push(r.dev.drop)}
   else{const D=A.oppDevs[k]=A.oppDevs[k]||{key:r.dev.key,u:r.dev.u,san:r.dev.san,no:r.dev.no,path:r.dev.path,n:0,sc:0,sw:[]};D.n++;D.sc+=r.score;if(r.dev.swing!=null)D.sw.push(r.dev.swing)}}
  if(r.lost)A.lost.push({...r.lost,key:r.key,entry:r.entry,res:r.res,ts:r.ts});
  if(r.role==='jogo'){const t0=since[r.entry];if(t0!=null&&r.ts>=t0){E.after.n++;E.after.sc+=r.score;if(r.dev&&r.dev.by==='me'){E.after.devMine++;if(r.dev.drop!=null&&r.dev.drop>=CFG.badDrop)E.after.devBad++}}else if(t0!=null){E.before.n++;E.before.sc+=r.score}}}
 for(const E of Object.values(out))for(const R of ['jogo','enfrento']){const A=E[R];A.score=A.n?A.sc/A.n:null;A.avgDepth=A.n?mean(A.depth):null;
  A.lineList=Object.values(A.lines).map(x=>({...x,score:x.sc/x.n})).sort((a,b)=>b.n-a.n);
  A.devList=Object.values(A.devs).map(x=>({...x,avgDrop:x.drops.length?mean(x.drops):null,score:x.sc/x.n})).sort((a,b)=>b.n-a.n||b.bad-a.bad);
  A.oppList=Object.values(A.oppDevs).map(x=>({...x,score:x.sc/x.n,avgSwing:x.sw.length?mean(x.sw):null})).sort((a,b)=>b.n-a.n);}
 return out;
}

/* ---------- o que foi estudado (do treino adaptativo) ---------- */
const UND=['plan','struct','error','purpose'];
function studyInfo(ad,ctx,A,e,now){
 const lg=(ad&&ad.lg||[]).filter(x=>x.e===e);const first=lg.length?Math.min(...lg.map(x=>x.t)):null;
 const und=lg.filter(x=>UND.includes(x.k)),plan=lg.filter(x=>['plan','struct','error'].includes(x.k));
 const days=new Set(und.map(x=>Math.floor(x.t/DAY))).size;
 const seeds=A?A.seeds(ctx):[];const t0=new Set(seeds.filter(s=>s.entry===e&&s.minTier===0).map(s=>s.id));
 const b=lg.filter(x=>t0.has(x.id));const bIds=new Set(b.map(x=>x.id));
 const rep=lg.filter(x=>x.k==='reply');
 return {first,n:lg.length,undN:und.length,undDays:days,planN:plan.length,basicN:bIds.size,basicAcc:b.length?mean(b.map(x=>x.s)):null,
  replyN:rep.length,replyAcc:rep.length?mean(rep.map(x=>x.s)):null,replyIds:new Set(rep.map(x=>x.id)).size};
}

/* ---------- evolução por abertura: quatro estados distintos + seis indicadores ---------- */
/* Estudada ≠ memorizada ≠ compreendida ≠ aplicada com sucesso. Cada estado tem critério próprio e visível. */
function evolution(e,mx,si,real){
 const V=mx?mx.variants:[],nV=V.length;
 const seen=V.filter(v=>v.seen>0).length,mem=V.filter(v=>v.status==='memorizada'||v.status==='dominada').length;
 const memShare=nV?mem/nV:0;
 const J=real&&real.jogo;
 const applied={n:real?real.after.n:0,score:real&&real.after.n?real.after.sc/real.after.n:null,bad:real&&real.after.devMine?real.after.devBad/real.after.devMine:null,
  before:real?real.before.n:0,beforeScore:real&&real.before.n?real.before.sc/real.before.n:null,total:J?J.n:0};
 const st={};
 st.estudada=!mx||!mx.studied?{s:'nao',txt:'Ainda sem exercícios nem leitura desta abertura.'}:
  (mx.attempts>=CFG.basic.n&&seen>=1)?{s:'ok',txt:`${mx.attempts} exercício(s) e ${seen} de ${nV} variante(s) vistas no treino.`}:
  {s:'parcial',txt:`${mx.attempts} exercício(s) feitos; abra mais ${Math.max(1,1-seen)} variante(s) no treino para considerar estudada.`};
 st.memorizada=!mx||!mx.attempts?{s:'nao',txt:'Nenhuma variante memorizada.'}:
  (memShare>=CFG.mem.share&&mx.accMem!=null&&mx.accMem>=CFG.mem.acc)?{s:'ok',txt:`${mem} de ${nV} variantes memorizadas com revisão espaçada; acerto de lances ${pc(mx.accMem)}%.`}:
  {s:mem||seen?'parcial':'nao',txt:`${mem} de ${nV} variantes memorizadas (precisa de ${pc(CFG.mem.share)}% e acerto de lances ≥ ${pc(CFG.mem.acc)}%${mx.accMem!=null?`; hoje ${pc(mx.accMem)}%`:''}).`};
 st.compreendida=!si||!si.planN?{s:'nao',txt:'Nenhum exercício de plano, estrutura ou erro estratégico.'}:
  (mx.planKnow!=null&&mx.planKnow>=CFG.und.plan&&si.undN>=CFG.und.n&&si.undDays>=CFG.und.days&&mx.accUnd>=CFG.und.acc)?{s:'ok',txt:`Planos reconhecidos em ${pc(mx.planKnow)}% (${si.undN} exercícios de compreensão em ${si.undDays} dias).`}:
  {s:'parcial',txt:`Planos reconhecidos em ${mx.planKnow!=null?pc(mx.planKnow)+'%':'—'}; precisa de ≥ ${pc(CFG.und.plan)}%, ${CFG.und.n}+ exercícios de compreensão em ${CFG.und.days}+ dias (hoje ${si.undN} em ${si.undDays}).`};
 st.aplicada=!applied.total?{s:'nao',txt:'Nenhuma partida importada nesta abertura com o seu lado.'}:
  !si.first?{s:'nao',txt:`${applied.total} partida(s) nesta abertura, todas sem estudo registrado no app.`}:
  applied.n<CFG.app.n?{s:'parcial',txt:`${applied.n} partida(s) depois de começar a estudar (precisa de ${CFG.app.n}).`}:
  (applied.score>=CFG.app.score&&(applied.bad==null||applied.bad<=CFG.app.bad))?{s:'ok',txt:`${applied.n} partidas depois do estudo, ${pc(applied.score)}% de aproveitamento${applied.bad!=null?`, ${pc(applied.bad)}% das saídas da teoria custaram chances`:''}.`}:
  {s:'parcial',txt:`${applied.n} partidas depois do estudo com ${pc(applied.score)}% de aproveitamento${applied.bad!=null?` e ${pc(applied.bad)}% de saídas da teoria que custaram chances`:''}: ainda não é sucesso.`};
 const bars=[
  {k:'basico',n:'Conhecimento básico',v:si&&si.basicN?Math.min(1,si.basicN/CFG.basic.n)*(si.basicAcc!=null?si.basicAcc:0):0,txt:si&&si.basicN?`${si.basicN} posição(ões) iniciais treinadas, ${si.basicAcc!=null?pc(si.basicAcc)+'% de acerto':''}`:'sem posições iniciais treinadas'},
  {k:'variantes',n:'Variantes estudadas',v:nV?seen/nV:0,txt:`${seen} de ${nV} (${mem} memorizadas${mx?`, ${mx.variantsMastered} dominadas`:''})`},
  {k:'planos',n:'Reconhecer planos',v:mx&&mx.planKnow!=null?mx.planKnow:null,txt:mx&&mx.planKnow!=null?`${pc(mx.planKnow)}% nos exercícios de plano, estrutura e erro`:'poucos exercícios de plano (mínimo 3)'},
  {k:'exercicios',n:'Desempenho nos exercícios',v:mx?mx.acc:null,txt:mx&&mx.acc!=null?`${pc(mx.acc)}% (lances ${mx.accMem!=null?pc(mx.accMem)+'%':'—'}, compreensão ${mx.accUnd!=null?pc(mx.accUnd)+'%':'—'})`:'sem exercícios'},
  {k:'retencao',n:'Retenção',v:mx?mx.retention:null,txt:mx&&mx.retention!=null?`${pc(mx.retention)}% de acerto em revisões feitas depois de 1+ dia (${mx.retentionN})`:'poucos dados: precisa de 3 revisões feitas depois de 1+ dia'},
  {k:'aplicacao',n:'Aplicação nas partidas',v:applied.n?applied.score:(J&&J.n?J.score:null),txt:applied.n?`${applied.n} partida(s) depois do estudo: ${pc(applied.score)}% de aproveitamento`:J&&J.n?`${J.n} partida(s) importada(s), sem estudo anterior registrado`:'sem partidas nesta abertura'}];
 return {states:st,bars,applied,variants:{n:nV,seen,mem}};
}
const STATE_NAME={estudada:'Estudada',memorizada:'Memorizada',compreendida:'Compreendida',aplicada:'Aplicada com sucesso'};
function stateLine(ev){
 const s=ev.states;const ok=Object.keys(STATE_NAME).filter(k=>s[k].s==='ok').map(k=>STATE_NAME[k].toLowerCase());
 if(!ok.length)return s.estudada.s==='nao'?'Ainda não estudada.':'Em estudo: nenhum estado completo ainda.';
 const miss=[];if(s.memorizada.s==='ok'&&s.compreendida.s!=='ok')miss.push('memorizada, mas ainda não compreendida');
 if(miss.length)return miss[0].charAt(0).toUpperCase()+miss[0].slice(1)+'.';
 return ok.join(', ').replace(/^./,c=>c.toUpperCase())+'.';
}

/* ---------- recomendações (cada uma com os dados que a fundamentam) ---------- */
function recommend(o){
 const {ctx,st,agg,mx,ad,A,now=Date.now(),open=[]}=o;norm(st);const out=[];
 const name=id=>ctx.cat.byId.get(id).name;const E=ctx.cat.entries;
 const add=r=>{if(st.dis[r.id]&&now-st.dis[r.id]<CFG.dismissDays*DAY)return;out.push(r)};
 const byColor={w:0,b:0};for(const a of Object.values(agg||{})){const e=ctx.cat.byId.get(a.entry);byColor[e.side]+=a.jogo.n;byColor[e.side==='w'?'b':'w']+=a.enfrento.n}
 for(const e of E){
  const a=agg&&agg[e.id],m=mx&&mx.entries&&mx.entries[e.id],si=studyInfo(ad,ctx,A,e.id,now),ch=st.ent[e.id];
  const J=a&&a.jogo,F=a&&a.enfrento;
  /* 1 · joga mas não conhece as respostas do adversário */
  if(J&&J.n>=CFG.minGames&&(si.replyN<4||(si.replyAcc!=null&&si.replyAcc<.6))){
   const why=[`${J.n} partidas importadas na ${e.name} (${pc(J.score)}% de aproveitamento).`,si.replyN<4?`Só ${si.replyN} exercício(s) de “resposta do adversário” no treino.`:`Acerto de ${pc(si.replyAcc)}% nos exercícios de resposta do adversário (${si.replyN}).`];
   add({id:`rec|respostas|${e.id}`,type:'respostas',entry:e.id,prio:.6+Math.min(.2,J.n/40)+(si.replyN>=4?.1:0),title:`Você joga a ${e.name}, mas ainda não conhece bem as respostas do adversário`,why,src:'partidas e treino',action:{k:'ad',entry:e.id,label:'Treinar esta abertura'}})}
  /* 2 · enfrenta com frequência */
  if(F&&F.n>=CFG.minGames){const col=e.side==='w'?'b':'w',tot=byColor[col]||F.n,sh=F.n/tot;
   if(sh>=CFG.faceShare){const sys=(!m||!m.attempts);
    add({id:`rec|enfrenta|${e.id}`,type:'enfrenta',entry:e.id,prio:.45+Math.min(.25,sh)+(F.score<.45?.15:0)+(sys?.05:-.1),
     title:`Você enfrenta a ${e.name} com frequência${F.score<.5?' e tem dificuldade':''}`,
     why:[`${F.n} de ${tot} partidas com ${col==='w'?'as brancas':'as pretas'} (${pc(sh)}%) tiveram a ${e.name} do adversário; seu aproveitamento foi ${pc(F.score)}%.`,sys?'Você ainda não estudou esta abertura no treino.':`Você já tem ${m.attempts} exercício(s) desta abertura.`,'O catálogo traz esta abertura do ponto de vista de quem a joga; estudá-la mostra os planos que o adversário busca.'],
     src:'partidas',action:{k:'entry',entry:e.id,label:'Estudar esta abertura'}})}}
  /* 3 · entra em posições sem conhecer os planos */
  if(J&&J.n>=CFG.minGames&&(m==null||m.planKnow==null||m.planKnow<.6)){
   add({id:`rec|planos|${e.id}`,type:'planos',entry:e.id,prio:.55+Math.min(.2,J.n/40),title:`Você está entrando em posições da ${e.name} sem conhecer os planos típicos`,
    why:[`${J.n} partidas nesta abertura.`,m&&m.planKnow!=null?`Reconhecimento de planos: ${pc(m.planKnow)}% nos exercícios.`:'Poucos exercícios de plano, estrutura de peões ou erro estratégico (mínimo 3).'],src:'partidas e treino',action:{k:'ad',entry:e.id,mode:'compreensao',label:'Treinar compreensão'}})}
  /* 4 · conhece a linha principal, tem dificuldade com variante secundária */
  if(J&&m&&m.variants.some(v=>v.status==='memorizada'||v.status==='dominada')){
   for(const L of J.lineList){if(L.n<2)continue;const v=m.variants.find(x=>x.id===L.id);if(!v||v.status==='memorizada'||v.status==='dominada')continue;
    const main=m.variants.find(x=>x.status==='memorizada'||x.status==='dominada');if(!main||main.id===L.id)continue;
    if(L.score<.45||L.devBad>=1){const line=e.lines.find(x=>x.id===L.id);
     add({id:`rec|secundaria|${e.id}|${L.id}`,type:'secundaria',entry:e.id,line:L.id,prio:.5+Math.min(.2,L.n/20)+(L.devBad?.1:0),
      title:`Você conhece a linha ${main.name}, mas tem dificuldade na ${line.name}`,
      why:[`${L.n} partidas na ${line.name}: ${pc(L.score)}% de aproveitamento${L.devBad?` e ${L.devBad} saída(s) da teoria que custaram chances`:''}.`,`No treino, ${line.name} está “${({nao_iniciada:'não iniciada',em_estudo:'em estudo'})[v.status]||v.status}” e ${main.name} está “${main.status}”.`],src:'partidas e treino',action:{k:'ad',entry:e.id,label:'Treinar esta abertura'}})}}}
  /* 5 · erro de abertura recorrente */
  if(J)for(const D of J.devList.slice(0,3)){if(D.n>=2&&D.bad>=2){
   add({id:`rec|saida|${e.id}|${D.key}|${D.u}`,type:'saida',entry:e.id,prio:.65+Math.min(.2,D.bad/10)+((D.avgDrop||0)>=20?.05:0),title:`Você sai da teoria com ${D.san} no lance ${D.no} da ${e.name}`,
    why:[`Aconteceu em ${D.n} partidas; em ${D.bad} delas você perdeu 10+ pontos de chance de vitória (queda média ${D.avgDrop!=null?Math.round(D.avgDrop):'—'}).`],src:'partidas e motor',action:{k:'tree',entry:e.id,path:D.path,label:'Ver a posição na árvore'}})}}
  /* 6 · resposta adversária que causa dificuldade */
  if(J)for(const D of J.oppList.slice(0,4)){if(D.n>=2&&D.score<.45){
   add({id:`rec|resposta|${e.id}|${D.key}|${D.u}`,type:'resposta',entry:e.id,prio:.55+Math.min(.2,D.n/10)+(D.score<.3?.1:0),title:`Contra ${D.san} (lance ${D.no} do adversário) na ${e.name} você faz só ${pc(D.score)}%`,
    why:[`${D.n} partidas em que o adversário saiu da teoria com este lance.${D.avgSwing!=null?` Variação média da sua chance: ${D.avgSwing>0?'+':''}${Math.round(D.avgSwing)} pontos.`:''}`],src:'partidas',action:{k:'tree',entry:e.id,path:D.path,label:'Ver a posição na árvore'}})}}
  /* 7 · perde vantagem */
  if(J&&J.lost.length>=2){const L=J.lost,mine=L.filter(x=>x.mine).length;
   add({id:`rec|vantagem|${e.id}`,type:'vantagem',entry:e.id,prio:.5+Math.min(.25,L.length/10),title:`Na ${e.name} você consegue vantagem e a perde`,
    why:[`Em ${L.length} partidas você chegou a 60%+ de chance de vitória e caiu para 45% ou menos em até ${CFG.lostMaxPly} meios-lances (${mine} com lance seu).`,'Isso costuma indicar falta de plano depois da teoria, não só de memória de lances.'],src:'partidas e motor',action:{k:'ad',entry:e.id,mode:'compreensao',label:'Treinar compreensão'}})}
  /* 8 · escolhida sem estudo; 12 · variantes marcadas ainda sem exercícios */
  if(ch&&(!m||!m.attempts)){add({id:`rec|escolhida|${e.id}`,type:'escolhida',entry:e.id,prio:.8,title:`Você escolheu ${ch.st==='estudo'?'estudar':'jogar'} a ${e.name}: comece pelo treino`,
   why:['Esta abertura está no seu repertório, mas você ainda não fez nenhum exercício dela.'],src:'sua escolha',action:{k:'ad',entry:e.id,label:'Começar o treino'}})}
  for(const [id,x] of Object.entries(st.ln)){const f=lineOf(ctx,id);if(!f||f.e.id!==e.id)continue;
   if(x.m!=='evitar'&&m){const v=m.variants.find(q=>q.id===id);if(v&&v.seen===0){add({id:`rec|marcada|${id}`,type:'marcada',entry:e.id,line:id,prio:.7,title:`${MARK[x.m]}: ${f.l.name} ainda não foi treinada`,why:['Você marcou esta linha, mas não há exercícios dela no seu histórico.'],src:'sua escolha',action:{k:'ad',entry:e.id,label:'Treinar esta abertura'}})}}
   /* 10 · linha marcada para evitar que aparece nas partidas */
   if(x.m==='evitar'&&a){const R=a.jogo.lines[id]||a.enfrento.lines[id];if(R&&R.n>=1)add({id:`rec|evitada|${id}`,type:'evitada',entry:e.id,line:id,prio:.6,title:`Você marcou ${f.l.name} para evitar, mas ela apareceu nas partidas`,why:[`${R.n} partida(s) importada(s) passaram por esta linha.`],src:'sua escolha e partidas',action:{k:'entry',entry:e.id,label:'Revisar o repertório'}})}}
  /* 9 · revisões vencidas */
  if(m&&m.due>=3&&(m.studied))add({id:`rec|revisao|${e.id}`,type:'revisao',entry:e.id,prio:.5+Math.min(.2,m.due/20),title:`${m.due} revisões vencidas na ${e.name}`,why:['O intervalo de revisão espaçada passou; revisar agora evita esquecer.'],src:'treino',action:{k:'ad',entry:e.id,mode:'revisao',label:'Revisar agora'}});
 }
 /* 11 · aberturas que o usuário joga muito e o catálogo ainda não cobre */
 for(const x of open){if(x.n>=4&&!x.covered)add({id:`rec|fora|${x.name}`,type:'fora',entry:null,prio:.25+Math.min(.1,x.n/60),title:`${x.name}: ${x.n} partidas, ainda sem curso na Academia`,why:[`Você jogou ${x.n} partidas com ${x.side==='w'?'as brancas':'as pretas'} nesta família de abertura${x.score!=null?` (${pc(x.score)}%)`:''}.`,'O catálogo cobre só a Italiana, a Siciliana e a Índia do Rei; esta é uma informação, não uma tarefa.'],src:'partidas',action:null})}
 out.sort((p,q)=>q.prio-p.prio||(p.id<q.id?-1:1));
 return out.slice(0,30);
}
function dismiss(st,id,now=Date.now()){norm(st);st.dis[id]=now}

return {CFG,ENT,MARK,STATE_NAME,UND,newState,norm,setEntry,setLine,lineOf,allowed,isChosen,adaptOpts,anchorOf,analyzeGame,aggregate,studyInfo,evolution,stateLine,recommend,dismiss,score};
});
