'use strict';
/* Lance a Lance · Academia de Aberturas, fase 3: árvore de variantes, comparação, transposições e treino de respostas.
   Tela própria dentro de Treino › Aberturas › (abertura) › “Árvore de variantes”. A estrutura de dados é a de js/opening-tree.js
   (módulo puro e testável); este arquivo só desenha e conduz a interação. Reaproveita o painel de lições da fase 2.
   Dados do usuário: S.acab.dr[abertura] = {n,p,a,l,t} (tentativas do treino de respostas; kvU 'acab'). A árvore em si é global. */
{
const {S,esc,ico,kvU}=LAL;
const TR=window.LALTree;
const $=s=>document.querySelector(s);
const T={id:null,user:null,tree:null,path:[],sel:[],mode:'explorar',note:null,cl:null,drill:null,flip:null,B:null};
const wd=(fen,u)=>LAL.wordsU(fen,u);
const kindName={principal:'Principal',alt:'Alternativa',ordem:'Outra ordem de lances',base:'Base de aberturas'};
const ST=()=>{S.acab=S.acab&&S.acab.v?S.acab:{v:1,seen:{},f:{}};S.acab.dr=S.acab.dr||{};return S.acab};
const save=()=>kvU('acab',S.acab);

/* ---------- estado ---------- */
function reset(tree){
 Object.assign(T,{id:tree.id,user:S.user,tree,path:T.pendingPath||[],sel:[],mode:'explorar',note:null,cl:null,drill:null,flip:null,marks:false});T.pendingPath=null;
}
function replay(path){
 const ch=new window.Chess();const ok=[];
 for(const u of path){if(!ch.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||undefined}))break;ok.push(u)}
 return {ch,path:ok};
}
function cur(){
 const r=replay(T.path);T.path=r.path;const fen=r.ch.fen();const key=TR.posKey(window.Chess,fen);
 return {fen,key,node:T.tree.nodes.get(key)||null,ch:r.ch};
}
/* lances por extenso de um caminho a partir de uma posição inicial */
function wordsPath(ucis,from){
 const ch=new window.Chess(from||undefined);const out=[];
 for(const u of ucis){const fen=ch.fen();const m=ch.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||undefined});if(!m)break;
  out.push((m.color==='w'?`${Math.ceil(out.length/2+.5)}. `:'')+wd(fen,u))}
 return out;
}
const numbered=(ucis,start)=>{ // “1. Peão de e2 para e4 · Peão de e7 para e5 · 2. …”
 const ch=new window.Chess(start||undefined);const out=[];
 for(const u of ucis){const fen=ch.fen();const m=ch.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||undefined});if(!m)break;
  const n=+fen.split(' ')[5];out.push((m.color==='w'?`${n}. `:out.length===0?`${n}… `:'')+wd(fen,u))}
 return out.join(' · ');
};

/* ---------- tela ---------- */
function view(tree){
 if(T.id!==tree.id||T.user!==S.user)reset(tree);
 const e=tree.entry;
 return `<div class="aca tr"><button class="lnk sm" data-tr-back>${ico('back','',14)}${esc(e.name)}</button>
  <h2 style="margin:6px 0 2px">Árvore de variantes · ${esc(e.name)}</h2>
  <p class="sm mut" style="margin:0 0 10px">Uma abertura não é uma sequência única: ela se ramifica conforme as escolhas dos dois lados. ${e.side==='w'?'Você joga de brancas.':'Você joga de pretas.'}</p>
  <div class="chips" role="group" aria-label="Modo" style="margin-bottom:12px"><button class="chip" data-tr-mode="explorar" aria-pressed="${T.mode==='explorar'}">Explorar variantes</button><button class="chip" data-tr-mode="treino" aria-pressed="${T.mode==='treino'}">Treinar respostas</button></div>
  <div class="op-grid"><div><div class="bstage"><div id="trbd"></div></div><div class="mesa-ctl" id="trctl"></div></div>
  <div class="op-side"><div id="trnote" aria-live="polite"></div><div id="trside"></div></div></div>
  <p class="sm faint" style="margin-top:12px">${limits(tree)}</p></div>`;
}
function limits(tree){
 const n=[...tree.nodes.values()].filter(x=>!x.base).length;
 return `Banco de variantes desta abertura: ${n} posições vindas do catálogo e das ordens alternativas, mais continuações da base de aberturas do Lichess (sem explicação própria). Não é uma teoria completa e não há avaliação de motor.`;
}
function after(tree){
 if(T.id!==tree.id||T.user!==S.user)reset(tree);
 const el=$('#trbd');if(!el)return;
 T.B=new LAL.Board(el,{interactive:true,flip:(T.flip!=null?T.flip:T.tree.side==='b'),label:'Tabuleiro da árvore de variantes',onMove:u=>onMove(u),onSwipe:d=>{if(T.mode==='explorar'){if(d==='prev')go(T.path.length-1);else forward()}}});
 draw();
}

/* ---------- desenho ---------- */
function draw(){
 if(!T.tree||!$('#trbd')||!T.B)return;
 document.querySelectorAll('[data-tr-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.trMode===T.mode)));
 if(T.mode==='treino')return drawDrill();
 drawExplore();
}
function note(html){const n=$('#trnote');if(n)n.innerHTML=html?`<div class="tr-note">${html}</div>`:''}

function tagsOf(e,node){
 const who=node.turn===T.tree.side?'<span class="tag g">Sua escolha</span>':'<span class="tag n">Resposta do adversário</span>';
 const k=`<span class="tag ${e.main?'g':'n'}">${esc(kindName[e.main?'principal':e.src==='catalog'?'alt':e.src==='ordem'?'ordem':'base'])}</span>`;
 const to=T.tree.nodes.get(e.to);const tr=to&&to.paths.size>=2?'<span class="tag" title="Esta posição também é alcançada por outra ordem de lances">Transposição</span>':'';
 return `${who} ${k} ${tr}`;
}
function drawExplore(){
 const c=cur();const tree=T.tree;const lastU=T.path[T.path.length-1]||null;
 const prevFen=lastU?replay(T.path.slice(0,-1)).ch.fen():null;
 const kids=c.node?TR.expand(tree,window.Chess,c.key):[];
 const arrows=[];const nx=kids.find(x=>x.main)||kids[0];if(nx&&T.sel.length===0)arrows.push([nx.uci,'b']);
 T.sel.forEach((u,i)=>arrows.push([u,i?'r':'g']));
 if(LAL.academyArrows&&lastU)for(const a of LAL.academyArrows({u:T.path},T.path.length))arrows.push(a);
 const pl=LAL.academyPlans&&LAL.academyPlans()&&LAL.academyPlans().forPath(T.id,T.path);
 T.B.set({fen:c.fen,last:lastU?[lastU.slice(0,2),lastU.slice(2,4)]:[],arrows,marks:T.marks&&pl?pl.station.squares.map(q=>q.sq):[],interactive:true,color:'both',badges:[]});
 const over=c.ch.game_over?c.ch.game_over():c.ch.isGameOver&&c.ch.isGameOver();
 /* caminho */
 const crumbs=T.path.map((u,i)=>{const before=replay(T.path.slice(0,i));const key=TR.posKey(window.Chess,before.ch.fen());const n=tree.nodes.get(key);
  const fork=n&&[...n.edges.values()].filter(x=>x.src!=='base').length>1;const m=new window.Chess(before.ch.fen()).move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||undefined});
  const num=m&&m.color==='w'?`<span class="no">${Math.ceil((i+1)/2)}.</span>`:i===0?`<span class="no">${Math.ceil((i+1)/2)}…</span>`:'';
  return `${num}<button class="${i===T.path.length-1?'on':''}${fork?' tr-fork':''}" data-tr-goto="${i+1}" ${fork?'title="Aqui existem outras opções: toque para voltar a esta posição e escolher outro ramo"':''}>${esc(wd(before.ch.fen(),u))}</button>`}).join(' ');
 const turnMine=c.ch.turn()===tree.side;
 /* transposição */
 let tp='';
 if(c.node&&c.node.paths.size>=2){const mine=T.path.join(' ');const other=[...c.node.paths].filter(p=>p!==mine);
  if(other.length)tp=`<div class="tr-tp"><b>Transposição.</b> Esta mesma posição também surge por outra ordem de lances:${other.slice(0,3).map(p=>`<br><span class="sm">${esc(numbered(p.split(' ').filter(Boolean)))}</span>`).join('')}<br><span class="sm mut">A posição é a mesma: peças, lado a jogar, direitos de roque e en passant coincidem.</span></div>`}
 /* opções */
 let opts;
 if(over)opts=`<p class="mut">A partida terminou nesta posição.</p>`;
 else if(!c.node)opts=`<p class="mut">Esta posição está fora do banco de variantes: nenhuma linha estudada passa por aqui. Você pode continuar jogando os dois lados para testar uma ideia, ou voltar.</p>`;
 else if(!kids.length)opts=`<p class="mut">As linhas estudadas terminam aqui. Daqui em diante há muitos caminhos; use o tabuleiro para testar o seu plano.</p>`;
 else opts=`<ul class="tr-opts">${kids.map(e=>{const nm=e.src==='base'?e.baseName:e.ends[0];const sel=T.sel.includes(e.uci);
   return `<li class="tr-opt"><button class="lrow" data-tr-go="${esc(e.uci)}"><span><b>${esc(wd(c.fen,e.uci))}</b> ${tagsOf(e,c.node)}${nm?`<span class="sm faint" style="display:block">${esc(nm)}${e.src==='catalog'&&e.lines.length>1?` · ${e.lines.length} linhas`:''}${e.src==='ordem'&&e.note?` · ${esc(e.note)}`:''}</span>`:''}</span></button><button class="chip" data-tr-cmp="${esc(e.uci)}" aria-pressed="${sel}" aria-label="Comparar ${esc(wd(c.fen,e.uci))}">Comparar</button></li>`}).join('')}</ul>`;
 const who=over?'':turnMine?'Sua vez de escolher.':'O adversário escolhe.';
 const head=T.path.length?`Depois de ${esc(wd(prevFen,lastU))}. ${who}`:`Posição inicial. ${who}`;
 /* lição da fase 2 para o último lance */
 const lesson=LAL.academyPanel&&T.path.length?LAL.academyPanel({u:T.path},T.path.length,T.path.length,{noctl:true}):'';
 $('#trside').innerHTML=`<div class="tr-head"><b>${head}</b></div>${T.path.length?`<p class="op-moves tr-path" id="trpath">${crumbs}</p>`:''}${tp}
  <h3 class="tr-h">${kids.length?'Opções nesta posição':'Opções'}</h3>${opts}
  ${T.sel.length===2?compareHTML(c):T.sel.length===1?'<p class="sm mut">Escolha mais uma resposta em “Comparar” para ver as duas lado a lado.</p>':kids.length>1?'<p class="sm mut">Dica: use “Comparar” em duas respostas para ver onde as variantes se separam.</p>':''}
  ${LAL.openingPlanPanel?`<div class="tr-plan">${LAL.openingPlanPanel(T.id,T.path,{marks:T.marks})}</div>`:''}
  ${lesson?`<div class="tr-lesson">${lesson}</div>`:''}
  ${linesCompareHTML()}`;
 $('#trctl').innerHTML=`<div class="ctl-g"><button class="icon-btn" data-tr-nav="first" aria-label="Início" ${T.path.length?'':'disabled'}>${ico('first')}</button><button class="icon-btn" data-tr-nav="prev" aria-label="Voltar um lance" ${T.path.length?'':'disabled'}>${ico('prev')}</button><button class="icon-btn" data-tr-nav="next" aria-label="Seguir o ramo principal" ${nx&&!over?'':'disabled'}>${ico('next')}</button></div><button class="btn ghost sm" data-tr-flip>Virar o tabuleiro</button>`;
}

/* ---------- comparação ---------- */
function branchInfo(c,u){
 const e=c.node.edges.get(u);const cont=TR.continuation(T.tree,c.key,u,8);
 const goal=LAL.academyLessonText&&LAL.academyLessonText(c.fen,u,'goal');const reply=LAL.academyLessonText&&LAL.academyLessonText(c.fen,u,'reply');
 return {e,cont,goal,reply,words:numbered(cont,c.fen)};
}
function compareHTML(c){
 if(!c.node||T.sel.length<2)return '';
 const [A,B]=T.sel.map(u=>branchInfo(c,u));if(!A.e||!B.e)return '';
 const dv=TR.divergence(window.Chess,[...T.path,...A.cont],[...T.path,...B.cont]);
 const col=(X,u,t)=>`<div class="tr-col"><h4>${esc(wd(c.fen,u))}</h4><p class="sm mut">${esc(X.e.src==='base'?(X.e.baseName||'Base de aberturas'):X.e.ends[0]||'')}</p>
  <p><b>Ideia:</b> ${X.goal?esc(X.goal):'<span class="mut">explicação ainda não disponível</span>'}</p>
  ${X.reply?`<p class="sm"><b>O que o adversário pretende:</b> ${esc(X.reply)}</p>`:''}
  <p class="sm"><b>Continua assim:</b> ${esc(X.words)||'—'}</p></div>`;
 const where=T.path.length?`depois de ${esc(numbered(T.path))}`:'na posição inicial';
 return `<div class="tr-cmp" role="region" aria-label="Comparação de duas respostas"><h3 class="tr-h">Comparar duas respostas</h3>
  <p class="sm">As variantes se separam aqui: ${where}. ${A.e&&dv.aNext?`A segue com ${esc(wd(c.fen,dv.aNext))}, B com ${esc(wd(c.fen,dv.bNext))}.`:''}</p>
  <div class="tr-cols">${col(A,T.sel[0],'A')}${col(B,T.sel[1],'B')}</div>
  <p class="sm mut">${dv.rejoin?`Nas linhas mostradas as duas voltam à mesma posição (transposição): depois de ${dv.rejoin.ia} e ${dv.rejoin.ib} lances.`:'Nas linhas mostradas as duas não voltam à mesma posição.'}</p></div>`;
}
/* comparação de duas linhas do catálogo: ponto de separação */
function linesCompareHTML(){
 const L=T.tree.entry.lines;if(L.length<2)return '';
 const cl=T.cl||[L[0].id,L[1].id];const [a,b]=cl.map(id=>L.find(l=>l.id===id)||L[0]);
 const dv=TR.divergence(window.Chess,a.u,b.u);
 const ch=new window.Chess();for(const u of dv.common)ch.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||undefined});const fen=ch.fen();
 const sel=(w,v)=>`<label class="sm">${w}<select data-tr-ln="${w==='A'?0:1}">${L.map(l=>`<option value="${esc(l.id)}"${l.id===v.id?' selected':''}>${esc(l.name)}</option>`).join('')}</select></label>`;
 return `<details class="aca-det tr-lines"${T.linesOpen?' open':''}><summary data-tr-linesum>Onde duas linhas do catálogo se separam</summary><div class="aca-det-b">
  <div class="tr-sel">${sel('A',a)}${sel('B',b)}</div>
  ${a.id===b.id?'<p class="sm mut">Escolha duas linhas diferentes.</p>':`<p class="sm">${dv.common.length?`As duas começam iguais: ${esc(numbered(dv.common))}.`:'As duas começam diferentes.'}
  ${dv.aNext&&dv.bNext?` Elas se separam ${dv.common.length?'depois deste lance':'no primeiro lance'}: A joga ${esc(wd(fen,dv.aNext))} e B joga ${esc(wd(fen,dv.bNext))}.`:' Uma linha é o começo da outra.'}</p>
  <p class="sm mut">${dv.rejoin?'Depois de se separarem, as duas voltam à mesma posição (transposição).':'As linhas não voltam à mesma posição.'}</p>
  <button class="btn ghost sm" data-tr-goline="${dv.common.join(' ')}">Ver o ponto de separação no tabuleiro</button>`}</div></details>`;
}

/* ---------- interação (explorar) ---------- */
function go(n){T.path=T.path.slice(0,Math.max(0,n));T.sel=[];T.note=null;note('');draw()}
function step(u){
 const c=cur();const cls=TR.classify(T.tree,window.Chess,c.fen,u);if(cls.kind==='ilegal')return false;
 T.path.push(u);T.sel=[];
 if(cls.kind==='transp'||cls.kind==='ordem'){const n2=T.tree.nodes.get(cls.toKey||cls.edge.to);note(cls.kind==='transp'?`<b>Transposição.</b> Este lance leva a uma posição que o banco de variantes já conhece, por outra ordem de lances.`:`<b>Outra ordem de lances.</b> ${esc(cls.edge.note||'')}`)}
 else if(cls.kind==='livre')note(`<b>Fora do banco de variantes.</b> Este lance é legal, mas nenhuma linha estudada passa por aqui. Isso não quer dizer que seja um erro: só não há explicação para ele.${cls.hang?` Atenção: o adversário pode capturar ${esc(pieceName(cls.hang.piece))} em ${cls.hang.sq}${cls.hang.recapture?', mas há recaptura':' sem recaptura'}.`:''}`);
 else note('');
 return true;
}
const PN={p:'um peão',n:'um cavalo',b:'um bispo',r:'uma torre',q:'a dama',k:'o rei'};
const pieceName=p=>PN[p]||'uma peça';
function forward(){const c=cur();if(!c.node)return;const k=TR.expand(T.tree,window.Chess,c.key);const e=k.find(x=>x.main)||k[0];if(e){step(e.uci);draw()}}
function onMove(u){
 if(T.mode==='explorar'){if(!step(u.length>5?u.slice(0,5):u)){draw();return}draw();return}
 if(T.mode==='treino')answer(u);
}

/* ---------- treino de respostas ---------- */
function exList(){return TR.exercises(T.tree)}
function pickEx(){
 const L=exList();if(!L.length)return null;const D=T.drill;D.seen=D.seen||new Set();
 let pool=L.filter(x=>!D.seen.has(x.key));if(!pool.length){D.seen.clear();pool=L}
 const x=pool[Math.floor(Math.random()*pool.length)];D.seen.add(x.key);return x;
}
function startDrill(ex){
 T.drill=T.drill||{seen:new Set()};const D=T.drill;D.ex=ex||pickEx();D.res=null;D.hint=false;D.show=false;D.tries=0;
}
function stat(k){const a=ST();const d=a.dr[T.id]=a.dr[T.id]||{n:0,p:0,a:0,l:0,t:0};d.n++;d[k]++;d.last=Date.now();save()}
function answer(u){
 const D=T.drill;if(!D||!D.ex||D.res)return;
 const cls=TR.classify(T.tree,window.Chess,D.ex.fen,u.slice(0,5));if(cls.kind==='ilegal'){drawDrill();return}
 D.res={u,cls};D.tries++;
 stat(cls.kind==='principal'?'p':cls.kind==='livre'?'l':cls.kind==='transp'?'t':'a');
 drawDrill();
}
const goalOf=(fen,u)=>LAL.academyLessonText&&LAL.academyLessonText(fen,u,'goal');
const ideaOf=(fen,u)=>LAL.academyLessonText&&LAL.academyLessonText(fen,u,'idea');
function feedback(D){
 const {ex,res}=D;const c=res.cls;const w=wd(ex.fen,res.u);const P=ex.principal;const wP=wd(ex.fen,P.uci);
 const gP=goalOf(ex.fen,P.uci),iP=ideaOf(ex.fen,P.uci),gU=goalOf(ex.fen,res.u);
 const lineName=c.edge&&(c.edge.ends[0]||c.edge.baseName);
 let title,mood,body=[];
 if(c.kind==='principal'){title='Lance principal';mood='ok';body.push(`${esc(w)} é o lance principal desta posição.`);if(gP)body.push(`<b>Ideia:</b> ${esc(gP)}`)}
 else if(c.kind==='alt'){title='Alternativa aceitável';mood='ok';body.push(`${esc(w)} também faz parte do repertório${lineName?` (${esc(lineName)})`:''}. Não é um erro: é outra forma de jogar esta posição.`);
  if(gU)body.push(`<b>Ideia do seu lance:</b> ${esc(gU)}`);body.push(`O lance principal seria ${esc(wP)}.${gP?` <b>Ideia:</b> ${esc(gP)}`:''}`)}
 else if(c.kind==='ordem'){title='Outra ordem de lances';mood='ok';body.push(`${esc(w)} chega às mesmas posições do repertório por uma ordem diferente. ${esc(c.edge.note||'')}`);body.push(`O lance principal seria ${esc(wP)}.${gP?` <b>Ideia:</b> ${esc(gP)}`:''}`)}
 else if(c.kind==='base'){title='Conhecido na teoria';mood='ok';body.push(`${esc(w)} aparece na base de aberturas do Lichess${lineName?` (${esc(lineName)})`:''}, mas não é uma das linhas ensinadas aqui. Aceito como alternativa; não há explicação própria para ele.`);body.push(`O lance principal seria ${esc(wP)}.${gP?` <b>Ideia:</b> ${esc(gP)}`:''}`)}
 else if(c.kind==='transp'){title='Transposição';mood='ok';body.push(`${esc(w)} leva a uma posição que o repertório já conhece, por outra ordem de lances. Aceito.`);body.push(`O lance principal seria ${esc(wP)}.${gP?` <b>Ideia:</b> ${esc(gP)}`:''}`)}
 else{title='Lance válido, fora do repertório';mood='neutro';
  body.push(`${esc(w)} é um lance legal, mas nenhuma linha estudada passa por ele. <b>Isso não o torna um erro</b>: o aplicativo não tem avaliação de motor nem explicação própria para este lance.`);
  if(c.hang)body.push(`<b>Atenção tática:</b> depois dele o adversário pode capturar ${esc(pieceName(c.hang.piece))} em ${c.hang.sq}${c.hang.recapture?`; há recaptura, mas a troca (peça de valor ${TR.VAL[c.hang.by]} por ${TR.VAL[c.hang.piece]}) não compensa`:' sem que você recapture'}.`);
  body.push(`O lance principal do repertório é ${esc(wP)}.${gP?` <b>Ideia:</b> ${esc(gP)}`:''}${iP?` <span class="sm mut">${esc(iP)}</span>`:''}`);
  const f=LAL.academyFacts&&LAL.academyFacts(ex.fen,res.u);if(f)body.push(`<span class="sm mut">O que o seu lance faz no tabuleiro (calculado):</span>${f}`)}
 if(c.kind!=='livre'&&c.kind!=='principal'&&c.hang)body.push(`<span class="sm mut">Repare: o adversário pode capturar ${esc(pieceName(c.hang.piece))} em ${c.hang.sq}. Em gambitos isso é intencional: o material é dado em troca de desenvolvimento ou ataque.</span>`);
 return {title,mood,html:body.map(x=>`<p>${x}</p>`).join('')};
}
function drawDrill(){
 const D=T.drill&&T.drill.ex?T.drill:(startDrill(),T.drill);
 if(!D.ex){$('#trside').innerHTML='<p class="mut">Esta abertura ainda não tem posições para treinar.</p>';return}
 const ex=D.ex,tree=T.tree;const arrows=[];
 if(D.res){arrows.push([D.res.u.slice(0,4),D.res.cls.kind==='livre'?'r':'g']);if(D.res.cls.kind!=='principal')arrows.push([ex.principal.uci,'b'])}
 else if(D.show)arrows.push([ex.principal.uci,'b']);
 const shownFen=ex.fen;
 T.B.set({fen:shownFen,last:[],arrows,interactive:!D.res,color:tree.side,badges:[]});
 const st=ST().dr[T.id]||{n:0,p:0,a:0,l:0,t:0};
 const ctx=ex.path.length?`Chegamos aqui com: ${esc(numbered(ex.path))}.`:'Posição inicial.';
 const gP=goalOf(ex.fen,ex.principal.uci);
 let panel;
 if(!D.res){
  panel=`<div class="tr-q"><h3 class="tr-h">Qual lance você joga?</h3><p>${ctx}</p><p>É a sua vez (${tree.side==='w'?'brancas':'pretas'}). Jogue no tabuleiro o lance que você escolheria nesta posição.</p>
   ${D.hint?`<p class="tr-hint"><b>Dica:</b> ${gP?esc(gP):'a explicação desta posição ainda não está disponível.'}</p>`:''}
   <p class="sm mut">Mais de um lance pode ser aceito: há ${ex.accepted.length} ${ex.accepted.length>1?'opções':'opção'} no repertório nesta posição.</p></div>`;
  $('#trctl').innerHTML=`<button class="btn ghost sm" data-tr-hint>${D.hint?'Esconder a dica':'Dica'}</button><button class="btn ghost sm" data-tr-show>${D.show?'Esconder o lance':'Mostrar o lance principal'}</button><button class="btn ghost sm" data-tr-skip>Pular</button>`;
 }else{
  const F=feedback(D);
  panel=`<div class="tr-fb ${F.mood}" role="status"><h3 class="tr-h">${esc(F.title)}</h3>${F.html}</div>`;
  const cont=D.res.cls.kind!=='principal';
  $('#trctl').innerHTML=`<button class="btn pri" data-tr-next>Próxima posição</button>${cont?`<button class="btn ghost sm" data-tr-cont>Continuar estudando esta linha</button>`:`<button class="btn ghost sm" data-tr-cont>Ver esta linha na árvore</button>`}${D.res.cls.kind!=='principal'?'<button class="btn ghost sm" data-tr-retry>Tentar outro lance</button>':''}`;
 }
 $('#trside').innerHTML=`${panel}<p class="sm faint" style="margin-top:12px">Seu histórico nesta abertura: ${st.n} ${st.n===1?'tentativa':'tentativas'}${st.n?` · ${st.p} no lance principal · ${st.a+st.t} em alternativas ou transposições · ${st.l} fora do repertório`:''}.</p>`;
}

/* ---------- eventos ---------- */
document.addEventListener('click',e=>{
 if(!S.ui.acaTree||!T.tree)return;const t=e.target;if(!t.closest)return;let b;
 if(t.closest('[data-tr-back]')){S.ui.acaTree=null;LAL.render();window.scrollTo(0,0);return}
 if(b=t.closest('[data-tr-mode]')){T.mode=b.dataset.trMode;if(T.mode==='treino'&&(!T.drill||!T.drill.ex))startDrill();note('');after(T.tree);return}
 if(b=t.closest('[data-tr-go]')){step(b.dataset.trGo);draw();return}
 if(b=t.closest('[data-tr-cmp]')){const u=b.dataset.trCmp;T.sel=T.sel.includes(u)?T.sel.filter(x=>x!==u):[...T.sel,u].slice(-2);draw();return}
 if(b=t.closest('[data-tr-goto]')){go(+b.dataset.trGoto);return}
 if(b=t.closest('[data-tr-nav]')){const k=b.dataset.trNav;if(k==='first')go(0);else if(k==='prev')go(T.path.length-1);else{forward()}return}
 if(t.closest('[data-tr-flip]')){T.flip=!(T.flip!=null?T.flip:T.tree.side==='b');after(T.tree);return}
 if(b=t.closest('[data-tr-goline]')){T.path=b.dataset.trGoline.split(' ').filter(Boolean);T.sel=[];note('');draw();return}
 if(t.closest('[data-pl-marks]')){T.marks=!T.marks;draw();return}
 if(b=t.closest('[data-pl-demo]')){const f=LAL.academyPlans().forPath(T.id,T.path);if(f){const base=f.station.ctx.ucis,dm=f.station.ctx['demo'+b.dataset.plDemo];T.path=[...base,...dm];T.sel=[];draw();note('<b>Exemplo de execução do plano.</b> Estes lances mostram como o plano pode ser realizado; o adversário pode escolher outro caminho.')}return}
 if(t.closest('[data-tr-linesum]')){T.linesOpen=!T.linesOpen;e.preventDefault();draw();return}
 if(t.closest('[data-tr-hint]')){T.drill.hint=!T.drill.hint;drawDrill();return}
 if(t.closest('[data-tr-show]')){T.drill.show=!T.drill.show;drawDrill();return}
 if(t.closest('[data-tr-skip],[data-tr-next]')){startDrill();drawDrill();return}
 if(t.closest('[data-tr-retry]')){T.drill.res=null;drawDrill();return}
 if(t.closest('[data-tr-cont]')){const D=T.drill;const u=D.res.u.slice(0,5);T.path=[...D.ex.path,u];T.sel=[];T.mode='explorar';note(D.res.cls.kind==='livre'?'<b>Linha alternativa.</b> Você está explorando o seu lance: continue jogando os dois lados.':'');after(T.tree);return}
},true);
document.addEventListener('change',e=>{
 const s=e.target.closest&&e.target.closest('[data-tr-ln]');if(!s||!T.tree)return;
 const L=T.tree.entry.lines;T.cl=T.cl||[L[0].id,L[1].id];T.cl[+s.dataset.trLn]=s.value;T.linesOpen=true;draw();
});

LAL.treeOpenAt=(id,ucis)=>{T.pendingPath=ucis;T.id=null;S.ui.acaEntry=id;S.ui.acaTree=id;LAL.render();window.scrollTo(0,0)};
Object.assign(LAL,{treeView:view,treeAfter:after,treeDraw:draw,_tree:{T,exList,startDrill,answer,drawDrill,step,cur}});
}
