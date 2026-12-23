'use strict';
/* Lance a Lance · Academia de Aberturas, fase 5: treinamento adaptativo.
   Módulo puro (sem DOM): navegador (window.LALAdapt) e Node (require). Tudo é calculado a partir de dados que já existem
   (árvores de variantes, lições, estações de plano, partidas-modelo) e do estado do usuário (S.acab.ad).

   Modelo de aprendizagem
   - Duas habilidades separadas por abertura: “mem” (memória de lances: melhor lance, resposta, alternativa, transposição)
     e “und” (compreensão: plano, estrutura de peões, finalidade do lance, erro estratégico).
   - Cada habilidade tem uma estimativa θ (0 a 2). Ela COMEÇA no rating e nos indicadores já existentes (prior) e passa a
     ser conduzida pelo desempenho nos exercícios (atualização tipo Elo: esperado × resultado, passo que diminui com a prática).
     Faixas: θ < 0,7 iniciante (~500), < 1,4 intermediário (~1200), depois avançado (~2000). São referências iniciais.
   - Cada exercício tem dificuldade própria (profundidade na linha, raridade da resposta, tipo, número de opções).
   - Revisão espaçada por item (degraus 1, 3, 7, 16, 35, 80 dias): acerto sem dica avança só quando o item está vencido,
     dica ou acerto parcial mantém, erro volta dois degraus e conta como esquecimento.
   - Domínio exige repetição espaçada (intervalo ≥ 7 dias), em ≥ 2 dias, sem erro recente e sem dica nos últimos acertos;
     uma variante só é “dominada” se também houver compreensão do plano da abertura. Acertar duas vezes não basta. */
(function(root,factory){const m=factory();if(typeof module==='object'&&module.exports)module.exports=m;else{root.LALAdapt=m;if(root.LAL)root.LAL.adaptive=m}
})(typeof self!=='undefined'?self:this,function(){

const DAY=864e5,LADDER=[0,1,3,7,16,35,80];
const KINDS={
 best:{n:'Escolher o melhor lance',ax:'mem'},
 reply:{n:'Encontrar a resposta do adversário',ax:'mem'},
 alt:{n:'Encontrar uma alternativa aceitável',ax:'mem'},
 transp:{n:'Identificar uma transposição',ax:'mem'},
 plan:{n:'Identificar o plano da posição',ax:'und'},
 struct:{n:'Reconhecer a estrutura de peões',ax:'und'},
 purpose:{n:'Explicar a finalidade de um lance',ax:'und'},
 error:{n:'Reconhecer um erro estratégico',ax:'und'}};
const AXES={mem:'Memória de lances',und:'Compreensão estratégica'};
const TIERS=['Iniciante','Intermediário','Avançado'];
/* o que cada faixa prioriza (texto mostrado ao usuário) */
const FOCUS=[
 ['Desenvolvimento das peças, controle do centro e segurança do rei','Princípios de abertura e armadilhas simples: lances que perdem material','Só as primeiras jogadas; nenhuma variante longa para decorar'],
 ['Planos típicos e estruturas de peões','Variantes principais e respostas comuns','Ideias de meio-jogo e reconhecimento de padrões'],
 ['Repertório aprofundado e precisão na ordem dos lances (transposições)','Variantes secundárias e respostas pouco comuns','Nuances posicionais e posições críticas das partidas-modelo']];
/* peso de cada tipo de exercício por faixa */
const KW=[
 {best:4,purpose:3,reply:1.5,error:1,alt:.5,plan:.6,struct:0,transp:0},
 {best:2,reply:2,plan:2.5,struct:2,purpose:1.5,alt:1.5,transp:1,error:1},
 {best:2,reply:2,alt:2,transp:2,plan:1.5,struct:1,purpose:1,error:1.5}];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
const tierOf=th=>th<.7?0:th<1.4?1:2;
const MAXPLY=[8,14,99];                                /* profundidade máxima (meios-lances) de cada faixa */
function rng(seed){let a=(seed>>>0)||1;const f=()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
 f.pick=x=>x[Math.floor(f()*x.length)];f.shuffle=x=>{const b=x.slice();for(let i=b.length-1;i>0;i--){const j=Math.floor(f()*(i+1));[b[i],b[j]]=[b[j],b[i]]}return b};return f}
const hash=s=>{let h=5381;for(let i=0;i<s.length;i++)h=(h*33^s.charCodeAt(i))>>>0;return h.toString(36)};

/* ---------- perfil inicial: rating + indicadores existentes (nunca só o rating) ---------- */
function ratingTheta(r){if(r==null||isNaN(r))return null;const P=[[500,.1],[1200,1],[2000,1.9]];if(r<=P[0][0])return P[0][1];if(r>=P[2][0])return P[2][1];
 for(let i=0;i<2;i++)if(r<=P[i+1][0])return P[i][1]+(r-P[i][0])/(P[i+1][0]-P[i][0])*(P[i+1][1]-P[i][1])}
function prior(p={}){
 const why=[];let th=null;const rt=ratingTheta(p.rating);
 if(rt!=null){th=rt;why.push(`rating ${p.rating}`)}else why.push('sem rating oficial');
 if(p.lv===0||p.lv===1||p.lv===2){const lt=[.3,1,1.7][p.lv];th=th==null?lt:th*.7+lt*.3;why.push(`nível de abertura do Lance a Lance: ${TIERS[p.lv]} (já considera a precisão nas suas partidas)`)}
 if(th==null){th=.8;why.push('sem dados: começa no meio')}
 if(p.acc!=null&&p.accN>=20){const d=clamp((p.acc-75)/100,-.15,.15);th+=d;why.push(`precisão de ${Math.round(p.acc)}% nos lances de abertura ${d<0?'(abaixo do esperado)':d>0?'(acima do esperado)':''}`.trim())}
 if(p.recBad!=null&&p.recN>=5){const d=clamp(p.recBad*.3,0,.2);th-=d;if(d>0)why.push(`${Math.round(p.recBad*100)}% das suas saídas da teoria custaram material ou posição`)}
 th=clamp(th,0,2);why.push('o desempenho nos exercícios assume o comando depois das primeiras sessões');
 return {theta:th,tier:tierOf(th),why};
}

/* ---------- estado ---------- */
const newState=()=>({v:1,th:{},it:{},lg:[],n:0});
const norm=st=>{st.th=st.th||{};st.it=st.it||{};st.lg=st.lg||[];st.n=st.n||0;return st};
function thetaOf(st,entry,ax,pr){const e=st.th[entry+'|'+ax];if(e)return e.v;const g=st.th['*|'+ax];if(g&&g.n>=3)return g.v;return pr}
function bump(st,key,s,d,pr){const e=st.th[key]=st.th[key]||{v:pr,n:0};const E=1/(1+Math.exp(-3*(e.v-2*d)));const K=Math.max(.1,.35/(1+e.n/8));e.v=clamp(e.v+K*(s-E),0,2);e.n++}
/* resumo de uma janela de resultados recentes */
function recent(st,pred,k=6){const L=[];for(let i=st.lg.length-1;i>=0&&L.length<k;i--)if(pred(st.lg[i]))L.push(st.lg[i]);
 return {n:L.length,acc:L.length?mean(L.map(x=>x.s)):null,hints:L.filter(x=>x.h).length,items:L}}
function status(st,pred){const r=recent(st,pred,6);
 if(r.n>=4&&r.acc<=.4)return {lv:'dificuldade',...r};
 if(r.n>=6&&r.acc>=.85&&r.hints<=1)return {lv:'dominio',...r};
 return {lv:'normal',...r}}

/* ---------- revisão espaçada ---------- */
function schedule(it,s,hint,now){
 const early=now<it.due-.25*DAY;                       /* repetição antes do vencimento (mesma sessão) não avança o degrau */
 if(s>=.75&&!hint){if(!early)it.st=Math.min(6,it.st+1);it.due=now+Math.max(1,LADDER[it.st])*DAY}
 else if(s>=.5){it.due=now+Math.max(1,LADDER[it.st]*.5)*DAY}
 else{if(it.st>=1)it.lp++;it.st=Math.max(0,it.st-2);it.due=now+DAY;it.lw=now}
 it.iv=LADDER[it.st];
}
function record(st,ex,res,now,pr){
 norm(st);const k=ex.kind,ax=KINDS[k].ax,s=res.score;
 let it=st.it[ex.id];const first=!it;
 if(first)it=st.it[ex.id]={k,e:ex.entry,ax,n:0,ok:0,st:0,due:now,iv:0,ls:0,lp:0,cf:s,h:0,w:[],r:[],dy:[],first:now,lw:0};
 const gap=first?null:(now-it.ls)/DAY,late=first?null:(now-it.due)/DAY;
 it.n++;if(s>=.75)it.ok++;if(res.hint)it.h++;it.r.push(s);it.r=it.r.slice(-8);
 const dk=Math.floor(now/DAY);if(!it.dy.includes(dk))it.dy.push(dk);it.dy=it.dy.slice(-12);
 if(s<.5&&res.wrong){it.w.push(res.wrong);it.w=it.w.slice(-5)}
 it.cf=first?s:it.cf*.6+s*.4;
 schedule(it,s,res.hint,now);it.ls=now;
 st.lg.push({t:now,id:ex.id,k,e:ex.entry,ax,s,h:!!res.hint,rev:!first,gap,late,ok:s>=.75});st.lg=st.lg.slice(-600);st.n++;
 bump(st,ex.entry+'|'+ax,s,ex.d,thetaOf(st,ex.entry,ax,pr));bump(st,'*|'+ax,s,ex.d,thetaOf(st,'*',ax,pr));
 return it;
}
const prio=(it,now)=>{const late=(now-it.due)/DAY;return late/Math.max(1,it.iv||1)+it.lp*.3+(1-it.cf)+(it.r.length&&it.r[it.r.length-1]<.5?.5:0)};
function dueList(st,now,pred=()=>true){return Object.entries(norm(st).it).filter(([id,it])=>it.due<=now&&pred(it,id)).map(([id,it])=>({id,it,p:prio(it,now)})).sort((a,b)=>b.p-a.p)}
function mastered(it,now){
 if(!it||it.n<3||it.dy.length<2||it.st<3||it.cf<.8)return false;
 const l3=it.r.slice(-3);if(l3.length<3||l3.some(x=>x<.75))return false;
 if(it.lw&&now-it.lw<14*DAY)return false;
 return true}

/* ---------- utilitários de tabuleiro ---------- */
const mv=(ch,u)=>ch.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||undefined});
const uciOf=m=>m.from+m.to+(m.promotion||'');
const PN={p:'um peão',n:'um cavalo',b:'um bispo',r:'uma torre',q:'a dama',k:'o rei'};
const VAL={p:1,n:3,b:3,r:5,q:9};
function numbered(Chess,ucis){const ch=new Chess();const o=[];ucis.forEach((u,i)=>{const m=mv(ch,u);if(!m)return;o.push((i%2===0?`${i/2+1}.`:'')+m.san)});return o.join(' ')}
const wordsOf=(ctx,fen,u)=>{try{if(ctx.words){const w=ctx.words(fen,u);if(w)return w}}catch(e){}const ch=new ctx.Chess(fen);const m=mv(ch,u);return m?m.san:u};
/* lances legais que NÃO estão em `excl`, ordenados por plausibilidade; marca os que perdem material de graça */
function legalOthers(ctx,fen,excl,rnd){
 const ch=new ctx.Chess(fen),out=[];
 for(const m of ch.moves({verbose:true})){const u=uciOf(m);if(excl.has(u))continue;
  const c2=new ctx.Chess(fen);c2.move(m);const h=ctx.Tree.hangs(ctx.Chess,c2.fen());
  const hang=h&&h.gain>=3&&!(m.captured&&VAL[m.captured]>=3);
  let pl=rnd()*.4;if(m.piece==='p'&&'de'.includes(m.from[0]))pl+=1;if(m.piece==='n'||m.piece==='b')pl+=.8;if(m.flags.includes('k')||m.flags.includes('q'))pl+=.7;if(m.captured)pl+=.3;if(m.piece==='q'||m.piece==='r'&&!m.captured)pl-=.5;if(m.piece==='k')pl-=.8;
  out.push({u,san:m.san,hang:hang?h:null,pl})}
 return out.sort((a,b)=>b.pl-a.pl);
}
function pickDistractors(ctx,fen,excl,n,tier,rnd){
 const all=legalOthers(ctx,fen,excl,rnd);const bad=all.filter(x=>x.hang),ok=all.filter(x=>!x.hang);const out=[];
 if(tier===0&&bad.length&&n>=2)out.push(bad[0]);                         /* iniciante: um lance que perde material de graça */
 else if(tier===1&&bad.length&&n>=3&&rnd()<.5)out.push(bad[0]);
 for(const x of ok){if(out.length>=n)break;out.push(x)}
 for(const x of bad){if(out.length>=n)break;if(!out.includes(x))out.push(x)}
 return out.slice(0,n);
}
const hangWhy=h=>h?`Perde ${PN[h.piece]||'material'}: o adversário captura em ${h.sq}${h.recapture?'':' sem poder ser recapturado'}.`:'';

/* ---------- sementes de exercícios (listas determinísticas a partir dos dados) ---------- */
function baseNext(T,n,Chess,max=4){
 const G=new Map();
 if(!T.base)return [];
 for(const p of n.paths){for(const l of T.base){const us=l.us;let rest=null;
  if(p===''){rest=us}else if(us.startsWith(p+' '))rest=us.slice(p.length+1);else continue;
  const nx=rest.split(' ')[0];if(!nx||n.edges.has(nx))continue;G.set(nx,(G.get(nx)||0)+1)}}
 const out=[];for(const [u,c] of [...G.entries()].sort((a,b)=>b[1]-a[1]||(a[0]<b[0]?-1:1))){if(out.length>=max)break;try{if(mv(new Chess(n.fen),u))out.push({u,n:c})}catch(e){}}
 return out;
}
const minTierOfDepth=d=>d<=8?0:d<=14?1:2;
function seeds(ctx){
 if(ctx._seeds)return ctx._seeds;
 const {Chess,Tree:TR}=ctx,S=[];
 const add=o=>{o.d=clamp(o.d,.05,.98);S.push(o)};
 const lineKeys=new Map();
 if(ctx.cat)for(const e of ctx.cat.entries){lineKeys.set(e.id,e.lines.map(l=>({id:l.id,keys:new Set(TR.keysOf(Chess,l.u))})))}
 const linesFor=(entry,key)=>(lineKeys.get(entry)||[]).filter(l=>l.keys.has(key)).map(l=>l.id);
 for(const T of ctx.trees.trees.values()){const entry=T.id;
  for(const n of T.nodes.values()){
   const own=n.turn===T.side,E=[...n.edges.values()],NB=E.filter(e=>e.src!=='base'),main=NB.find(e=>e.main)||NB[0];
   if(!NB.length&&!own)continue;
   const dp=n.depth,mt=minTierOfDepth(dp),ln=linesFor(entry,n.key),bn=baseNext(T,n,Chess);
   const sid=k=>`${k}|${entry}|${hash(n.key)}`;
   if(own&&main&&NB.length>=1)add({id:sid('best'),kind:'best',entry,T,n,depth:dp,d:dp/22,minTier:mt,lines:ln});
   if(own&&main&&(NB.length>=2||bn.length))add({id:sid('alt'),kind:'alt',entry,T,n,depth:dp,d:.2+dp/26+(NB.length<2?.15:0),minTier:NB.length<2?2:Math.max(1,mt),lines:ln,viaBase:NB.length<2});
   if(!own&&main){add({id:sid('reply'),kind:'reply',entry,T,n,depth:dp,d:dp/24,minTier:mt,lines:ln});
    if(bn.length)add({id:sid('reply')+'r',kind:'reply',entry,T,n,depth:dp,d:.45+dp/30,minTier:2,lines:ln,rare:true})}
   if(n.paths&&n.paths.size>=2&&dp>=4)add({id:sid('transp'),kind:'transp',entry,T,n,depth:dp,d:.5+dp/40,minTier:dp<=10?1:2,lines:ln});
   if(ctx.lessons){for(const e of NB){const L=ctx.lessons.find(n.fen,e.uci);if(L&&L.goal)add({id:`purpose|${entry}|${hash(n.key+e.uci)}`,kind:'purpose',entry,T,n,edge:e,L,depth:dp+1,d:(dp+1)/26,minTier:minTierOfDepth(dp+1),lines:ln})}}
  }}
 if(ctx.plans)for(const s of ctx.plans.list){const dp=s.ctx.ucis.length;
  for(const c of ['w','b']){
   add({id:`plan|${s.entry}|${s.id}|${c}`,kind:'plan',entry:s.entry,st:s,side:c,depth:dp,d:.3+dp/45,minTier:dp<=10?0:dp<=14?1:2,lines:[]});
   add({id:`error|${s.entry}|${s.id}|${c}`,kind:'error',entry:s.entry,st:s,side:c,depth:dp,d:.45+dp/50,minTier:dp<=10?0:dp<=14?1:2,lines:[],needsErrors:true});
  }
  add({id:`struct|${s.entry}|${s.id}`,kind:'struct',entry:s.entry,st:s,depth:dp,d:.4+dp/50,minTier:dp<=14?1:2,lines:[]});
 }
 if(ctx.games)for(const x of ctx.games.list)for(const m of x.moments){
  add({id:`best|${x.entry}|g:${x.id}:${m.ply}`,kind:'best',entry:x.entry,game:x,moment:m,depth:m.ply,d:.75+Math.min(.2,m.ply/200),minTier:2,crit:true,lines:[]});
 }
 ctx._seeds=S;ctx._seedById=new Map(S.map(s=>[s.id,s]));return S;
}
const seedById=(ctx,id)=>{seeds(ctx);return ctx._seedById.get(id)||null};
function labelOf(ctx,s){
 const name=ctx.trees.get(s.entry)?ctx.trees.get(s.entry).entry.name:s.entry;
 if(s.st)return `${name} · ${s.st.title}`;
 if(s.game)return `${name} · partida ${s.game.players.join('–')}, lance ${Math.ceil((s.moment.ply+1)/2)}`;
 const p=[...s.n.paths][0];const u=p?p.split(' ').filter(Boolean):[];if(s.edge)u.push(s.edge.uci);
 return `${name} · ${u.length?numbered(ctx.Chess,u):'posição inicial'}`;
}

/* ---------- exercícios completos ---------- */
const OPTK='abcdef';
function finish(ex,rnd,opts){
 const sh=rnd.shuffle(opts);sh.forEach((o,i)=>o.id=OPTK[i]);ex.options=sh;return ex}
function support(o){return o&&o.support==='alto'}
function nDist(tier,sup){return clamp((tier===0?2:3)-(sup?1:0),2,3)}
function sideName(c){return c==='w'?'das brancas':'das pretas'}
function make(ctx,seed,o={}){
 const rnd=o.rnd||rng(1),tier=o.tier==null?1:o.tier,sup=support(o);
 const base={id:seed.id,kind:seed.kind,entry:seed.entry,d:seed.d,tier,axis:KINDS[seed.kind].ax,support:o.support||'normal',crit:!!seed.crit,rare:!!seed.rare,lines:seed.lines||[],title:KINDS[seed.kind].n};
 try{return MK[seed.kind](ctx,seed,base,rnd,tier,sup)}catch(e){return null}
}
function moveEx(ctx,seed,base,rnd,tier,sup,{fen,side,prompt,good,part,know,distN,hintTxt,explain,mode}){
 /* good: [{u,sc,why}] ; part: aceitáveis (sc<1); know: ucis conhecidos que não entram como distrator */
 const excl=new Set([...good.map(x=>x.u),...part.map(x=>x.u),...know]);
 const D=pickDistractors(ctx,fen,excl,distN,tier,rnd);
 const opts=[...good,...part].slice(0,1+(tier===0||sup?0:Math.min(part.length,1))).map(x=>({u:x.u,text:wordsOf(ctx,fen,x.u),sc:x.sc,why:x.why}));
 for(const d of D)opts.push({u:d.u,text:wordsOf(ctx,fen,d.u),sc:0,why:d.hang?hangWhy(d.hang):'Não faz parte do repertório desta posição.',hang:!!d.hang});
 const ex={...base,fen,flip:side==='b',prompt,hint:hintTxt,explain,answers:{good:good.map(x=>x.u),part:part.map(x=>x.u)},mode:mode||'choice'};
 if(ex.mode==='board'){ex.options=[];ex.scoreOf=u=>{const g=good.find(x=>x.u===u)||part.find(x=>x.u===u);return g?{sc:g.sc,why:g.why}:{sc:0,why:'Não faz parte do repertório desta posição.'}};return ex}
 return finish(ex,rnd,opts);
}
const sanOf=(ctx,fen,u)=>{const m=mv(new ctx.Chess(fen),u);return m?m.san:u};
const MK={
 best(ctx,s,base,rnd,tier,sup){
  if(s.game){const x=s.game,m=s.moment,fen=x.fens[m.ply],w=x.g.u[m.ply];
   const part=[];for(const a of m.alts||[]){const c=new ctx.Chess(fen).move(a.san);if(c)part.push({u:uciOf(c),sc:.75,why:a.why})}
   return moveEx(ctx,s,base,rnd,tier,sup,{fen,side:x.g.side,prompt:`Posição crítica de uma partida-modelo. Você joga com as ${x.g.side==='w'?'brancas':'pretas'}. Qual lance foi jogado na partida?`,
    good:[{u:w,sc:1,why:m.idea}],part,know:[],distN:3,mode:tier>=2?'board':'choice',hintTxt:m.hint||'Procure o lance que cria uma ameaça concreta.',explain:`Na partida, ${x.master} jogou ${wordsOf(ctx,fen,w)}. ${m.idea}`})}
  const {T,n}=s,NB=[...n.edges.values()].filter(e=>e.src!=='base'),main=NB.find(e=>e.main)||NB[0];
  const part=NB.filter(e=>e!==main).slice(0,2).map(e=>({u:e.uci,sc:.75,why:'Também faz parte do repertório: é uma alternativa aceitável, mas não é a linha principal.'}));
  const know=[...n.edges.keys()];const L=ctx.lessons&&ctx.lessons.find(n.fen,main.uci);const lv=['i','m','a'][tier];
  const goal=L&&L.goal?(L.goal[lv]||L.goal.i):null;
  return moveEx(ctx,s,base,rnd,tier,sup,{fen:n.fen,side:T.side,prompt:`Você joga com as ${T.side==='w'?'brancas':'pretas'}. Qual é o lance principal do repertório nesta posição?`,
   good:[{u:main.uci,sc:1,why:'É o lance principal do repertório.'}],part,know,distN:nDist(tier,sup),mode:tier>=2&&(NB.length<=2)?'board':'choice',
   hintTxt:goal?`Pense na finalidade: ${goal}`:'Pense em desenvolver peças, ocupar o centro e proteger o rei.',
   explain:`${wordsOf(ctx,n.fen,main.uci)} é o lance principal.${goal?` ${goal}`:''}`});
 },
 reply(ctx,s,base,rnd,tier,sup){
  const {T,n}=s;const NB=[...n.edges.values()].filter(e=>e.src!=='base'),main=NB.find(e=>e.main)||NB[0];
  const who=T.side==='w'?'pretas':'brancas';
  if(s.rare){const bn=baseNext(T,n,ctx.Chess,3);if(!bn.length)return null;
   const good=bn.map((b,i)=>({u:b.u,sc:i?.75:1,why:'Aparece na teoria como resposta menos comum.'})).slice(0,1);
   const part=bn.slice(1,2).map(b=>({u:b.u,sc:.75,why:'Também aparece na teoria, com menos frequência.'}));
   return moveEx(ctx,s,base,rnd,tier,sup,{fen:n.fen,side:n.turn,prompt:`O adversário (${who}) está a jogar. Qual destas respostas aparece na teoria mesmo sendo menos comum?`,good,part,know:[...n.edges.keys()],distN:3,mode:'choice',
    hintTxt:'Não é o lance mais popular: pense em respostas que mudam a estrutura sem perder material.',explain:`${wordsOf(ctx,n.fen,good[0].u)} é uma resposta conhecida (variante secundária).`})}
  const part=NB.filter(e=>e!==main).slice(0,2).map(e=>({u:e.uci,sc:.75,why:'Também é uma resposta do repertório.'}));
  return moveEx(ctx,s,base,rnd,tier,sup,{fen:n.fen,side:n.turn,prompt:`O adversário joga com as ${who}. Qual é a resposta mais comum do repertório?`,
   good:[{u:main.uci,sc:1,why:'É a resposta principal do repertório.'}],part,know:[...n.edges.keys()],distN:nDist(tier,sup),mode:tier>=2&&NB.length<=2?'board':'choice',
   hintTxt:'Pense no que o adversário quer: desenvolver, ocupar o centro e atacar o seu lance anterior.',explain:`${wordsOf(ctx,n.fen,main.uci)} é a resposta mais comum.`});
 },
 alt(ctx,s,base,rnd,tier,sup){
  const {T,n}=s;const NB=[...n.edges.values()].filter(e=>e.src!=='base'),main=NB.find(e=>e.main)||NB[0];
  let alts=NB.filter(e=>e!==main).map(e=>({u:e.uci,sc:1,why:'É uma alternativa aceitável do repertório.'}));
  if(!alts.length&&tier>=2)alts=baseNext(T,n,ctx.Chess,2).map(b=>({u:b.u,sc:1,why:'Aparece na teoria como variante secundária.'}));
  if(!alts.length)return null;
  const mainTxt=wordsOf(ctx,n.fen,main.uci);
  return moveEx(ctx,s,base,rnd,tier,sup,{fen:n.fen,side:T.side,prompt:`O lance principal aqui é ${mainTxt}. Qual destes lances também é aceitável?`,
   good:[alts[0]],part:[],know:[...n.edges.keys(),main.uci],distN:nDist(tier,sup),mode:'choice',
   hintTxt:'A alternativa aceitável cumpre o mesmo objetivo (desenvolver, centro, segurança) por outro caminho.',explain:`${wordsOf(ctx,n.fen,alts[0].u)} também é aceitável. ${mainTxt} continua sendo o principal.`});
 },
 transp(ctx,s,base,rnd,tier,sup){
  const {n}=s,Chess=ctx.Chess,TR=ctx.Tree;const paths=[...n.paths].map(p=>p.split(' ').filter(Boolean)).filter(p=>p.length===n.depth);
  if(paths.length<2)return null;const shown=paths[0],trueP=paths[1];
  const trueS=trueP.join(' '),known=new Set(paths.map(p=>p.join(' ')));
  const tryKey=seq=>{const ch=new Chess();for(const u of seq)if(!mv(ch,u))return null;return TR.posKey(Chess,ch.fen())};
  const fakes=[],seen=new Set();
  const idx=rnd.shuffle(trueP.map((_,i)=>i));const order=tier>=2?[...idx.filter(i=>i<trueP.length-1),trueP.length-1]:[trueP.length-1,...idx];
  for(const j of order){if(fakes.length>=(sup?1:2))break;
   const pre=trueP.slice(0,j);const ch=new Chess();let okp=true;for(const u of pre)if(!mv(ch,u)){okp=false;break}if(!okp)continue;
   const alt=rnd.shuffle(ch.moves({verbose:true}).map(uciOf).filter(u=>u!==trueP[j]));
   for(const a of alt){const seq=[...pre,a,...trueP.slice(j+1)];const k=tryKey(seq);const sj=seq.join(' ');
    if(k&&k!==n.key&&!seen.has(sj)&&!known.has(sj)){seen.add(sj);fakes.push(seq);break}}}
  if(fakes.length<1)return null;
  const opts=[{text:numbered(Chess,trueP),sc:1,why:'Os mesmos lances em outra ordem: a posição final é idêntica (peças, vez de jogar e direitos de roque).'},...fakes.map(f=>({text:numbered(Chess,f),sc:0,why:'Um dos lances é diferente: a posição final não é a mesma.'}))];
  const ex={...base,fen:n.fen,flip:n.turn==='b'?false:false,prompt:`Esta posição surge por ${numbered(Chess,shown)}. Qual outra sequência de lances chega exatamente à MESMA posição?`,
   hint:'Compare os lances: a ordem pode mudar, mas o conjunto de lances de cada lado tem de ser o mesmo.',explain:`${numbered(Chess,trueP)} também chega a esta posição: é uma transposição.`,mode:'choice',answers:{good:[trueS],part:[]}};
  return finish(ex,rnd,opts);
 },
 plan(ctx,s,base,rnd,tier,sup){
  const st=s.st,c=s.side,goal=st.plans[c].goal;const pool=[];
  const others=ctx.plans.list.filter(x=>x.id!==st.id);
  const sameE=others.filter(x=>x.entry===st.entry),diffE=others.filter(x=>x.entry!==st.entry);
  const add=(t,why)=>{if(t&&t!==goal&&!pool.some(p=>p.text===t))pool.push({text:t,sc:0,why})};
  if(tier>=2){add(st.plans[c==='w'?'b':'w'].goal,`Este é o plano ${sideName(c==='w'?'b':'w')} nesta mesma posição, não ${sideName(c)}.`);for(const x of rnd.shuffle(sameE))add(x.plans[c].goal,`Este plano pertence a outra posição da mesma abertura (${x.title}).`)}
  else{for(const x of rnd.shuffle(diffE.length?diffE:others))add(x.plans[c].goal,`Este plano pertence a outra abertura (${x.title}).`);if(tier===1)add(st.plans[c==='w'?'b':'w'].goal,`Este é o plano ${sideName(c==='w'?'b':'w')}, não ${sideName(c)}.`)}
  for(const x of rnd.shuffle(others))if(pool.length<4)add(x.plans[c].goal,`Este plano pertence a outra posição (${x.title}).`);
  const opts=[{text:goal,sc:1,why:st.plans[c].why},...pool.slice(0,nDist(tier,sup))];
  const ex={...base,fen:st.ctx.fen,flip:c==='b',prompt:`${st.title}. Qual é o plano ${sideName(c)} nesta posição?`,hint:`Pense na estrutura: ${st.structure.t}`,
   explain:`${st.plans[c].goal} ${st.plans[c].why}`,mode:'choice',answers:{good:[goal],part:[]},marks:st.squares.map(q=>q.sq)};
  return opts.length>=3?finish(ex,rnd,opts):null;
 },
 struct(ctx,s,base,rnd,tier,sup){
  const st=s.st,right=st.structure.t;const others=ctx.plans.list.filter(x=>x.id!==st.id&&x.structure.t!==right);
  const pref=tier>=2?others.filter(x=>x.entry===st.entry):others.filter(x=>x.entry!==st.entry);
  const pool=[...rnd.shuffle(pref),...rnd.shuffle(others)];const seen=new Set([right]),opts=[{text:right,sc:1,why:'É a estrutura de peões desta posição.'}];
  for(const x of pool){if(opts.length>=1+nDist(tier,sup))break;if(seen.has(x.structure.t))continue;seen.add(x.structure.t);opts.push({text:x.structure.t,sc:0,why:`Esta descrição é da posição “${x.title}”.`})}
  const ex={...base,fen:st.ctx.fen,flip:st.ctx.turn==='b'&&false,prompt:`Que descrição combina com a estrutura de peões desta posição (${st.title})?`,hint:'Veja onde estão os peões centrais e quais colunas estão abertas ou semiabertas.',
   explain:`${right}${st.structure.a?' '+st.structure.a:''}`,mode:'choice',answers:{good:[right],part:[]},marks:st.squares.map(q=>q.sq)};
  return opts.length>=3?finish(ex,rnd,opts):null;
 },
 purpose(ctx,s,base,rnd,tier,sup){
  const lv=['i','m','a'][tier],L=s.L,right=L.goal[lv]||L.goal.i,{n,edge,T}=s;
  const pool=ctx.lessons.list.filter(x=>x.goal&&(x.goal[lv]||x.goal.i)!==right);
  const tx=x=>x.goal[lv]||x.goal.i;
  const near=pool.filter(x=>x.path&&L.path&&x.path.split(' ').length===L.path.split(' ').length);
  const src=tier>=2?[...rnd.shuffle(near),...rnd.shuffle(pool)]:[...rnd.shuffle(pool)];
  const opts=[{text:right,sc:1,why:right}];const seen=new Set([right]);
  for(const x of src){if(opts.length>=1+nDist(tier,sup))break;const t=tx(x);if(seen.has(t))continue;seen.add(t);opts.push({text:t,sc:0,why:'Este é o objetivo de outro lance, não deste.'})}
  const who=n.turn==='w'?'brancas':'pretas';
  const ex={...base,fen:n.fen,flip:T.side==='b',prompt:`As ${who} jogam ${wordsOf(ctx,n.fen,edge.uci)}. Qual é a finalidade deste lance?`,hint:'Pense em desenvolvimento, centro, segurança do rei e na peça que o lance ataca ou protege.',
   explain:`${right}${L.idea?' '+(L.idea[lv]||L.idea.i):''}`,mode:'choice',answers:{good:[right],part:[]},arrow:edge.uci};
  return opts.length>=3?finish(ex,rnd,opts):null;
 },
 error(ctx,s,base,rnd,tier,sup){
  const st=s.st,c=s.side,E=ctx.errors&&ctx.errors.stations&&ctx.errors.stations[st.id]&&ctx.errors.stations[st.id][c];if(!E)return null;
  const good=st.plans[c].help.filter(h=>h!==E.t);const opts=[{text:E.t,sc:1,why:E.why},...rnd.shuffle(good).slice(0,nDist(tier,sup)).map(t=>({text:t,sc:0,why:'Esta ideia ajuda o plano: não é um erro.'}))];
  const ex={...base,fen:st.ctx.fen,flip:c==='b',prompt:`${st.title}. Qual destas decisões é um ERRO estratégico para as ${c==='w'?'brancas':'pretas'}?`,hint:`Lembre o objetivo: ${st.plans[c].goal}`,
   explain:`${E.t}: ${E.why}`,mode:'choice',answers:{good:[E.t],part:[]},marks:st.squares.map(q=>q.sq)};
  return opts.length>=3?finish(ex,rnd,opts):null;
 }
};

/* ---------- resposta ---------- */
function judge(ex,resp,hint){
 if(resp&&resp.skip)return {score:0,ok:false,partial:false,hint:!!hint,why:'Você pulou este exercício: ele volta na revisão.',chosen:null,wrong:null,rightId:null,sc:0,skipped:true};
 let sc,why,chosen;
 if(ex.mode==='board'){const r=ex.scoreOf(resp.u);sc=r.sc;why=r.why;chosen=resp.u}
 else{const o=ex.options.find(x=>x.id===resp.opt);if(!o)return null;sc=o.sc;why=o.why;chosen=o.u||o.text}
 let score=sc;if(hint)score=Math.min(score,.5);
 const right=ex.mode==='board'?ex.answers.good[0]:ex.options.find(x=>x.sc===1);
 return {score,ok:score>=.75,partial:sc>0&&sc<1,hint:!!hint,why,chosen,wrong:sc===0?hash(String(chosen)):null,rightId:ex.mode==='board'?null:right&&right.id,sc};
}

/* ---------- sessão adaptativa ---------- */
function effTheta(st,entry,ax,pr,kind){
 let th=thetaOf(st,entry,ax,pr);
 const sk=status(st,x=>x.e===entry&&x.k===kind);if(sk.lv==='dificuldade')th-=.35;else if(sk.lv==='dominio')th+=.3;
 const se=status(st,x=>x.e===entry&&x.ax===ax);if(se.lv==='dificuldade')th-=.25;else if(se.lv==='dominio')th+=.2;
 return clamp(th,0,2);
}
function buildSession(st,ctx,o={}){
 norm(st);const now=o.now||Date.now(),n=o.n||10,rnd=o.rnd||rng(now%99991),pr=o.prior==null?.8:o.prior;
 const mode=o.mode||'misto',axOK=ax=>mode==='memoria'?ax==='mem':mode==='compreensao'?ax==='und':true,onlyRev=mode==='revisao';
 const all=seeds(ctx).filter(s=>(!o.entry||s.entry===o.entry)&&axOK(KINDS[s.kind].ax)&&(s.kind!=='error'||(ctx.errors&&ctx.errors.stations&&ctx.errors.stations[s.st.id])));
 const byId=new Map(all.map(s=>[s.id,s]));const plan=[],used=new Set(),kc={};
 /* fase 6: o repertório pessoal pesa o conteúdo novo (linha evitada = 0; preferida/preparada = 2; abertura escolhida = 1,5) */
 const lineW=o.lineW||{},entryW=o.entryW||{};
 const pw=s=>{let w=entryW[s.entry]||1;const L=(s.lines||[]).filter(x=>lineW[x]!=null);if(L.length){if(L.length===(s.lines||[]).length&&L.every(x=>lineW[x]===0))return 0;if(L.some(x=>lineW[x]>1))w*=2}return w};
 const info=s=>{const ax=KINDS[s.kind].ax;const th=effTheta(st,s.entry,ax,pr,s.kind);const sk=status(st,x=>x.e===s.entry&&x.k===s.kind),se=status(st,x=>x.e===s.entry&&x.ax===ax);
  const lvl=sk.lv==='dificuldade'||se.lv==='dificuldade'?'dificuldade':sk.lv==='dominio'||se.lv==='dominio'?'dominio':'normal';return {th,tier:tierOf(th),lvl}};
 const push=(s,why,extra={})=>{if(used.has(s.id)||plan.length>=n)return false;const i=info(s);
  if(why==='novo'&&(s.minTier>i.tier||(kc[s.kind]||0)>=Math.ceil(n*.4)))return false;
  used.add(s.id);kc[s.kind]=(kc[s.kind]||0)+1;
  plan.push({seed:s,why,tier:i.tier,theta:i.th,lvl:i.lvl,support:i.lvl==='dificuldade'?'alto':'normal',hintMode:i.lvl==='dificuldade'?'destaque':i.lvl==='dominio'?'nenhuma':'botao',...extra});return true};
 const notes=[];
 /* 1. revisões vencidas (esquecimento, erros, baixa confiança) */
 const due=dueList(st,now,(it,id)=>byId.has(id));let revN=0;
 for(const d of due){if(revN>=(onlyRev?n:Math.ceil(n*.5)))break;if(push(byId.get(d.id),'revisao',{late:(now-d.it.due)/DAY,lapses:d.it.lp}))revN++}
 if(onlyRev){const out=[];for(const p of plan){const ex=make(ctx,p.seed,{rnd,tier:Math.max(p.tier,p.seed.minTier),support:p.support});if(ex){ex.why=p.why;ex.hintMode=p.hintMode;ex.lvl=p.lvl;ex.late=p.late;out.push(ex)}}
  return {exercises:out,notes:out.length?[`${out.length} revisão(ões) vencida(s), das mais urgentes (esquecidas, erradas ou com baixa confiança) para as menos.`]:[],struggling:[]}}
 /* 2. repetição de posições recém-erradas (mesmo que ainda não vencidas) */
 let rep=0;for(const [id,it] of Object.entries(st.it)){if(rep>=2)break;if(byId.has(id)&&!used.has(id)&&it.r.length&&it.r[it.r.length-1]<.5&&now-it.ls<3*DAY){if(push(byId.get(id),'reforco'))rep++}}
 /* 3. fundamentos de quem está com dificuldade */
 const struggling=[];for(const e of new Set(all.map(s=>s.entry)))for(const ax of ['mem','und']){const s0=status(st,x=>x.e===e&&x.ax===ax);if(s0.lv==='dificuldade')struggling.push({entry:e,ax,acc:s0.acc,n:s0.n})}
 for(const sg of struggling){let k=0;for(const s of rnd.shuffle(all.filter(x=>x.entry===sg.entry&&KINDS[x.kind].ax===sg.ax&&x.minTier===0&&!x.rare&&x.d<.45))){if(k>=2)break;const it=st.it[s.id];if(it&&it.cf>.8)continue;if(push(s,'fundamento'))k++}}
 /* 4. conteúdo novo ou pouco consolidado, perto do nível atual */
 const ws=[];for(const s of all){if(used.has(s.id))continue;const i=info(s);if(s.minTier>i.tier)continue;
  const pwv=pw(s);if(pwv===0)continue;const it=st.it[s.id];const nov=!it?1:it.cf<.6?1.3:it.due>now?.12:.7;
  const dist=(s.d*2-i.th)/.45;let w=Math.exp(-dist*dist/2)*(KW[i.tier][s.kind]||0)*nov*pwv;
  if(i.lvl==='dominio'&&(s.crit||s.rare))w*=3;if(i.lvl==='dificuldade'&&s.d>.5)w*=.3;
  if(w>1e-4)ws.push({s,w})}
 while(plan.length<n&&ws.length){const tot=ws.reduce((a,x)=>a+x.w,0);let r=rnd()*tot,k=0;for(;k<ws.length-1;k++){r-=ws[k].w;if(r<=0)break}
  const [x]=ws.splice(k,1);push(x.s,x.s.crit?'critica':'novo')}
 /* 5. se faltar conteúdo novo, completa com o que está menos consolidado */
 if(plan.length<n){for(const s of all){if(plan.length>=n)break;if(!used.has(s.id)&&s.minTier<=info(s).tier&&pw(s)>0)push(s,'novo')}}
 const exs=[];const build=p=>{const ex=make(ctx,p.seed,{rnd,tier:Math.max(p.tier,p.seed.minTier),support:p.support});if(ex){ex.why=p.why;ex.hintMode=p.hintMode;ex.lvl=p.lvl;ex.late=p.late;exs.push(ex)}};
 plan.forEach(build);
 /* exercícios que não puderam ser montados são trocados por outros do mesmo nível */
 for(let tries=0;exs.length<n&&tries<4;tries++){const before=plan.length;const target=plan.length+(n-exs.length);
  const rest=all.filter(s=>!used.has(s.id)&&s.minTier<=info(s).tier);for(const s of rnd.shuffle(rest)){if(plan.length>=target)break;push(s,'novo')}
  plan.slice(before).forEach(build);if(plan.length===before)break}
 const cnt=k=>exs.filter(x=>x.why===k).length;
 if(struggling.length)notes.push(`Dificuldade em ${struggling.map(x=>`${ctx.trees.get(x.entry)?ctx.trees.get(x.entry).entry.name:x.entry} (${AXES[x.ax].toLowerCase()})`).join(', ')}: menos opções, dica em destaque e fundamentos retomados.`);
 if(cnt('revisao'))notes.push(`${cnt('revisao')} revisão(ões) de conteúdo que venceu.`);
 if(cnt('reforco'))notes.push(`${cnt('reforco')} posição(ões) que você errou recentemente, repetida(s).`);
 if(exs.some(x=>x.lvl==='dominio'))notes.push('Domínio recente: dicas reduzidas e mais respostas raras e posições críticas.');
 return {exercises:exs,notes,struggling,planned:plan.length};
}

/* ---------- métricas e diagnóstico ---------- */
const REL=['best','reply','alt'];
function metrics(st,ctx,o={}){
 norm(st);const now=o.now||Date.now(),seen=o.seen||{};const S=seeds(ctx);const out={entries:{},total:{}};
 const days=a=>a;const wk=t=>Math.floor((now-t)/(7*DAY));
 const und=new Set(['plan','struct','purpose','error']);
 for(const T of ctx.trees.trees.values()){const e=T.id;const L=st.lg.filter(x=>x.e===e),I=Object.entries(st.it).filter(([id,it])=>it.e===e);
  const acc=a=>a.length?mean(a.map(x=>x.s)):null;
  const mem=L.filter(x=>x.ax==='mem'),un=L.filter(x=>x.ax==='und'),pl=L.filter(x=>['plan','struct','error'].includes(x.k));
  const revs=L.filter(x=>x.rev&&x.gap>=1),r7=L.filter(x=>x.rev&&x.gap>=7);
  const ret=a=>a.length>=3?a.filter(x=>x.ok).length/a.length:null;
  const weekly=[0,1,2,3].map(w=>{const a=L.filter(x=>wk(x.t)===w);return a.length?mean(a.map(x=>x.s)):null}).reverse();
  /* variantes (linhas do catálogo) */
  const lines=ctx.cat?ctx.cat.byId.get(e).lines:[];const planKnow=pl.length>=3?acc(pl.slice(-12)):null;
  const underOK=planKnow!=null&&planKnow>=.6;
  const variants=lines.map(l=>{const rs=S.filter(s=>s.entry===e&&REL.includes(s.kind)&&s.lines&&s.lines.includes(l.id));
   const seenI=rs.filter(s=>st.it[s.id]),m=rs.filter(s=>mastered(st.it[s.id],now)).length;
   let stt='nao_iniciada';if(seenI.length)stt='em_estudo';
   const need=Math.min(3,rs.length);
   if(rs.length>=2&&m>=need&&m/rs.length>=.8)stt=underOK?'dominada':'memorizada';
   return {id:l.id,name:l.name,items:rs.length,seen:seenI.length,mastered:m,status:stt}});
  const rec=I.filter(([id,it])=>it.w.length>=2||it.lp>=2).map(([id,it])=>({id,wrong:it.w.length,lapses:it.lp,label:S.find(s=>s.id===id)?labelOf(ctx,S.find(s=>s.id===id)):id}));
  out.entries[e]={name:T.entry.name,studied:L.length>0||!!seen[e],attempts:L.length,acc:acc(L),first:L.length?L.filter(x=>x.s===1).length/L.length:null,
   accMem:acc(mem),accUnd:acc(un),planKnow,retention:ret(revs),retentionN:revs.length,retention7:ret(r7),retention7N:r7.length,weekly,
   thetaMem:st.th[e+'|mem']?st.th[e+'|mem'].v:null,thetaUnd:st.th[e+'|und']?st.th[e+'|und'].v:null,
   variants,variantsMastered:variants.filter(v=>v.status==='dominada').length,variantsMemorized:variants.filter(v=>v.status==='memorizada'||v.status==='dominada').length,
   due:dueList(st,now,it=>it.e===e).length,recurrent:rec,items:I.length,itemsMastered:I.filter(([id,it])=>mastered(it,now)).length};
 }
 const E=Object.values(out.entries);
 out.total={studied:E.filter(x=>x.studied).length,entries:E.length,variants:E.reduce((a,x)=>a+x.variants.length,0),variantsMastered:E.reduce((a,x)=>a+x.variantsMastered,0),variantsMemorized:E.reduce((a,x)=>a+x.variantsMemorized,0),
  attempts:st.lg.length,acc:st.lg.length?mean(st.lg.map(x=>x.s)):null,accMem:mean(st.lg.filter(x=>x.ax==='mem').map(x=>x.s)),accUnd:mean(st.lg.filter(x=>x.ax==='und').map(x=>x.s)),
  due:dueList(st,now).length,dueMem:dueList(st,now,it=>it.ax==='mem').length,dueUnd:dueList(st,now,it=>it.ax==='und').length,
  retention:(a=>a.length>=3?a.filter(x=>x.ok).length/a.length:null)(st.lg.filter(x=>x.rev&&x.gap>=1)),
  retention7:(a=>a.length>=3?a.filter(x=>x.ok).length/a.length:null)(st.lg.filter(x=>x.rev&&x.gap>=7))};
 return out;
}
function diagnose(st,ctx,now=Date.now()){
 norm(st);const res={struggling:[],strong:[],weakKinds:[],recurrent:[],forgetting:[],due:[]};
 for(const T of ctx.trees.trees.values())for(const ax of ['mem','und']){const s=status(st,x=>x.e===T.id&&x.ax===ax);
  if(s.lv==='dificuldade')res.struggling.push({entry:T.id,ax,acc:s.acc,n:s.n});if(s.lv==='dominio')res.strong.push({entry:T.id,ax,acc:s.acc,n:s.n})}
 for(const k of Object.keys(KINDS)){const r=recent(st,x=>x.k===k,8);if(r.n>=4&&r.acc<.5)res.weakKinds.push({kind:k,name:KINDS[k].n,acc:r.acc,n:r.n})}
 for(const [id,it] of Object.entries(st.it)){if(it.w.length>=2)res.recurrent.push({id,kind:it.k,entry:it.e,wrong:it.w.length,repeated:Object.values(it.w.reduce((m,x)=>(m[x]=(m[x]||0)+1,m),{})).some(c=>c>=2)});
  if(it.lp>=1)res.forgetting.push({id,kind:it.k,entry:it.e,lapses:it.lp})}
 res.due=dueList(st,now).slice(0,8).map(d=>({id:d.id,kind:d.it.k,entry:d.it.e,late:(now-d.it.due)/DAY,lapses:d.it.lp,cf:d.it.cf}));
 return res;
}
/* leitura das posições de errors (data/opening-errors.json) */
function checkErrors(json,plans){const bad=[];const ids=new Set((plans&&plans.list||[]).map(s=>s.id));
 for(const [id,v] of Object.entries((json&&json.stations)||{})){if(!ids.has(id)){bad.push(`${id}: estação inexistente`);continue}
  for(const c of ['w','b']){const e=v[c];if(!e||!e.t||e.t.length<15||!e.why||e.why.length<30)bad.push(`${id}.${c}: texto incompleto`)}}
 return bad}

return {KINDS,AXES,TIERS,FOCUS,LADDER,KW,MAXPLY,DAY,tierOf,ratingTheta,prior,newState,thetaOf,status,recent,schedule,record,dueList,mastered,seeds,seedById,labelOf,make,judge,buildSession,metrics,diagnose,checkErrors,rng,hash,numbered,effTheta};
});
