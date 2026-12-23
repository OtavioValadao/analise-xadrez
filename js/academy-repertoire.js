'use strict';
/* Lance a Lance · Academia de Aberturas, fase 6: repertório pessoal e evolução (tela e ligação com o resto do app).
   A lógica está em js/opening-repertoire.js (módulo puro, testado em Node). Aqui há só tela, persistência e integração.
   Dados do usuário: S.acab.rp (kvU 'acab'), junto do progresso da Academia: escolhas, linhas marcadas, recomendações dispensadas.
   Não cria indicadores novos de precisão: lê as partidas importadas (S.games), as avaliações do motor (S.ana) e o treino adaptativo (S.acab.ad). */
{
const {S,esc,ico,kvU,fmt,myGames,wpW}=LAL;
const R=window.LALRep,A=window.LALAdapt;
const ctx=()=>LAL.academyAdaptCtx&&LAL.academyAdaptCtx();
const RP=()=>{S.acab=S.acab&&S.acab.v?S.acab:{v:1,seen:{},f:{}};S.acab.rp=R.norm(S.acab.rp);return S.acab.rp};
const save=()=>kvU('acab',S.acab);
const pc=x=>x==null?'—':Math.round(x*100)+'%';
const SIDE={w:'brancas',b:'pretas'};

/* ---------- dados: partidas reais lidas da árvore da Academia ---------- */
const CACHE=new Map();
function convert(g){
 let P=null;try{P=LAL.parseGame(g.pgn)}catch(e){}if(!P||!P.plies)return null;
 const a=S.ana.get(g.key);let wps=null;
 if(a&&a.ev&&a.ev.length){wps=a.ev.map(v=>v==null?null:(g.me==='w'?wpW(v):100-wpW(v)))}
 return {key:g.key,ucis:P.plies.map(p=>p.u),me:g.me,res:g.res,ts:g.ts,wps}
}
function analyzedGames(c){
 const out=[];
 for(const g of myGames()){
  const sig=g.key+'|'+g.pgn.length+'|'+((S.ana.get(g.key)||{}).ev||[]).length;
  let r=CACHE.get(sig);
  if(r===undefined){const cv=convert(g);r=cv?R.analyzeGame(c,cv):null;CACHE.set(sig,r);if(CACHE.size>4000)CACHE.delete(CACHE.keys().next().value)}
  if(r)out.push(r);
 }
 return out;
}
let MEMO=null;
function data(){
 const c=ctx();if(!c)return null;
 const st=RP(),ad=S.acab.ad&&S.acab.ad.v?S.acab.ad:A.newState();const G=myGames();
 const sig=[S.user,G.length,S.ana.size,ad.lg?ad.lg.length:0,JSON.stringify(st),LAL.openingsReady&&LAL.openingsReady()?1:0].join('|');
 if(MEMO&&MEMO.sig===sig)return MEMO.d;
 const now=Date.now(),items=analyzedGames(c);
 const since={};for(const x of (ad.lg||[])){if(since[x.e]==null||x.t<since[x.e])since[x.e]=x.t}
 const agg=R.aggregate(items,since);
 const mx=A.metrics(ad,c,{now,seen:(S.acab&&S.acab.seen)||{}});
 /* aberturas mais jogadas (usa o módulo de repertório que já existe: famílias da base do Lichess) */
 const open=[];
 try{if(LAL.openingsReady&&LAL.openingsReady()&&LAL.repertoire){const hit=new Set(items.map(x=>x.key));
  for(const col of ['w','b']){const fam=new Map();for(const r of LAL.repertoire(col).rows){const f=fam.get(r.fam)||{name:r.fam,side:col,n:0,sc:0,covered:false};f.n+=r.n;f.sc+=(r.sc==null?0:r.sc/100)*r.n;if(r.G.some(g=>hit.has(g.key)))f.covered=true;fam.set(r.fam,f)}
   for(const f of fam.values())open.push({name:f.name,side:f.side,n:f.n,score:f.n?f.sc/f.n:null,covered:f.covered})}
  open.sort((a,b)=>b.n-a.n)}}catch(e){}
 const recs=R.recommend({ctx:c,st,agg,mx,ad,A,now,open});
 const evo={};for(const e of c.cat.entries){const si=R.studyInfo(ad,c,A,e.id,now);evo[e.id]=R.evolution(e,mx.entries[e.id],si,agg[e.id])}
 const d={c,st,ad,items,agg,mx,open,recs,evo,since,games:G.length};MEMO={sig,d};return d;
}

/* ---------- peças de tela ---------- */
const chip=(s,t)=>`<span class="rp-chip ${s}">${esc(t)}</span>`;
const SN={ok:'sim',parcial:'em andamento',nao:'ainda não'};
const bar=(v,txt)=>`<div class="rp-bar" title="${esc(txt)}"><i style="width:${v==null?0:Math.round(Math.max(0,Math.min(1,v))*100)}%"></i></div>`;
function head(tab,d){
 const T=[['rep','Meu repertório'],['real','Partidas reais'],['rec',`Recomendações${d&&d.recs.length?` (${d.recs.length})`:''}`],['evo','Evolução']];
 return `<div class="aca-head"><button class="btn sm" data-rp-back="">${ico('back','',14)} Aberturas</button></div>
 <h2 style="margin:8px 0 4px">Repertório pessoal</h2>
 <p class="sm mut" style="margin:0 0 10px">Você escolhe o que quer jogar e estudar; as partidas importadas e o treino mostram como isso está na prática. O repertório não é definido só pelo que você já jogou: pode estudar uma abertura nova.</p>
 <div class="seg rp-tabs" role="tablist">${T.map(([k,t])=>`<button role="tab" aria-selected="${tab===k}" aria-pressed="${tab===k}" data-rp-tab="${k}">${esc(t)}</button>`).join('')}</div>`;
}
const lineName=(c,id)=>{const f=R.lineOf(c,id);return f?f.l.name:id};
const vstat=(d,e,id)=>{const m=d.mx.entries[e];const v=m&&m.variants.find(x=>x.id===id);return v?v.status:'nao_iniciada'};
const VN={nao_iniciada:'não iniciada',em_estudo:'em estudo',memorizada:'memorizada',dominada:'dominada'};

/* ----- aba: escolher o repertório ----- */
function repTab(d){
 const {c,st}=d;let h='';
 for(const side of ['w','b']){
  const E=c.cat.entries.filter(e=>e.side===side);
  h+=`<div class="card rp-side"><h3>${side==='w'?'Com as brancas: aberturas que quero jogar':'Com as pretas: defesas que quero usar'}</h3>`;
  if(!E.length)h+='<p class="sm mut">O catálogo ainda não tem entradas para este lado.</p>';
  for(const e of E){
   const ch=st.ent[e.id],a=d.agg[e.id],J=a&&a.jogo,open=S.ui.acaRpOpen===e.id;
   const lines=(grp)=>e.lines.filter(l=>l.grp===grp).map(l=>{const mk=st.ln[l.id],R_=J&&J.lines[l.id],stt=vstat(d,e.id,l.id);
    const btns=(grp==='own'?[['pref','Preferida']]:[['prep','Preparar']]).concat([['evitar','Evitar']]).map(([m,t])=>`<button class="btn sm${mk&&mk.m===m?' pri':''}" aria-pressed="${!!(mk&&mk.m===m)}" data-rp-ln="${esc(l.id)}:${mk&&mk.m===m?'':m}">${t}</button>`).join('');
    return `<li class="rp-line"><div class="rp-lt"><b>${esc(l.name)}</b> <span class="sm faint">${esc(l.san)}</span><div class="sm mut">Treino: ${VN[stt]}${R_?` · nas suas partidas: ${R_.n} (${pc(R_.sc/R_.n)})`:''}${mk?` · <b>${esc(R.MARK[mk.m])}</b>`:''}</div></div><div class="rp-lb">${btns}</div></li>`}).join('');
   h+=`<div class="rp-ent${ch?' on':''}" data-rp-ent-card="${esc(e.id)}">
    <div class="rp-eh"><div><b>${esc(e.name)}</b>${e.vs?` <span class="sm faint">contra 1.${esc(e.vs)}</span>`:''}<div class="sm mut">${J&&J.n?`${J.n} partida(s) importada(s) com este lado, ${pc(J.score)} de aproveitamento.`:'Sem partidas importadas com este lado.'}${ch?` · <b>${esc(R.ENT[ch.st])}</b>`:''}</div></div>
     <div class="rp-lb">${Object.entries(R.ENT).map(([k,t])=>`<button class="btn sm${ch&&ch.st===k?' pri':''}" aria-pressed="${!!(ch&&ch.st===k)}" data-rp-ent="${esc(e.id)}:${ch&&ch.st===k?'':k}">${t}</button>`).join('')}<button class="btn sm" data-rp-open="${esc(e.id)}" aria-expanded="${open}">${open?'Fechar linhas':'Linhas'}</button></div></div>
    ${open?`<div class="rp-lines"><h4>Minhas variantes</h4><ul>${lines('own')||'<li class="sm mut">Sem variantes cadastradas.</li>'}</ul><h4>Respostas do adversário</h4><ul>${lines('reply')||'<li class="sm mut">Sem respostas cadastradas.</li>'}</ul></div>`:''}</div>`}
  h+='</div>';
 }
 const n=Object.keys(st.ent).length,m=Object.keys(st.ln).length;
 h+=`<p class="sm faint" style="margin-top:8px">${n?`${n} abertura(s) no repertório e ${m} linha(s) marcada(s).`:'Nada escolhido ainda.'} “Preferida” e “Preparar” aumentam a frequência dessas linhas no treino adaptativo; “Evitar” tira a linha do conteúdo novo. Suas escolhas ficam salvas só neste usuário, neste aparelho.</p>`;
 return h;
}

/* ----- aba: partidas reais comparadas com o estudo ----- */
const pct1=x=>x==null?'—':Math.round(x)+'';
function realTab(d){
 const {c}=d;let h='';
 const cov=d.items.length;
 h+=`<div class="card"><h3>Suas partidas e o catálogo</h3><p class="sm" style="margin:0 0 6px">${d.games} partida(s) importada(s); <b>${cov}</b> ${cov===1?'entra':'entram'} em uma abertura do catálogo (${c.cat.entries.length} aberturas). Os lances de saída da teoria usam a base de aberturas do Lichess; as quedas de chance vêm da análise do motor, só nas partidas já analisadas.</p>`;
 if(d.open.length){h+=`<div class="rp-tw"><table class="rp-t"><thead><tr><th>Abertura (família)</th><th>Lado</th><th>Partidas</th><th>Aproveit.</th><th>No catálogo</th></tr></thead><tbody>${d.open.slice(0,8).map(x=>`<tr><td>${esc(x.name)}</td><td>${SIDE[x.side]}</td><td>${x.n}</td><td>${pc(x.score)}</td><td>${x.covered?'sim':'ainda não'}</td></tr>`).join('')}</tbody></table></div>`}
 else h+=`<p class="sm mut">${LAL.openingsReady&&LAL.openingsReady()?'Nenhuma abertura reconhecida nas suas partidas.':'A lista de aberturas mais jogadas aparece quando a base de aberturas termina de carregar.'}</p>`;
 h+='</div>';
 for(const e of c.cat.entries){
  const a=d.agg[e.id],m=d.mx.entries[e.id];
  h+=`<div class="card rp-real" data-rp-real="${esc(e.id)}"><div class="card-h"><h3>${esc(e.name)}</h3><span class="sm faint">${e.side==='w'?'você joga de brancas':'você joga de pretas'}</span></div>`;
  if(!a){h+=`<p class="sm mut">Nenhuma partida importada entrou nesta abertura. ${m&&m.attempts?`Você tem ${m.attempts} exercício(s) dela no treino.`:'Também não há exercícios dela no treino.'}</p></div>`;continue}
  for(const [R_,lab] of [['jogo','Quando você joga '+e.name],['enfrento','Quando o adversário joga '+e.name]]){
   const X=a[R_];if(!X.n)continue;
   h+=`<h4>${esc(lab)}</h4><p class="sm" style="margin:2px 0 6px"><b>${X.n}</b> partida(s): ${X.w} vitória(s), ${X.d} empate(s), ${X.l} derrota(s) (${pc(X.score)}). Teoria conhecida seguida por ${fmt(X.avgDepth/2,1)} lances completos, em média.${R_==='jogo'?` Você saiu da teoria ${X.devMine} vez(es); em ${X.devBad} isso custou 10+ pontos de chance.`:''}</p>`;
   if(R_==='jogo'){
    if(X.lineList.length)h+=`<div class="rp-tw"><table class="rp-t"><thead><tr><th>Variante nas partidas</th><th>Partidas</th><th>Aproveit.</th><th>Saídas custosas</th><th>No treino</th></tr></thead><tbody>${X.lineList.map(L=>`<tr><td>${esc(lineName(c,L.id))}</td><td>${L.n}</td><td>${pc(L.score)}</td><td>${L.devBad}</td><td>${esc(VN[vstat(d,e.id,L.id)])}</td></tr>`).join('')}</tbody></table></div>`;
    const cost=X.devList.filter(x=>x.bad>=1).slice(0,3);
    if(cost.length)h+=`<h4>Onde você saiu da teoria e perdeu chances</h4><ul class="rp-ul">${cost.map(x=>`<li>Lance ${x.no}: <b>${esc(x.san)}</b> em ${x.n} partida(s), ${x.bad} custosa(s) (queda média ${x.avgDrop!=null?Math.round(x.avgDrop):'—'} pontos). <button class="btn sm" data-rp-tree="${esc(e.id)}:${esc(x.path.join(','))}">Ver na árvore</button></li>`).join('')}</ul>`;
    const hard=X.oppList.filter(x=>x.n>=2&&x.score<.5).slice(0,3);
    if(hard.length)h+=`<h4>Respostas do adversário que causam dificuldade</h4><ul class="rp-ul">${hard.map(x=>`<li>Lance ${x.no}: <b>${esc(x.san)}</b> em ${x.n} partida(s), aproveitamento ${pc(x.score)}. <button class="btn sm" data-rp-tree="${esc(e.id)}:${esc(x.path.join(','))}">Ver na árvore</button></li>`).join('')}</ul>`;
    if(X.lost.length)h+=`<h4>Posições em que você perdeu a vantagem</h4><ul class="rp-ul">${X.lost.slice(0,3).map(x=>`<li>Chance de ${x.from}% caiu para ${x.to}% no lance ${x.no}${x.mine?` (${esc(x.san)})`:''}. <button class="btn sm" data-rp-tree="${esc(e.id)}:${esc(x.path.join(','))}">Ver na árvore</button></li>`).join('')}</ul>`;
   }
  }
  h+='</div>';
 }
 return h;
}

/* ----- aba: recomendações ----- */
function recCardH(r,i){
 return `<div class="card rp-rec" data-rp-rec="${esc(r.type)}"><div class="rp-rh"><h3>${esc(r.title)}</h3><span class="tag n">${esc(r.src)}</span></div>
  <ul class="rp-ul">${r.why.map(w=>`<li>${esc(w)}</li>`).join('')}</ul>
  <div class="rp-lb">${r.action?`<button class="btn pri sm" data-rp-act="${i}">${esc(r.action.label)}</button>`:''}<button class="btn sm" data-rp-dis="${esc(r.id)}">Dispensar por 30 dias</button></div></div>`}
function recTab(d){
 if(!d.recs.length)return `<div class="card empty"><h3>Sem recomendações por enquanto</h3><p>${d.games?'As recomendações só aparecem quando há dados que as sustentem (3+ partidas numa abertura, erros repetidos, linhas marcadas ou revisões vencidas). Importe mais partidas, faça exercícios ou monte seu repertório.':'Importe partidas ou escolha aberturas para estudar e as recomendações aparecem aqui.'}</p></div>`;
 return `<p class="sm mut" style="margin:0 0 10px">Cada recomendação mostra os dados em que se baseia. Nenhuma é criada sem esses dados.</p>`+d.recs.slice(0,R.CFG.top).map(recCardH).join('')+
  (d.recs.length>R.CFG.top?`<details class="rp-more"><summary class="sm">Ver mais ${d.recs.length-R.CFG.top}</summary>${d.recs.slice(R.CFG.top).map((r,i)=>recCardH(r,i+R.CFG.top)).join('')}</details>`:'');
}

/* ----- aba: evolução por abertura ----- */
function evoCard(d,e){
 const ev=d.evo[e.id],ch=d.st.ent[e.id];const S_=ev.states;
 return `<div class="card rp-evo" data-rp-evo="${esc(e.id)}"><div class="card-h"><h3>${esc(e.name)}</h3><span class="sm faint">${ch?esc(R.ENT[ch.st]):'fora do repertório'}</span></div>
  <p class="sm" style="margin:0 0 8px"><b>${esc(R.stateLine(ev))}</b></p>
  <div class="rp-states">${Object.keys(R.STATE_NAME).map(k=>`<div class="rp-st ${S_[k].s}"><div>${chip(S_[k].s,`${R.STATE_NAME[k]}: ${SN[S_[k].s]}`)}</div><div class="sm mut">${esc(S_[k].txt)}</div></div>`).join('')}</div>
  <div class="rp-bars">${ev.bars.map(b=>`<div class="rp-br"><span class="sm">${esc(b.n)}</span>${bar(b.v,b.txt)}<span class="sm mut">${esc(b.txt)}</span></div>`).join('')}</div>
  ${ev.applied.before?`<p class="sm faint" style="margin:8px 0 0">${ev.applied.before} partida(s) foram jogadas antes de você começar a estudar (${pc(ev.applied.beforeScore)}); só as seguintes contam como aplicação.</p>`:''}</div>`;
}
function evoTab(d){
 const E=d.c.cat.entries.slice().sort((a,b)=>(d.st.ent[b.id]?1:0)-(d.st.ent[a.id]?1:0));
 return `<p class="sm mut" style="margin:0 0 10px">Quatro coisas diferentes: <b>estudada</b> (você fez o treino), <b>memorizada</b> (lembra as linhas depois de dias), <b>compreendida</b> (reconhece planos e estruturas) e <b>aplicada com sucesso</b> (funcionou nas partidas jogadas depois de estudar). Acertar poucas vezes não conta como domínio.</p>`+E.map(e=>evoCard(d,e)).join('');
}

function view(){
 const d=data();if(!d)return '<div class="card empty"><h3>Carregando…</h3></div>';
 const tab=S.ui.acaRp||'rep';
 return `<div class="aca rp">${head(tab,d)}<div id="rpBody" style="margin-top:12px">${tab==='real'?realTab(d):tab==='rec'?recTab(d):tab==='evo'?evoTab(d):repTab(d)}</div></div>`;
}

/* ---------- ligação com o resto do app ---------- */
const top=()=>{if(!LAL.academyReady||!LAL.academyReady()||!ctx())return null;const d=data();return d?d.recs[0]||null:null};
/* cartão do Painel: a principal recomendação de abertura (sem repetir indicadores do painel) */
function card(){
 if(!S.user||!myGames().length)return '';
 const ready=LAL.academyReady&&LAL.academyReady()&&ctx();
 const engaged=Object.keys(RP().ent).length||(S.acab.ad&&S.acab.ad.lg&&S.acab.ad.lg.length);
 if(!ready&&!engaged)return `<div class="card rp-card" data-rp-card=""><div class="card-h"><h3>Aberturas: o que estudar a seguir</h3><a href="#treino" data-rp-go="rec">Abrir repertório</a></div><p class="sm mut" style="margin:0">Escolha as aberturas que quer jogar e estudar e compare com as suas partidas. As recomendações usam só os seus dados.</p></div>`;
 if(!ready){if(LAL.academyLoad&&!card._ld){card._ld=1;LAL.academyLoad().then(()=>{card._ld=0;if(S.route.v==='painel'||S.route.v==='plano')LAL.render()}).catch(()=>{card._ld=0})}
  return `<div class="card rp-card" data-rp-card=""><div class="card-h"><h3>Aberturas</h3><a href="#treino" class="sm" data-rp-go="rec">Ver recomendações</a></div><p class="sm mut" style="margin:0">Carregando suas recomendações de abertura…</p></div>`}
 const r=top(),d=data();const n=Object.keys(d.st.ent).length;
 return `<div class="card rp-card" data-rp-card=""><div class="card-h"><h3>Aberturas: o que estudar a seguir</h3><a href="#treino" class="sm" data-rp-go="rec">Abrir repertório</a></div>
  ${r?`<p style="margin:0 0 4px"><b>${esc(r.title)}</b></p><p class="sm mut" style="margin:0">${esc(r.why[0])}</p>`:`<p class="sm mut" style="margin:0">Sem recomendação por enquanto: ${n?'seu repertório está em dia.':'escolha as aberturas que quer jogar e estudar em Treino › Aberturas › Repertório pessoal.'}</p>`}</div>`;
}
/* linha para a tela de análise de uma partida */
function gameLine(g){
 if(!LAL.academyReady||!LAL.academyReady()||!ctx())return '';
 const c=ctx();const cv=convert(g);if(!cv)return '';const r=R.analyzeGame(c,cv);if(!r)return '';
 const e=c.cat.byId.get(r.entry),ch=RP().ent[r.entry];
 return `<div class="sm rp-gl" data-rp-gl="">Academia: esta partida entrou na <b>${esc(e.name)}</b> (${r.role==='jogo'?'seu lado':'lado do adversário'})${ch?`, que está no seu repertório (${esc(R.ENT[ch.st].toLowerCase())})`:''}. ${r.dev?`${r.dev.by==='me'?'Você':'O adversário'} saiu da teoria no lance ${r.dev.no} com ${esc(r.dev.san)}${r.dev.drop!=null&&r.dev.drop>=R.CFG.badDrop?` (queda de ${Math.round(r.dev.drop)} pontos de chance)`:''}.`:'A partida seguiu a teoria conhecida até o fim.'} <a href="#treino" data-rp-go="real">Ver no repertório</a></div>`;
}
function goTo(tab){S.ui.tsub='aberturas';S.ui.acaRp=tab;S.ui.acaAd=null;S.ui.acaTree=null;S.ui.acaGames=false;S.ui.acaGame=null;S.ui.acaEntry=null;S.ui.acaFrom=false}

/* ---------- eventos ---------- */
document.addEventListener('click',e=>{
 const t=e.target;if(!t.closest)return;let b;
 if(b=t.closest('[data-rp-go]')){e.preventDefault();goTo(b.dataset.rpGo);location.hash='treino';LAL.render();window.scrollTo(0,0);return}
 if(b=t.closest('[data-aca-rp]')){goTo(b.dataset.acaRp||'rep');LAL.render();window.scrollTo(0,0);return}
 if(!S.ui.acaRp)return;
 if(t.closest('[data-rp-back]')){S.ui.acaRp=null;LAL.render();return}
 if(b=t.closest('[data-rp-tab]')){S.ui.acaRp=b.dataset.rpTab;LAL.render();return}
 const c=ctx();if(!c)return;const st=RP();
 if(b=t.closest('[data-rp-ent]')){const [id,s]=b.dataset.rpEnt.split(':');R.setEntry(st,c,id,s||null);save();LAL.render();return}
 if(b=t.closest('[data-rp-ln]')){const [id,m]=b.dataset.rpLn.split(':');R.setLine(st,c,id,m||null);save();LAL.render();return}
 if(b=t.closest('[data-rp-open]')){S.ui.acaRpOpen=S.ui.acaRpOpen===b.dataset.rpOpen?null:b.dataset.rpOpen;LAL.render();return}
 if(b=t.closest('[data-rp-dis]')){R.dismiss(st,b.dataset.rpDis);save();LAL.render();return}
 if(b=t.closest('[data-rp-tree]')){const [id,p]=b.dataset.rpTree.split(':');S.ui.acaRp=null;if(LAL.treeOpenAt)LAL.treeOpenAt(id,p?p.split(','):[]);return}
 if(b=t.closest('[data-rp-act]')){const d=data(),r=d&&d.recs[+b.dataset.rpAct];if(!r||!r.action)return;const a=r.action;S.ui.acaRp=null;
  if(a.k==='tree'&&LAL.treeOpenAt){LAL.treeOpenAt(a.entry,a.path||[]);return}
  if(a.k==='ad'&&LAL._ad){S.ui.acaAd='home';LAL._ad.D.entry=a.entry||'';S.ui.acaAdMsg='';if(a.mode)LAL._ad.start(a.mode,a.entry);else{LAL.render();window.scrollTo(0,0)}return}
  S.ui.acaEntry=a.entry;LAL.render();window.scrollTo(0,0);return}
});
Object.assign(LAL,{rpLive:()=>S.ui.tsub==='aberturas'&&!!S.ui.acaRp&&!S.ui.acaAd&&!S.ui.acaTree,rpView:view,rpAfter:()=>{},rpCard:card,rpGameLine:gameLine,rpTop:top,rpData:data,rpState:RP,rpAdaptOpts:()=>{const c=ctx();return c?R.adaptOpts(RP(),c):{}},_rp:{R,data,convert,goTo}});
}
