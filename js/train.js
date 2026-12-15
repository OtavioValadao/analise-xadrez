'use strict';
/* Lance a Lance · treino adaptativo (sessão diária, dicas, repetição espaçada) e academia de finais */
{
const {S,byKey,Q,$,esc,fmt,clamp,mean,day,fdate,keyOf,PH,CLS,TAGS,WT,PIECE,dec,wp,cpOf,uciSan,evalPos,Engine,explain,playLine,lineText,matName,analysed,ico,boardSVG,promoPicker,toast,kvU,render,go,weaknesses,MIN,AFTER,VIEWS}=LAL;

/* ================= banco de posições ================= */
let pc={sig:'',list:[],map:new Map()};
function puzzles(){
 const sig=`${S.user}|${S.ana.size}|${Q.t0}|${Q.done}`;if(pc.sig===sig)return pc.list;
 const out=[];for(const {g,a} of analysed())for(const o of a.sum.errs){if(!o.bu||!o.best||o.best===o.san)continue;if(!(o.cls==='b'||o.cls==='m'||o.n))continue;out.push({id:g.key+'#'+o.i,g,a,o})}
 pc={sig,list:out,map:new Map(out.map(p=>[p.id,p]))};return out;
}
const pById=id=>{puzzles();return pc.map.get(id)};
const gamePuzzles=g=>puzzles().filter(p=>p.g.key===g.key);
function temaOk(p,t){if(t==='todos')return true;if(t==='mates')return !!p.o.n;if(t.length===1&&'ome'.includes(t))return p.o.ph===t;return p.o.tags.includes(t)}
const TEMAS=[['todos','Todas'],['mates','Mates'],['deixou_peca','Peças sem defesa'],['tatica_perdida','Táticas'],['mate_permitido','Defesa'],['o','Abertura'],['m','Meio-jogo'],['e','Final']];
LAL.gamePuzzles=gamePuzzles;LAL.puzzles=puzzles;

/* ================= repetição espaçada (SM-2 simplificado) ================= */
function grade(p,q){
 const now=Date.now();const s=S.train[p.id]||{ef:2.5,reps:0,int:0,due:0,ok:0,fail:0};
 if(q>=3){s.reps=(s.reps||0)+1;s.int=s.reps===1?1:s.reps===2?3:Math.round((s.int||1)*s.ef);s.ok=(s.ok||0)+1;s.due=now+s.int*864e5}
 else{s.reps=0;s.int=0;s.fail=(s.fail||0)+1;s.due=now+10*6e4}
 s.ef=Math.max(1.3,(s.ef||2.5)+(0.1-(5-q)*(0.08+(5-q)*0.02)));s.last=now;
 S.train[p.id]=s;kvU('train',S.train);
 S.tlog.push({t:now,id:p.id,tags:p.o.tags,ph:p.o.ph,mate:!!p.o.n,q});if(S.tlog.length>3000)S.tlog.splice(0,S.tlog.length-3000);kvU('tlog',S.tlog);
 const d=day(now);const L=S.log[d]||{n:0,ok:0};L.n++;if(q>=3)L.ok++;S.log[d]=L;kvU('log',S.log);
 if(TR.src==='sessao'&&S.sess&&S.sess.ids.includes(p.id)&&!S.sess.res[p.id]){S.sess.res[p.id]={q,ok:q>=3};kvU('sess',S.sess)}
 LAL.updBadges();
}
const nextTxt=ts=>{const m=Math.round((ts-Date.now())/6e4);if(m<60)return `em ${Math.max(1,m)} min`;const d=Math.round(m/1440);return d<=0?'ainda hoje':d===1?'amanhã':`em ${d} dias`};

/* ================= prioridade e sessão diária ================= */
function themeWeights(){
 const A=analysed().slice(0,40);const W=weaknesses(A);const tw={};const mx=W[0]?W[0].r*WT[W[0].t]:1;
 W.forEach(x=>tw[x.t]=x.r*WT[x.t]/mx);
 const since=Date.now()-30*864e5;const st={};
 S.tlog.filter(e=>e.t>since).forEach(e=>(e.tags||[]).forEach(t=>{st[t]=st[t]||{n:0,ok:0};st[t].n++;if(e.q>=3)st[t].ok++}));
 for(const t in st)if(st[t].n>=4)tw[t]=(tw[t]||0)+(1-st[t].ok/st[t].n)*.6;
 return tw;
}
function priority(p,tw,now){
 const s=S.train[p.id];let v=p.o.tags.reduce((m,t)=>Math.max(m,tw[t]||0),0)+(p.o.n?.25:0)+Math.min(p.o.drop,60)/120;
 if(now-p.g.ts<7*864e5)v+=.4;
 if(s){v+=Math.min(1,(now-s.due)/(7*864e5))*.5;if(s.fail>s.ok)v+=.3}
 return v;
}
function buildSession(){
 const now=Date.now(),tw=themeWeights();const L=puzzles();
 const due=L.filter(p=>{const s=S.train[p.id];return s&&s.due<=now}).sort((a,b)=>priority(b,tw,now)-priority(a,tw,now));
 const fresh=L.filter(p=>!S.train[p.id]).sort((a,b)=>priority(b,tw,now)-priority(a,tw,now));
 const pick=[],per={};
 const add=(p,cap)=>{const t=p.o.tags[0]||p.o.ph;if((per[t]||0)>=cap||pick.includes(p))return false;per[t]=(per[t]||0)+1;pick.push(p);return true};
 for(const p of due){if(pick.length>=6)break;add(p,3)}
 for(const p of fresh){if(pick.length>=10)break;add(p,4)}
 for(const p of due.concat(fresh)){if(pick.length>=10)break;add(p,99)}
 S.sess={day:day(now),ids:pick.map(p=>p.id),res:{}};kvU('sess',S.sess);
}
function ensureSession(){
 if(!puzzles().length)return null;
 if(!S.sess||S.sess.day!==day(Date.now())||(!S.sess.ids.length))buildSession();
 S.sess.ids=S.sess.ids.filter(id=>pById(id)||S.sess.res[id]);
 return S.sess;
}
function sessionInfo(){
 const s=ensureSession();if(!s)return null;const ids=s.ids;const done=ids.filter(id=>s.res[id]).length;const ok=ids.filter(id=>s.res[id]?.ok).length;
 const cur=ids.findIndex(id=>!s.res[id]);
 return{total:ids.length,done,ok,mins:ids.length>=8?'10 a 15 min':`cerca de ${Math.max(3,ids.length*1.3|0)} min`,marks:ids.map((id,k)=>`<i class="${s.res[id]?(s.res[id].ok?'ok':'no'):k===cur?'cur':''}"></i>`).join('')};
}
function dueCount(){const s=ensureSession();return s?s.ids.filter(id=>!s.res[id]).length:0}
Object.assign(LAL,{sessionInfo,dueCount});

/* ================= estado do treinador ================= */
const TR={p:null,src:null,sel:null,hints:0,tries:0,done:false,res:null,checking:false,eng:null,promo:null,fb:null,game:null};
function resetTrainer(){Object.assign(TR,{p:null,sel:null,hints:0,tries:0,done:false,res:null,checking:false,promo:null,fb:null})}
LAL.resetTrainer=resetTrainer;LAL.trainerIdle=()=>S.ui.tsub==='revisao'||(S.ui.tsub==='finais'?!AC.L:!TR.p);
function load(p,src){resetTrainer();TR.p=p;TR.src=src}
function pickFree(){const now=Date.now(),tw=themeWeights();const L=puzzles().filter(p=>temaOk(p,S.ui.tema)).filter(p=>{const s=S.train[p.id];return !s||s.due<=now});L.sort((a,b)=>(S.train[a.id]?0:1)-(S.train[b.id]?0:1)||priority(b,tw,now)-priority(a,tw,now));return L[0]||null}
function startGameSession(g){TR.game={key:g.key,opp:g.opp,ids:gamePuzzles(g).map(p=>p.id),res:{}};S.ui.tsub='jogo';resetTrainer()}
LAL.startGameSession=startGameSession;

/* ================= dicas progressivas ================= */
function hintText(o,level){
 const ch=new Chess(o.fen);const pc=ch.get(o.bu.slice(0,2));const nm=pc?PIECE[pc.type]:'peça';const fem=pc&&(pc.type==='q'||pc.type==='r');
 if(level===1){if(o.n)return o.n===1?'Existe mate em 1 lance.':`Existe mate em ${o.n}. Comece pelos xeques.`;if(/#/.test(o.best))return 'Existe mate em 1 lance.';if(/x/.test(o.best)&&/\+/.test(o.best))return 'O melhor lance é uma captura com xeque.';if(/x/.test(o.best))return 'O melhor lance é uma captura. Procure peças mal defendidas.';if(/\+/.test(o.best))return 'O melhor lance dá xeque.';const t=o.tags[0];return t?TAGS[t].h:'Antes de decidir, veja as ameaças do adversário e as peças menos ativas.'}
 if(level===2)return `Use ${fem?'a sua':'o seu'} ${nm} (casa ${o.bu.slice(0,2)}).`;
 return `${fem?'A':'O'} ${nm} vai de ${o.bu.slice(0,2)} para ${o.bu.slice(2,4)}${o.bu[4]?`, promovendo a ${PIECE[o.bu[4]]}`:''}.`;
}

/* ================= tabuleiro interativo (treino e finais) ================= */
function clickSquare(st,sq,onMove){
 const ch=new Chess(st.fen);const pcs=ch.get(sq);
 if(st.sel&&st.sel!==sq){const mv=ch.moves({square:st.sel,verbose:true}).filter(m=>m.to===sq);
  if(mv.length){if(mv.some(m=>m.promotion)){st.promo={from:st.sel,to:sq,color:ch.turn()};st.sel=null;return 'promo'}const u=st.sel+sq;st.sel=null;onMove(u);return 'move'}}
 st.sel=pcs&&pcs.color===ch.turn()?(st.sel===sq?null:sq):null;return 'sel';
}

/* ================= conferência do lance ================= */
async function engineFor(){TR.eng=TR.eng||new Engine();try{await TR.eng.ready}catch(e){await TR.eng.restart()}return TR.eng}
async function tryMove(u){
 const p=TR.p,o=p.o;const ch=new Chess(o.fen);const m=ch.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||undefined});if(!m)return;
 const uu=m.from+m.to+(m.promotion||'');TR.sel=null;TR.promo=null;
 const finish=(ok,extra)=>{TR.done=true;const q=ok?clamp(5-TR.hints-TR.tries,3,5):(extra&&extra.show?1:2);TR.res={ok,u:uu,san:m.san,...extra};grade(p,q);drawTrainer()};
 if(uu===o.bu){finish(true);return}
 if(ch.in_checkmate()){finish(true,{alt:true});return}
 let ok=false,refute=null,engineOk=true;
 if(uu===o.u&&o.rpv&&o.rpv.length){refute=playLine(ch.fen(),o.rpv)}
 else{
  TR.checking=true;drawTrainer();
  try{
   const eng=await engineFor();const sg=o.fen.split(' ')[1]==='w'?1:-1;const e=await evalPos(eng,ch.fen(),12);
   const best=dec(p.a.ev[o.i]);const bU={cp:best.cp==null?null:best.cp*sg,mate:best.mate==null?null:best.mate*sg};const aU={cp:e.cp==null?null:e.cp*sg,mate:e.mate==null?null:e.mate*sg};
   if(o.n)ok=aU.mate>0&&aU.mate<=o.n-1;else ok=wp(cpOf(bU))-wp(cpOf(aU))<6&&wp(cpOf(aU))>=Math.min(50,wp(cpOf(bU))-6);
   if(!ok&&e.pv&&e.pv.length)refute=playLine(ch.fen(),e.pv);
  }catch(err){engineOk=false}
  TR.checking=false;
 }
 if(ok){finish(true,{alt:true});return}
 if(TR.tries===0){
  TR.tries=1;
  const t=refute&&refute.moves.length?(refute.mate?`Depois de ${m.san}, o adversário tem mate: ${lineText(refute.moves,5)}.`:refute.gain>=1?`Depois de ${m.san}, o adversário responde ${refute.moves[0].san} e ganha ${matName(refute.gain)}.`:`Depois de ${m.san}, a melhor resposta é ${refute.moves[0].san} e a vantagem diminui.`):engineOk?`${m.san} não é o melhor.`:`O motor não respondeu a tempo; não foi possível conferir ${m.san}.`;
  TR.fb={kind:'retry',t:t+' Tente de novo.'};drawTrainer();return;
 }
 finish(false,{refute});
}
function showSolution(){TR.done=true;TR.res={ok:false,show:true};grade(TR.p,1);drawTrainer()}

/* ================= telas do treino ================= */
function trainerHTML(p,ctx){
 const o=p.o,turn=o.fen.split(' ')[1]==='w'?'Brancas':'Pretas';
 return `<div class="tr"><div><div class="bstage" id="tbs"><div id="tbd"></div></div>${ctx.bar||''}</div><div class="grid" style="gap:14px;align-content:start">
  <div class="card"><div class="sm" style="color:var(--accink);font-weight:700">${ctx.head||''}${o.n?`Mate em ${o.n}`:PH[o.ph]} · ${turn} jogam</div><h2 style="margin:4px 0 8px">${o.n?'Encontre o caminho mais rápido para o mate':'Encontre o melhor lance'}</h2><p class="mut sm">Da sua partida contra ${esc(p.g.opp)} em ${fdate(p.g.ts)}. Toque numa peça e depois na casa de destino.</p>
  <div class="kq" style="margin-top:10px"><b>Pergunta-chave:</b> ${esc(o.tags[0]?TAGS[o.tags[0]].q:'Quais são as ameaças dos dois lados?')}</div>
  <div id="tfb" style="margin-top:12px" aria-live="polite"></div>
  <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px" id="tact"></div></div>
  <div class="card" id="texp" hidden></div></div></div>`;
}
function drawTrainer(){
 const p=TR.p;if(!p||!$('#tbd'))return;const o=p.o;const ch=new Chess(o.fen);const flip=o.fen.split(' ')[1]==='b';
 const dests=TR.sel&&!TR.done?ch.moves({square:TR.sel,verbose:true}).map(m=>({to:m.to,cap:!!m.captured})):[];
 let arrows=[],mark=[];
 if(TR.done){if(TR.res?.u&&TR.res.u!==o.bu)arrows.push([TR.res.u,TR.res.ok?'g':'r']);if(!(TR.res?.ok&&TR.res.alt))arrows.push([o.bu,'g']);else arrows.push([o.bu,'b'])}
 else{if(TR.hints>=2)mark.push(o.bu.slice(0,2));if(TR.hints>=3)mark.push(o.bu.slice(2,4))}
 $('#tbd').innerHTML=boardSVG({fen:o.fen,flip,sel:TR.sel,dests,hit:!TR.done&&!TR.checking,arrows,mark,hl:TR.res?.u?[TR.res.u.slice(0,2),TR.res.u.slice(2,4)]:[],label:'Posição do exercício'});
 const pr=$('#tbs .promo');if(pr)pr.remove();if(TR.promo)$('#tbs').insertAdjacentHTML('beforeend',promoPicker(TR.promo.color));
 const fb=$('#tfb'),ac=$('#tact'),ex=$('#texp');
 if(TR.checking){fb.innerHTML='<div class="fb wait">Conferindo o seu lance com o motor…</div>';ac.innerHTML='';return}
 if(!TR.done){
  let h='';if(TR.fb)h+=`<div class="fb no">${esc(TR.fb.t)}</div>`;
  if(TR.hints)h+=`<div class="hints" style="margin-top:8px">${[1,2,3].filter(l=>l<=TR.hints).map(l=>`<div class="fb wait" style="width:100%">${ico('bulb','',16)} ${esc(hintText(o,l))}</div>`).join('')}</div>`;
  fb.innerHTML=h;
  ac.innerHTML=`${TR.hints<3?`<button class="btn" data-tr="hint">${ico('bulb')}${['Dica','Mais uma dica','Última dica'][TR.hints]}</button>`:''}<button class="btn ghost" data-tr="show">Ver solução</button><button class="btn ghost" data-tr="skip">Pular</button>`;
  ex.hidden=true;return}
 const r=TR.res;const s=S.train[p.id];
 fb.innerHTML=(r.ok?`<div class="fb ok">${ico('check','',18)} ${r.alt?`Boa! ${esc(r.san)} também resolve${r.u!==o.bu?`; o motor preferia ${esc(o.best)}`:''}.`:TR.hints||TR.tries?'Certo! Esse é o melhor lance.':'Exato! Esse é o melhor lance.'}</div>`:`<div class="fb no">${r.show?'Solução':'Não foi dessa vez'}: o melhor era <b>${esc(o.best)}</b>.${r.san&&!r.show?` Você jogou ${esc(r.san)}.`:''}</div>`)+
  `<p class="sm mut" style="margin:10px 0 0">Na partida você jogou <span class="mv-p">${esc(o.mv)}</span>. Próxima revisão: ${s?nextTxt(s.due):'—'}.</p>`;
 const e=explain(o);
 ex.hidden=false;ex.innerHTML=`<h3 style="margin-bottom:8px">Por que ${esc(o.best)}?</h3><div class="explain"><span>${e.best}</span>${e.played?`<span>${e.played}</span>`:''}${r.refute&&r.refute.moves.length&&r.u!==o.u?`<span>Depois de ${esc(r.san)}: ${esc(lineText(r.refute.moves,6))}.</span>`:''}</div>${o.tags.length?`<p class="sm" style="margin:10px 0 0"><b>Tema:</b> ${o.tags.map(t=>`<span class="tag">${esc(TAGS[t].n)}</span>`).join(' ')}</p><p class="sm mut" style="margin:6px 0 0">${esc(TAGS[o.tags[0]].lic)}</p>`:''}<p class="sm faint" style="margin:8px 0 0">Linhas calculadas pelo Stockfish na análise da partida.</p>`;
 ac.innerHTML=`<button class="btn pri" data-tr="next" autofocus>Próxima posição</button><a class="btn" href="#partida/${keyOf(p.g.key)}/${o.i}">Ver na partida</a>`;
 setTimeout(()=>{const b=$('[data-tr=next]');b&&b.focus({preventScroll:true})},30);
}

function segs(){const t=S.ui.tsub;const L=[['sessao','Hoje'],['livre','Por tema'],['revisao','Evolução'],['finais','Finais']];if(TR.game)L.splice(1,0,['jogo','Partida']);return `<div class="seg" role="tablist" aria-label="Seções do treino">${L.map(([k,n])=>`<button role="tab" data-tsub="${k}" aria-selected="${t===k}">${n}</button>`).join('')}</div>`}
function streak(){const today=day(Date.now());let n=0;for(let d=new Date();;d.setDate(d.getDate()-1)){const k=day(d.getTime());if(S.log[k]?.n)n++;else if(k!==today)break;if(n>3650)break}return n}
VIEWS.treino=function(){
 if(S.ui.tsub==='jogo'&&!TR.game)S.ui.tsub='sessao';
 const head=`<div class="pg-h"><div><h1>Treino</h1><p>${S.ui.tsub==='finais'?'Técnica de finais em trilhas progressivas, jogando contra o motor.':'Posições reais dos seus erros, priorizadas pelos padrões que mais custam pontos.'}</p></div>${segs()}</div>`;
 const t=S.ui.tsub;
 if(t==='finais')return head+academy();
 if(t==='revisao')return head+revisao();
 const all=puzzles();
 if(!all.length)return head+`<div class="card empty"><h3>As posições de treino aparecem conforme a análise avança</h3><p>Cada erro ou mate perdido nas suas partidas vira uma posição para treinar. Enquanto isso, experimente a aba Finais.</p></div>`;
 if(t==='jogo'){
  const G=TR.game;const next=G.ids.find(id=>!(id in G.res));
  if(!(TR.p&&TR.src==='jogo')){const p=next&&pById(next);if(p)load(p,'jogo');else resetTrainer()}
  if(!TR.p){const ok=Object.values(G.res).filter(Boolean).length;TR.game=null;return head+`<div class="card empty"><h3>Posições da partida contra ${esc(G.opp)} concluídas</h3><p>${ok} de ${G.ids.length} certas. Elas voltam para revisão nos próximos dias.</p><button class="btn pri" data-tsub="sessao">Voltar ao treino de hoje</button></div>`}
  const bar=`<div class="sessbar" style="margin-top:10px">${G.ids.map(id=>`<i class="${id===TR.p.id&&TR.done?(TR.res?.ok?'ok':'no'):G.res[id]===true?'ok':G.res[id]===false?'no':id===TR.p.id?'cur':''}"></i>`).join('')}</div>`;
  return head+trainerHTML(TR.p,{head:'Desta partida · ',bar});
 }
 if(t==='livre'){
  const chips=`<div class="chips" style="margin-bottom:16px">${TEMAS.map(([k,n])=>`<button class="chip" data-tema="${k}" data-tsub="livre" aria-pressed="${S.ui.tema===k}">${n} <span class="faint">${all.filter(p=>temaOk(p,k)).length}</span></button>`).join('')}</div>`;
  if(!TR.p||TR.src!=='livre'){const p=pickFree();if(p)load(p,'livre')}
  if(!TR.p)return head+chips+`<div class="card empty"><h3>Tudo revisado neste tema ${ico('check','',18)}</h3><p>As próximas revisões chegam conforme os intervalos. Escolha outro tema ou volte amanhã.</p></div>`;
  return head+chips+trainerHTML(TR.p,{});
 }
 const s=ensureSession();const info=sessionInfo();const L=S.log[day(Date.now())]||{n:0,ok:0};const st=streak();
 const kpis=`<div class="grid g4" style="margin-bottom:16px"><div class="card kpi"><div class="l">Sessão de hoje</div><div class="v num">${info.done}/${info.total}</div><span class="sm mut">${info.mins}</span></div><div class="card kpi"><div class="l">Acertos hoje</div><div class="v num">${L.n?fmt(L.ok/L.n*100)+'%':'–'}</div><span class="sm mut">${L.ok} de ${L.n} tentativas</span></div><div class="card kpi"><div class="l">Sequência</div><div class="v num">${st} ${st===1?'dia':'dias'}</div><span class="sm mut">treinando seguido</span></div><div class="card kpi"><div class="l">Banco de posições</div><div class="v num">${all.length}</div><span class="sm mut">${Object.values(S.train).filter(x=>x.reps>=3).length} dominadas</span></div></div>`;
 const keep=TR.p&&TR.src==='sessao'&&s.ids.includes(TR.p.id);const next=s.ids.find(id=>!s.res[id]);
 if(!keep&&next){const p=pById(next);if(p)load(p,'sessao')}
 if(!keep&&!next){
  const ok=info.ok;const tg={};s.ids.forEach(id=>{const p=pById(id);p&&p.o.tags.forEach(t=>tg[t]=(tg[t]||0)+1)});
  return head+kpis+`<div class="card"><h2>Sessão concluída ${ico('check','',20)}</h2><p class="mut" style="margin-top:6px">${ok} de ${info.total} certas. ${ok===info.total?'Excelente!':'As que você errou voltam em poucos minutos e de novo nos próximos dias.'}</p><div class="sessbar" style="margin:12px 0">${info.marks}</div>${Object.keys(tg).length?`<p class="sm"><b>Temas treinados:</b> ${Object.keys(tg).map(t=>`<span class="tag">${esc(TAGS[t].n)} · ${tg[t]}</span>`).join(' ')}</p>`:''}<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn pri" data-tsub="livre">Treinar mais por tema</button><button class="btn" data-tsub="finais">${ico('book')}Estudar finais</button></div></div>`;
 }
 const bar=`<div class="sessbar" style="margin-top:10px" aria-label="${info.done} de ${info.total}">${info.marks}</div>`;
 return head+kpis+trainerHTML(TR.p,{head:`${s.ids.indexOf(TR.p.id)+1} de ${s.ids.length} · `,bar});
};
AFTER.treino=()=>{if(S.ui.tsub==='finais'){drawAcademy();return}if(TR.p&&$('#tbd'))drawTrainer()};

function revisao(){
 const all=puzzles();const now=Date.now(),since=now-30*864e5;
 const rows=Object.keys(TAGS).map(t=>{const P=all.filter(p=>p.o.tags.includes(t));if(!P.length)return null;const E=S.tlog.filter(e=>(e.tags||[]).includes(t));const r30=E.filter(e=>e.t>since),old=E.filter(e=>e.t<=since);
  const rate=L=>L.length?L.filter(e=>e.q>=3).length/L.length*100:null;const dom=P.filter(p=>(S.train[p.id]?.reps||0)>=3).length;const due=P.filter(p=>{const s=S.train[p.id];return !s||s.due<=now}).length;
  return{t,n:P.length,dom,due,a:rate(r30),na:r30.length,b:rate(old),nb:old.length}}).filter(Boolean).sort((x,y)=>(x.a??101)-(y.a??101));
 const recent=analysed().filter(x=>now-x.g.ts<14*864e5).flatMap(x=>x.a.sum.errs.filter(o=>o.cls==='b'||o.n).map(o=>({o,g:x.g}))).sort((a,b)=>b.g.ts-a.g.ts).slice(0,8);
 const days=[];for(let k=13;k>=0;k--){const d=new Date(now-k*864e5);const L=S.log[day(d.getTime())];days.push({d,n:L?.n||0,ok:L?.ok||0})}const mx=Math.max(1,...days.map(x=>x.n));
 return `<div class="grid g21" style="margin-bottom:16px"><div class="card"><h3 style="margin-bottom:10px">Evolução por tema</h3>${rows.length?`<table class="t stack"><thead><tr><th>Tema</th><th class="n">Posições</th><th class="n">Dominadas</th><th class="n">Acerto 30 dias</th><th class="n">Antes</th><th class="n">Pendentes</th></tr></thead><tbody>${rows.map(r=>`<tr><td class="w"><button class="lnk" data-tema="${r.t}" data-tsub="livre">${esc(TAGS[r.t].n)}</button></td><td class="n">${r.n}</td><td class="n">${r.dom}</td><td class="n">${r.na>=5?fmt(r.a)+'%':`<span class="faint" title="Menos de 5 tentativas">${r.na?fmt(r.a)+'%*':'–'}</span>`}</td><td class="n">${r.nb>=5?fmt(r.b)+'%':'–'}</td><td class="n">${r.due}</td></tr>`).join('')}</tbody></table><p class="sm faint" style="margin-top:8px">* menos de 5 tentativas: ainda não é tendência. Uma posição é “dominada” após 3 acertos seguidos espaçados.</p>`:'<p class="mut sm">Sem dados ainda.</p>'}</div>
 <div class="card"><h3 style="margin-bottom:10px">Últimos 14 dias</h3><div style="display:flex;align-items:flex-end;gap:4px;height:90px">${days.map(x=>`<div title="${fdate(x.d.getTime())}: ${x.ok}/${x.n}" style="flex:1;display:grid;align-content:end;height:100%"><i style="display:block;height:${x.n/mx*100}%;min-height:${x.n?3:1}px;background:${x.n?'var(--acc)':'var(--sf3)'};border-radius:3px"></i></div>`).join('')}</div><p class="sm mut" style="margin-top:8px">${days.reduce((s,x)=>s+x.n,0)} posições resolvidas · ${streak()} dia(s) seguidos.</p></div></div>
 <div class="card-h"><h3>Seus erros recentes</h3><span class="sm mut">últimos 14 dias</span></div>
 <div class="minis">${recent.map(x=>mini(x.o,x.g)).join('')||'<p class="mut">Nenhum erro grave nos últimos 14 dias.</p>'}</div>`;
}
function mini(o,g,extra){
 const cap=o.n?(o.tags.includes('mate_perdido')?`Mate em ${o.n} perdido`:`Mate em ${o.n} virou mate em ${o.after}`):`${CLS[o.cls]||'Momento'} · −${o.drop} pts`;
 return `<a class="mini" href="#partida/${keyOf(g.key)}/${o.i}"><div class="bx">${boardSVG({fen:o.fen,flip:g.me==='b',arrows:[[o.u,'r'],[o.bu,'b']],coords:false,label:'Posição de '+o.mv})}</div><div class="tx"><b>${esc(cap)}</b><span>Jogou <span class="mv-p">${esc(o.mv)}</span> · melhor <span class="mv-b">${esc(o.best||'–')}</span></span><span class="mut">${PH[o.ph]} · ${esc(g.opp)} · ${fdate(g.ts)}</span>${extra||''}</div></a>`;
}
LAL.mini=mini;

/* ================= eventos do treinador ================= */
document.addEventListener('click',e=>{
 if(S.route.v!=='treino')return;
 if(S.ui.tsub==='finais'){acClick(e);return}
 if(!TR.p)return;
 const pr=e.target.closest('#tbs [data-promo]');if(pr&&TR.promo){const u=TR.promo.from+TR.promo.to+pr.dataset.promo;TR.promo=null;tryMove(u);return}
 if(e.target.closest('#tbs .promo')){TR.promo=null;drawTrainer();return}
 const sq=e.target.closest('#tbd [data-sq]');
 if(sq&&!TR.done&&!TR.checking){const st={fen:TR.p.o.fen,sel:TR.sel,promo:null};const r=clickSquare(st,sq.dataset.sq,u=>tryMove(u));if(r!=='move'){TR.sel=st.sel;TR.promo=st.promo;drawTrainer()}return}
 const b=e.target.closest('[data-tr]');if(!b)return;const t=b.dataset.tr;
 if(t==='next'||t==='skip'){
  if(t==='skip'){const s=S.train[TR.p.id];if(s){s.due=Date.now()+30*6e4;kvU('train',S.train)}if(TR.src==='sessao'&&S.sess){S.sess.ids=S.sess.ids.filter(id=>id!==TR.p.id).concat(TR.p.id);kvU('sess',S.sess)}}
  if(TR.src==='jogo'&&TR.game&&t==='next')TR.game.res[TR.p.id]=!!TR.res?.ok;
  if(TR.src==='jogo'&&TR.game&&t==='skip')TR.game.res[TR.p.id]=false;
  resetTrainer();render();window.scrollTo({top:0,behavior:'smooth'});
 }
 else if(t==='show')showSolution();
 else if(t==='hint'){TR.hints=Math.min(3,TR.hints+1);drawTrainer()}
});
document.addEventListener('keydown',e=>{if(S.route.v!=='treino'||e.target.closest('input,textarea,select'))return;if(TR.p&&TR.done&&(e.key==='Enter'||e.key===' ')&&!e.target.closest('a,button')){e.preventDefault();$('[data-tr=next]')?.click()}if(e.key==='Escape'&&TR.promo){TR.promo=null;drawTrainer()}});

/* ================= academia de finais ================= */
const TRACKS=[
 {id:'mates',n:'Mates básicos',d:'Dar mate com vantagem decisiva de material.',L:[
  {id:'m1',n:'Duas torres',fen:'8/8/3k4/8/8/8/8/R3K2R w - - 0 1',goal:'mate',max:15,como:['As torres trabalham em escada: uma corta a fileira, a outra dá xeque.','Se o rei atacar uma torre, leve-a para o lado oposto do tabuleiro.','Continue até empurrar o rei para a última fileira.']},
  {id:'m2',n:'Dama e rei',fen:'8/8/8/4k3/8/8/8/4K2Q w - - 0 1',goal:'mate',max:15,como:['Use a dama a um salto de cavalo do rei adversário para reduzir a caixa.','Cuidado com o afogamento: sempre deixe uma casa livre ao rei.','Quando o rei estiver na borda, traga o seu rei e dê o mate.']},
  {id:'m3',n:'Torre e rei',fen:'8/8/8/4k3/8/8/8/R3K3 w - - 0 1',goal:'mate',max:25,como:['A torre corta o rei adversário numa parte do tabuleiro.','Leve o seu rei para frente, em oposição ao rei adversário.','Com os reis frente a frente, xeque com a torre na fileira.']}]},
 {id:'peoes',n:'Finais de peões',d:'Oposição, rei ativo e promoção.',L:[
  {id:'p1',n:'Rei na frente do peão',fen:'4k3/8/4K3/4P3/8/8/8/8 w - - 0 1',goal:'promote',max:12,como:['Com o rei na sexta fileira à frente do peão, a vitória é garantida.','Mantenha a oposição: rei frente a frente com uma casa entre eles.','Só avance o peão quando o seu rei controlar a casa da frente.']},
  {id:'p2',n:'Defesa com oposição',fen:'4k3/8/8/4P3/4K3/8/8/8 b - - 0 1',goal:'hold',max:20,side:'b',como:['Você defende com as pretas: fique na frente do peão.','Quando o rei branco avançar, tome a oposição (rei frente a frente).','Recue o rei para a casa diretamente à frente do peão, não para o lado.']},
  {id:'p3',n:'Ganhar a oposição',fen:'8/8/3k4/8/2K5/3P4/8/8 w - - 0 1',goal:'promote',max:20,como:['Primeiro lance: coloque o rei frente a frente com o rei adversário (oposição).','O rei vai à frente do peão; o lance de peão fica guardado como tempo de reserva.','Leve o rei à sexta fileira antes de avançar o peão.']}]},
 {id:'torres',n:'Finais de torre',d:'As duas posições que todo jogador precisa conhecer.',L:[
  {id:'r1',n:'Lucena: construir a ponte',fen:'1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1',goal:'promote',max:30,como:['Primeiro afaste o rei adversário com xeque de torre na coluna.','Leve sua torre à quarta fileira (a “ponte”).','Saia com o rei e bloqueie os xeques com a torre.']},
  {id:'r2',n:'Philidor: defesa na terceira',fen:'3k4/8/r7/3PK3/8/8/8/7R b - - 0 1',goal:'hold',max:25,side:'b',como:['Mantenha a torre na sua terceira fileira enquanto o peão não avançar.','Quando o peão chegar à sexta, leve a torre para trás e dê xeques.','Mantenha o rei na frente do peão.']}]}
];
const ALL_L=TRACKS.flatMap(t=>t.L.map(l=>({...l,track:t.id})));
LAL.TRACKS=TRACKS;LAL.ALL_L=ALL_L;
const AC={L:null,fen:null,hist:[],sel:null,promo:null,thinking:false,over:null,eng:null,moves:0,msg:''};
LAL._dbg={TR,AC};
const GOAL={mate:'Dê xeque-mate',promote:'Promova o peão mantendo a vantagem',hold:'Segure o empate'};
function academy(){
 if(AC.L)return acBoard();
 const next=ALL_L.find(l=>!S.acad[l.id]?.done);
 return `<div class="grid g3">${TRACKS.map(t=>{const done=t.L.filter(l=>S.acad[l.id]?.done).length;return `<div class="card"><div class="card-h"><h3>${esc(t.n)}</h3><span class="sm mut">${done}/${t.L.length}</span></div><p class="sm mut">${esc(t.d)}</p><div class="meter" style="margin:8px 0 12px"><i style="width:${done/t.L.length*100}%"></i></div><div class="lessons">${t.L.map((l,k)=>{const s=S.acad[l.id];const st=s?.done?'done':next&&next.id===l.id?'next':'';return `<button class="lesson ${st}" data-lesson="${l.id}"><span class="st">${s?.done?ico('check','',16):k+1}</span><span><b>${esc(l.n)}</b><span class="sm mut" style="display:block">${GOAL[l.goal]}${l.goal==='hold'?` por ${l.max} lances`:` em até ${l.max} lances`}</span></span><span class="sm faint">${s?.done?`${s.best} lances`:s?.tries?`${s.tries} tentativa${s.tries>1?'s':''}`:''}</span></button>`}).join('')}</div></div>`}).join('')}</div>
 <p class="sm faint" style="margin-top:12px">O adversário é o Stockfish jogando os melhores lances. Cada posição foi conferida com o motor antes de entrar na trilha.</p>`;
}
function acBoard(){
 const l=AC.L;const side=l.side||'w';
 return `<div class="tr"><div><div class="bstage" id="abs"><div id="abd"></div></div></div><div class="grid" style="gap:14px;align-content:start">
  <div class="card"><a href="#treino" class="sm" data-acexit style="display:inline-flex;align-items:center;gap:4px;min-height:32px">${ico('back','',14)}Trilhas</a><h2 style="margin:4px 0 6px">${esc(l.n)}</h2><div class="sm" style="color:var(--accink);font-weight:700">${GOAL[l.goal]} · você joga de ${side==='w'?'brancas':'pretas'}</div>
  <div id="amsg" style="margin-top:12px" aria-live="polite"></div>
  <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn" data-ac="undo">${ico('back')}Voltar lance</button><button class="btn" data-ac="reset">${ico('retry')}Recomeçar</button></div></div>
  <div class="card"><h3 style="margin-bottom:8px">Como fazer</h3><ol class="sm" style="padding-left:18px;margin:0;display:grid;gap:6px">${l.como.map(c=>`<li>${esc(c)}</li>`).join('')}</ol></div></div></div>`;
}
function startLesson(id){const l=ALL_L.find(x=>x.id===id);if(!l)return;Object.assign(AC,{L:l,fen:l.fen,hist:[],sel:null,promo:null,thinking:false,over:null,moves:0,msg:''});const s=S.acad[l.id]||{done:false,tries:0,best:null};s.tries++;S.acad[l.id]=s;kvU('acad',S.acad);render();window.scrollTo(0,0)}
function drawAcademy(){
 if(!AC.L||!$('#abd'))return;const l=AC.L,side=l.side||'w';const ch=new Chess(AC.fen);
 const dests=AC.sel&&!AC.over&&!AC.thinking?ch.moves({square:AC.sel,verbose:true}).map(m=>({to:m.to,cap:!!m.captured})):[];
 const lm=AC.hist.length?AC.hist[AC.hist.length-1].u:null;
 $('#abd').innerHTML=boardSVG({fen:AC.fen,flip:side==='b',sel:AC.sel,dests,hit:!AC.over&&!AC.thinking&&ch.turn()===side,hl:lm?[lm.slice(0,2),lm.slice(2,4)]:[],label:'Exercício de final'});
 const pr=$('#abs .promo');if(pr)pr.remove();if(AC.promo)$('#abs').insertAdjacentHTML('beforeend',promoPicker(AC.promo.color));
 const left=l.max-AC.moves;
 $('#amsg').innerHTML=AC.over?(AC.over.ok?`<div class="fb ok">${ico('check','',18)} ${esc(AC.over.t)}</div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">${nextLessonBtn()}</div>`:`<div class="fb no">${esc(AC.over.t)}</div>`):AC.thinking?'<div class="fb wait">O motor está respondendo…</div>':`<div class="sm"><b>Lances: ${AC.moves}</b> · ${l.goal==='hold'?`faltam ${left} para segurar`:`restam ${left}`}</div>${AC.msg?`<p class="sm mut" style="margin:6px 0 0">${esc(AC.msg)}</p>`:''}`;
}
function nextLessonBtn(){const k=ALL_L.findIndex(x=>x.id===AC.L.id);const n=ALL_L.slice(k+1).find(x=>!S.acad[x.id]?.done)||ALL_L[k+1];return n?`<button class="btn pri" data-lesson="${n.id}">Próximo: ${esc(n.n)}</button>`:'<button class="btn pri" data-acexit>Voltar às trilhas</button>'}
async function acEngine(){AC.eng=AC.eng||new Engine();try{await AC.eng.ready}catch(e){await AC.eng.restart()}return AC.eng}
function acEnd(ok,t){AC.over={ok,t};if(ok){const s=S.acad[AC.L.id];s.done=true;s.best=s.best?Math.min(s.best,AC.moves):AC.moves;kvU('acad',S.acad)}drawAcademy()}
async function acMove(u){
 const l=AC.L,side=l.side||'w';const ch=new Chess(AC.fen);const m=ch.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||undefined});if(!m)return;
 AC.hist.push({fen:AC.fen,u});AC.fen=ch.fen();AC.moves++;AC.sel=null;AC.promo=null;AC.msg='';
 if(ch.in_checkmate()){acEnd(l.goal==='mate'||l.goal==='hold',l.goal==='hold'?'Você deu mate! Mais do que segurar.':`Xeque-mate em ${AC.moves} lances.`);return}
 if(ch.in_stalemate()){acEnd(l.goal==='hold',l.goal==='hold'?'Afogamento: empate garantido.':'Afogamento! O rei adversário ficou sem lances e sem xeque. Deixe sempre uma casa livre.');return}
 if(ch.in_draw()){acEnd(l.goal==='hold',l.goal==='hold'?'Empate garantido.':'A partida terminou empatada.');return}
 AC.thinking=true;drawAcademy();
 let r;try{const eng=await acEngine();r=await eng.go(AC.fen,12,8000)}catch(e){AC.thinking=false;AC.fen=AC.hist.pop().fen;AC.moves--;AC.msg='O motor não respondeu. Faça o lance de novo.';try{AC.eng.restart().catch(()=>{})}catch(_){}drawAcademy();return}
 AC.thinking=false;if(!AC.L||AC.L.id!==l.id)return;
 const oppScore=r.t==='mate'?(r.v>0?99999:-99999):r.v;const my=-oppScore;
 const ch2=new Chess(AC.fen);const mv=r.best?ch2.move({from:r.best.slice(0,2),to:r.best.slice(2,4),promotion:r.best[4]||undefined}):null;
 if(mv){AC.hist.push({fen:AC.fen,u:r.best,opp:true});AC.fen=ch2.fen()}
 if(ch2.in_checkmate()){acEnd(false,'O adversário deu mate. Tente de novo.');return}
 if(ch2.in_draw()||ch2.in_stalemate()){acEnd(l.goal==='hold','A partida terminou empatada.'+(l.goal==='hold'?'':' A vitória escapou.'));return}
 if(l.goal==='promote'&&m.promotion){if(my>=500){acEnd(true,`Peão promovido em ${AC.moves} lances, com vitória garantida.`);return}else{acEnd(false,'O peão promoveu, mas a nova peça se perde. Prepare melhor a promoção.');return}}
 if(l.goal==='hold'){if(my<=-400){acEnd(false,'A posição ficou perdida. Reveja as dicas e tente de novo.');return}if(AC.moves>=l.max){acEnd(true,`Você segurou ${l.max} lances sem perder a posição.`);return}}
 else{if(my<150&&!(r.t==='mate'&&r.v<0)){acEnd(false,'A vantagem escapou. Tente de novo.');return}if(AC.moves>=l.max){acEnd(false,`Passaram ${l.max} lances. Tente um caminho mais direto.`);return}}
 if(r.t==='mate'&&r.v<0)AC.msg=`O motor vê mate em ${-r.v} para você.`;
 drawAcademy();
}
function acClick(e){
 const ls=e.target.closest('[data-lesson]');if(ls){startLesson(ls.dataset.lesson);return}
 if(e.target.closest('[data-acexit]')){e.preventDefault();AC.L=null;render();return}
 if(!AC.L)return;
 const pr=e.target.closest('#abs [data-promo]');if(pr&&AC.promo){const u=AC.promo.from+AC.promo.to+pr.dataset.promo;AC.promo=null;acMove(u);return}
 if(e.target.closest('#abs .promo')){AC.promo=null;drawAcademy();return}
 const sq=e.target.closest('#abd [data-sq]');
 if(sq&&!AC.over&&!AC.thinking){const st={fen:AC.fen,sel:AC.sel,promo:null};const r=clickSquare(st,sq.dataset.sq,u=>acMove(u));if(r!=='move'){AC.sel=st.sel;AC.promo=st.promo;drawAcademy()}return}
 const b=e.target.closest('[data-ac]');if(!b||AC.thinking)return;
 if(b.dataset.ac==='reset'){Object.assign(AC,{fen:AC.L.fen,hist:[],sel:null,promo:null,over:null,moves:0,msg:''});drawAcademy()}
 else if(b.dataset.ac==='undo'){let h=AC.hist;while(h.length&&h[h.length-1].opp){AC.fen=h.pop().fen}if(h.length){AC.fen=h.pop().fen;AC.moves=Math.max(0,AC.moves-1)}AC.over=null;AC.sel=null;drawAcademy()}
}
}
