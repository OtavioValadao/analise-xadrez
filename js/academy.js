'use strict';
/* Lance a Lance · Academia de Aberturas (Treino › Aberturas)
   Estuda aberturas e defesas sem precisar tê-las jogado. Reaproveita o que já existe:
   - catálogo global: data/opening-curriculum.json + js/opening-catalog.js (igual para todos, sem dados de usuário);
   - base de nomes e lances: data/openings.json, carregada por js/openings.js (cada linha do catálogo é ligada à
     posição nomeada mais profunda da base, que é o que o estudo e o treino da linha usam);
   - estudo e treino da linha: o de js/openings.js (tabuleiro, continuações, experimentar, treinar).
   Dados por usuário (isolados pela chave ":usuário" do IndexedDB):
   - S.acab  = {seen:{entrada:data}, f:{filtros}}  progresso e preferências da Academia (kvU 'acab');
   - S.rep   = execuções de treino por linha (as mesmas do repertório pessoal; é o histórico de treinamento);
   - o repertório pessoal continua sendo calculado das partidas do usuário (LAL.repertoire) e não é gravado aqui. */
{
const {S,esc,ico,kvU}=LAL;
const C=window.LALCatalog,LS=window.LALLessons;
let LES=null,ORD=null,TREES=null,PLJ=null,GMJ=null,PLANS=null,GAMES=null,ERJ=null,ACTX=null;/* lições pedagógicas (opcional): se não carregarem, o painel diz “ainda não disponível” */
let CAT=null,loading=null,failed=false;

/* ---------- carga ---------- */
function load(){
 if(CAT)return Promise.resolve(CAT);
 if(!loading)loading=Promise.all([fetch('data/opening-curriculum.json').then(r=>{if(!r.ok)throw new Error('HTTP '+r.status);return r.json()}),LAL.openingsLoad(),
   fetch('data/opening-lessons.json').then(r=>r.ok?r.json():null).catch(()=>null),
   fetch('data/opening-orders.json').then(r=>r.ok?r.json():null).catch(()=>null),
   fetch('data/opening-plans.json').then(r=>r.ok?r.json():null).catch(()=>null),
   fetch('data/model-games.json').then(r=>r.ok?r.json():null).catch(()=>null),
   fetch('data/opening-errors.json').then(r=>r.ok?r.json():null).catch(()=>null),
   LAL.modelsLoad?LAL.modelsLoad().catch(()=>null):null])
  .then(([j,,lj,oj,pj,gj,ej])=>{ERJ=ej;ACTX=null;CAT=C.build(j,{Chess:window.Chess});ORD=oj&&oj.orders||[];TREES=null;PLJ=pj;GMJ=gj;PLANS=null;GAMES=null;try{LES=lj&&LS?LS.build(lj,{Chess:window.Chess}):null}catch(e){LES=null}BASE.clear();failed=false;return CAT}).catch(e=>{loading=null;failed=true;throw e});
 return loading;
}
function ensure(){if(!CAT&&!loading&&!failed)load().then(()=>{if(inAcademy())LAL.render()}).catch(()=>{if(inAcademy())LAL.render()})}
const inAcademy=()=>S.route.v==='treino'&&S.ui.tsub==='aberturas';

/* árvores de variantes (fase 3): montadas uma vez, a partir do catálogo e das ordens alternativas */
function trees(){
 if(TREES||!CAT||!window.LALTree)return TREES;
 const db=LAL._opdb&&LAL._opdb();const base=db?db.lines.map(l=>({n:l.n,e:l.e,us:l.us||l.u.join(' ')})):null;
 try{TREES=window.LALTree.build(CAT,{Chess:window.Chess,orders:ORD||[],base})}catch(e){TREES=null}
 return TREES;
}
/* planos por posição e partidas-modelo (fase 4): montados uma vez, validados com o chess.js; falha → seção some, nada quebra */
function plans(){
 if(PLANS||!PLJ||!window.LALPlans||!trees())return PLANS;
 try{PLANS=window.LALPlans.build(PLJ,{Chess:window.Chess,Tree:window.LALTree})}catch(e){PLANS=null}
 return PLANS;
}
function games(){
 if(GAMES||!GMJ||!window.LALPlans||!trees()||!LAL._mddb||!LAL._mddb())return GAMES;
 try{GAMES=window.LALPlans.buildGames(GMJ,{Chess:window.Chess,Tree:window.LALTree,trees:trees(),games:LAL._mddb().games,cat:CAT})}catch(e){GAMES=null}
 return GAMES;
}
/* contexto do treino adaptativo (fase 5): árvores, planos, lições, partidas e erros. Sem árvores não há treino; o resto é opcional */
function adaptCtx(){
 if(ACTX)return ACTX;const T=trees();if(!T||!window.LALAdapt)return null;
 const P=plans(),G=games();let errors=ERJ;
 try{if(errors&&P&&window.LALAdapt.checkErrors(errors,P).length)errors={stations:Object.fromEntries(Object.entries(errors.stations||{}).filter(([id,v])=>!window.LALAdapt.checkErrors({stations:{[id]:v}},P).length))}}catch(e){errors=null}
 ACTX={Chess:window.Chess,Tree:window.LALTree,trees:T,cat:CAT,plans:P,games:G,lessons:LES,errors:P?errors:null,words:(fen,u)=>LAL.wordsU(fen,u)};return ACTX;
}
/* ---------- ligação com a base de aberturas ---------- */
const BASE=new Map();
/* posição nomeada mais profunda da linha (a partir do 3º lance, para não cair em “King's Pawn Game”) */
function baseOf(l){
 if(BASE.has(l.id))return BASE.get(l.id);
 const DB=LAL._opdb&&LAL._opdb();let r=null;
 if(DB&&l.u){try{const ch=new window.Chess();let best=null;l.u.forEach((u,i)=>{ch.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||undefined});if(i>=2){const b=DB.byK.get(LAL.openingKey(ch.fen()));if(b)best={line:b,exact:i===l.u.length-1}}});r=best}catch(e){r=null}}
 BASE.set(l.id,r);return r;
}
const stateOf=l=>{const b=baseOf(l);return b?LAL.openingMastery(b.line).st:'novo'};

/* ---------- estado por usuário ---------- */
const ST=()=>S.acab=S.acab&&S.acab.v?S.acab:{v:1,seen:{},f:{}};
const save=()=>kvU('acab',S.acab);
/* ao trocar de usuário o estado de tela recomeça das preferências dele */
function sync(){
 if(S.ui.acaUser===S.user)return;S.ui.acaUser=S.user;const f=ST().f||{};
 Object.assign(S.ui,{acaQ:'',acaSide:f.side||'all',acaVs:f.vs||'all',acaCat:f.cat||'all',acaKind:f.kind||'all',acaEntry:null,acaHl:null,acaTree:null,acaGames:false,acaGame:null,acaAd:null,acaRp:null});
 if(S.ui.acaFrom){S.ui.acaFrom=false;S.ui.opSel=null}
}
const filt=()=>({q:S.ui.acaQ||'',side:S.ui.acaSide||'all',vs:S.ui.acaVs||'all',cat:S.ui.acaCat||'all'});
function remember(){const a=ST();a.f={side:S.ui.acaSide,vs:S.ui.acaVs,cat:S.ui.acaCat,kind:S.ui.acaKind};save()}

/* ---------- telas ---------- */
/* lances por extenso (“Peão de e2 para e4”), em vez de notação algébrica */
const WORDS=new Map();const wk=k=>k+(LAL.wordsOn()?'w':'s');
function entryWords(e){
 const k=wk('e:'+e.id);if(WORDS.has(k))return WORDS.get(k);let r;
 try{const ch=new window.Chess();r=e.moves.map((t,i)=>(i%2===0?`${i/2+1}. `:'')+(LAL.wordsOn()?LAL.moveWords(ch.move(t)):ch.move(t).san)).join(LAL.wordsOn()?' · ':' ')}catch(x){r=e.movesText}
 WORDS.set(k,r);return r;
}
function words(l){
 if(WORDS.has(wk(l.id)))return WORDS.get(wk(l.id));let r;
 try{const ch=new window.Chess();r=l.u.map((u,i)=>{const m=ch.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||undefined});return (i%2===0?`${i/2+1}. `:'')+(LAL.wordsOn()?LAL.moveWords(m):m.san)}).join(LAL.wordsOn()?' · ':' ')}catch(e){r=l.san}
 WORDS.set(wk(l.id),r);return r;
}
const KT={popular:'b',classica:'g',secundaria:'n'};
const ST_TXT={novo:null,estudo:'Começando',desenv:'Em desenvolvimento',dominado:'Dominada'};
const chip=(attr,val,label,cur,n,off)=>`<button class="chip" data-${attr}="${val}" aria-pressed="${cur===val}"${off?' disabled':''}>${label}${n!=null?` <span class="faint">${n}</span>`:''}</button>`;
const sideTag=e=>e.side==='w'?'<span class="tag n"><span class="side-dot w"></span>Brancas</span>':`<span class="tag n"><span class="side-dot b"></span>Pretas · ${esc(C.VS[e.vs].toLowerCase())}</span>`;

function progTxt(e){const p=C.progress(e,stateOf);return p.trained?`${p.n} linhas · ${p.trained} treinada${p.trained>1?'s':''}${p.dominado?` · ${p.dominado} dominada${p.dominado>1?'s':''}`:''}`:`${p.n} linhas · ainda não treinada`}

function card(r){
 const e=r.entry;const seen=ST().seen[e.id];
 const hits=r.hits.slice(0,4);
 return `<li><button class="card aca-card" data-aca-open="${esc(e.id)}"><span class="aca-card-h"><b>${esc(e.name)}</b>${sideTag(e)}</span>
  <span class="sm mut">${esc(entryWords(e))} · ECO ${esc(e.eco.join('–'))}</span>
  <span class="sm faint">${progTxt(e)}${seen?'':' · nova para você'}</span>
  ${hits.length?`<span class="sm aca-hits">${r.why==='nome'||r.why==='eco'||r.why==='lances'?'Também: ':''}${hits.map(h=>esc(h.line.name)).join(' · ')}${r.hits.length>hits.length?` · +${r.hits.length-hits.length}`:''}</span>`:''}</button></li>`;
}

function body(){
 const f=filt();const res=C.search(CAT,f);const fa=C.facets(CAT,f);
 const sideRow=`<div class="chips" role="group" aria-label="Lado que você quer estudar">${chip('aca-side','all','Todas',f.side,fa.side.all)}${chip('aca-side','w','Jogando de brancas',f.side,fa.side.w)}${chip('aca-side','b','Jogando de pretas',f.side,fa.side.b)}</div>`;
 const vsRow=f.side!=='w'?`<div class="chips" role="group" aria-label="Tipo de defesa">${chip('aca-vs','all','Qualquer ataque',f.vs,fa.vs.all)}${Object.entries(C.VS).map(([k,n])=>chip('aca-vs',k,n,f.vs,fa.vs[k],!fa.vs[k]&&f.vs!==k)).join('')}</div>`:'';
 const catRow=`<div class="chips" role="group" aria-label="Categoria">${chip('aca-cat','all','Todas as categorias',f.cat,fa.cat.all)}${Object.entries(C.CATS).map(([k,n])=>chip('aca-cat',k,n,f.cat,fa.cat[k],!fa.cat[k]&&f.cat!==k)).join('')}</div>`;
 const secs=C.sections(res);
 const list=!res.length?`<div class="card empty"><h3>Nada encontrado</h3><p>Nenhuma abertura combina com “${esc(f.q)}” e estes filtros. Tente o nome (siciliana), o código ECO (B90), os lances (e4 c5) ou limpe os filtros.</p><button class="btn" data-aca-clear>Limpar busca e filtros</button></div>`
  :secs.map(s=>`<section class="aca-sec" aria-label="${esc(s.title)}"><h2 class="aca-h"><span class="side-dot ${s.key}"></span>${esc(s.title)}</h2><p class="sm mut" style="margin:0 0 10px">${esc(s.note)}</p>${s.groups.map(g=>`<h3 class="aca-g">${esc(g.title)}</h3><ul class="aca-list">${g.items.map(card).join('')}</ul>`).join('')}</section>`).join('');
 return `<div class="aca-filters">${sideRow}${vsRow}${catRow}</div><p class="sm mut" id="acaN" aria-live="polite">${res.length} ${res.length===1?'abertura':'aberturas'}${f.q?` para “${esc(f.q)}”`:''}</p>${list}`;
}
function home(){
 return `<div class="aca"><div class="aca-search"><label class="lb" for="acaQ">Buscar abertura, defesa, código ECO ou lances</label><input class="f" id="acaQ" type="search" value="${esc(S.ui.acaQ||'')}" placeholder="ex.: siciliana, B90, e4 c5" autocomplete="off" autocapitalize="none" spellcheck="false" enterkeyhint="search"></div>
 ${adaptCtx()&&LAL.rpView?`<p style="margin:0 0 12px"><button class="btn pri sm" data-aca-rp="rep">Repertório pessoal</button> <button class="btn sm" data-aca-rp="rec">Recomendações</button> <button class="btn sm" data-aca-rp="evo">Evolução por abertura</button> <span class="sm mut">Escolha o que jogar e estudar e compare com as suas partidas.</span></p>`:''}
 ${adaptCtx()?`<p style="margin:0 0 12px"><button class="btn pri sm" data-aca-ad="">Treino adaptativo</button> <span class="sm mut">Exercícios que se ajustam ao seu desempenho, com revisão espaçada e indicadores por abertura.</span></p>`:''}
 ${games()&&games().list.length?`<p style="margin:0 0 12px"><button class="btn ghost sm" data-aca-games-of="">Partidas-modelo (${games().list.length})</button> <span class="sm mut">Partidas de jogadores fortes por abertura, variante, jogador, época, tema e dificuldade.</span></p>`:''}
 <div id="acaBody">${body()}</div>
 <p class="sm faint" style="margin-top:14px">O catálogo é o mesmo para todos e não depende das suas partidas. Seu progresso fica salvo só neste usuário, neste aparelho. Nomes e lances conferidos com a <a href="${esc((LAL.openingsMeta()||{}).url||'#')}" target="_blank" rel="noopener">base de aberturas do Lichess</a> (CC0).</p></div>`;
}

function lineRow(e,l){
 const b=baseOf(l);const st=b?LAL.openingMastery(b.line).st:'novo';const hl=S.ui.acaHl===l.id;
 const main=`<span class="aca-ln"><b>${esc(l.name)}</b><span class="sm mut aca-san" title="${esc(l.san)}">${esc(words(l))}</span>${l.note?`<span class="sm faint">${esc(l.note)}</span>`:''}</span>
  <span class="aca-tags"><span class="tag ${KT[l.kind]==='n'?'n':KT[l.kind]==='g'?'g':'b'}">${esc(C.KINDS[l.kind])}</span>${l.eco?`<span class="tag n">${esc(l.eco)}</span>`:''}${ST_TXT[st]?`<span class="tag ${st==='dominado'?'g':''}"${st==='dominado'?'':' style="color:var(--warn)"'}>${ST_TXT[st]}</span>`:''}</span>`;
 return `<li style="padding-left:${Math.min(l.depth,3)*14}px" class="${hl?'aca-hl':''}">${b?`<button class="lrow aca-row" data-op="${esc(b.line.k)}" data-opc="${e.side}" data-op-from="academia" aria-label="Estudar ${esc(l.name)}">${main}</button>`:`<div class="lrow aca-row" aria-disabled="true">${main}</div>`}${b&&!b.exact?`<span class="sm faint aca-base">Estuda até: ${esc(b.line.n)}</span>`:''}</li>`;
}
function adaptSection(e){
 if(!adaptCtx())return '';
 return `<p style="margin:10px 0"><button class="btn pri sm" data-aca-ad="${esc(e.id)}">Treinar esta abertura de forma adaptativa</button></p>`;
}
function planSection(e){
 const P=plans();const L=P?P.byEntry(e.id):[];if(!L.length)return '';
 return `<details class="sheet aca-plans-sec" open><summary><b>Planos estratégicos</b><span class="sm mut">${L.length} posições-chave</span></summary>
  <p class="sm mut" style="margin:6px 0">Cada plano vale para uma posição e muda quando a posição muda. Toque para ver na árvore, com o tabuleiro.</p>
  <ul class="op-list">${L.map(s=>`<li><button class="lrow" data-aca-plan="${esc(s.id)}"><span><b>${esc(s.title)}</b><span class="sm faint" style="display:block">${esc(s.when)}</span></span></button></li>`).join('')}</ul></details>`;
}
function gameSection(e){
 const G=games();const L=G?G.byEntry(e.id):[];if(!L.length)return '';
 return `<details class="sheet aca-games-sec" open><summary><b>Partidas-modelo</b><span class="sm mut">${L.length}</span></summary>
  <p class="sm mut" style="margin:6px 0">Partidas de jogadores fortes nesta abertura, com pausas para você decidir.</p>
  <ul class="op-list">${L.slice(0,4).map(x=>`<li><button class="lrow" data-aca-game="${esc(x.id)}"><span><b>${esc(x.g.h.White.split(' ').pop())} – ${esc(x.g.h.Black.split(' ').pop())}</b> <span class="sm faint">${x.g.year||''} · ${esc(window.LALPlans.DIFF[x.diff])}</span><span class="sm mut" style="display:block">${esc(x.variant?x.variant.name:x.lineName||'')} · ${x.moments.length} pausas</span></span></button></li>`).join('')}</ul>
  <button class="btn ghost sm" data-aca-games-of="${esc(e.id)}" style="margin-top:6px">Ver todas as partidas-modelo</button></details>`;
}
function entryView(e){
 const a=ST();if(!a.seen[e.id]){a.seen[e.id]=Date.now();save()}
 const L=C.entryLines(e,S.ui.acaKind);const kinds=['all',...Object.keys(C.KINDS)];
 const sec=(k,g,note)=>`<section class="aca-sec"><h3 class="aca-g">${esc(g.title)}</h3><p class="sm mut" style="margin:0 0 6px">${note}</p>${g.lines.length?`<ul class="aca-lines">${g.lines.map(l=>lineRow(e,l)).join('')}</ul>`:`<p class="sm faint">Nenhuma linha com este filtro.</p>`}</section>`;
 const side=e.side==='w'?`<p class="aca-side w"><span class="side-dot w"></span><span><b>Você joga de brancas.</b> Aqui você aprende a jogar esta abertura e o que fazer contra as respostas das pretas.</span></p>`
  :`<p class="aca-side b"><span class="side-dot b"></span><span><b>Você joga de pretas</b>, defendendo-se de ${e.vs==='e4'?'1.e4':e.vs==='d4'?'1.d4':'outras primeiras jogadas'}. Aqui você aprende a defesa e o que fazer contra as respostas das brancas.</span></p>`;
 const other=e.side==='w'?`Para aprender a enfrentar esta abertura de pretas, procure a defesa correspondente em <button class="lnk sm" data-aca-goside="b">Jogando de pretas</button>.`:`Para aprender a jogar do outro lado, procure a abertura em <button class="lnk sm" data-aca-goside="w">Jogando de brancas</button>.`;
 return `<div class="aca"><button class="lnk sm" data-aca-back>${ico('back','',14)}Academia de Aberturas</button>
  <h2 style="margin:6px 0 2px">${esc(e.name)}</h2><p class="sm mut" style="margin:0 0 10px">${esc(entryWords(e))} · ECO ${esc(e.eco.join('–'))} · ${esc({iniciante:'nível iniciante',intermediario:'nível intermediário',avancado:'nível avançado'}[e.level]||'')}</p>
  ${side}<p style="margin:0 0 10px">${esc(e.summary)}</p>
  ${LES&&LES.entries.get(e.id)?`<details class="sheet aca-understand" open><summary><b>Entenda a abertura</b></summary>${lvChips()}<div id="acaOv">${entryLesson(e.id)}</div></details>`:''}
  <details class="sheet" open><summary><b>Ideias principais</b></summary><ul class="aca-ideas">${(e.ideas||[]).map(i=>`<li>${esc(i)}</li>`).join('')}</ul></details>
  ${trees()&&trees().get(e.id)?`<div class="aca-treebtn"><button class="btn pri" data-aca-tree="${esc(e.id)}">Árvore de variantes</button><span class="sm mut">Explore as ramificações, compare respostas e treine o que jogar em cada posição.</span></div>`:''}
  ${adaptSection(e)}${planSection(e)}${gameSection(e)}
  <p class="sm mut" style="margin:10px 0">${progTxt(e)}. Toque numa linha para ver no tabuleiro, explorar e treinar.</p>
  <div class="chips" role="group" aria-label="Tipo de linha" style="margin-bottom:12px">${kinds.map(k=>chip('aca-kind',k,k==='all'?'Todas':C.KINDS[k],S.ui.acaKind||'all')).join('')}</div>
  ${sec('own',L.own,e.side==='w'?'Sistemas de desenvolvimento e variantes que você escolhe jogar.':'Estruturas e variantes que você escolhe jogar de pretas.')}
  ${sec('reply',L.reply,e.side==='w'?'O que as pretas podem responder, e como você continua.':'O que as brancas podem fazer contra a sua defesa, e como você continua.')}
  <p class="sm faint" style="margin-top:12px">${other}</p></div>`;
}

function view(){
 sync();ensure();
 if(failed)return `<div class="card empty"><h3>A Academia de Aberturas não carregou</h3><p>Verifique a conexão e tente de novo. Seus dados continuam salvos.</p><button class="btn pri" data-aca-retry>Tentar de novo</button></div>`;
 if(!CAT)return `<div class="card empty"><h3>Carregando a Academia de Aberturas…</h3><p>Na primeira vez são cerca de 100 KB. Depois fica guardada para uso offline.</p></div>`;
 if(S.ui.acaFrom&&S.ui.opSel&&LAL.openingStudy)return LAL.openingStudy(S.ui.opSel);
 if(S.ui.acaTree&&LAL.treeView&&trees()&&trees().get(S.ui.acaTree))return LAL.treeView(trees().get(S.ui.acaTree));
 if((S.ui.acaGames||S.ui.acaGame)&&LAL.gamesView&&games())return LAL.gamesView();
 if(S.ui.acaRp&&LAL.rpView&&adaptCtx())return LAL.rpView();
 if(S.ui.acaAd&&LAL.adView&&adaptCtx())return LAL.adView();
 const e=S.ui.acaEntry&&CAT.byId.get(S.ui.acaEntry);
 return e?entryView(e):home();
}
function after(){if(S.ui.acaAd&&LAL.adAfter&&adaptCtx()){LAL.adAfter();return}if((S.ui.acaGames||S.ui.acaGame)&&LAL.gamesAfter&&games()){LAL.gamesAfter();return}if(S.ui.acaTree&&LAL.treeAfter&&trees()&&trees().get(S.ui.acaTree)){LAL.treeAfter(trees().get(S.ui.acaTree));return}if(S.ui.acaFrom&&S.ui.opSel&&LAL.openingSetup)LAL.openingSetup()}
function paint(){const el=document.getElementById('acaBody');if(el)el.innerHTML=body()}


/* ---------- lições: explicação lance a lance ---------- */
const lvOf=()=>{const a=ST();if(a.lv===0||a.lv===1||a.lv===2)return a.lv;try{return LAL.learnLevel().abe.lv}catch(e){return 1}};
const LVN=['Iniciante','Intermediário','Avançado'];
const lvChips=()=>`<div class="chips aca-lv" role="group" aria-label="Nível da explicação">${LVN.map((n,i)=>`<button class="chip" data-aca-lv="${i}" aria-pressed="${lvOf()===i}">${n}</button>`).join('')}</div>`;
const wd=(fen,u)=>LAL.wordsU(fen,u);
const SIDE=c=>c==='w'?'brancas':'pretas';
const SQN={vazia:'casa livre',inimiga:'peça adversária',propria:'peça sua'};
function fenAtPly(l,n){const ch=new window.Chess();for(let j=0;j<n;j++){const u=l.u[j];ch.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||undefined})}return ch.fen()}
const lessonAt=(l,i)=>LES&&LS?LES.find(fenAtPly(l,i-1),l.u[i-1]):null;
/* fatos calculados da posição (separados do texto editorial) */
function factsHTML(f){
 const out=[];
 if(f.castle)out.push(`Roque ${f.castle}: o rei fica mais seguro e a torre entra em jogo.`);
 if(f.capture)out.push('Captura uma peça.');
 if(f.check)out.push('Dá xeque.');
 if(f.develops)out.push(`Peças menores desenvolvidas: ${f.devCount} de 4.`);
 const n=LS.notable(f,6);
 const en=n.filter(a=>a.kind==='inimiga'),cs=n.filter(a=>a.kind!=='inimiga');
 if(en.length)out.push('Ataca: '+en.map(a=>`${a.sq} (${LS.PNL?LS.PNL[a.piece]||a.piece:a.piece}, ${a.defenders} defensor${a.defenders===1?'':'es'})`).join(', ')+'.');
 if(cs.length)out.push('Controla: '+cs.map(a=>a.sq).join(', ')+'.');
 return out.length?`<ul class="aca-facts">${out.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:'';
}
const OPEN=()=>S.ui.lsOpen=S.ui.lsOpen||{};
function det(k,title,body){return `<details class="aca-det"${OPEN()[k]?' open':''}><summary data-aca-det="${k}">${esc(title)}</summary><div class="aca-det-b">${body}</div></details>`}
const txt=t=>`<p>${esc(t)}</p>`;
function entryLesson(id){
 const e=LES&&LES.entries.get(id);if(!e)return '';const lv=lvOf();
 return `<p class="aca-ov">${esc(LS.pick(e.overview,lv))}</p>`+(e.plans&&e.plans.length?`<ul class="aca-plans">${e.plans.map(p=>`<li><b>${esc(p.t)}.</b> ${esc(LS.pick(p,lv))}</li>`).join('')}</ul>`:'');
}
/* painel exibido no lugar do balão quando se estuda uma linha pela Academia */
function lessonPanel(l,i,N,o={}){
 const lv=lvOf();const play=!!(LAL._op&&LAL._op.play);
 const ctl=o.noctl?'':`<div class="aca-ls-c"><button class="btn ghost sm" data-aca-play>${play?'Pausar':'Reproduzir a linha'}</button>${i?`<button class="btn ghost sm" data-aca-rev>Rever este lance</button>`:''}</div>`;
 if(!i){
  const eid=S.ui.acaEntry;const body=eid&&LES&&LES.entries.get(eid)?entryLesson(eid):`<p class="sm mut">${LES?'A explicação desta abertura ainda não está disponível.':'As explicações não carregaram. A linha continua disponível.'}</p>`;
  return `<div class="aca-ls"><div class="aca-ls-h"><b>Posição inicial</b>${lvChips()}</div>${body}<p class="sm mut">Use as setas para avançar. Cada lance traz a sua explicação.</p>${ctl}</div>`;
 }
 const fen=fenAtPly(l,i-1),u=l.u[i-1];const who=new window.Chess(fen).turn();
 const f=LS?LS.facts(window.Chess,fen,u):null;const L=lessonAt(l,i);
 const title=`${Math.ceil(i/2)}${i%2?'.':'…'} ${wd(fen,u)} <span class="sm mut">(${SIDE(who)})</span>`;
 let body;
 if(L){
  const nx=i<N?lessonAt(l,i+1):null;
  const cmp=i<N?det('cmp','Comparar com a resposta do adversário',
    `<p><b>A intenção deste lance:</b> ${esc(LS.pick(L.goal,lv))}</p><p><b>A resposta da linha:</b> ${esc(wd(fenAtPly(l,i),l.u[i]))}.${nx?' '+esc(LS.pick(nx.goal,lv)):' <span class="mut">A explicação desta resposta ainda não está disponível.</span>'}</p>`):'';
  body=`<p class="aca-goal"><b>Objetivo.</b> ${esc(LS.pick(L.goal,lv))}</p>${f?factsHTML(f):''}`+
   det('idea','Ideia estratégica',txt(LS.pick(L.idea,lv)))+(L.prep?det('prep','Ameaça ou preparação',txt(LS.pick(L.prep,lv))):'')+
   det('risk','Riscos',txt(LS.pick(L.risk,lv)))+det('reply','O que o adversário pretende',txt(LS.pick(L.reply,lv)))+cmp;
 }else body=`<p class="mut">A explicação pedagógica deste lance ainda não está disponível.</p>${f?factsHTML(f):''}`;
 return `<div class="aca-ls"><div class="aca-ls-h"><b>${title}</b>${lvChips()}</div>${body}${ctl}</div>`;
}
/* texto de um campo da lição para fenBefore+lance, no nível do usuário (null se não houver lição confiável) */
function lessonText(fen,u,field){const L=LES&&LS?LES.find(fen,u):null;return L&&L[field]?LS.pick(L[field],lvOf()):null}
/* setas extras: do lance até as peças adversárias que ele ataca (no máximo 2) */
function lessonArrows(l,i){
 if(!i||!LS)return [];const f=LS.facts(window.Chess,fenAtPly(l,i-1),l.u[i-1]);if(!f)return [];
 return f.att.filter(a=>a.kind==='inimiga').slice(0,2).map(a=>[f.to+a.sq,'b']);
}
function stopPlay(){const O=LAL._op;if(O&&O.play){clearInterval(O.play);O.play=null}}
function startPlay(){
 const O=LAL._op;stopPlay();if(!O.l)return;
 if(O.i>=LAL.openingLen())O.i=0;O.mode='ver';
 O.play=setInterval(()=>{if(!document.getElementById('opbd')||O.mode!=='ver'){stopPlay();return}
  if(O.i>=LAL.openingLen()){stopPlay();LAL.openingDraw();return}O.i++;LAL.openingDraw();if(O.i>=LAL.openingLen()){stopPlay();LAL.openingDraw()}},2200);LAL.openingDraw();
}
document.addEventListener('click',e=>{
 const t=e.target;if(!t.closest||!inAcademy())return;const O=LAL._op;let b;const redraw=()=>S.ui.acaTree&&LAL.treeDraw?LAL.treeDraw():S.ui.acaGame&&LAL.gamesDraw?LAL.gamesDraw():S.ui.acaAd&&LAL.adDraw?LAL.adDraw():LAL.openingDraw();
 if(b=t.closest('[data-aca-lv]')){const a=ST();a.lv=+b.dataset.acaLv;save();if(S.ui.acaTree&&LAL.treeDraw)LAL.treeDraw();else if(S.ui.acaGame&&LAL.gamesDraw)LAL.gamesDraw();else if(S.ui.acaAd&&LAL.adDraw)LAL.adDraw();else if(document.getElementById('opbd')&&O.l)LAL.openingDraw();else{const ov=document.getElementById('acaOv');if(ov){ov.innerHTML=entryLesson(S.ui.acaEntry);document.querySelectorAll('[data-aca-lv]').forEach(x=>x.setAttribute('aria-pressed',String(+x.dataset.acaLv===lvOf())))}else LAL.render()}return}
 if(b=t.closest('[data-aca-det]')){e.preventDefault();const k=b.dataset.acaDet;OPEN()[k]=!OPEN()[k];redraw();return}
 if(!S.ui.acaFrom)return;
 if(t.closest('[data-aca-play]')){if(O.play){stopPlay();LAL.openingDraw()}else startPlay();return}
 if(t.closest('[data-aca-rev]')){stopPlay();const i=O.i;O.i=Math.max(0,i-1);LAL.openingDraw();setTimeout(()=>{if(O.mode==='ver'&&O.i===i-1&&document.getElementById('opbd')){O.i=i;LAL.openingDraw()}},800);return}
 if(t.closest('[data-op-nav],[data-op-ply],[data-op-mode],[data-op-back]'))stopPlay();
},true);

/* ---------- eventos ---------- */
document.addEventListener('input',e=>{const q=e.target.closest&&e.target.closest('#acaQ');if(!q||!CAT)return;S.ui.acaQ=q.value;paint()});
document.addEventListener('click',e=>{
 if(!inAcademy())return;const t=e.target;const q=s=>t.closest(s);let b;
 if(q('[data-aca-retry]')){failed=false;loading=null;LAL.render();return}
 if(!CAT)return;
 if(b=q('[data-aca-plan]')){const st=plans()&&plans().get(b.dataset.acaPlan);if(st&&LAL.treeOpenAt){LAL.treeOpenAt(st.entry,st.ctx.ucis)}return}
 if(b=q('[data-aca-games-of]')){S.ui.acaGames=true;S.ui.acaGame=null;LAL.gamesFilter&&LAL.gamesFilter({entry:b.dataset.acaGamesOf||''});LAL.render();window.scrollTo(0,0);return}
 if(b=q('[data-aca-game]')){S.ui.acaGame=b.dataset.acaGame;S.ui.acaGames=true;LAL.render();window.scrollTo(0,0);return}
 if(b=q('[data-aca-tree]')){S.ui.acaEntry=b.dataset.acaTree;S.ui.acaTree=b.dataset.acaTree;LAL.render();window.scrollTo(0,0);return}
 if(b=q('[data-aca-open]')){S.ui.acaEntry=b.dataset.acaOpen;S.ui.acaHl=null;LAL.render();window.scrollTo(0,0);return}
 if(q('[data-aca-back]')){S.ui.acaEntry=null;S.ui.acaTree=null;LAL.render();return}
 if(q('[data-aca-clear]')){Object.assign(S.ui,{acaQ:'',acaSide:'all',acaVs:'all',acaCat:'all'});remember();LAL.render();return}
 if(b=q('[data-aca-goside]')){Object.assign(S.ui,{acaEntry:null,acaSide:b.dataset.acaGoside,acaVs:'all',acaCat:'all',acaQ:''});remember();LAL.render();window.scrollTo(0,0);return}
 if(b=q('[data-aca-side]')){S.ui.acaSide=b.dataset.acaSide;if(S.ui.acaSide==='w')S.ui.acaVs='all';remember();paint();return}
 if(b=q('[data-aca-vs]')){S.ui.acaVs=b.dataset.acaVs;remember();paint();return}
 if(b=q('[data-aca-cat]')){S.ui.acaCat=b.dataset.acaCat;remember();paint();return}
 if(b=q('[data-aca-kind]')){S.ui.acaKind=b.dataset.acaKind;remember();LAL.render();return}
});

Object.assign(LAL,{academyAdaptCtx:adaptCtx,academyPlans:plans,academyGames:games,academyFacts:(fen,u)=>{const f=LS&&LS.facts(window.Chess,fen,u);return f?factsHTML(f):''},academyTrees:trees,academyLessonText:lessonText,academyLv:lvOf,academyPanel:lessonPanel,academyArrows:lessonArrows,academyLessons:()=>LES,academyEntryLesson:entryLesson,academyLevelChips:lvChips,academyView:view,academyAfter:after,academyLoad:load,academyReady:()=>!!CAT,_aca:{cat:()=>CAT,baseOf,stateOf}});
}
