'use strict';
/* Lance a Lance · Academia de Aberturas, fase 4: planos por posição (painel) e partidas-modelo (coleção + estudo guiado).
   - Planos: js/opening-plans.js valida data/opening-plans.json; aqui só se desenha o painel (planPanel), usado na árvore e no estudo de partidas.
   - Partidas-modelo: reaproveita a biblioteca de js/models.js (data/models.json, fonte CC0) e a curadoria de data/model-games.json.
     Dois modos: acompanhar lance a lance e estudo guiado (pausa nos momentos importantes e pergunta o que o usuário jogaria).
   Dados do usuário: S.acab.gm[partida] = {n,hit,alt,t} (kvU 'acab'). A coleção e os comentários são globais. */
{
const {S,esc,ico,kvU,fmt}=LAL;
const $=s=>document.querySelector(s);
const LP=window.LALPlans;
const wd=(fen,u)=>LAL.wordsU(fen,u);
const ST=()=>{S.acab=S.acab&&S.acab.v?S.acab:{v:1,seen:{},f:{}};S.acab.gm=S.acab.gm||{};return S.acab};
const save=()=>kvU('acab',S.acab);
const OPEN=()=>S.ui.lsOpen=S.ui.lsOpen||{};
const det=(k,title,body)=>`<details class="aca-det"${OPEN()['pl-'+k]?' open':''}><summary data-aca-det="pl-${k}">${esc(title)}</summary><div class="aca-det-b">${body}</div></details>`;
const SIDEN={w:'brancas',b:'pretas'};
const nm=n=>{const p=(n||'').trim().split(/\s+/);return p[p.length-1]};
const resTxt=r=>r==='1-0'?'1–0':r==='0-1'?'0–1':r==='1/2-1/2'?'½–½':'';

/* ---------- painel de plano da posição ---------- */
function planPanel(entryId,ucis,o={}){
 const P=LAL.academyPlans&&LAL.academyPlans();if(!P||!LP)return '';
 const f=P.forPath(entryId,ucis);
 if(!f)return `<div class="pln"><h3 class="tr-h">Plano da posição</h3><p class="sm mut">Ainda não há um plano estratégico cadastrado para esta posição. Os planos cobrem as posições-chave de cada abertura; siga uma linha da árvore para chegar a uma delas.</p></div>`;
 const st=f.station,lv=LAL.academyLv(),show=new Set(LP.LEVEL_SHOW[lv]);
 const tree=LAL.academyTrees().get(st.entry);const mine=tree?tree.side:'w';
 const dist=ucis.length-f.at;
 const side=c=>{const p=st.plans[c];const mineTag=c===mine?' <span class="tag g">seu lado</span>':'';
  return `<section class="pl-side ${c}"><h4>Plano das ${SIDEN[c]}${mineTag}</h4>
   <p><b>O que quer alcançar.</b> ${esc(p.goal)}</p><p><b>Por que faz sentido.</b> ${esc(p.why)}</p>
   ${show.has('help')?`<p><b>Movimentos e ideias que ajudam.</b></p><ul class="pl-help">${p.help.map(h=>`<li>${esc(h)}</li>`).join('')}</ul>`:''}
   ${show.has('counter')?`<p><b>O que o adversário pode fazer para dificultar.</b> ${esc(p.counter)}</p>`:''}
   <button class="btn ghost sm" data-pl-demo="${c}">Ver o plano em jogo</button></section>`};
 const order=mine==='w'?['w','b']:['b','w'];
 const sq=`<ul class="pl-sq">${st.squares.map(q=>`<li><b>${esc(q.sq)}</b> ${esc(q.t)}</li>`).join('')}</ul>${o.marks!==undefined?`<button class="btn ghost sm" data-pl-marks>${o.marks?'Esconder as casas no tabuleiro':'Mostrar as casas no tabuleiro'}</button>`:''}`;
 return `<div class="pln" role="region" aria-label="Plano estratégico da posição"><h3 class="tr-h">Plano da posição: ${esc(st.title)}</h3>
  <p class="sm mut">${esc(st.when)}${dist>0?` <i>(Este é o plano da última posição-chave, ${dist} ${dist>1?'lances':'lance'} atrás.)</i>`:''}</p>
  ${order.map(side).join('')}
  ${show.has('structure')?det('structure','Estrutura de peões',`<p>${esc(st.structure.t)}</p>${lv===2&&st.structure.a?`<p class="sm mut">${esc(st.structure.a)}</p>`:''}`):''}
  ${show.has('squares')?det('squares','Casas importantes',sq):''}
  ${show.has('trades')?det('trades','Peças a trocar ou preservar',`<p><b>Trocas.</b> ${esc(st.trades.exchange)}</p><p><b>Preservar.</b> ${esc(st.trades.preserve)}</p>`):''}
  ${show.has('breaks')?det('breaks','Rupturas de peões',`<ul class="pl-help">${st.breaks.map(b=>`<li>${esc(b.t)}</li>`).join('')}</ul>`):''}
  ${show.has('attacks')?det('attacks','Ataques típicos',`<p>${esc(st.attacks)}</p>`):''}
  ${show.has('transition')?det('transition','Transição para o meio-jogo',`<p>${esc(st.transition)}</p>`):''}
  ${show.has('adv')&&st.adv?det('adv','Para aprofundar',`<p>${esc(st.adv)}</p>`):''}
  <p class="sm faint">Texto próprio do aplicativo; as peças e colunas citadas foram conferidas na posição.</p></div>`;
}

/* ---------- estado ---------- */
const G={f:{},id:null,i:0,mode:'acompanhar',B:null,res:null,ans:{},hit:0,n:0,alt:0,play:null,eng:null,marks:false,hint:false,user:null};
function filters(){return S.ui.acaGF=S.ui.acaGF||{entry:'',variant:'',player:'',era:'',theme:'',diff:'',q:''}}
const GM=()=>LAL.academyGames&&LAL.academyGames();
const cur=()=>GM().get(S.ui.acaGame);

/* ---------- coleção ---------- */
function collection(){
 const M=GM();const F=filters();const fc=M.facets();
 const opt=(m,sel,lab=x=>x)=>`<option value="">Todas</option>`+[...m.entries()].sort((a,b)=>String(a[0]).localeCompare(String(b[0]),'pt',{numeric:true})).map(([k,n])=>`<option value="${esc(k)}"${String(sel)===String(k)?' selected':''}>${esc(lab(k))} (${n})</option>`).join('');
 const entryName=id=>{const e=LAL.academyTrees().get(id);return e?e.entry.name:id};
 const L=M.filter(F);
 const sel=(k,t,m,lab)=>`<label class="sm">${t}<select data-gf="${k}">${opt(m,F[k],lab)}</select></label>`;
 const meta=LAL.modelsMeta&&LAL.modelsMeta();
 return `<div class="aca gm"><button class="lnk sm" data-gm-back>${ico('back','',14)}Academia de Aberturas</button>
  <h2 style="margin:6px 0 2px">Partidas-modelo</h2>
  <p class="sm mut" style="margin:0 0 10px">Partidas de jogadores fortes nas aberturas da Academia. Você pode acompanhar lance a lance ou fazer o estudo guiado, com pausas para decidir.</p>
  <div class="gm-filters">${sel('entry','Abertura',fc.entry,entryName)}${sel('variant','Variante',fc.variant)}${sel('player','Jogador',fc.player)}${sel('era','Época',fc.era,x=>x+'s')}${sel('theme','Tema',fc.theme,k=>LP.THEMES[k])}${sel('diff','Dificuldade',fc.diff,k=>LP.DIFF[k])}</div>
  <p class="sm mut" style="margin:8px 0">${L.length} ${L.length===1?'partida':'partidas'}${Object.values(F).some(Boolean)?` <button class="lnk sm" data-gf-clear>Limpar filtros</button>`:''}</p>
  ${L.length?`<ul class="op-list gm-list">${L.map(x=>{const a=(ST().gm||{})[x.id];return `<li><button class="lrow" data-aca-game="${esc(x.id)}"><span><b>${esc(nm(x.g.h.White))} – ${esc(nm(x.g.h.Black))}</b> <span class="sm faint">${esc(resTxt(x.g.h.Result))}${x.g.year?` · ${x.g.year}`:''} · ${esc(LP.DIFF[x.diff])}</span>
   <span class="sm mut" style="display:block">${esc(entryName(x.entry))}${x.variant?` · ${esc(x.variant.name)}`:x.lineName?` · ${esc(x.lineName)}`:''}</span>
   <span class="sm faint" style="display:block">${x.themes.map(t=>esc(LP.THEMES[t])).join(' · ')} · ${x.moments.length} pausas${a?` · você acertou ${a.hit} de ${a.n}`:''}</span></span></button></li>`}).join('')}</ul>`:'<div class="card empty"><h3>Nenhuma partida com esses filtros</h3><p>Limpe um filtro para ver mais partidas.</p></div>'}
  <p class="sm faint" style="margin-top:12px">${srcNote(meta)}</p></div>`;
}
function srcNote(meta){
 if(!meta)return '';const books=LAL._mddb?[...LAL._mddb().books.values()]:[];
 return `Partidas e cabeçalhos: <a href="${esc(meta.url)}" target="_blank" rel="noopener">${esc(meta.source)}</a> (${esc(meta.license)}, coletada em ${esc(meta.fetched)}), transcritos de ${books.map(b=>`<i>${esc(b.title)}</i> (${esc(b.author)}, ${esc(b.pub)})`).join(' e ')}. Os comentários dos livros não estão incluídos: os comentários e planos desta tela são próprios do aplicativo e não representam a opinião dos jogadores. Coleção inicial pequena, só com Italiana, Siciliana e Índia do Rei.`;
}

/* ---------- estudo ---------- */
function study(x){
 const g=x.g;const mode=G.mode;
 return `<div class="aca gm gm-study"><button class="lnk sm" data-gm-list>${ico('back','',14)}Partidas-modelo</button>
  <h2 style="margin:6px 0 2px">${esc(g.h.White)} – ${esc(g.h.Black)} <span class="mut">${esc(resTxt(g.h.Result))}</span></h2>
  <p class="sm mut" style="margin:0 0 4px">${[g.h.Event,g.h.Site,g.h.Date?g.h.Date.replace(/\.\?\?/g,'').split('.').reverse().join('/'):null].filter(Boolean).map(esc).join(' · ')}</p>
  <p class="sm mut" style="margin:0 0 8px">${esc(LAL.academyTrees().get(x.entry).entry.name)}${x.variant?` · ${esc(x.variant.name)}`:x.lineName?` · ${esc(x.lineName)}`:''} · ${esc(LP.DIFF[x.diff])} · ${x.themes.map(t=>esc(LP.THEMES[t])).join(', ')}</p>
  <p style="margin:0 0 10px">${esc(x.summary)}</p>
  <div class="chips" role="group" aria-label="Modo de estudo" style="margin-bottom:12px"><button class="chip" data-gm-mode="acompanhar" aria-pressed="${mode==='acompanhar'}">Acompanhar a partida</button><button class="chip" data-gm-mode="guiado" aria-pressed="${mode==='guiado'}">Estudo guiado (${x.moments.length} pausas)</button></div>
  <div class="op-grid"><div><div class="bstage"><div id="gmbd"></div></div><div class="mesa-ctl" id="gmctl"></div></div>
  <div class="op-side"><div id="gmside" aria-live="polite"></div></div></div>
  <p class="sm faint" style="margin-top:12px">${srcLine(x)}</p></div>`;
}
function srcLine(x){const meta=LAL.modelsMeta&&LAL.modelsMeta();const b=x.g.B;if(!meta||!b)return '';
 return `Partida do livro <i>${esc(b.title)}</i> (${esc(b.author)}, ${esc(b.pub)}). Lances e cabeçalhos: <a href="${esc(meta.url)}" target="_blank" rel="noopener">${esc(meta.source)}</a> (${esc(meta.license)}, coletada em ${esc(meta.fetched)}, revisão ${esc(meta.rev)}). Os comentários do livro não estão incluídos. Comentários e planos: próprios do aplicativo.`}

function view(){
 const M=GM();if(!M)return `<div class="card empty"><h3>As partidas-modelo não carregaram</h3><p>Verifique a conexão e tente de novo.</p></div>`;
 if(G.user!==S.user){stopPlay();Object.assign(G,{user:S.user,id:null})}
 if(S.ui.acaGame&&M.get(S.ui.acaGame)){const x=M.get(S.ui.acaGame);if(G.id!==x.id)Object.assign(G,{id:x.id,i:0,mode:'acompanhar',res:null,ans:{},hit:0,n:0,alt:0,marks:false,hint:false});return study(x)}
 S.ui.acaGame=null;return collection();
}
function after(){
 const M=GM();if(!M||!S.ui.acaGame||!M.get(S.ui.acaGame)||!$('#gmbd'))return;
 const x=cur();
 G.B=new LAL.Board($('#gmbd'),{interactive:true,flip:x.g.side==='b',label:'Tabuleiro da partida-modelo',onMove:u=>onMove(u),onSwipe:d=>{if(G.mode==='acompanhar')go(G.i+(d==='next'?1:-1))}});
 draw();
}
const momentAt=(x,i)=>x.moments.find(m=>m.ply===i)||null;
function go(n){const x=cur();stopPlay();G.i=Math.max(0,Math.min(x.g.u.length,n));G.res=null;draw()}

function draw(){
 const x=GM()&&S.ui.acaGame&&cur();if(!x||!$('#gmbd')||!G.B)return;
 document.querySelectorAll('[data-gm-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.gmMode===G.mode)));
 const g=x.g,i=G.i,fen=x.fens[i];const lm=i?g.u[i-1]:null;const ucis=g.u.slice(0,i);
 const M=momentAt(x,i);const ask=G.mode==='guiado'&&M&&!G.ans[M.ply]&&!G.skip;
 const answered=G.mode==='guiado'&&M&&G.ans[M.ply];
 const fenShow=G.res&&G.res.view==='mine'?G.res.fenAfter:fen;
 const arrows=[];if(answered&&G.res&&G.res.reveal)arrows.push([g.u[i],'g']);if(G.res&&G.res.mine&&G.res.mine!==g.u[i])arrows.push([G.res.mine,'r']);
 const pl=LAL.academyPlans&&LAL.academyPlans().forPath(x.entry,ucis);
 G.B.set({fen:fenShow,last:lm&&!G.res?[lm.slice(0,2),lm.slice(2,4)]:[],arrows,marks:G.marks&&pl?pl.station.squares.map(q=>q.sq):[],interactive:!!ask&&!G.res,color:g.side,badges:[]});
 const who=nm(g.h[g.side==='w'?'White':'Black']);const master=g.B.short;
 let side='';
 if(ask){
  side=`<div class="gm-q"><h3 class="tr-h">Pausa: o que você jogaria?</h3><p>Posição antes do lance ${Math.ceil((i+1)/2)}${i%2?'…':''}. Você joga com as ${SIDEN[g.side]} (${esc(who)}). Faça o seu lance no tabuleiro.</p>
   ${G.hint&&M.hint?`<p class="tr-hint"><b>Dica:</b> ${esc(M.hint)}</p>`:''}<p class="sm mut">Pausa ${x.moments.indexOf(M)+1} de ${x.moments.length}. Aqui o plano ainda não é mostrado, para não dar a resposta.</p></div>`;
  $('#gmctl').innerHTML=`${M.hint?`<button class="btn ghost sm" data-gm-hint>${G.hint?'Esconder a dica':'Dica'}</button>`:''}<button class="btn ghost sm" data-gm-skip>Ver o lance da partida</button>`;
 }else{
  let top='';
  if(G.res&&G.mode==='guiado'&&M)top=feedback(x,M,G.res);
  else if(i===0)top=`<p>${esc(g.h.White)} contra ${esc(g.h.Black)}. ${G.mode==='guiado'?'Avance: a partida vai parar nos momentos importantes e perguntar o que você jogaria.':'Acompanhe lance a lance; a posição e o plano aparecem abaixo.'}</p>`;
  else{
   const pf=x.fens[i-1];const mover=new window.Chess(pf).turn()==='w'?nm(g.h.White):nm(g.h.Black);
   const mp=x.moments.find(m=>m.ply===i-1);
   top=`<p><b>${esc(wd(pf,lm))}</b> <span class="sm mut">(${esc(mover)}, lance ${Math.ceil(i/2)}${i%2?'':'…'})</span></p><p class="sm">${esc(LAL.plyText(pf,lm,false,mover))}</p>`;
   if(mp)top+=`<div class="gm-note"><b>Momento importante.</b> ${esc(mp.idea)}<span class="sm faint" style="display:block">Comentário próprio do aplicativo, não do jogador nem de livro.</span></div>`;
   if(i-1<=x.theory)top+=`<p class="sm mut">Ainda dentro das linhas do catálogo.</p>`;else if(i-1===x.theory+1)top+=`<p class="sm mut">A partida saiu das linhas do catálogo neste lance.</p>`;
  }
  const upcoming=G.mode==='acompanhar'&&x.moments.find(m=>m.ply>=i);
  side=`${top}${G.mode==='guiado'&&answered&&!G.res?`<p class="sm mut">Você já respondeu esta pausa. ${esc(answeredText(x,M))}</p>`:''}${upcoming&&upcoming.ply!==i-1?`<p class="sm mut">Próximo momento importante: lance ${Math.ceil((upcoming.ply+1)/2)}. <button class="lnk sm" data-gm-to="${upcoming.ply}">Ir até lá</button></p>`:''}
   <div class="gm-plan">${LAL.openingPlanPanel(x.entry,ucis,{marks:G.marks})}</div>`;
  const L=g.u.length;
  const nextBlocked=G.mode==='guiado'&&M&&!G.ans[M.ply]&&!G.skip;
  $('#gmctl').innerHTML=`<div class="ctl-g"><button class="icon-btn" data-gm-nav="first" aria-label="Início" ${i?'':'disabled'}>${ico('first')}</button><button class="icon-btn" data-gm-nav="prev" aria-label="Lance anterior" ${i?'':'disabled'}>${ico('prev')}</button><button class="icon-btn" data-gm-nav="next" aria-label="Próximo lance" ${i<L?'':'disabled'}>${ico('next')}</button></div>${G.mode==='acompanhar'?`<button class="btn ghost sm" data-gm-play>${G.play?'Pausar':'Reproduzir'}</button>`:''}${G.res&&G.mode==='guiado'?`<button class="btn pri" data-gm-cont>Continuar a partida</button>`:''}`;
 }
 $('#gmside').innerHTML=side;
 if(G.mode==='guiado'&&!G.res){G.skip=false}
}
function answeredText(x,M){const a=G.ans[M.ply];return a?`Seu lance: ${wd(x.fens[M.ply],a.u)}; o da partida: ${wd(x.fens[M.ply],x.g.u[M.ply])}.`:''}

/* ---------- resposta do usuário ---------- */
function onMove(u){
 const x=cur();if(!x||G.mode!=='guiado'||G.res)return;const M=momentAt(x,G.i);if(!M||G.ans[M.ply])return;
 u=u.length>5?u.slice(0,5):u;const g=x.g;const fen=x.fens[M.ply];const want=g.u[M.ply];
 const ch=new window.Chess(fen);const mm=ch.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||undefined});if(!mm){draw();return}
 const uci=mm.from+mm.to+(mm.promotion||'');
 const alts=(M.alts||[]).map(a=>{const c=new window.Chess(fen);const m=c.move(a.san);return m?{u:m.from+m.to+(m.promotion||''),a}:null}).filter(Boolean);
 const kind=uci===want?'igual':alts.some(a=>a.u===uci)?'alt':'outro';
 const alt=alts.find(a=>a.u===uci);
 G.res={u:uci,mine:uci,kind,alt:alt&&alt.a,reveal:true,fenAfter:ch.fen(),view:'game'};
 G.ans[M.ply]={u:uci,kind};G.n++;if(kind==='igual')G.hit++;else if(kind==='alt')G.alt++;
 const a=ST();const r=a.gm[x.id]=a.gm[x.id]||{n:0,hit:0,alt:0,t:0};r.n++;if(kind==='igual')r.hit++;if(kind==='alt')r.alt++;r.t=Date.now();save();
 draw();
}
function feedback(x,M,R){
 const g=x.g,fen=x.fens[M.ply],master=g.B.short;const w=wd(fen,g.u[M.ply]),mine=wd(fen,R.u);
 const fMaster=LAL.academyFacts?LAL.academyFacts(fen,g.u[M.ply]):'',fMine=LAL.academyFacts&&R.kind!=='igual'?LAL.academyFacts(fen,R.u):'';
 let head,body=[];
 if(R.kind==='igual'){head='Igual ao lance da partida';body.push(`<p>${esc(mine)} foi o lance de ${esc(master)}.</p>`)}
 else if(R.kind==='alt'){head='Uma alternativa que consideramos';body.push(`<p>Você jogou <b>${esc(mine)}</b>. ${esc(R.alt.why)}</p><p>Na partida, ${esc(master)} jogou <b>${esc(w)}</b>.</p>`)}
 else{head='Lance diferente do da partida';body.push(`<p>Você jogou <b>${esc(mine)}</b>, um lance legal. Na partida, ${esc(master)} jogou <b>${esc(w)}</b>. <b>Ser diferente não quer dizer que seja pior</b>: o aplicativo não avalia o seu lance sozinho. Use a comparação com o motor se quiser uma opinião.</p>`)}
 body.push(`<p><b>A ideia do lance da partida.</b> ${esc(M.idea)}</p><span class="sm faint" style="display:block">Comentário próprio do aplicativo, não do jogador nem de livro.</span>`);
 if(fMaster)body.push(`<details class="aca-det"${OPEN()['gm-f']?' open':''}><summary data-aca-det="gm-f">O que o lance da partida faz no tabuleiro (calculado)</summary><div class="aca-det-b">${fMaster}${fMine?`<p class="sm mut">O seu lance:</p>${fMine}`:''}</div></details>`);
 const others=(M.alts||[]).filter(a=>!(R.alt&&a===R.alt));
 if(others.length)body.push(`<p><b>Alternativas relevantes.</b></p><ul class="pl-help">${others.map(a=>`<li><b>${esc(wd(fen,new window.Chess(fen).move(a.san)?(m=>m.from+m.to+(m.promotion||''))(new window.Chess(fen).move(a.san)):''))}</b>: ${esc(a.why)}</li>`).join('')}</ul>`);
 if(R.kind!=='igual')body.push(`<p><button class="btn ghost sm" data-gm-eng>Comparar com o motor</button> <span class="sm mut" id="gmev"></span></p><p><button class="btn ghost sm" data-gm-view="${R.view==='mine'?'game':'mine'}">${R.view==='mine'?'Ver o lance da partida':'Ver a posição depois do seu lance'}</button></p>`);
 if(M.plan)body.push(`<p><b>O plano.</b> ${esc(M.plan)}</p>`);
 return `<div class="gm-fb ${R.kind==='outro'?'neutro':'ok'}" role="status"><h3 class="tr-h">${esc(head)}</h3>${body.join('')}</div>`;
}
async function compare(){
 const x=cur(),R=G.res;if(!x||!R)return;const M=momentAt(x,G.i);const el=$('#gmev');if(el)el.textContent='Avaliando os dois lances…';
 try{G.eng=G.eng||new LAL.Engine();await G.eng.ready;const fen=x.fens[M.ply],side=x.g.side;
  const after=u=>{const c=new window.Chess(fen);c.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||undefined});return c.fen()};
  const a=await LAL.evalPos(G.eng,after(R.u),12),b=await LAL.evalPos(G.eng,after(x.g.u[M.ply]),12);
  const v=e=>{const cp=e.mate!=null?(e.mate>0?1:-1)*10000:(e.cp||0);return side==='w'?cp:-cp};const fx=z=>Math.abs(z)>=9000?(z>0?'mate a favor':'mate contra'):(z>0?'+':'')+fmt(z/100,1);
  const va=v(a),vb=v(b),d=vb-va;
  const t=Math.abs(d)<30?'Pelo motor, os dois lances têm avaliação parecida.':d>0?`Pelo motor, o lance de ${x.g.B.short} é avaliado como melhor.`:'Pelo motor, o seu lance tem avaliação melhor. O motor não sabe o que o jogador pretendia.';
  const e2=$('#gmev');if(e2&&G.res===R)e2.textContent=`${t} Seu lance: ${fx(va)}; lance da partida: ${fx(vb)} (Stockfish, profundidade 12, do ponto de vista das ${SIDEN[side]}).`}
 catch(err){const e2=$('#gmev');if(e2)e2.textContent='Não foi possível avaliar agora. Nada foi registrado.'}
}
function stopEngine(){try{G.eng&&G.eng.kill&&G.eng.kill()}catch(e){}G.eng=null}
function stopPlay(){if(G.play){clearInterval(G.play);G.play=null}}
function startPlay(){
 stopPlay();const x=cur();if(G.i>=x.g.u.length)G.i=0;
 G.play=setInterval(()=>{if(!$('#gmbd')||G.mode!=='acompanhar'){stopPlay();return}if(G.i>=x.g.u.length){stopPlay();draw();return}G.i++;draw();if(G.i>=x.g.u.length)stopPlay()},1800);draw();
}

/* ---------- eventos ---------- */
document.addEventListener('click',e=>{
 if(!S.ui.acaGames&&!S.ui.acaGame)return;const t=e.target;if(!t.closest)return;let b;
 if(t.closest('[data-gm-back]')){S.ui.acaGames=false;S.ui.acaGame=null;stopPlay();stopEngine();LAL.render();return}
 if(t.closest('[data-gm-list]')){S.ui.acaGame=null;stopPlay();stopEngine();G.id=null;LAL.render();return}
 if(t.closest('[data-gf-clear]')){S.ui.acaGF={entry:'',variant:'',player:'',era:'',theme:'',diff:'',q:''};LAL.render();return}
 if(!S.ui.acaGame||!G.B)return;
 if(b=t.closest('[data-gm-mode]')){stopPlay();G.mode=b.dataset.gmMode;G.res=null;G.skip=false;G.i=0;G.hit=0;G.n=0;G.alt=0;if(G.mode==='guiado')G.ans={};after();return}
 if(b=t.closest('[data-gm-nav]')){const k=b.dataset.gmNav,x=cur();if(G.mode==='guiado'&&k==='next'&&!G.res){const M=momentAt(x,G.i);if(M&&!G.ans[M.ply]){G.skip=true}}go(k==='first'?0:k==='prev'?G.i-1:G.i+1);return}
 if(b=t.closest('[data-gm-to]')){go(+b.dataset.gmTo);return}
 if(t.closest('[data-gm-play]')){if(G.play){stopPlay();draw()}else startPlay();return}
 if(t.closest('[data-gm-hint]')){G.hint=!G.hint;draw();return}
 if(t.closest('[data-gm-skip]')){G.skip=true;G.res=null;draw();return}
 if(t.closest('[data-gm-cont]')){go(G.i+1);return}
 if(t.closest('[data-gm-eng]')){compare();return}
 if(b=t.closest('[data-gm-view]')){if(G.res){G.res.view=b.dataset.gmView;draw()}return}
 if(t.closest('[data-pl-marks]')){G.marks=!G.marks;draw();return}
 if(b=t.closest('[data-pl-demo]')){const x=cur();const f=LAL.academyPlans().forPath(x.entry,x.g.u.slice(0,G.i));if(f){S.ui.acaGame=null;S.ui.acaGames=false;LAL.treeOpenAt(f.station.entry,[...f.station.ctx.ucis,...f.station.ctx['demo'+b.dataset.plDemo]])}return}
},true);
document.addEventListener('change',e=>{
 const s=e.target.closest&&e.target.closest('[data-gf]');if(!s||!S.ui.acaGames)return;
 const F=filters();F[s.dataset.gf]=s.value;if(s.dataset.gf==='entry')F.variant='';LAL.render();
});

Object.assign(LAL,{openingPlanPanel:planPanel,gamesView:view,gamesAfter:after,gamesDraw:draw,gamesFilter:f=>Object.assign(filters(),{entry:'',variant:'',player:'',era:'',theme:'',diff:'',q:''},f),_gm:{G,cur,onMove}});
}
