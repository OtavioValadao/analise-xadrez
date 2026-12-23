'use strict';
/* Lance a Lance · análise, evolução (competências, comparação, semana, metas), configurações e início */
{
const {S,byKey,Q,$,esc,fmt,clamp,mean,day,fdate,keyOf,PH,CLS,CLN,TAGS,WT,BANDS,family,myGames,analysed,queueList,ico,lineChart,delta,render,toast,kv,kvU,MIN,rate,phaseStats,graves,weaknesses,mainClass,curRating,score,monthsOf,accOf,insuf,AFTER,VIEWS,ENGINE_NAME}=LAL;
const mini=(...a)=>LAL.mini(...a);
const seg=(k,cur,L)=>`<div class="seg" role="tablist">${L.map(([v,n])=>`<button role="tab" data-k="${k}" data-sub="${v}" aria-selected="${cur===v}">${n}</button>`).join('')}</div>`;

/* ================= análise ================= */
VIEWS.analise=function(){
 const A=analysed();const sub=S.ui.sub;
 const head=`<div class="pg-h${sub==='aberturas'&&S.ui.opSel?' slim':''}"><div><h1>Análise</h1><p>${A.length} partidas analisadas pelo ${esc(ENGINE_NAME)} (profundidade ${S.cfg.depth}).</p></div>${seg('sub',sub,[['padroes','Padrões'],['fases','Fases'],['mates','Mates'],['aberturas','Repertório']])}</div>`;
 if(sub==='aberturas'){const v=LAL.repertoireView&&LAL.repertoireView();return head+(v||((LAL.openingsFailed&&LAL.openingsFailed()?`<div class="card" style="padding:12px 16px;margin-bottom:12px"><p class="sm" style="margin:0">A base de nomes das variantes não carregou, então o repertório aparece resumido por família. <button class="lnk sm" data-op-retry>Tentar de novo</button></p></div>`:'')+repertorio(A)))}
 if(!A.length)return head+`<div class="card empty"><h3>A análise está começando</h3><p>Os resultados aparecem aqui assim que as primeiras partidas forem analisadas.</p></div>`;
 return head+({padroes:aPadroes,fases:aFases,mates:aMates}[sub]||aPadroes)(A);
};
function aPadroes(A){
 const W=weaknesses(A);const mx=W[0]?.r||1;const sel=S.ui.tagSel;
 const all=A.flatMap(x=>x.a.sum.errs.map(o=>({o,g:x.g}))).filter(x=>sel==='all'?x.o.cls==='b'||x.o.tags.length:x.o.tags.includes(sel)).sort((a,b)=>b.o.drop-a.o.drop).slice(0,12);
 return `${A.length<MIN.diag?`<div style="margin-bottom:14px">${insuf(A.length,MIN.diag)}</div>`:''}<div class="grid g21" style="margin-bottom:16px"><div class="card"><h3 style="margin-bottom:6px">Frequência por partida</h3><p class="sm mut">Erro = queda de 20 pontos ou mais na chance de vencer; erro grave = 30 ou mais.</p>${W.map(x=>`<div class="hb"><span>${esc(TAGS[x.t].n)}</span><div class="t"><i style="width:${x.r/mx*100}%"></i></div><span class="v">${fmt(x.r,2)}</span></div>`).join('')||'<p class="mut">Nenhum padrão encontrado.</p>'}</div>
 <div class="card">${W.slice(0,3).map(x=>`<h3>${esc(TAGS[x.t].n)}</h3><p class="sm mut" style="margin:4px 0 14px">${esc(TAGS[x.t].d)}</p>`).join('')}<a class="btn pri sm" href="#treino" data-tema="${W[0]?W[0].t:'todos'}" data-tsub="livre">${ico('target')}Treinar esses erros</a></div></div>
 <div class="card-h"><h3>Momentos críticos</h3><span class="sm mut">Vermelho: seu lance · Azul: melhor lance</span></div>
 <div class="chips" style="margin-bottom:14px">${[['all','Erros graves']].concat(W.map(x=>[x.t,TAGS[x.t].n])).map(([k,n])=>`<button class="chip" data-tag="${k}" aria-pressed="${sel===k}">${esc(n)}</button>`).join('')}</div>
 <div class="minis">${all.map(x=>mini(x.o,x.g)).join('')||'<p class="mut">Nenhum momento nesta categoria.</p>'}</div>`;
}
function aFases(A){
 const ph=['o','m','e'].map(p=>({p,...phaseStats(A,p)}));const worst=ph.filter(x=>x.n>=MIN.phase).sort((a,b)=>a.acc-b.acc)[0];
 const tg=p=>{const c={};A.forEach(x=>x.a.sum.errs.filter(o=>o.ph===p).forEach(o=>o.tags.forEach(t=>c[t]=(c[t]||0)+1)));return Object.keys(c).sort((a,b)=>c[b]-c[a]).slice(0,3).map(t=>`<span class="tag">${esc(TAGS[t].n)} · ${c[t]}</span>`).join(' ')||'<span class="sm faint">sem padrão marcante</span>'};
 const ADV={o:'Repertório curto e princípios: desenvolvimento, centro e roque. Veja a aba Repertório.',m:'Táticas diárias e checagem de xeques, capturas e ameaças. É onde a maioria das partidas se decide.',e:'Finais básicos: rei e peão, Lucena e Philidor. A aba Treino › Finais tem as trilhas.'};
 return `<div class="grid g3" style="margin-bottom:16px">${ph.map(x=>`<div class="card kpi" style="${x===worst?'border-color:var(--loss)':''}"><div class="l">${PH[x.p]}${x===worst?'<span class="tag">mais fraca</span>':''}</div><div class="v num">${x.n>=MIN.phase?fmt(x.acc,1)+'%':'–'}</div><div class="sm mut">${x.n} lances · ${fmt(x.err,2)} erros por partida</div>${x.n<MIN.phase?`<div class="insuf" style="margin-top:8px">Menos de ${MIN.phase} lances nesta fase.</div>`:''}<div style="margin:10px 0">${tg(x.p)}</div><p class="sm" style="margin:0">${ADV[x.p]}</p></div>`).join('')}</div>
 <div class="card"><div class="card-h"><h3>Precisão estimada por fase, mês a mês</h3><div class="legend"><span><i style="background:#4c6fff"></i>Abertura</span><span><i style="background:#1f9d63"></i>Meio-jogo</span><span><i style="background:#e0483a"></i>Final</span></div></div><div class="fig" id="chF"></div></div>`;
}
AFTER.analise=()=>{if(S.ui.sub==='aberturas'&&S.ui.opSel&&LAL.openingSetup)LAL.openingSetup();const el=$('#chF');if(!el)return;const ms=monthsOf(analysed());if(ms.length<1)return;const col={o:'#4c6fff',m:'#1f9d63',e:'#e0483a'};
 lineChart(el,['o','m','e'].map(p=>({color:col[p],dots:true,pts:ms.map((m,k)=>{const s=phaseStats(m.A,p);return{x:k,y:s.n>=15?s.acc:null}}).filter(q=>q.y!=null)})),{y1:100,xt:ms.map((m,k)=>({x:k,l:m.k.slice(5)+'/'+m.k.slice(2,4)})),aria:'Precisão por fase por mês'})};
function aMates(A){
 const ch=A.reduce((s,x)=>s+x.a.sum.mateCh,0),ok=A.reduce((s,x)=>s+x.a.sum.mateOk,0);
 const ms=A.flatMap(x=>x.a.sum.errs.filter(o=>o.n&&o.tags.some(t=>t==='mate_perdido'||t==='mate_lento')).map(o=>({o,g:x.g})));
 const lost=ms.filter(x=>x.o.tags.includes('mate_perdido')).length,slow=ms.filter(x=>x.o.tags.includes('mate_lento'));
 const extra=slow.length?mean(slow.map(x=>x.o.after-(x.o.n-1))):null;
 const byN=[1,2,3,4,5,6].map(n=>({n,m:ms.filter(x=>x.o.n===n).length}));const mx=Math.max(1,...byN.map(x=>x.m));
 return `<div class="grid g4" style="margin-bottom:16px"><div class="card kpi"><div class="l">Chances de mate</div><div class="v num">${ch}</div><span class="sm mut">mate forçado em até 6</span></div><div class="card kpi"><div class="l">Caminho mais curto</div><div class="v num win">${ch?fmt(ok/ch*100)+'%':'–'}</div><span class="sm mut">${ok} vezes</span></div><div class="card kpi"><div class="l">Mates mais lentos</div><div class="v num" style="color:var(--warn)">${slow.length}</div><span class="sm mut">${extra!=null?`${fmt(extra,1)} lance(s) a mais em média`:'—'}</span></div><div class="card kpi"><div class="l">Mates perdidos</div><div class="v num loss">${lost}</div><span class="sm mut">o mate escapou</span></div></div>
 <div class="grid g21" style="margin-bottom:16px"><div class="card"><h3 style="margin-bottom:8px">Onde os mates escapam</h3>${byN.map(x=>`<div class="hb"><span>Mate em ${x.n}</span><div class="t"><i style="width:${x.m/mx*100}%"></i></div><span class="v">${x.m}</span></div>`).join('')}</div><div class="card"><h3>Como melhorar</h3><ul class="sm mut" style="padding-left:18px">${TAGS.mate_perdido.como.map(c=>`<li>${esc(c)}</li>`).join('')}</ul><a class="btn pri sm" href="#treino" data-tema="mates" data-tsub="livre">${ico('target')}Treinar meus mates</a></div></div>
 <div class="minis">${ms.sort((a,b)=>a.o.n-b.o.n).slice(0,12).map(x=>mini(x.o,x.g)).join('')||'<div class="card empty" style="grid-column:1/-1"><h3>Nenhum mate escapou</h3><p>Ótimo sinal. Continue assim.</p></div>'}</div>`;
}

/* ================= repertório por cor ================= */
function repertorio(){
 const c=S.ui.repCor||'w';const G=myGames().filter(g=>g.me===c);
 const head=`<div class="chips" style="margin-bottom:14px"><button class="chip" data-rep="w" aria-pressed="${c==='w'}"><span class="side-dot w"></span>Com brancas · ${myGames().filter(g=>g.me==='w').length}</button><button class="chip" data-rep="b" aria-pressed="${c==='b'}"><span class="side-dot b"></span>Com pretas · ${myGames().filter(g=>g.me==='b').length}</button></div>`;
 if(!G.length)return head+'<div class="card empty"><h3>Nenhuma partida com esta cor</h3></div>';
 const fam={};G.forEach(g=>{const f=family(g.opening);(fam[f]=fam[f]||[]).push(g)});
 const rows=Object.entries(fam).map(([f,L])=>{const A=L.map(g=>({g,a:S.ana.get(g.key)})).filter(x=>x.a&&x.a.sum);const ev=A.map(x=>x.a.sum.evalOpen).filter(v=>v!=null);const vars={};L.forEach(g=>vars[g.opening]=(vars[g.opening]||0)+1);
  const r={f,n:L.length,sc:score(L),ev:ev.length>=3?mean(ev):null,acc:A.length>=3?phaseStats(A,'o').acc:null,na:A.length,vars:Object.entries(vars).sort((a,b)=>b[1]-a[1]).slice(0,3)};
  r.st=r.n<MIN.open?'pouca':(r.sc<40||(r.ev!=null&&r.ev<-80))?'rev':r.sc>=55&&(r.ev==null||r.ev>-30)?'forte':'ok';return r}).sort((a,b)=>b.n-a.n);
 const big=rows.filter(r=>r.n>=MIN.open);const best=big.slice().sort((a,b)=>b.sc-a.sc)[0],worst=big.slice().sort((a,b)=>a.sc-b.sc)[0];
 const ST={pouca:'<span class="tag n">amostra pequena</span>',rev:'<span class="tag" style="color:var(--loss)">revisar</span>',forte:'<span class="tag g">forte</span>',ok:'<span class="tag n">estável</span>'};
 const evT=v=>v==null?'–':(v>0?'+':'')+fmt(v/100,2);
 return head+`<div class="grid g3" style="margin-bottom:16px"><div class="card kpi"><div class="l">Partidas</div><div class="v num">${G.length}</div><span class="sm mut">${fmt(score(G))}% dos pontos</span></div>
 <div class="card kpi"><div class="l">Melhor linha</div><div class="v" style="font-size:18px">${best?esc(best.f):'–'}</div><span class="sm mut">${best?`${fmt(best.sc)}% em ${best.n} partidas`:`nenhuma abertura com ${MIN.open}+ partidas`}</span></div>
 <div class="card kpi"><div class="l">Pede revisão</div><div class="v" style="font-size:18px">${worst&&worst!==best&&worst.sc<50?esc(worst.f):'–'}</div><span class="sm mut">${worst&&worst!==best&&worst.sc<50?`${fmt(worst.sc)}% em ${worst.n} partidas`:'nenhuma abaixo de 50%'}</span></div></div>
 <div class="card" style="padding:0"><div class="scroll"><table class="t stack"><thead><tr><th>Abertura</th><th class="n">Partidas</th><th class="n">Pontos</th><th class="n">Avaliação ao sair da abertura</th><th class="n">Precisão na abertura</th><th>Situação</th></tr></thead><tbody>${rows.slice(0,25).map(r=>`<tr><td class="w"><b>${esc(r.f)}</b><span class="sm faint" style="display:block">${r.vars.map(([v,n])=>`${esc(v)} (${n})`).join(' · ')}</span></td><td class="n">${r.n}</td><td class="n ${r.n>=MIN.open?(r.sc>=55?'win':r.sc<45?'loss':''):''}">${fmt(r.sc)}%</td><td class="n">${evT(r.ev)}</td><td class="n">${r.acc!=null?fmt(r.acc,1)+'%':'–'}</td><td>${ST[r.st]}</td></tr>`).join('')}</tbody></table></div></div>
 <p class="sm faint" style="margin-top:10px">Avaliação do motor no fim da fase de abertura, do seu ponto de vista (em peões). Situação só é atribuída com ${MIN.open} ou mais partidas; avaliação e precisão exigem 3 partidas analisadas.</p>`;
}

/* ================= competências e comparações ================= */
const TACT=['tatica_perdida','deixou_peca','mate_perdido'],KING=['mate_permitido','sem_roque'];
const perGame=(A,ts)=>A.length?A.reduce((s,x)=>s+ts.reduce((k,t)=>k+(x.a.sum.tags[t]||0),0),0)/A.length:null;
function conv(A){const W=A.filter(x=>x.a.sum.maxWp>=90);return{n:W.length,v:W.length?W.filter(x=>x.g.res==='win').length/W.length*100:null}}
function clock(A){const C=A.filter(x=>x.a.sum.clk20!=null);return{n:C.length,v:C.length?C.filter(x=>x.a.sum.clk20>=.4).length/C.length*100:null,to:C.length?C.filter(x=>x.g.res==='loss'&&x.g.how==='timeout').length/C.length*100:null,hurry:perGame(C,['pressa','apuro_tempo'])}}
function skills(A){
 const R=A.slice(0,40);const cv=conv(R),ck=clock(R);
 return[
  {k:'tat',n:'Cálculo tático',v:perGame(R,TACT),f:v=>fmt(v,2),u:'erros táticos por partida',n0:R.length,min:MIN.diag,lower:true,txt:'Táticas perdidas, peças deixadas sem defesa e mates perdidos.',tema:'tatica_perdida'},
  {k:'tmp',n:'Gestão do tempo',v:ck.v,f:v=>fmt(v)+'%',u:'das partidas chegam ao lance 20 com 40%+ do relógio',n0:ck.n,min:MIN.clock,txt:ck.n>=MIN.clock?`Derrotas por tempo: ${fmt(ck.to)}% · erros por pressa ou apuro: ${fmt(ck.hurry,2)} por partida.`:'Usa o relógio registrado no PGN (partidas não diárias).',tema:'pressa'},
  {k:'rei',n:'Segurança do rei',v:perGame(R,KING),f:v=>fmt(v,2),u:'problemas por partida',n0:R.length,min:MIN.diag,lower:true,txt:'Mates permitidos e rei no centro sem roque com as damas no tabuleiro.',tema:'mate_permitido'},
  {k:'cnv',n:'Conversão de vantagem',v:cv.v,f:v=>fmt(v)+'%',u:'das posições ganhas viraram vitória',n0:cv.n,min:MIN.conv,txt:`Partidas em que você chegou a 90%+ de chance de vencer (${cv.n} nas últimas ${R.length}).`,tema:'vitoria_escapou'}
 ];
}
const METRICS=[
 {n:'Pontos',f:A=>score(A.map(x=>x.g)),d:0,u:'%',up:true},
 {n:'Precisão estimada',f:accOf,d:1,u:'%',up:true},
 {n:'Erros graves por partida',f:A=>mean(A.map(graves)),d:2,up:false},
 {n:'Erros táticos por partida',f:A=>perGame(A,TACT),d:2,up:false},
 {n:'Problemas do rei por partida',f:A=>perGame(A,KING),d:2,up:false},
 {n:'Conversão de vantagem',f:A=>{const c=conv(A);return c.n>=3?c.v:null},d:0,u:'%',up:true},
 {n:'Relógio ok no lance 20',f:A=>{const c=clock(A);return c.n>=5?c.v:null},d:0,u:'%',up:true}
];
function compare(A){
 if(A.length<10)return insuf(A.length,10);
 const a=A.slice(0,10),b=A.length>=30?A.slice(0,30):null;
 const rows=METRICS.map(m=>{const x=m.f(a),y=b?m.f(b):null;let tr='';if(x!=null&&y!=null){const d=x-y,th=m.u==='%'?3:m.d===2?.08:1;tr=Math.abs(d)<th?'<span class="delta-flat">estável</span>':(d>0)===m.up?'<span class="delta-up">melhor</span>':'<span class="delta-down">pior</span>'}
  const v=z=>z==null?'<span class="faint">–</span>':fmt(z,m.d)+(m.u||'');return `<div>${m.n}</div><div class="r">${v(x)}</div><div class="r">${v(y)}</div><div class="r">${tr}</div>`}).join('');
 return `<div class="cmp"><div class="h">Indicador</div><div class="h r">Últimas 10</div><div class="h r">Últimas 30</div><div class="h r">Tendência</div>${rows}</div>${b?'':`<p class="sm faint" style="margin-top:8px">A coluna de 30 partidas aparece com 30 partidas analisadas (agora: ${A.length}).</p>`}<p class="sm faint" style="margin-top:6px">Conversão exige 3 posições ganhas na janela; relógio exige 5 partidas com relógio.</p>`;
}
function goals(A,band){
 const R=A.slice(0,20);if(R.length<MIN.diag)return insuf(R.length,MIN.diag);
 const g=band.g;const cv=conv(R);const mch=R.reduce((s,x)=>s+x.a.sum.mateCh,0),mok=R.reduce((s,x)=>s+x.a.sum.mateOk,0);
 const L=[
  {n:'Erros graves por partida',v:mean(R.map(graves)),t:g.graves,lower:true,d:2},
  {n:'Precisão estimada',v:accOf(R),t:g.acc,d:1,u:'%'},
  {n:'Conversão de vantagem',v:cv.n>=MIN.conv?cv.v:null,t:g.conv,d:0,u:'%',why:cv.n<MIN.conv?`precisa de ${MIN.conv} posições ganhas (há ${cv.n})`:''},
  {n:'Mates pelo caminho certo',v:mch>=5?mok/mch*100:null,t:g.mate,d:0,u:'%',why:mch<5?`precisa de 5 chances de mate (há ${mch})`:''}
 ];
 return L.map(x=>{const ok=x.v!=null&&(x.lower?x.v<=x.t:x.v>=x.t);const pct=x.v==null?0:x.lower?clamp(x.t/Math.max(x.v,.01)*100,0,100):clamp(x.v/x.t*100,0,100);
  return `<div class="metric-row"><span>${x.n} <span class="sm faint">meta ${x.lower?'≤':'≥'} ${fmt(x.t,x.d)}${x.u||''}</span></span><span class="mv ${x.v==null?'faint':ok?'win':''}">${x.v==null?'–':fmt(x.v,x.d)+(x.u||'')}${ok?' ✓':''}</span><div class="meter"><i style="width:${pct}%;${ok?'background:var(--win)':''}"></i></div>${x.why?`<span class="sm faint" style="grid-column:1/-1">${x.why}</span>`:''}</div>`}).join('')+`<p class="sm faint" style="margin-top:8px">Metas da faixa ${esc(band.nome)}, medidas nas últimas ${R.length} partidas analisadas.</p>`;
}
function weekly(A){
 const now=Date.now();const W=A.filter(x=>now-x.g.ts<7*864e5);const B=A.filter(x=>now-x.g.ts>=7*864e5&&now-x.g.ts<37*864e5);
 if(W.length<MIN.week)return `<div class="card"><h3>Diagnóstico da semana</h3><div style="margin-top:10px">${insuf(W.length,MIN.week,'partidas analisadas nos últimos 7 dias')}</div></div>`;
 const sc=score(W.map(x=>x.g)),acc=accOf(W),gr=mean(W.map(graves));const base=B.length>=10;
 const tw=weaknesses(W)[0];const best=W.filter(x=>x.a.sum.acc!=null).sort((a,b)=>b.a.sum.acc-a.a.sum.acc)[0];
 const worst=W.flatMap(x=>x.a.sum.errs.map(o=>({o,g:x.g}))).sort((a,b)=>b.o.drop-a.o.drop)[0];
 const rec=tw?`Nesta semana, o padrão mais caro foi “${TAGS[tw.t].n.toLowerCase()}” (${tw.c} vez${tw.c>1?'es':''} em ${W.length} partidas). ${TAGS[tw.t].lic}`:'Nenhum padrão de erro se repetiu nesta semana.';
 return `<div class="card"><div class="card-h"><h3>Diagnóstico da semana</h3><span class="sm mut">${W.length} partidas · últimos 7 dias</span></div>
 <div class="grid g3" style="gap:12px;margin-bottom:12px"><div><div class="sm mut">Pontos</div><div class="disp" style="font-size:24px;font-weight:800">${fmt(sc)}%</div>${base?delta(sc-score(B.map(x=>x.g)),'up',' pts')+' <span class="sm faint">vs. 30 dias antes</span>':''}</div><div><div class="sm mut">Precisão estimada</div><div class="disp" style="font-size:24px;font-weight:800">${fmt(acc,1)}%</div>${base?delta(acc-accOf(B),'up',' pts',1):''}</div><div><div class="sm mut">Erros graves por partida</div><div class="disp" style="font-size:24px;font-weight:800">${fmt(gr,2)}</div>${base?delta(gr-mean(B.map(graves)),'down','',2):''}</div></div>
 <div class="kq">${esc(rec)}</div>
 ${best?`<p class="sm" style="margin:12px 0 0"><b>Melhor partida:</b> <a href="#partida/${keyOf(best.g.key)}">${esc(best.g.opp)} · ${fmt(best.a.sum.acc,1)}%</a></p>`:''}
 ${worst?`<p class="sm" style="margin:6px 0 0"><b>Lance mais caro:</b> <a href="#partida/${keyOf(worst.g.key)}/${worst.o.i}">${esc(LAL.mvText(worst.o))} contra ${esc(worst.g.opp)}</a> (−${worst.o.drop} pts)</p>`:''}
 ${!base?'<p class="sm faint" style="margin-top:8px">Comparação com o mês anterior aparece com 10 partidas analisadas nesse período.</p>':''}</div>`;
}
function recommendations(A,band,sk){
 const R=[];const W=weaknesses(A.slice(0,40));
 if(A.length>=MIN.diag&&W[0])R.push({t:`Treinar: ${TAGS[W[0].t].n.toLowerCase()}`,why:`É o padrão que mais custa pontos: ${LAL.vez(W[0].r)} por partida nas últimas ${Math.min(40,A.length)}.`,href:'#treino',tema:W[0].t});
 const ph=['o','m','e'].map(p=>({p,...phaseStats(A.slice(0,40),p)})).filter(x=>x.n>=MIN.phase).sort((a,b)=>a.acc-b.acc)[0];
 if(A.length>=MIN.diag&&ph){const T={o:['Revisar o repertório','#analise','aberturas'],m:['Táticas do meio-jogo','#treino',null],e:['Trilhas de finais','#treino',null]}[ph.p];R.push({t:T[0],why:`O ${PH[ph.p].toLowerCase()} é a sua fase de menor precisão (${fmt(ph.acc,1)}%).`,href:T[1],sub:T[2],tsub:ph.p==='e'?'finais':ph.p==='m'?'livre':null,tema:ph.p==='m'?'m':null})}
 for(const s of sk){if(s.n0<s.min||s.v==null)continue;
  if(s.k==='tmp'&&s.v<60)R.push({t:'Distribuir melhor o relógio',why:`Só ${fmt(s.v)}% das partidas chegam ao lance 20 com 40% do tempo. ${TAGS.apuro_tempo.como[0]}`});
  if(s.k==='cnv'&&s.v<band.g.conv)R.push({t:'Converter posições ganhas',why:`${fmt(s.v)}% de conversão (meta ${band.g.conv}%). Finais técnicos ajudam a simplificar com segurança.`,href:'#treino',tsub:'finais'});
  if(s.k==='rei'&&s.v>.3)R.push({t:'Segurança do rei',why:`${fmt(s.v,2)} problemas de segurança do rei por partida.`,href:'#treino',tema:'mate_permitido'})}
 const nl=LAL.ALL_L.find(l=>!S.acad[l.id]?.done);if(nl&&R.length<5)R.push({t:`Final: ${nl.n}`,why:'Próxima lição na trilha de finais.',href:'#treino',tsub:'finais'});
 if(!R.length)return '<p class="mut sm">As recomendações aparecem quando houver partidas analisadas suficientes.</p>';
 return `<div class="lessons">${R.slice(0,5).map((r,k)=>`<a class="lesson" href="${r.href||'#plano'}"${r.tema?` data-tema="${r.tema}"`:''}${r.tsub?` data-tsub="${r.tsub}"`:r.tema?' data-tsub="livre"':''}${r.sub?` data-goanalise="${r.sub}"`:''} style="text-decoration:none"><span class="st">${k+1}</span><span><b>${esc(r.t)}</b><span class="sm mut" style="display:block">${esc(r.why)}</span></span><span>${r.href?ico('next','',16):''}</span></a>`).join('')}</div>`;
}
document.addEventListener('click',e=>{const a=e.target.closest('[data-goanalise]');if(a)S.ui.sub=a.dataset.goanalise});

/* ================= diagnóstico inteligente =================
   Oito áreas, cada uma com métrica, referência da faixa, gravidade (0 a 1), confiança (amostra / mínimo)
   e tamanho da amostra. Áreas sem amostra mínima aparecem, mas não entram na prioridade. */
const AREA_TAGS={rei:['mate_permitido','sem_roque'],tat:['tatica_perdida','mate_perdido','mate_lento'],pec:['deixou_peca'],cnv:['vitoria_escapou'],tmp:['pressa','apuro_tempo'],abe:[],mei:[],fin:[]};
const AREA_PH={abe:'o',mei:'m',fin:'e'};
function posCount(A,ts,ph){return A.reduce((s,x)=>s+x.a.sum.errs.filter(o=>ph?o.ph===ph&&(o.cls==='b'||o.cls==='m'):o.tags.some(t=>ts.includes(t))).length,0)}
function trainStat(ts,ph){const since=Date.now()-60*864e5;const E=S.tlog.filter(e=>e.t>since&&e.q!=null&&(ph?e.ph===ph:(e.tags||[]).some(t=>ts.includes(t))));return E.length>=5?{n:E.length,first:E.filter(e=>e.k==='first').length/E.length}:null}
function diagnosis(A,band){
 const R=A.slice(0,40);const g=band.g;const N=R.length;const sev=(v,good,bad)=>clamp((v-good)/(bad-good),0,1);
 const cv=conv(R),ck=clock(R);const L=[];
 const per=ts=>perGame(R,ts);
 L.push({k:'rei',n:'Segurança do rei',v:N?per(AREA_TAGS.rei):null,fmt:v=>fmt(v,2)+' por partida',ref:`até ${fmt(g.graves*.25,2)}`,s:v=>sev(v,g.graves*.25,g.graves*.8),n0:N,min:MIN.diag,unit:'partidas',txt:'Mates permitidos e rei no centro sem roque.'});
 L.push({k:'tat',n:'Cálculo tático',v:N?per(AREA_TAGS.tat):null,fmt:v=>fmt(v,2)+' por partida',ref:`até ${fmt(g.graves*.5,2)}`,s:v=>sev(v,g.graves*.5,g.graves*1.5),n0:N,min:MIN.diag,unit:'partidas',txt:'Táticas não vistas e mates perdidos ou mais lentos.'});
 L.push({k:'pec',n:'Peças desprotegidas',v:N?per(AREA_TAGS.pec):null,fmt:v=>fmt(v,2)+' por partida',ref:`até ${fmt(g.graves*.3,2)}`,s:v=>sev(v,g.graves*.3,g.graves),n0:N,min:MIN.diag,unit:'partidas',txt:'Lances depois dos quais o adversário captura uma peça sua.'});
 L.push({k:'cnv',n:'Conversão de vantagem',v:cv.v,fmt:v=>fmt(v)+'% convertidas',ref:`${g.conv}% ou mais`,s:v=>sev(g.conv-v,0,35),n0:cv.n,min:MIN.conv,unit:'posições ganhas',txt:'Partidas em que você chegou a 90%+ de chance de vencer.'});
 L.push({k:'tmp',n:'Gestão do tempo',v:ck.v,fmt:v=>`${fmt(ck.to)}% de derrotas por tempo · ${fmt(v)}% com relógio ok no lance 20`,ref:'até 5% de derrotas por tempo e 70% ou mais com relógio ok',s:v=>Math.max(sev(70-v,0,40),ck.to!=null?sev(ck.to,5,25):0),n0:ck.n,min:MIN.clock,unit:'partidas com relógio',txt:'Relógio registrado no PGN: tempo restante no lance 20 e derrotas por tempo.'});
 const EO=R.map(x=>x.a.sum.evalOpen).filter(v=>v!=null);
 L.push({k:'abe',n:'Aberturas',v:EO.length?mean(EO):null,fmt:v=>(v>0?'+':'')+fmt(v/100,2)+' ao sair da abertura',ref:'−0,30 ou melhor',s:v=>sev(-v,30,180),n0:EO.length,min:MIN.diag,unit:'partidas',txt:'Avaliação média do motor no fim da abertura, do seu lado.'});
 for(const [k,n] of [['mei','Meio-jogo'],['fin','Finais']]){const P=phaseStats(R,AREA_PH[k]);L.push({k,n,v:P.acc,fmt:v=>fmt(v,1)+'% de precisão',ref:`${g.acc}% ou mais`,s:v=>sev(g.acc-v,0,18),n0:P.n,min:MIN.phase,unit:'lances',games:R.filter(x=>x.a.sum.phase[AREA_PH[k]].n>0).length,txt:k==='mei'?'Precisão estimada nos lances de meio-jogo.':'Precisão estimada nos lances de final.'})}
 L.forEach(a=>{a.ok=a.v!=null&&a.n0>=a.min;a.games=a.games??(a.unit==='partidas'?a.n0:N);a.pos=a.k==='cnv'?null:posCount(R,AREA_TAGS[a.k],AREA_PH[a.k]);a.sev=a.ok?a.s(a.v):null;a.conf=a.ok?Math.min(1,a.n0/(a.min*2)):a.n0/a.min;a.pri=a.ok?a.sev*(.5+.5*a.conf):null;a.tr=trainStat(AREA_TAGS[a.k],AREA_PH[a.k])});
 return L;
}
function cycle(A,band,force){
 const L=diagnosis(A,band);const now=Date.now();
 const top=L.filter(a=>a.ok&&a.sev>=.15).sort((a,b)=>b.pri-a.pri).slice(0,3).map(a=>a.k);
 const snap=ids=>{const o={};ids.forEach(k=>{const a=L.find(x=>x.k===k);if(a&&a.ok)o[k]=a.sev});return o};
 if(force||!S.cycle||now-S.cycle.at>7*864e5||S.cycle.n!==undefined&&Math.abs(A.length-S.cycle.n)>=15){const grad=(S.cycle&&S.cycle.grad)||[];S.cycle={at:now,ids:top,n:A.length,n0:A.length,sev:snap(top),grad};kvU('cycle',S.cycle)}
 else if(!S.cycle.sev){S.cycle={...S.cycle,n0:A.length,sev:snap(S.cycle.ids),grad:[]};kvU('cycle',S.cycle)}/* ciclo criado na v3.1: passa a medir a partir de agora */
 else if(LAL.graduation){/* melhora comprovada: a área sai e a próxima prioridade entra */
  const G=LAL.graduation(L,S.cycle);if(G.length){const out=new Set(G.map(g=>g.k));const keep=S.cycle.ids.filter(k=>!out.has(k));const recent=new Set((S.cycle.grad||[]).filter(g=>now-g.at<30*864e5).map(g=>g.k).concat([...out]));
   const add=L.filter(a=>a.ok&&a.sev>=.15&&!keep.includes(a.k)&&!recent.has(a.k)).sort((a,b)=>b.pri-a.pri).slice(0,3-keep.length).map(a=>a.k);
   const sev=Object.assign({},S.cycle.sev,snap(add));S.cycle={...S.cycle,ids:keep.concat(add),sev,grad:(S.cycle.grad||[]).concat(G).slice(-12)};kvU('cycle',S.cycle)}}
 return{L,ids:S.cycle.ids.filter(k=>L.find(a=>a.k===k))};
}
/* pesos usados pelo treino para escolher posições do ciclo atual */
Object.assign(LAL,{diagnosis,cycle,AREA_TAGS,AREA_PH});
LAL.cycleWeights=function(){
 if(!S.cycle||!S.cycle.ids||!S.cycle.ids.length)return null;const tags={},ph={};
 S.cycle.ids.forEach((k,i)=>{const w=[.8,.6,.4][i]||.3;(AREA_TAGS[k]||[]).forEach(t=>tags[t]=Math.max(tags[t]||0,w));if(AREA_PH[k])ph[AREA_PH[k]]=w*.6});
 return{tags,ph};
};
function areaLink(a){if(a.k==='cnv'||a.k==='fin')return `<a class="btn sm" href="#treino" data-tsub="finais">${ico('book')}Finais</a>`;if(a.k==='abe')return `<a class="btn sm" href="#analise" data-goanalise="aberturas">Repertório</a>`;if(a.k==='tmp')return `<a class="btn sm" href="#treino" data-tema="pressa" data-tsub="livre">${ico('target')}Treinar</a>`;const t=AREA_TAGS[a.k][0]||AREA_PH[a.k];return `<a class="btn sm" href="#treino" data-tema="${t}" data-tsub="livre">${ico('target')}Treinar</a>`}
const SEV=s=>s>=.66?['Prioridade alta','r']:s>=.33?['Atenção','y']:s>=.15?['Leve','b']:['Dentro da meta','g'];
function diagView(A,band){
 const {L,ids}=cycle(A,band);const cyc=ids.map(k=>L.find(a=>a.k===k));const rest=L.filter(a=>!ids.includes(a.k)).sort((a,b)=>(b.pri??-1)-(a.pri??-1));
 const card=(a,rank)=>{const [sl,sc]=a.ok?SEV(a.sev):['Amostra insuficiente','n'];
  return `<div class="card diag${rank?' cyc':''}"><div class="card-h" style="margin:0 0 6px"><h3>${rank?`<span class="st">${rank}</span>`:''}${esc(a.n)}</h3><span class="lvl ${sc}">${sl}</span></div>
  ${a.ok?`<div><span class="v num">${a.fmt(a.v)}</span></div><div class="sm mut">Referência da faixa: ${a.ref}</div>`:`<div class="insuf">Ainda não há dados suficientes: ${a.n0} de ${a.min} ${a.unit}.</div>`}
  <p class="sm mut" style="margin:6px 0 0">${esc(a.txt)}</p>
  <p class="sm faint" style="margin:6px 0 0">Base: ${a.games} partida${a.games===1?'':'s'}${a.unit!=='partidas'?` · ${a.n0} ${a.unit}`:''}${a.pos!=null?` · ${a.pos} posiç${a.pos===1?'ão':'ões'} com erro`:''}${a.ok?` · confiança ${a.conf>=1?'boa':a.conf>=.75?'média':'baixa'}`:''}</p>
  ${a.tr?`<p class="sm" style="margin:6px 0 0">No treino: ${fmt(a.tr.first*100)}% de primeira em ${a.tr.n} tentativas (60 dias).</p>`:''}
  <div style="margin-top:10px">${areaLink(a)}</div></div>`};
 return `<div class="card" style="margin-bottom:16px"><div class="card-h"><h3>Próximo ciclo de treino</h3><span class="sm faint">desde ${fdate(S.cycle.at)} · <button class="lnk" data-act="recycle">recalcular</button></span></div>
 ${cyc.length?`<p class="sm mut" style="margin:0 0 10px">As áreas abaixo têm prioridade = gravidade × confiança da amostra. O treino de hoje passa a escolher mais posições delas. O ciclo é revisto a cada 7 dias ou a cada 15 partidas novas.</p><div class="grid g3">${cyc.map((a,i)=>card(a,i+1)).join('')}</div>`:`<p class="mut sm">${A.length<MIN.diag?`Com ${A.length} partidas analisadas ainda não dá para definir prioridades (mínimo ${MIN.diag}).`:'Nenhuma área está fora da referência da sua faixa. Continue o treino diário.'}</p>`}</div>
 <h3 style="margin:0 0 10px">Demais áreas</h3><div class="grid g3" style="margin-bottom:16px">${rest.map(a=>card(a,0)).join('')}</div>
 <div class="card" style="margin-bottom:16px"><h3 style="margin-bottom:10px">Últimas 10 contra últimas 30 partidas</h3>${compare(A)}</div>
 <p class="sm faint">Diagnóstico calculado com as últimas ${Math.min(40,A.length)} partidas analisadas. Referências pela faixa de rating ${band.nome}. São estimativas a partir da análise do motor, não um veredito: amostras pequenas não geram conclusões.</p>`;
}
document.addEventListener('click',e=>{if(e.target.closest('[data-act=recycle]')){const A=analysed(),mc=mainClass(myGames());const band=BANDS.find(b=>(curRating(mc)||1000)<b.max);cycle(A,band,true);render();toast('Ciclo recalculado com os dados atuais.')}});

/* ================= diário de evolução (indicadores internos do treino) ================= */
const wkStart=t=>{const d=new Date(t);d.setHours(0,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7));return d.getTime()};
function agg(E){const V=E.filter(e=>e.q!=null);const ms=V.map(e=>e.ms).filter(v=>v!=null&&v<30*6e4);const H=V.filter(e=>e.h>0);
 return{n:V.length,first:V.filter(e=>e.k==='first').length,ok:V.filter(e=>e.q>=3).length,hint:H.length,hintOk:H.filter(e=>e.q>=3).length,second:V.filter(e=>e.k==='second').length,ms:ms.length?mean(ms):null,eng:E.filter(e=>e.k==='engine').length}}
const pc=(a,b)=>b?fmt(a/b*100)+'%':'–';
function diario(){
 const T=S.tlog;const now=Date.now();
 if(!T.length)return `<div class="card empty"><h3>O diário começa no primeiro exercício</h3><p>Cada posição resolvida no Treino entra aqui: acerto de primeira, com dica, na segunda tentativa e tempo de resolução.</p><a class="btn pri" href="#treino" data-tsub="sessao">${ico('target')}Ir para o treino</a></div>`;
 const W=[];for(let k=7;k>=0;k--){const s=wkStart(now)-k*7*864e5;W.push({s,...agg(T.filter(e=>e.t>=s&&e.t<s+7*864e5))})}
 const M=[];const d0=new Date();for(let k=0;k<6;k++){const d=new Date(d0.getFullYear(),d0.getMonth()-k,1),e=new Date(d0.getFullYear(),d0.getMonth()-k+1,1);const a=agg(T.filter(x=>x.t>=d.getTime()&&x.t<e.getTime()));if(a.n||k===0)M.push({d,...a})}
 const cur=agg(T.filter(e=>now-e.t<30*864e5)),prv=agg(T.filter(e=>now-e.t>=30*864e5&&now-e.t<60*864e5));
 const tg={};T.filter(e=>e.q!=null&&now-e.t<60*864e5).forEach(e=>(e.tags||[]).forEach(t=>{tg[t]=tg[t]||{a:[],b:[]};(now-e.t<30*864e5?tg[t].a:tg[t].b).push(e)}));
 const imp=Object.entries(tg).filter(([t,x])=>x.a.length>=5&&x.b.length>=5).map(([t,x])=>({t,ra:x.a.filter(e=>e.k==='first').length/x.a.length,rb:x.b.filter(e=>e.k==='first').length/x.b.length,na:x.a.length,nb:x.b.length})).map(x=>({...x,d:x.ra-x.rb})).sort((a,b)=>b.d-a.d);
 const recentG=analysed().filter(x=>now-x.g.ts<14*864e5);
 const rec=Object.entries(tg).map(([t,x])=>({t,fails:x.a.filter(e=>e.q<3).length,games:recentG.filter(y=>y.a.sum.tags[t]).length})).filter(x=>x.fails>=2&&x.games>=1).sort((a,b)=>b.fails+b.games-(a.fails+a.games)).slice(0,4);
 const mx=Math.max(1,...W.map(w=>w.n));
 const kp=(l,v,s)=>`<div class="card kpi"><div class="l">${l}</div><div class="v num">${v}</div><span class="sm mut">${s}</span></div>`;
 const dd=(a,b)=>prv.n>=10&&b!=null&&a!=null?`<span class="${a>=b?'delta-up':'delta-down'}">${a>=b?'+':''}${fmt((a-b)*100)} pts</span> vs. 30 dias antes`:'';
 return `<div class="note" style="margin-bottom:14px">${ico('info','',16)} Indicadores internos do treino. <b>Não são rating oficial</b> e não se comparam com o rating das partidas.</div>
 <div class="grid g4 kpis" style="margin-bottom:16px">${kp('Exercícios (30 dias)',cur.n,`${prv.n} nos 30 dias anteriores`)}${kp('De primeira',pc(cur.first,cur.n),dd(cur.n?cur.first/cur.n:null,prv.n?prv.first/prv.n:null)||`${cur.first} de ${cur.n}`)}${kp('Acerto depois de dica',pc(cur.hintOk,cur.hint),`${cur.hintOk} de ${cur.hint} com dica`)}${kp('Tempo médio',cur.ms!=null?fmt(cur.ms/1000)+' s':'–','por posição resolvida')}</div>
 <div class="grid g21" style="margin-bottom:16px"><div class="card"><div class="card-h"><h3>Semana a semana</h3><span class="sm faint">últimas 8 semanas</span></div><div class="bars" role="img" aria-label="Exercícios por semana">${W.map(w=>`<div title="Semana de ${fdate(w.s)}: ${w.n} exercícios, ${w.first} de primeira"><i style="height:${w.n/mx*100}%"><b style="height:${w.n?w.first/w.n*100:0}%"></b></i></div>`).join('')}</div><div class="legend" style="margin-top:8px"><span><i style="background:var(--acc)"></i>De primeira</span><span><i style="background:var(--acc2)"></i>Demais</span></div></div>
 <div class="card"><h3>Temas que melhoraram</h3><p class="sm faint" style="margin:2px 0 8px">Acerto de primeira: últimos 30 dias contra os 30 anteriores, mínimo 5 tentativas em cada período.</p>${imp.length?imp.slice(0,5).map(x=>`<div class="metric-row"><span>${esc(TAGS[x.t].n)}</span><span class="mv ${x.d>=.1?'win':x.d<=-.1?'loss':''}">${fmt(x.rb*100)}% → ${fmt(x.ra*100)}%</span></div>`).join(''):'<p class="mut sm">Ainda não há tentativas suficientes nos dois períodos para comparar temas.</p>'}</div></div>
 <div class="card" style="margin-bottom:16px"><h3>Erros que ainda se repetem</h3><p class="sm faint" style="margin:2px 0 8px">Temas que você errou no treino nos últimos 30 dias e que também apareceram nas partidas dos últimos 14 dias.</p>${rec.length?rec.map(x=>`<div class="metric-row"><span><button class="lnk" data-tema="${x.t}" data-tsub="livre">${esc(TAGS[x.t].n)}</button></span><span class="sm mut">${x.fails} erros no treino · em ${x.games} de ${recentG.length} partidas</span></div>`).join(''):'<p class="mut sm">Nenhum tema aparece ao mesmo tempo nos erros do treino e nas partidas recentes.</p>'}</div>
 <div class="card" style="padding:0;margin-bottom:16px"><div class="card-h" style="padding:16px 18px 0"><h3>Por semana</h3></div><div class="scroll"><table class="t stack"><thead><tr><th>Semana de</th><th class="n">Exercícios</th><th class="n">De primeira</th><th class="n">Na 2ª tentativa</th><th class="n">Acerto com dica</th><th class="n">Tempo médio</th></tr></thead><tbody>${W.slice().reverse().filter(w=>w.n).map(w=>`<tr><td>${fdate(w.s)}</td><td class="n">${w.n}</td><td class="n">${pc(w.first,w.n)}</td><td class="n">${w.second}</td><td class="n">${pc(w.hintOk,w.hint)}</td><td class="n">${w.ms!=null?fmt(w.ms/1000)+' s':'–'}</td></tr>`).join('')||'<tr><td colspan="6" class="mut">Sem exercícios nas últimas 8 semanas.</td></tr>'}</tbody></table></div></div>
 <div class="card" style="padding:0"><div class="card-h" style="padding:16px 18px 0"><h3>Por mês</h3></div><div class="scroll"><table class="t stack"><thead><tr><th>Mês</th><th class="n">Exercícios</th><th class="n">De primeira</th><th class="n">Acerto total</th><th class="n">Acerto com dica</th><th class="n">Tempo médio</th></tr></thead><tbody>${M.map(m=>`<tr><td>${m.d.toLocaleDateString('pt-BR',{month:'long',year:'numeric'})}</td><td class="n">${m.n}</td><td class="n">${pc(m.first,m.n)}</td><td class="n">${pc(m.ok,m.n)}</td><td class="n">${pc(m.hintOk,m.hint)}</td><td class="n">${m.ms!=null?fmt(m.ms/1000)+' s':'–'}</td></tr>`).join('')}</tbody></table></div></div>
 ${T.some(e=>e.k==='engine')?`<p class="sm faint" style="margin-top:10px">${T.filter(e=>e.k==='engine').length} tentativa(s) não puderam ser conferidas pelo motor e ficaram fora destes números.</p>`:''}`;
}
function trainWeeks(){const T=S.tlog;if(!T.length)return '';const now=Date.now();const W=[];for(let k=7;k>=0;k--){const s0=wkStart(now)-k*7*864e5;W.push({s:s0,...agg(T.filter(e=>e.t>=s0&&e.t<s0+7*864e5))})}const mx=Math.max(1,...W.map(w=>w.n));const c=W[7],p=W[6];
 return `<div class="card" style="margin-bottom:16px"><div class="card-h"><h3>Treino semana a semana</h3><button class="lnk sm" data-k="psub" data-sub="diario">Ver diário</button></div><p class="sm mut" style="margin:0 0 8px">Esta semana: ${c.n} exercícios, ${pc(c.first,c.n)} de primeira${p.n?` · semana passada: ${p.n}, ${pc(p.first,p.n)}`:''}.</p><div class="bars" style="height:80px" role="img" aria-label="Exercícios por semana nas últimas 8 semanas">${W.map(w=>`<div title="Semana de ${fdate(w.s)}: ${w.n} exercícios"><i style="height:${w.n/mx*100}%"><b style="height:${w.n?w.first/w.n*100:0}%"></b></i></div>`).join('')}</div><p class="sm faint" style="margin:6px 0 0">Indicador interno do treino, não é rating.</p></div>`}
/* próxima atividade recomendada (Resumo da Evolução) */
function nextActivity(A,band){
 const s=LAL.sessionInfo&&LAL.sessionInfo();const hard=LAL.puzzles?LAL.puzzles().filter(LAL.difficult).length:0;
 if(s&&s.done<s.total)return{t:s.done?'Continuar o treino de hoje':'Começar o treino de hoje',why:`${s.total-s.done} posições das suas partidas, priorizadas pelo diagnóstico · ${s.mins}.`,href:'#treino',tsub:'sessao',b:s.done?'Continuar':'Começar'};
 if(hard)return{t:'Revisar posições difíceis',why:`${hard} posições que você errou mais de uma vez.`,href:'#treino',tema:'dificeis',tsub:'livre',b:'Revisar'};
 const loss=analysed().find(x=>x.g.res==='loss'&&!S.lossrev[x.g.key]&&Date.now()-x.g.ts<14*864e5);
 if(loss)return{t:'Revisar uma derrota recente',why:`Contra ${loss.g.opp} em ${fdate(loss.g.ts)}: encontre os lances decisivos antes de ver a solução.`,href:'#treino',tsub:'derrotas',b:'Revisar'};
 const nl=LAL.ALL_L&&LAL.ALL_L.find(l=>!S.acad[l.id]?.done);
 if(nl)return{t:`Final: ${nl.n}`,why:'Próxima lição na trilha de finais.',href:'#treino',tsub:'finais',b:'Estudar'};
 return{t:'Treinar por tema',why:'Sessão de hoje concluída. Escolha um tema para continuar.',href:'#treino',tsub:'livre',b:'Treinar'};
}

/* ================= evolução ================= */
VIEWS.plano=function(){const _h=VIEWS.planoBase();return _h+(S.ui.psub==='resumo'||S.ui.psub==='diagnostico'?(LAL.rpCard?LAL.rpCard():''):'')};
VIEWS.planoBase=function(){
 const A=analysed(),G=myGames();if(S.ui.psub==='competencias')S.ui.psub='diagnostico';const sub=S.ui.psub;
 const mc=mainClass(G),cur=curRating(mc)||1000;const band=BANDS.find(b=>cur<b.max);
 const head=`<div class="pg-h"><div><h1>Evolução</h1><p>Rating em ${CLN[mc]}: ${cur} · faixa ${band.nome} · ${A.length} partidas analisadas.</p></div>${seg('psub',sub,[['trilha','Trilha'],['resumo','Resumo'],['diagnostico','Diagnóstico'],['diario','Diário'],['plano','Plano']])}</div>`;
 if(sub==='diario')return head+diario();
 if(sub==='trilha'&&LAL.trilha)return head+(A.length?LAL.trilha():`<div class="card empty"><h3>A trilha aparece com as primeiras partidas analisadas</h3><p>Enquanto isso, as lições de final já estão disponíveis em Treino › Finais.</p></div>`);
 if(!A.length)return head+`<div class="card empty"><h3>A evolução aparece com as primeiras partidas analisadas</h3><p>Nenhum diagnóstico é mostrado sem dados suficientes.</p></div>`;
 const sk=skills(A);
 if(sub==='diagnostico')return head+diagView(A,band);
 if(sub==='plano')return head+(LAL.planPanel?LAL.planPanel():'')+plano(A,G,mc,cur,band);
 const nx=nextActivity(A,band);
 return head+`<div class="card next-act"><div><div class="sm" style="color:var(--accink);font-weight:700">Próxima atividade recomendada</div><h2 style="margin:2px 0 4px">${esc(nx.t)}</h2><p class="sm mut" style="margin:0">${esc(nx.why)}</p></div><a class="btn pri" href="${nx.href}"${nx.tema?` data-tema="${nx.tema}"`:''} data-tsub="${nx.tsub}">${ico('target')}${nx.b}</a></div>
 <div class="grid g21" style="margin-bottom:16px">${weekly(A)}<div class="card"><h3 style="margin-bottom:6px">Metas técnicas</h3>${goals(A,band)}</div></div>
 ${trainWeeks()}
 <div class="card"><div class="card-h"><h3>O que estudar agora</h3><span class="sm faint">baseado nos seus dados</span></div>${recommendations(A,band,sk)}</div>`;
};
function plano(A,G,mc,cur,band){
 const prevBand=BANDS[BANDS.indexOf(band)-1];const lo=prevBand?prevBand.meta:0,pct=band.meta?clamp((cur-lo)/(band.meta-lo)*100,0,100):100;
 const rec=A.slice(0,20),prev=A.slice(20,40);const steps=[];
 if(A.length>=MIN.diag)weaknesses(A.slice(0,40)).slice(0,3).forEach(x=>{const a=rate(rec,x.t),b=prev.length>=10?rate(prev,x.t):null;const goal=Math.max(.05,x.r*.5);steps.push({t:TAGS[x.t].n,tema:x.t,why:`${TAGS[x.t].d} Acontece ${LAL.vez(x.r)} por partida.`,como:TAGS[x.t].como,a,b,goal,ok:a<=goal&&rec.length>=10,lower:true})});
 const ph=['o','m','e'].map(p=>({p,...phaseStats(A,p),r:phaseStats(rec,p).acc,pv:prev.length>=10?phaseStats(prev,p).acc:null})).filter(x=>x.n>=MIN.phase).sort((a,b)=>a.acc-b.acc)[0];
 if(A.length>=MIN.diag&&ph){const C={o:['Uma abertura com brancas e uma defesa com pretas, por um mês.','Compare seus 10 primeiros lances com a referência da abertura.','Veja em Análise › Repertório as linhas que pedem revisão.'],m:['Antes de cada lance: o que mudou com o último lance do adversário?','Procure alvos: peças sem defesa, rei exposto, peões fracos.','Treine as posições de meio-jogo no Treino.'],e:['Siga as trilhas de finais no Treino.','Com vantagem, troque peças e leve o rei ao centro.','Treine as posições de final das suas partidas.']};
  const goal=Math.min(100,Math.round(ph.acc+5));steps.push({t:`Melhorar o ${PH[ph.p].toLowerCase()}`,tema:ph.p,why:`É a sua fase com menor precisão: ${fmt(ph.acc,1)}%.`,como:C[ph.p],a:ph.r,b:ph.pv,goal,ok:ph.r>=goal,pct:true})}
 const curStep=steps.findIndex(s=>!s.ok);
 const dias=['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'];const td=(new Date().getDay()+6)%7;
 const foco=steps.filter(s=>!s.ok).concat(steps).slice(0,3);
 const rot=dias.map((d,k)=>{const s=foco[k%Math.max(1,foco.length)];const items=k===6?[['Revisar as derrotas da semana','#partidas']]:k===5?[['Jogar 2 a 3 partidas mais lentas (10+5 ou mais)',null],['Ler o resumo de cada partida no app',null]]:[[`Treino de hoje (10 a 15 min)${s?': '+s.t.toLowerCase():''}`,'#treino',null,'sessao'],[k%2?'10 min: uma lição de finais':'10 min: revisar o repertório',k%2?'#treino':'#analise',null,k%2?'finais':null]];return `<div class="day${k===td?' today':''}"><b>${d}${k===td?' · hoje':''}</b>${items.map(([t,h,tm,ts])=>h?`<a href="${h}"${tm?` data-tema="${tm}"`:''}${ts?` data-tsub="${ts}"`:''}>${esc(t)}</a>`:`<span>${esc(t)}</span>`).join('')}</div>`}).join('');
 const ms=monthsOf(A).slice(-12);
 return `<div class="card" style="margin-bottom:16px"><div class="card-h"><h3>Rumo a ${band.meta||'próximo nível'}</h3><span class="num mut">${cur} / ${band.meta||'—'}</span></div><div class="meter"><i style="width:${pct}%"></i></div><p class="sm mut" style="margin:10px 0 0">Fundamentos desta faixa: ${band.foco.map(esc).join(' ')}</p></div>
 <div style="margin-bottom:16px"><div class="card"><h3>Etapas</h3>${steps.length?steps.map((s,k)=>{const f=v=>v==null?'–':s.pct?fmt(v,1)+'%':fmt(v,2);const st=s.ok?'ok':k===curStep?'cur':'';return `<div class="step ${st}"><span class="sn">${s.ok?ico('check','',16):k+1}</span><div><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><h3>${esc(s.t)}</h3>${s.ok?'<span class="tag g">Meta atingida</span>':k===curStep?'<span class="tag b">Em foco</span>':''}</div><p class="sm mut" style="margin:4px 0 0">${esc(s.why)}</p><ul class="sm">${s.como.map(c=>`<li>${esc(c)}</li>`).join('')}</ul>
  <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center"><span class="tag n">Últimas 20: <b class="num" style="color:var(--ink)">&nbsp;${f(s.a)}</b></span>${s.b!=null?`<span class="tag n">20 anteriores: ${f(s.b)}</span>`:''}<span class="tag n">Meta: ${s.lower?'até':'acima de'} ${f(s.goal)}</span><a class="btn sm" href="#treino" data-tema="${s.tema}" data-tsub="livre">${ico('target')}Treinar</a></div></div></div>`}).join(''):insuf(A.length,MIN.diag)}</div>
  </div>
 <div class="card" style="padding:0"><div class="card-h" style="padding:16px 18px 0"><h3>Progresso mês a mês</h3></div><div class="scroll"><table class="t stack"><thead><tr><th>Mês</th><th class="n">Partidas</th><th class="n">Pontos</th><th class="n">Rating</th><th class="n">Precisão</th><th class="n">Abertura</th><th class="n">Meio-jogo</th><th class="n">Final</th><th class="n">Graves/partida</th><th class="n">Mates perdidos</th></tr></thead><tbody>${ms.slice().reverse().map(({k,A:L})=>{const last=L.find(x=>x.g.cls===mc&&x.g.elo);return `<tr><td><b>${k.slice(5)}/${k.slice(0,4)}</b></td><td class="n">${L.length}</td><td class="n">${fmt(score(L.map(x=>x.g)))}%</td><td class="n">${last?last.g.elo:'–'}</td><td class="n">${fmt(accOf(L),1)}%</td>${['o','m','e'].map(p=>{const s=phaseStats(L,p);return `<td class="n">${s.n>=15?fmt(s.acc,1):'–'}</td>`}).join('')}<td class="n">${fmt(mean(L.map(graves)),2)}</td><td class="n">${L.reduce((s,x)=>s+(x.a.sum.tags.mate_perdido||0),0)}</td></tr>`}).join('')}</tbody></table></div></div>`;
}

/* ================= configurações ================= */
async function storageInfo(){
 if(!navigator.storage||!navigator.storage.estimate)return 'Este navegador não informa o espaço disponível.';
 try{const e=await navigator.storage.estimate();const p=navigator.storage.persisted?await navigator.storage.persisted():false;const mb=x=>fmt(x/1048576,x<10485760?1:0)+' MB';
  return `Usando ${mb(e.usage||0)} de ${mb(e.quota||0)} disponíveis. ${p?'Armazenamento persistente ativado: o navegador não apaga estes dados sozinho.':'O navegador pode apagar estes dados se faltar espaço.'}`}catch(e){return ''}
}
LAL.openCfg=function(){
 const d=$('#dlg');const c=S.cfg;const sel=(id,v,opts)=>`<select class="f" id="${id}">${opts.map(([k,n])=>`<option value="${k}"${String(k)===String(v)?' selected':''}>${n}</option>`).join('')}</select>`;
 const nU=myGames().length,nA=analysed().length,old=myGames().filter(g=>{const a=S.ana.get(g.key);return a&&LAL.needsAnalysis(a,g)}).length;
 d.innerHTML=`<form method="dialog" class="in" id="cfgF"><div class="card-h" style="margin:0"><h2>Configurações</h2><button class="icon-btn" value="x" aria-label="Fechar">✕</button></div>
 <div><label class="lb" for="cU">Usuário</label><div style="display:flex;gap:8px"><input class="f" id="cU" value="${esc(S.user)}" autocapitalize="none" spellcheck="false"><button class="btn" type="button" id="cUb">Trocar</button></div><p class="sm faint" style="margin-top:6px">Cada usuário tem partidas, treino e progresso separados neste aparelho.</p></div>
 <div class="grid g2"><div><label class="lb" for="cM">Buscar partidas de</label>${sel('cM',c.months,[[3,'3 meses'],[6,'6 meses'],[12,'12 meses'],[999,'Todo o histórico']])}</div><div><label class="lb" for="cL">Analisar automaticamente</label>${sel('cL',c.limit,[[50,'50 mais recentes'],[100,'100 mais recentes'],[200,'200 mais recentes'],[9999,'Todas']])}</div></div>
 <div><label class="lb" for="cD">Profundidade do motor</label>${sel('cD',c.depth,[[10,'Rápida (10)'],[12,'Normal (12)'],[14,'Profunda (14)'],[16,'Muito profunda (16)']])}<p class="sm mut" style="margin-top:6px">${esc(ENGINE_NAME)} · ${LAL.poolSize()} motor${LAL.poolSize()>1?'es':''} em paralelo neste aparelho. Partidas analisadas com outra versão do motor ou profundidade menor são reanalisadas automaticamente${old?` (${old} na fila)`:''}.</p></div>
 <div><label class="lb">Tema</label><div class="seg" role="radiogroup">${[['auto','Automático'],['light','Claro'],['dark','Escuro']].map(([k,n])=>`<button type="button" role="radio" data-theme-set="${k}" aria-checked="${LAL.theme()===k}" aria-selected="${LAL.theme()===k}">${n}</button>`).join('')}</div></div>
 <fieldset class="cfgx"><legend class="lb">Experiência</legend>
 <label class="tg"><input type="checkbox" id="cNo"${c.notation!=='san'?' checked':''}> Lances por extenso (“Cavalo de g1 para f3”). Desligado, usa a notação curta (Nf3).</label>
 <label class="tg"><input type="checkbox" id="cCo"${c.coach!==false?' checked':''}> Mensagens do treinador (Galope)</label>
 <label class="tg"><input type="checkbox" id="cAn"${c.anim!=='off'?' checked':''}> Animações do tabuleiro${matchMedia('(prefers-reduced-motion: reduce)').matches?' <span class="sm faint">(o aparelho pede movimento reduzido: ficam desligadas)</span>':''}</label>
 <div><label class="lb" for="cBo">Cores do tabuleiro</label>${sel('cBo',c.board||'',[['','Azul-acinzentado'],['areia','Areia'],['mar','Verde-mar']])}</div>
 <button class="lnk sm" type="button" id="cCi">Ver a apresentação do treinador de novo</button></fieldset>
 <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" type="button" id="cS">${ico('refresh')}Atualizar agora</button><button class="btn" type="button" id="cR">Reanalisar tudo</button>${LAL.canInstall()?`<button class="btn" type="button" data-act="install">${ico('down')}Instalar o app</button>`:''}</div>
 <p class="sm mut" style="margin:0">${nU} partidas de @${esc(S.user)} · ${nA} analisadas${S.lastSync?` · última sincronização ${fdate(S.lastSync)} ${new Date(S.lastSync).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}`:''}</p>
 <details><summary>Importar PGN (quando não houver acesso à API)</summary><div style="display:grid;gap:8px;margin-top:10px"><textarea class="f" id="cP" placeholder="Cole aqui um ou mais PGNs"></textarea><input type="file" id="cF" accept=".pgn,.txt" multiple><button class="btn" type="button" id="cPb">Importar</button></div></details>
 <details><summary>Dados deste aparelho</summary><p class="sm mut" style="margin:8px 0" id="cSt">Calculando espaço…</p><p class="sm mut" style="margin:8px 0">Partidas, análises e progresso ficam salvos só neste navegador. Não há cópia em servidor.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" type="button" id="cXu" style="color:var(--loss)">Apagar dados de @${esc(S.user)}</button><button class="btn" type="button" id="cX" style="color:var(--loss)">Apagar tudo e sair</button></div></details>
 <p class="sm faint">Dados: API pública de partidas (sem ligação com o Chess.com). Motor: Stockfish, GPLv3. Peças: Cburnett, CC BY-SA 3.0.</p>
 <div style="display:flex;justify-content:flex-end"><button class="btn pri" value="ok">Salvar</button></div></form>`;
 d.showModal();
 storageInfo().then(t=>{const el=$('#cSt');if(el)el.textContent=t});
 d.querySelectorAll('[data-theme-set]').forEach(b=>b.onclick=()=>{LAL.setTheme(b.dataset.themeSet);d.querySelectorAll('[data-theme-set]').forEach(x=>{x.setAttribute('aria-checked',x===b);x.setAttribute('aria-selected',x===b)})});
 $('#cUb').onclick=async()=>{const u=$('#cU').value.trim().toLowerCase();if(/^[\w-]{2,30}$/.test(u)&&u!==S.user){d.close();await LAL.setUser(u)}};
 $('#cS').onclick=()=>{d.close();LAL.sync(true)};
 $('#cCi').onclick=()=>{d.close();S.cfg.coachIntro=0;S.cfg.coach=true;setTimeout(()=>LAL.coachIntro(),50)};
 $('#cR').onclick=async()=>{saveCfg();LAL.stopQueue();const ks=myGames().map(g=>g.key);ks.forEach(k=>S.ana.delete(k));LAL.Q.failed.clear();try{await LAL.delMany('ana',ks)}catch(e){LAL.storageErr(e)}d.close();toast('Reanalisando todas as partidas deste usuário.');render();LAL.runQueue()};
 $('#cPb').onclick=async()=>{let t=$('#cP').value;for(const f of $('#cF').files)t+='\n\n'+await f.text();const n=await importPGN(t);d.close();toast(n?`${n} partida(s) importada(s).`:'Nenhuma partida nova deste usuário encontrada no texto.');render();LAL.runQueue()};
 $('#cXu').onclick=async()=>{if(!confirm(`Apagar partidas, análises e treino de @${S.user} neste aparelho?`))return;LAL.stopQueue();const ks=myGames().map(g=>g.key);try{await LAL.delMany('games',ks);await LAL.delMany('ana',ks);await LAL.delMany('kv',['train','tlog','log','months','profile','profAt','stats','lastSync','acad','sess','lossrev','cycle'].map(k=>k+':'+S.user));await kv('user','')}catch(e){LAL.storageErr(e)}location.hash='';location.reload()};
 $('#cX').onclick=async()=>{if(!confirm('Apagar todos os dados deste app neste aparelho?'))return;LAL.stopQueue();try{await LAL.clearAll()}catch(e){}location.hash='';location.reload()};
 d.onclose=()=>{if(d.returnValue==='ok'){const ch=saveCfg();if(ch.months)LAL.sync(true);else LAL.runQueue();render()}};
};
function saveCfg(){const old={...S.cfg};S.cfg={...S.cfg,months:+$('#cM').value,limit:+$('#cL').value,depth:+$('#cD').value,coach:$('#cCo').checked,anim:$('#cAn').checked?'on':'off',notation:$('#cNo').checked?'words':'san',board:$('#cBo').value};kv('cfg',S.cfg);LAL.applyBoard();return{months:old.months!==S.cfg.months}}
async function importPGN(txt){const blocks=txt.replace(/\r/g,'').split(/\n\s*\n(?=\[)/).map(s=>s.trim()).filter(s=>s.startsWith('['));const batch=[];for(const b of blocks){const r=LAL.recFromPGN(b,S.user);if(r&&!S.games.has(r.key)&&LAL.parseGame(b))batch.push([r.key,r])}try{await LAL.putMany('games',batch)}catch(e){LAL.storageErr(e)}batch.forEach(([k,r])=>{S.games.set(k,r);byKey.set(keyOf(k),r)});return batch.length}

/* ================= usuário ================= */
function loadUser(K){
 const u=S.user;const g=k=>K[k+':'+u];
 S.profile=g('profile')||null;S.profAt=g('profAt')||0;S.stats=g('stats')||null;S.months=g('months')||{};S.train=g('train')||{};S.tlog=g('tlog')||[];S.tlog.forEach(e=>{if(!e.k&&e.q!=null)e.k=e.q>=5?'first':e.q>=3?'later':e.q===2?'fail':'shown'});/* histórico da v3.0 não distinguia dica de segunda tentativa */S.log=g('log')||{};S.acad=g('acad')||{};S.sess=g('sess')||null;S.lossrev=g('lossrev')||{};S.cycle=g('cycle')||null;S.learn=g('learn')||null;S.rep=g('rep')||{};S.acab=g('acab')||{};S.mod=g('mod')||{};S.lastSync=g('lastSync')||0;
}
/* troca de usuário: encerra a sessão anterior (sincronização, análise e treino) antes de carregar o novo perfil */
LAL.setUser=async function(u){
 if(u!==S.user){
  LAL.newSession();const gen=S.gen;LAL.resetTrainer&&LAL.resetTrainer();
  S.user=u;loadUser({});S.offline=false;S.fresh.clear();
  try{await kv('user',u)}catch(e){}
  const K=Object.fromEntries(await LAL.getAll('kv'));if(gen!==S.gen)return;
  loadUser(K);
 }
 S.route=LAL.parseHash();LAL.shell();render();LAL.sync();LAL.runQueue();
};

/* ================= instalação (PWA) ================= */
let deferred=null;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferred=e});
window.addEventListener('appinstalled',()=>{deferred=null;toast('App instalado.')});
const ios=/iphone|ipad|ipod/i.test(navigator.userAgent)&&!window.MSStream;
const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone;
LAL.canInstall=()=>!standalone()&&(!!deferred||ios);
LAL.install=async()=>{if(deferred){deferred.prompt();try{await deferred.userChoice}catch(e){}deferred=null}else if(ios)toast('No iPhone ou iPad: toque em Compartilhar e depois em “Adicionar à Tela de Início”.',{ms:9000})};
if('serviceWorker' in navigator&&location.protocol!=='file:'){
 const hadCtrl=!!navigator.serviceWorker.controller;
 navigator.serviceWorker.register('sw.js').catch(e=>console.warn('sw',e));
 navigator.serviceWorker.addEventListener('controllerchange',()=>{if(hadCtrl)toast('Nova versão do app disponível.',{act:'reload',label:'Atualizar',ms:15000})});
}

/* ================= ciclo automático ================= */
setInterval(()=>{if(document.visibilityState==='visible'&&S.user&&navigator.onLine!==false&&Date.now()-S.lastSync>10*6e4)LAL.sync();else LAL.idleStatus()},60000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&S.user&&Date.now()-S.lastSync>3*6e4)LAL.sync()});
window.addEventListener('online',()=>{if(S.user){S.offline=false;LAL.sync()}});
window.addEventListener('offline',()=>{S.offline=true;LAL.setStatus('err','Sem internet. Mostrando dados salvos.')});

/* ================= início ================= */
(async()=>{
 await LAL.openDB();
 const K=await LAL.migrate();
 S.cfg={...S.cfg,...(K.cfg||{})};S.user=K.user||'';LAL.applyBoard();
 for(const [k,v] of await LAL.getAll('games')){if(!v||!v.key)continue;S.games.set(k,v);byKey.set(keyOf(k),v)}
 for(const [k,v] of await LAL.getAll('ana'))S.ana.set(k,v);
 /* v3.5.1: precisão recalculada das avaliações já salvas (sem motor, sem reanálise) */
 {const fix=[];for(const [k,a] of S.ana){const g=S.games.get(k);try{if(g&&LAL.reAcc(a,g))fix.push([k,a])}catch(e){}}if(fix.length)LAL.putMany('ana',fix).catch(()=>{})}
 if(S.user)await loadUser(K);
 const qu=new URLSearchParams(location.search).get('u');
 if(qu&&/^[\w-]{2,30}$/.test(qu)&&qu.toLowerCase()!==S.user){await LAL.setUser(qu.toLowerCase());return}
 S.route=LAL.parseHash();
 if(!LAL.idbOk())setTimeout(()=>toast('Este navegador não permite salvar dados; a análise será refeita a cada visita.',{ms:8000}),800);
 render();
 if(S.user){LAL.idleStatus();LAL.sync();LAL.runQueue()}
 if(navigator.storage&&navigator.storage.estimate)navigator.storage.estimate().then(e=>{if(e.quota&&(e.quota-e.usage<30*1048576||e.usage/e.quota>.9))toast('Pouco espaço de armazenamento disponível neste aparelho. Novas análises podem não ser salvas.',{act:'cfg',label:'Detalhes',ms:9000})}).catch(()=>{});
})();
}
