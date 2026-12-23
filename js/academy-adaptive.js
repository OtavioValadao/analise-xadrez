'use strict';
/* Lance a Lance · Academia de Aberturas, fase 5: tela do treino adaptativo (perfil, sessão, revisão e indicadores).
   A lógica está em js/opening-adaptive.js (módulo puro, testado em Node). Aqui só há tela e persistência.
   Dados do usuário: S.acab.ad (kvU 'acab'): estimativas por abertura e habilidade, item a item (revisão espaçada) e histórico. */
{
const {S,esc,ico,kvU,fmt}=LAL;
const $=s=>document.querySelector(s);
const A=window.LALAdapt;
const ctx=()=>LAL.academyAdaptCtx&&LAL.academyAdaptCtx();
const ST=()=>{S.acab=S.acab&&S.acab.v?S.acab:{v:1,seen:{},f:{}};S.acab.ad=A.newState&&S.acab.ad&&S.acab.ad.v?S.acab.ad:A.newState();return S.acab.ad};
const save=()=>kvU('acab',S.acab);
const pct=x=>x==null?'—':Math.round(x*100)+'%';
const NAME=id=>{const c=ctx();const t=c&&c.trees.get(id);return t?t.entry.name:id};
const D={user:null,run:null,sum:null,mode:'misto',entry:'',hint:false,res:null,B:null,hist:[]};
const reset=()=>{Object.assign(D,{run:null,sum:null,res:null,hint:false,hist:[],B:null})};

/* ---------- perfil: rating + indicadores que o app já tem (nunca só o rating) ---------- */
function profile(){
 const o=LAL._adapt||{};let rating=null,lv=null,acc=null,accN=0,recBad=null,recN=0;
 try{rating=o.rating!==undefined?o.rating:LAL.curRating(LAL.mainClass(LAL.myGames()))}catch(e){}
 try{const L=LAL.learnLevel().abe;lv=o.lv!==undefined?o.lv:L.lv;if(o.lv===undefined&&L.st&&L.st.n>=20){acc=L.st.acc;accN=L.st.n}}catch(e){}
 if(o.acc!==undefined){acc=o.acc;accN=o.accN||30}
 try{if(LAL.openingsReady&&LAL.openingsReady()&&LAL.repertoire){let b=0,n=0;for(const c of ['w','b']){const R=LAL.repertoire(c);for(const r of R.rows){b+=r.badDev;n+=r.mineDev}}if(n>=5){recBad=b/n;recN=n}}}catch(e){}
 return A.prior({rating,lv,acc,accN,recBad,recN});
}
const tierNow=(entry,ax)=>A.tierOf(A.thetaOf(ST(),entry||'*',ax,profile().theta));

/* ---------- sessão ---------- */
function start(mode,entry){
 const c=ctx();if(!c)return;const st=ST();const pr=profile();
 const rw=LAL.rpAdaptOpts?LAL.rpAdaptOpts():{};
 const B=A.buildSession(st,c,{now:Date.now(),n:10,prior:pr.theta,mode,entry:entry||null,rnd:A.rng(Date.now()%100003),lineW:rw.lineW,entryW:rw.entryW});
 const L=B.exercises;
 if(!L.length){S.ui.acaAdMsg=mode==='revisao'?'Nenhuma revisão vencida agora. Volte amanhã ou comece uma sessão normal.':'Não foi possível montar exercícios. Tente outra abertura.';D.run=null;LAL.render();return}
 D.run={q:L,i:0,notes:B.notes,done:[],again:[],mode,entry:entry||'',t0:Date.now()};D.sum=null;D.res=null;D.hint=false;S.ui.acaAd='run';S.ui.acaAdMsg='';LAL.render();window.scrollTo(0,0);
}
function cur(){return D.run&&D.run.q[D.run.i]||null}
function answer(resp){
 const R=D.run,ex=cur();if(!ex||D.res)return;
 const j=A.judge(ex,resp,D.hint);if(!j)return;
 const st=ST();A.record(st,ex,j,Date.now(),profile().theta);save();
 D.res=j;R.done.push({id:ex.id,kind:ex.kind,entry:ex.entry,score:j.score,ok:j.ok,hint:j.hint,why:ex.why});
 /* errou: a posição volta depois de alguns exercícios (no máximo duas repetições na sessão) */
 if(j.score<.5&&(R.again.filter(x=>x===ex.id).length<1)&&R.q.length<14){R.again.push(ex.id);const c=ctx();const seed=A.seedById(c,ex.id);
  const again=seed&&A.make(c,seed,{rnd:A.rng(Date.now()%9973),tier:Math.min(ex.tier,1),support:'alto'});if(again){again.why='reforco';again.hintMode='destaque';again.lvl=ex.lvl;R.q.splice(Math.min(R.q.length,R.i+4),0,again)}}
 draw();
}
function next(){const R=D.run;D.res=null;D.hint=false;R.i++;if(R.i>=R.q.length){finish();return}draw(true)}
function finish(){
 const R=D.run,c=ctx(),st=ST();const dg=A.diagnose(st,c,Date.now());
 D.sum={n:R.done.length,ok:R.done.filter(x=>x.ok).length,score:R.done.reduce((a,x)=>a+x.score,0)/Math.max(1,R.done.length),
  byAx:['mem','und'].map(ax=>{const L=R.done.filter(x=>A.KINDS[x.kind].ax===ax);return {ax,n:L.length,ok:L.filter(x=>x.ok).length}}),dg,notes:R.notes,hints:R.done.filter(x=>x.hint).length};
 D.run=null;S.ui.acaAd='sum';LAL.render();window.scrollTo(0,0);
}

/* ---------- telas ---------- */
const WHY={revisao:'Revisão: este conteúdo venceu e precisa ser lembrado de novo',reforco:'Reforço: você errou esta posição há pouco',fundamento:'Fundamento: conceito básico que ajuda nesta abertura',novo:'Conteúdo novo ou pouco consolidado, no seu nível',critica:'Posição crítica de uma partida-modelo'};
function bar(v){const w=Math.round(Math.max(0,Math.min(1,v/2))*100);return `<span class="ad-bar" aria-hidden="true"><i style="width:${w}%"></i></span>`}
function profileCard(){
 const pr=profile(),st=ST();
 const rows=['mem','und'].map(ax=>{const th=A.thetaOf(st,'*',ax,pr.theta);const n=(st.th['*|'+ax]||{}).n||0;const t=A.tierOf(th);
  return `<li><b>${esc(A.AXES[ax])}</b>: ${esc(A.TIERS[t])} ${bar(th)} <span class="sm mut">${n?`ajustado por ${n} exercícios`:'ainda só pelo seu perfil inicial'}</span></li>`}).join('');
 const t=pr.tier;
 return `<div class="card ad-prof"><h3>Seu perfil de aprendizagem</h3>
  <p class="sm mut" style="margin:0 0 6px">O rating é só o ponto de partida. Daqui em diante o nível de cada habilidade se ajusta ao que você acerta, erra e lembra.</p>
  <ul class="ad-lv">${rows}</ul>
  <details class="lvwhy"><summary>como o ponto de partida foi definido</summary><span class="sm mut">${esc(pr.why.join(' · '))}.</span></details>
  <p class="sm" style="margin:8px 0 2px"><b>O que a faixa ${esc(A.TIERS[t])} prioriza:</b></p><ul class="ad-focus">${A.FOCUS[t].map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>`;
}
function metricsCard(){
 const c=ctx(),st=ST();const M=A.metrics(st,c,{now:Date.now(),seen:(S.acab&&S.acab.seen)||{}});const T=M.total;
 const rows=Object.entries(M.entries).map(([id,e])=>{
  const w=e.weekly.map(v=>v==null?'·':Math.round(v*100)).join(' → ');
  return `<tr><th scope="row">${esc(e.name)}${e.studied?'':' <span class="sm faint">(não estudada)</span>'}</th><td>${e.attempts}</td><td>${pct(e.acc)}</td><td>${pct(e.accMem)}</td><td>${pct(e.planKnow)}</td>
   <td>${e.variantsMastered} de ${e.variants.length}<span class="sm mut" style="display:block">${e.variantsMemorized-e.variantsMastered?`${e.variantsMemorized-e.variantsMastered} só memorizada(s)`:''}</span></td>
   <td>${e.retention==null?'<span class="sm faint">poucos dados</span>':pct(e.retention)}</td><td>${e.due}</td><td class="sm">${esc(w)}</td></tr>`}).join('');
 const dg=A.diagnose(st,c,Date.now());
 const need=[];
 for(const x of dg.struggling)need.push(`<li><b>${esc(NAME(x.entry))}</b>: dificuldade em ${esc(A.AXES[x.ax].toLowerCase())} (${pct(x.acc)} nos últimos ${x.n} exercícios). O treino reduz a complexidade e retoma fundamentos.</li>`);
 for(const x of dg.weakKinds)need.push(`<li>Tipo “${esc(x.name)}”: ${pct(x.acc)} de aproveitamento recente.</li>`);
 if(dg.recurrent.length)need.push(`<li>${dg.recurrent.length} posição(ões) com erro recorrente${dg.recurrent.slice(0,3).map(r=>{const s=A.seedById(c,r.id);return s?`<span class="sm mut" style="display:block">${esc(A.labelOf(c,s))}</span>`:''}).join('')}</li>`);
 if(dg.forgetting.length)need.push(`<li>${dg.forgetting.length} item(ns) esquecido(s) depois de já terem sido acertados: voltam à revisão.</li>`);
 if(T.due)need.push(`<li><b>${T.due}</b> revisão(ões) vencida(s): ${T.dueMem} de memória de lances e ${T.dueUnd} de compreensão.</li>`);
 return `<div class="card ad-met"><h3>Seus indicadores</h3>
  <p class="sm" style="margin:0 0 8px">Abertura(s) estudada(s): <b>${T.studied} de ${T.entries}</b> · Variantes dominadas: <b>${T.variantsMastered} de ${T.variants}</b> (${T.variantsMemorized} memorizadas) · Precisão geral: <b>${pct(T.acc)}</b> · Retenção (revisões depois de 1+ dia): <b>${T.retention==null?'poucos dados':pct(T.retention)}</b></p>
  <p class="sm" style="margin:0 0 8px">Memória de lances: <b>${pct(T.accMem)}</b> · Compreensão estratégica: <b>${pct(T.accUnd)}</b></p>
  <div class="ad-tw"><table class="ad-t"><thead><tr><th scope="col">Abertura</th><th scope="col">Exercícios</th><th scope="col">Precisão</th><th scope="col">Lances</th><th scope="col">Planos</th><th scope="col">Variantes dominadas</th><th scope="col">Retenção</th><th scope="col">A rever</th><th scope="col">Evolução (4 semanas, %)</th></tr></thead><tbody>${rows}</tbody></table></div>
  <details class="lvwhy"><summary>como o domínio é calculado</summary><span class="sm mut">Uma posição só conta como dominada depois de acertos em dias diferentes, com revisão espaçada (intervalo de 7 dias ou mais), sem erro nem dica recentes. Uma variante só é dominada se também houver compreensão dos planos da abertura: acertar lances de memória não basta. Acertar duas vezes seguidas não é domínio.</span></details>
  <h4 style="margin:12px 0 4px">Pontos que precisam de revisão</h4>${need.length?`<ul class="ad-need">${need.join('')}</ul>`:'<p class="sm mut">Ainda não há pontos fracos identificados. Faça algumas sessões para o app conhecer seu desempenho.</p>'}</div>`;
}
function home(){
 const c=ctx(),st=ST();const entries=[...c.trees.trees.values()];const due=A.dueList(st,Date.now());
 const dueMem=due.filter(d=>d.it.ax==='mem').length,dueUnd=due.length-dueMem;
 return `<div class="aca ad"><button class="lnk sm" data-ad-back>${ico('back','',14)}Academia de Aberturas</button>
  <h2 style="margin:6px 0 2px">Treino adaptativo</h2>
  <p class="sm mut" style="margin:0 0 10px">Os exercícios mudam de profundidade, tipo e dificuldade conforme o seu desempenho. Conteúdo vencido volta para revisão em intervalos crescentes.</p>
  ${S.ui.acaAdMsg?`<div class="note" role="status" style="margin-bottom:10px">${esc(S.ui.acaAdMsg)}</div>`:''}
  ${profileCard()}
  <div class="card ad-go"><h3>Começar</h3>
   <label class="sm" for="adE">Abertura</label><select id="adE" data-ad-entry class="f"><option value="">Todas</option>${entries.map(t=>`<option value="${esc(t.id)}"${D.entry===t.id?' selected':''}>${esc(t.entry.name)}</option>`).join('')}</select>
   <div class="ad-btns"><button class="btn pri" data-ad-start="misto">Sessão adaptativa (10)</button>
   <button class="btn" data-ad-start="revisao"${due.length?'':' disabled'}>Revisão vencida (${due.length})</button>
   <button class="btn ghost" data-ad-start="memoria">Só memória de lances${dueMem?` (${dueMem} a rever)`:''}</button>
   <button class="btn ghost" data-ad-start="compreensao">Só compreensão${dueUnd?` (${dueUnd} a rever)`:''}</button></div></div>
  ${metricsCard()}</div>`;
}
function runView(){
 const R=D.run;
 return `<div class="aca ad ad-run"><button class="lnk sm" data-ad-quit>${ico('back','',14)}Sair da sessão</button>
  <p class="sm mut" id="adprog" style="margin:6px 0"></p>
  <div class="op-grid"><div><div class="bstage"><div id="adbd"></div></div></div><div class="op-side"><div id="adside" aria-live="polite"></div></div></div></div>`;
}
function view(){
 if(D.user!==S.user){reset();D.user=S.user;D.entry='';S.ui.acaAdMsg=''}
 if(S.ui.acaAd==='run'&&D.run)return runView();
 if(S.ui.acaAd==='sum'&&D.sum)return summary();
 S.ui.acaAd='home';return home();
}
function summary(){
 const s=D.sum,dg=s.dg,c=ctx();
 const ad=[...s.notes];
 for(const x of dg.struggling)ad.push(`Você está com dificuldade em ${NAME(x.entry)} (${A.AXES[x.ax].toLowerCase()}): a próxima sessão terá menos opções, dica em destaque e conceitos fundamentais.`);
 for(const x of dg.strong)ad.push(`Bom domínio recente em ${NAME(x.entry)} (${A.AXES[x.ax].toLowerCase()}): a próxima sessão trará variantes mais fundas, respostas menos comuns e menos dicas.`);
 if(!dg.struggling.length&&!dg.strong.length)ad.push('Seu desempenho está dentro do esperado: o nível se mantém e continua se ajustando.');
 const due=A.dueList(ST(),Date.now()+864e5);
 return `<div class="aca ad"><button class="lnk sm" data-ad-home>${ico('back','',14)}Treino adaptativo</button>
  <h2 style="margin:6px 0 4px">Sessão concluída</h2>
  <p>Você acertou <b>${s.ok} de ${s.n}</b> exercícios${s.hints?` (${s.hints} com dica, que valem meio acerto)`:''}.</p>
  <ul>${s.byAx.filter(x=>x.n).map(x=>`<li>${esc(A.AXES[x.ax])}: ${x.ok} de ${x.n}</li>`).join('')}</ul>
  <div class="card"><h3>Como o treino se ajusta</h3><ul class="ad-need">${ad.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>
  <p class="sm mut">${due.length} item(ns) estarão para revisão até amanhã.</p>
  <div class="ad-btns"><button class="btn pri" data-ad-start="misto">Nova sessão</button><button class="btn ghost" data-ad-home>Ver indicadores</button></div></div>`;
}
function after(){if(S.ui.acaAd==='run'&&D.run)draw(true)}

function draw(fresh){
 const R=D.run,ex=cur();if(!R||!ex||!$('#adbd'))return;
 if(!D.B||fresh){D.B=new LAL.Board($('#adbd'),{interactive:true,flip:!!ex.flip,label:'Tabuleiro do exercício',onMove:u=>{if(ex.mode==='board'&&!D.res)answer({u:u.slice(0,5)})}})}
 const tm=new window.Chess(ex.fen).turn();const board=ex.mode==='board'&&!D.res;
 const arrows=[];if(D.res&&ex.mode==='board'&&ex.answers.good[0])arrows.push([ex.answers.good[0],'g']);if(ex.arrow&&D.res)arrows.push([ex.arrow,'b']);
 D.B.set({fen:ex.fen,last:[],arrows,marks:D.res&&ex.marks?ex.marks:[],interactive:board,color:tm,badges:[]});
 $('#adprog').textContent=`Exercício ${R.i+1} de ${R.q.length} · ${A.AXES[ex.axis]} · ${A.TIERS[ex.tier]}`;
 const hm=ex.hintMode||'botao';
 const why=`<p class="sm faint">${esc(WHY[ex.why]||'')}${ex.late>1?` (atrasada ${Math.round(ex.late)} dia(s))`:''}${ex.crit?' · posição crítica':''}${ex.rare?' · resposta menos comum':''}</p>`;
 let h=`<div class="ad-q"><p class="sm mut" style="margin:0 0 2px">${esc(ex.title)}</p><h3 class="tr-h" id="adq">${esc(ex.prompt)}</h3>${why}`;
 if(ex.mode==='board'&&!D.res)h+=`<p class="sm mut">Jogue o lance no tabuleiro.</p>`;
 if(ex.mode!=='board'){h+=`<div class="ad-opts" role="group" aria-labelledby="adq">${ex.options.map(o=>{let cls='btn ad-opt';if(D.res){if(o.sc===1)cls+=' ok';else if(o.sc>0)cls+=' ok2';else if(D.res.chosen===(o.u||o.text))cls+=' bad'}
   return `<button class="${cls}" data-ad-opt="${o.id}"${D.res?' disabled':''}><b>${o.id.toUpperCase()}.</b> ${esc(o.text)}</button>`}).join('')}</div>`}
 if(!D.res){
  if(hm!=='nenhuma')h+=`<p>${D.hint?`<span class="tr-hint"><b>Dica:</b> ${esc(ex.hint)}</span><span class="sm mut" style="display:block">Com dica, o acerto vale meio ponto.</span>`:`<button class="btn ${hm==='destaque'?'pri':'ghost'} sm" data-ad-hint>${hm==='destaque'?'Mostrar a dica (recomendada)':'Dica'}</button>`}</p>`;
  h+=`<p><button class="btn ghost sm" data-ad-skip>Não sei</button></p>`;
 }else{
  const j=D.res,right=ex.mode==='board'?null:ex.options.find(o=>o.sc===1);
  const head=j.score>=.75&&!j.partial&&!j.hint?'Correto':j.score>=.75?'Aceitável':j.score>=.5?(j.hint?'Correto com dica':'Conhecido na teoria, mas não é o treinado'):'Não foi desta vez';
  h+=`<div class="gm-fb ${j.score>=.5?'ok':'neutro'}" role="status"><h3 class="tr-h">${esc(head)}</h3>
   ${j.score<1&&j.why?`<p>${esc(j.why)}</p>`:''}${right&&j.sc!==1?`<p><b>Resposta esperada:</b> ${esc(right.text)}</p>`:''}
   <p>${esc(ex.explain)}</p>${j.score<.5?`<p class="sm mut">Esta posição volta mais tarde nesta sessão e na revisão.</p>`:`<p class="sm mut">Próxima revisão deste item: ${nextDue(ex.id)}.</p>`}</div>
   <p><button class="btn pri" data-ad-next>${R.i+1>=R.q.length?'Concluir':'Próximo'}</button></p>`;
 }
 $('#adside').innerHTML=h+'</div>';
}
function nextDue(id){const it=ST().it[id];if(!it)return '—';const d=Math.max(1,Math.round((it.due-Date.now())/864e5));return `em ${d} dia${d>1?'s':''}`}

/* ---------- eventos ---------- */
document.addEventListener('click',e=>{
 const t=e.target;if(!t.closest)return;let b;
 if(b=t.closest('[data-aca-ad]')){S.ui.acaAd='home';D.entry=b.dataset.acaAd||'';S.ui.acaAdMsg='';S.ui.acaGames=false;S.ui.acaGame=null;S.ui.acaTree=null;LAL.render();window.scrollTo(0,0);return}
 if(!S.ui.acaAd)return;
 if(t.closest('[data-ad-back]')){S.ui.acaAd=null;D.run=null;LAL.render();return}
 if(t.closest('[data-ad-home]')){S.ui.acaAd='home';D.sum=null;LAL.render();return}
 if(t.closest('[data-ad-quit]')){const R=D.run;if(R&&R.done.length)finish();else{D.run=null;S.ui.acaAd='home';LAL.render()}return}
 if(b=t.closest('[data-ad-start]')){start(b.dataset.adStart,D.entry);return}
 if(b=t.closest('[data-ad-opt]')){answer({opt:b.dataset.adOpt});return}
 if(t.closest('[data-ad-hint]')){D.hint=true;draw();return}
 if(t.closest('[data-ad-skip]')){const ex=cur();if(ex&&!D.res)answer({skip:true});return}
 if(t.closest('[data-ad-next]')){next();return}
});
document.addEventListener('change',e=>{const s=e.target.closest&&e.target.closest('[data-ad-entry]');if(s&&S.ui.acaAd){D.entry=s.value;LAL.render()}});

Object.assign(LAL,{adView:view,adAfter:after,adDraw:()=>draw(),_ad:{D,cur,start,answer,profile,ST,next}});
}
