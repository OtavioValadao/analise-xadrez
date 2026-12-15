'use strict';
/* Lance a Lance · treino adaptativo (sessão diária, dicas, repetição espaçada, domínio por tema, revisão de derrotas) e academia de finais */
{
const {S,byKey,Q,$,esc,fmt,clamp,mean,day,fdate,keyOf,PH,CLS,TAGS,WT,PIECE,dec,wp,cpOf,uciSan,evalPos,Engine,explain,playLine,lineText,matName,analysed,ico,boardSVG,promoPicker,toast,kvU,render,go,weaknesses,MIN,AFTER,VIEWS}=LAL;

/* ================= banco de posições ================= */
let pc={sig:'',list:[],map:new Map()};
const posKey=fen=>fen.split(' ').slice(0,4).join(' ');
function eligible(o){return o.bu&&o.best&&o.best!==o.san&&(o.cls==='b'||o.cls==='m'||o.n)}
function puzzles(){
 const sig=`${S.user}|${S.ana.size}|${Q.t0}|${Q.done}`;if(pc.sig===sig)return pc.list;
 const byPos=new Map();
 for(const {g,a} of analysed())for(const o of a.sum.errs){if(!eligible(o))continue;const p={id:g.key+'#'+o.i,g,a,o};const k=posKey(o.fen);const prev=byPos.get(k);
  /* a mesma posição repetida em partidas diferentes vira um exercício só */
  if(!prev||o.drop>prev.o.drop||S.train[p.id]&&!S.train[prev.id])byPos.set(k,p)}
 const out=[...byPos.values()];
 pc={sig,list:out,map:new Map(out.map(p=>[p.id,p]))};return out;
}
const pById=id=>{puzzles();return pc.map.get(id)};
const gamePuzzles=g=>puzzles().filter(p=>p.g.key===g.key);
const KIND_BAD=new Set(['fail','shown']);
function difficult(p){const s=S.train[p.id];if(!s)return false;const last=s.hist&&s.hist[s.hist.length-1];return (s.fail||0)>=2||(s.lapses||0)>=2||KIND_BAD.has(last)||(s.ef||2.5)<2.1}
function temaOk(p,t){if(t==='todos')return true;if(t==='dificeis')return difficult(p);if(t==='mates')return !!p.o.n;if(t.length===1&&'ome'.includes(t))return p.o.ph===t;return p.o.tags.includes(t)}
const TEMAS=[['todos','Todas'],['dificeis','Difíceis'],['mates','Mates'],['deixou_peca','Peças sem defesa'],['tatica_perdida','Táticas'],['mate_permitido','Defesa'],['o','Abertura'],['m','Meio-jogo'],['e','Final']];
LAL.gamePuzzles=gamePuzzles;LAL.puzzles=puzzles;LAL.difficult=difficult;

/* ================= resultado de cada tentativa e repetição espaçada =================
   first  = acerto de primeira, sem dicas        second = acerto na segunda tentativa
   hint   = acerto de primeira com dicas         fail   = errou duas vezes
   shown  = viu a solução                        engine = o motor não conseguiu conferir: não conta */
const KLABEL={first:'de primeira',hint:'com dica',second:'na segunda tentativa',fail:'erro',shown:'solução vista',engine:'não conferido',later:'com ajuda'};
function quality(k,hints,ms){if(k==='first')return ms>12e4?4:5;if(k==='hint')return hints>=2?3:4;if(k==='second')return 3;if(k==='fail')return 1;return 0}
function grade(p,k,info={}){
 const now=Date.now();const ms=info.ms??null,hints=info.hints||0,tries=info.tries||0;
 const entry={t:now,id:p.id,g:p.g.key,tags:p.o.tags,ph:p.o.ph,mate:!!p.o.n,k,ms,h:hints,tr:tries,src:TR.src};
 if(k==='engine'){entry.q=null;S.tlog.push(entry);kvU('tlog',S.tlog);return}
 const q=quality(k,hints,ms);entry.q=q;const ok=q>=3;
 const s=S.train[p.id]||{ef:2.5,reps:0,int:0,due:0,ok:0,fail:0};
 if(ok){s.reps=(s.reps||0)+1;s.ok=(s.ok||0)+1;
  s.int=s.reps===1?(q>=5?2:1):s.reps===2?(q>=5?6:3):Math.max(1,Math.round((s.int||1)*s.ef*(q>=5?1.15:q===4?1:.8)));
  s.due=now+s.int*864e5}
 else{s.reps=0;s.int=0;s.fail=(s.fail||0)+1;s.lapses=(s.lapses||0)+1;s.due=now+10*6e4}
 s.ef=Math.max(1.3,Math.min(3,(s.ef||2.5)+(0.1-(5-q)*(0.08+(5-q)*0.02))));s.last=now;
 s.hist=(s.hist||[]).concat(k).slice(-8);if(ms!=null)s.ms=s.ms?Math.round(s.ms*.6+ms*.4):ms;
 S.train[p.id]=s;kvU('train',S.train);
 S.tlog.push(entry);if(S.tlog.length>5000)S.tlog.splice(0,S.tlog.length-5000);kvU('tlog',S.tlog);
 const d=day(now);const L=S.log[d]||{n:0,ok:0};L.n++;if(ok)L.ok++;if(k==='first')L.first=(L.first||0)+1;S.log[d]=L;kvU('log',S.log);
 if(TR.src==='sessao'&&S.sess&&S.sess.ids.includes(p.id)&&!S.sess.res[p.id]){S.sess.res[p.id]={q,ok,k};kvU('sess',S.sess)}
 if(TR.set&&TR.set.ids.includes(p.id)){TR.set.res[p.id]=ok;if(TR.set.kind==='derrota'){const r=S.lossrev[TR.set.key]||{at:now,res:{}};r.res[p.id]=k;r.at=now;S.lossrev[TR.set.key]=r;kvU('lossrev',S.lossrev)}}
 LAL.updBadges();
}
const nextTxt=ts=>{const m=Math.round((ts-Date.now())/6e4);if(m<60)return `em ${Math.max(1,m)} min`;const d=Math.round(m/1440);return d<=0?'ainda hoje':d===1?'amanhã':`em ${d} dias`};

/* ================= domínio por tema ================= */
const LEVELS=[[.8,'Dominado','g'],[.6,'Consolidado','b'],[.35,'Em progresso','y'],[0,'Iniciante','r']];
function mastery(test){
 const P=puzzles().filter(test);const since=Date.now()-60*864e5;const ids=new Set(P.map(p=>p.id));
 const E=S.tlog.filter(e=>e.t>since&&e.q!=null&&ids.has(e.id));
 const first=E.filter(e=>e.k==='first').length,okN=E.filter(e=>e.q>=3).length;
 const dom=P.filter(p=>{const s=S.train[p.id];return s&&s.reps>=3&&!KIND_BAD.has((s.hist||[]).slice(-1)[0])}).length;
 const ms=E.map(e=>e.ms).filter(v=>v!=null);
 const r={n:P.length,att:E.length,first:E.length?first/E.length:null,ok:E.length?okN/E.length:null,dom,domShare:P.length?dom/P.length:0,ms:ms.length?mean(ms):null,hard:P.filter(difficult).length};
 if(E.length<5){r.level=null}else{const sc=.6*r.first+.4*r.domShare;const L=LEVELS.find(l=>sc>=l[0]);r.level=L[1];r.lc=L[2];r.score=sc}
 return r;
}
LAL.mastery=mastery;LAL.KLABEL=KLABEL;

/* ================= prioridade e sessão diária ================= */
function themeWeights(){
 const A=analysed().slice(0,40);const W=weaknesses(A);const tw={};const mx=W[0]?W[0].r*WT[W[0].t]:1;
 W.forEach(x=>tw[x.t]=x.r*WT[x.t]/mx);
 const since=Date.now()-30*864e5;const st={};
 S.tlog.filter(e=>e.t>since&&e.q!=null).forEach(e=>(e.tags||[]).forEach(t=>{st[t]=st[t]||{n:0,first:0};st[t].n++;if(e.k==='first')st[t].first++}));
 for(const t in st)if(st[t].n>=4)tw[t]=(tw[t]||0)+(1-st[t].first/st[t].n)*.6;
 const cyc=LAL.cycleWeights?LAL.cycleWeights():null;/* prioridades do diagnóstico (Evolução) */
 if(cyc)for(const k in cyc.tags)tw[k]=(tw[k]||0)+cyc.tags[k];
 tw.__ph=cyc?cyc.ph:{};
 return tw;
}
function priority(p,tw,now){
 const s=S.train[p.id];let v=p.o.tags.reduce((m,t)=>Math.max(m,tw[t]||0),0)+(tw.__ph[p.o.ph]||0)+(p.o.n?.25:0)+Math.min(p.o.drop,60)/120;
 if(now-p.g.ts<7*864e5)v+=.4;
 if(s){v+=Math.min(1,(now-s.due)/(7*864e5))*.5;if(difficult(p))v+=.35}
 return v;
}
function buildSession(){
 const now=Date.now(),tw=themeWeights();const L=puzzles();
 const due=L.filter(p=>{const s=S.train[p.id];return s&&s.due<=now}).sort((a,b)=>priority(b,tw,now)-priority(a,tw,now));
 const fresh=L.filter(p=>!S.train[p.id]).sort((a,b)=>priority(b,tw,now)-priority(a,tw,now));
 const pick=[],per={},perG={};
 /* variedade: no máximo 2 posições por partida e poucas por tema */
 const add=(p,cap)=>{const t=p.o.tags[0]||p.o.ph;if((per[t]||0)>=cap||(perG[p.g.key]||0)>=2||pick.includes(p))return false;per[t]=(per[t]||0)+1;perG[p.g.key]=(perG[p.g.key]||0)+1;pick.push(p);return true};
 for(const p of due){if(pick.length>=6)break;add(p,3)}
 for(const p of fresh){if(pick.length>=10)break;add(p,4)}
 for(const p of due.concat(fresh)){if(pick.length>=10)break;add(p,99)}
 /* evita duas posições seguidas da mesma partida */
 for(let i=1;i<pick.length;i++)if(pick[i].g.key===pick[i-1].g.key){const j=pick.findIndex((x,k)=>k>i&&x.g.key!==pick[i].g.key);if(j>0)[pick[i],pick[j]]=[pick[j],pick[i]]}
 S.sess={day:day(now),ids:pick.map(p=>p.id),res:{}};kvU('sess',S.sess);
}
function ensureSession(){
 if(!puzzles().length)return null;
 if(!S.sess||S.sess.day!==day(Date.now())||(!S.sess.ids.length))buildSession();
 S.sess.ids=S.sess.ids.filter(id=>pById(id)||S.sess.res[id]);
 return S.sess;
}
function sessionInfo(){
 const s=ensureSession();if(!s)return null;const ids=s.ids;const done=ids.filter(id=>s.res[id]).length;const ok=ids.filter(id=>s.res[id]?.ok).length;const first=ids.filter(id=>s.res[id]?.k==='first').length;
 const cur=ids.findIndex(id=>!s.res[id]);
 return{total:ids.length,done,ok,first,mins:ids.length>=8?'10 a 15 min':`cerca de ${Math.max(3,ids.length*1.3|0)} min`,marks:ids.map((id,k)=>`<i class="${s.res[id]?(s.res[id].ok?'ok':'no'):k===cur?'cur':''}"></i>`).join('')};
}
function dueCount(){const s=ensureSession();return s?s.ids.filter(id=>!s.res[id]).length:0}
Object.assign(LAL,{sessionInfo,dueCount});

/* ================= estado do treinador ================= */
const TR={p:null,src:null,sel:null,hints:0,tries:0,done:false,res:null,checking:false,eng:null,promo:null,fb:null,set:null,t0:0,wrongU:null,engFail:false,base:null,flash:null};
function resetTrainer(){Object.assign(TR,{p:null,sel:null,hints:0,tries:0,done:false,res:null,checking:false,promo:null,fb:null,wrongU:null,engFail:false,base:null,flash:null})}
LAL.resetTrainer=resetTrainer;LAL.trainerIdle=()=>S.ui.tsub==='revisao'||(S.ui.tsub==='derrotas'&&!TR.set)||(S.ui.tsub==='finais'?!AC.L:!TR.p);
function load(p,src){resetTrainer();TR.p=p;TR.src=src;TR.t0=Date.now()}
function pickFree(){
 const now=Date.now(),tw=themeWeights();const hard=S.ui.tema==='dificeis';
 const L=puzzles().filter(p=>temaOk(p,S.ui.tema)).filter(p=>{const s=S.train[p.id];return hard?!(s&&now-s.last<10*6e4):!s||s.due<=now});
 L.sort((a,b)=>hard?((S.train[b.id].fail||0)-(S.train[a.id].fail||0)):(S.train[a.id]?0:1)-(S.train[b.id]?0:1)||priority(b,tw,now)-priority(a,tw,now));return L[0]||null}
function startSet(kind,g,ids,title){TR.set={kind,key:g.key,opp:g.opp,ids,res:{},title};S.ui.tsub=kind==='jogo'?'jogo':'derrotas';resetTrainer()}
function startGameSession(g){startSet('jogo',g,gamePuzzles(g).map(p=>p.id),'Desta partida')}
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
/* lance digitado: aceita notação inglesa (Nf3), portuguesa (Cf3) ou coordenadas (g1f3) */
function parseTyped(fen,txt){
 const t=txt.trim().replace(/\s+/g,'').replace(/[!?]+$/,'');if(!t)return null;const ch=new Chess(fen);
 if(/^[a-h][1-8][a-h][1-8][qrbn]?$/i.test(t)){const m=ch.move({from:t.slice(0,2).toLowerCase(),to:t.slice(2,4).toLowerCase(),promotion:(t[4]||'').toLowerCase()||undefined});return m?m.from+m.to+(m.promotion||''):null}
 let m=ch.move(t,{sloppy:true});
 if(!m){const pt=t.replace(/^R/,'K').replace(/^D/,'Q').replace(/^T/,'R').replace(/^C/,'N').replace(/=([DTBC])$/,(_,p)=>'='+({D:'Q',T:'R',B:'B',C:'N'}[p]));m=ch.move(pt,{sloppy:true})}
 return m?m.from+m.to+(m.promotion||''):null;
}

/* ================= conferência do lance (critérios objetivos) =================
   - lance indicado pelo motor ou xeque-mate imediato: aceito;
   - exercícios de mate: aceito se o mate continua forçado no mesmo número de lances;
   - demais: o motor avalia, na mesma profundidade, a posição depois do melhor lance e depois do seu.
     Aceito se a chance de vencer fica a até 5 pontos e o resultado esperado não muda
     (ganhando ≥ 65%, equilibrado, perdendo ≤ 35%). */
const TOL=5,DEPTH_CHECK=14;
const cat=w=>w>=65?'ganhando':w<=35?'perdendo':'equilibrada';
async function engineFor(){TR.eng=TR.eng||new Engine();try{await TR.eng.ready}catch(e){await TR.eng.restart()}return TR.eng}
function userView(e,fen){const sg=fen.split(' ')[1]==='w'?1:-1;return{cp:e.cp==null?null:e.cp*sg,mate:e.mate==null?null:e.mate*sg,end:e.end}}
async function evalAfter(fen,u){const ch=new Chess(fen);ch.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||undefined});const eng=await engineFor();const e=await evalPos(eng,ch.fen(),DEPTH_CHECK);return{e:userView(e,fen),pv:e.pv,fen:ch.fen()}}
const wpU=v=>v.end==='mate'?(v.cp>0?100:0):wp(cpOf(v));
async function tryMove(u){
 const p=TR.p,o=p.o;const ch=new Chess(o.fen);const m=ch.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||undefined});if(!m)return;
 const uu=m.from+m.to+(m.promotion||'');TR.sel=null;TR.promo=null;
 const ms=Date.now()-TR.t0;
 const finish=(ok,extra)=>{TR.done=true;TR.flash=ok?'ok':'no';const k=ok?(TR.tries?'second':TR.hints?'hint':'first'):'fail';TR.res={ok,u:uu,san:m.san,k,ms,...extra};grade(p,k,{ms,hints:TR.hints,tries:TR.tries+(ok?0:1)});drawTrainer()};
 if(uu===o.bu){finish(true,{why:'É o lance indicado pelo motor.'});return}
 if(ch.in_checkmate()){finish(true,{alt:true,why:'Dá xeque-mate imediatamente.'});return}
 let verdict=null;
 if(uu===o.u&&o.rpv&&o.rpv.length){
  verdict={ok:false,refute:playLine(ch.fen(),o.rpv),why:`É o lance jogado na partida: a chance de vencer caiu ${o.drop} pontos.`};
 }else{
  TR.checking=true;drawTrainer();
  try{
   if(!TR.base)TR.base=await evalAfter(o.fen,o.bu);
   const A=await evalAfter(o.fen,uu);if(TR.p!==p)return;
   const B=TR.base.e,U=A.e;const refute=A.pv&&A.pv.length?playLine(A.fen,A.pv):null;
   if(o.n){
    const bestN=B.end==='mate'?1:B.mate>0?B.mate+1:o.n;const myN=U.mate>0?U.mate+1:null;
    if(myN&&myN<=bestN)verdict={ok:true,why:`Também força mate em ${myN}.`};
    else if(myN)verdict={ok:false,refute,why:`Ainda há mate, mas em ${myN} lances; existe mate em ${bestN}.`};
    else verdict={ok:false,refute,why:`O mate forçado se perde.`};
   }else{
    const wb=wpU(B),wu=wpU(U);const d=Math.max(0,Math.round(wb-wu));const same=cat(wb)===cat(wu);
    verdict=d<=TOL&&same?{ok:true,why:`Aceito: a posição continua ${cat(wu)} (${fmt(wu)}% de chance) e fica a ${d} ponto${d===1?'':'s'} do melhor lance (${fmt(wb)}%). O limite é ${TOL} pontos sem mudar o resultado esperado.`}
     :{ok:false,refute,why:!same?`Muda o resultado esperado: com o melhor lance a posição fica ${cat(wb)} (${fmt(wb)}%); com o seu, ${cat(wu)} (${fmt(wu)}%).`:`A chance de vencer cai de ${fmt(wb)}% para ${fmt(wu)}% (${d} pontos; o limite é ${TOL}).`};
   }
  }catch(err){
   TR.checking=false;if(TR.p!==p)return;TR.engFail=true;TR.flash=null;
   TR.fb={kind:'engine',t:`Não foi possível conferir ${m.san} com o motor agora. Isso não conta como erro: tente outro lance, peça uma dica ou veja a solução.`};
   try{TR.eng&&TR.eng.restart().catch(()=>{})}catch(_){}
   drawTrainer();return;
  }
  TR.checking=false;
 }
 if(verdict.ok){finish(true,{alt:true,why:verdict.why});return}
 if(TR.tries===0){
  TR.tries=1;TR.wrongU=uu;TR.flash='no';
  const r=verdict.refute;
  const line=r&&r.moves.length?(r.mate?` O adversário teria mate: ${lineText(r.moves,5)}.`:r.gain>=1?` O adversário responde ${r.moves[0].san} e ganha ${matName(r.gain)}.`:` A melhor resposta é ${r.moves[0].san}.`):'';
  TR.fb={kind:'retry',t:`${m.san}: ${verdict.why}${line} Tente de novo.`};drawTrainer();return;
 }
 finish(false,{refute:verdict.refute,why:verdict.why});
}
function showSolution(){const ms=Date.now()-TR.t0;TR.done=true;TR.flash=null;const k=TR.engFail?'engine':'shown';TR.res={ok:false,show:true,k,ms};grade(TR.p,k,{ms,hints:TR.hints,tries:TR.tries});drawTrainer()}

/* ================= telas do treino ================= */
function trainerHTML(p,ctx){
 const o=p.o,turn=o.fen.split(' ')[1]==='w'?'Brancas':'Pretas';
 return `<div class="tr trn">
  <div class="tb">${ctx.bar||''}<div class="bstage" id="tbs"><div id="tbd"></div></div>
   <div class="tturn"><span class="side-dot ${o.fen.split(' ')[1]}"></span><b>${turn} jogam</b> · ${o.n?`mate em ${o.n}`:PH[o.ph].toLowerCase()}</div></div>
  <div class="tinfo card"><div class="sm" style="color:var(--accink);font-weight:700">${ctx.head||''}${o.n?`Mate em ${o.n}`:PH[o.ph]}</div><h2 style="margin:4px 0 8px">${o.n?'Encontre o caminho mais rápido para o mate':'Encontre o melhor lance'}</h2><p class="mut sm">Da sua partida contra ${esc(p.g.opp)} em ${fdate(p.g.ts)}. Toque numa peça e depois na casa de destino, ou digite o lance.</p>
   <div class="kq" style="margin-top:10px"><b>Pergunta-chave:</b> ${esc(o.tags[0]?TAGS[o.tags[0]].q:'Quais são as ameaças dos dois lados?')}</div>
   <form id="tmv" class="tmv" autocomplete="off"><label class="sr" for="tmvI">Digitar lance</label><input class="f" id="tmvI" placeholder="Digite o lance (ex.: Cf3, Nf3 ou g1f3)" autocapitalize="none" spellcheck="false"><button class="btn sm" type="submit">Jogar</button></form></div>
  <div class="tact"><div id="tfb" aria-live="polite"></div><div class="tbtns" id="tact"></div></div>
  <div class="card texp" id="texp" hidden></div></div>`;
}
function drawTrainer(){
 const p=TR.p;if(!p||!$('#tbd'))return;const o=p.o;const ch=new Chess(o.fen);const flip=o.fen.split(' ')[1]==='b';
 const dests=TR.sel&&!TR.done?ch.moves({square:TR.sel,verbose:true}).map(m=>({to:m.to,cap:!!m.captured})):[];
 let arrows=[],mark=[];
 if(TR.done){if(TR.res?.u&&TR.res.u!==o.bu)arrows.push([TR.res.u,TR.res.ok?'g':'r']);if(!(TR.res?.ok&&TR.res.alt))arrows.push([o.bu,'g']);else arrows.push([o.bu,'b'])}
 else{if(TR.wrongU&&!TR.sel)arrows.push([TR.wrongU,'r']);if(TR.hints>=2)mark.push(o.bu.slice(0,2));if(TR.hints>=3)mark.push(o.bu.slice(2,4))}
 $('#tbd').innerHTML=boardSVG({fen:o.fen,flip,sel:TR.sel,dests,hit:!TR.done&&!TR.checking,arrows,mark,hl:TR.res?.u?[TR.res.u.slice(0,2),TR.res.u.slice(2,4)]:[],label:'Posição do exercício'});
 const st=$('#tbs');const pr=st.querySelector('.promo');if(pr)pr.remove();if(TR.promo)st.insertAdjacentHTML('beforeend',promoPicker(TR.promo.color));
 if(TR.flash){const f=TR.flash;TR.flash=null;st.classList.remove('flash-ok','flash-no');void st.offsetWidth;st.classList.add('flash-'+f);if(navigator.vibrate&&matchMedia('(pointer:coarse)').matches)try{navigator.vibrate(f==='ok'?20:[30,40,30])}catch(e){}}
 const fb=$('#tfb'),ac=$('#tact'),ex=$('#texp'),form=$('#tmv');if(form)form.hidden=TR.done;
 if(TR.checking){fb.innerHTML='<div class="fb wait">Conferindo o seu lance com o motor…</div>';ac.innerHTML='';return}
 if(!TR.done){
  let h='';if(TR.fb)h+=`<div class="fb ${TR.fb.kind==='engine'?'wait':'no'}">${esc(TR.fb.t)}</div>`;
  if(TR.hints)h+=`<div class="hints">${[1,2,3].filter(l=>l<=TR.hints).map(l=>`<div class="fb wait">${ico('bulb','',16)} ${esc(hintText(o,l))}</div>`).join('')}</div>`;
  fb.innerHTML=h;
  ac.innerHTML=`${TR.hints<3?`<button class="btn" data-tr="hint">${ico('bulb')}${['Dica','Mais uma dica','Última dica'][TR.hints]}</button>`:''}<button class="btn ghost" data-tr="show">Solução</button><button class="btn ghost" data-tr="skip">Pular</button>`;
  ex.hidden=true;return}
 const r=TR.res;const s=S.train[p.id];
 const head=r.ok?`${ico('check','',18)} ${r.alt?`${esc(r.san)} também resolve.`:r.k==='first'?'Exato! Esse é o melhor lance.':'Certo! Esse é o melhor lance.'} <span class="tag ${r.k==='first'?'g':'n'}">${KLABEL[r.k]}</span>`:`${r.show?'Solução':'Não foi dessa vez'}: o melhor era <b>${esc(o.best)}</b>.${r.san&&!r.show?` Você jogou ${esc(r.san)}.`:''}${r.k==='engine'?' <span class="tag n">não conta como erro</span>':''}`;
 fb.innerHTML=`<div class="fb ${r.ok?'ok':'no'}">${head}</div>${r.why?`<p class="sm" style="margin:8px 0 0">${esc(r.why)}</p>`:''}<p class="sm mut" style="margin:6px 0 0">${r.ms!=null?`Tempo: ${fmt(r.ms/1000,0)} s · `:''}Próxima revisão: ${s&&r.k!=='engine'?nextTxt(s.due):'—'}.</p>`;
 const e=explain(o);
 ex.hidden=false;ex.innerHTML=`<h3 style="margin-bottom:8px">Por que ${esc(o.best)}?</h3><div class="explain"><span>${e.best}</span>${e.played?`<span>${e.played}</span>`:''}${r.refute&&r.refute.moves.length&&r.u!==o.u?`<span>Depois de ${esc(r.san)}: ${esc(lineText(r.refute.moves,6))}.</span>`:''}</div><p class="sm mut" style="margin:10px 0 0">Na partida você jogou <span class="mv-p">${esc(o.mv)}</span>.</p>${o.tags.length?`<p class="sm" style="margin:8px 0 0"><b>Tema:</b> ${o.tags.map(t=>`<span class="tag">${esc(TAGS[t].n)}</span>`).join(' ')}</p><p class="sm mut" style="margin:6px 0 0">${esc(TAGS[o.tags[0]].lic)}</p>`:''}<p class="sm faint" style="margin:8px 0 0">Linhas calculadas pelo Stockfish.</p>`;
 ac.innerHTML=`<button class="btn pri" data-tr="next">Próxima posição</button><a class="btn ghost" href="#partida/${keyOf(p.g.key)}/${o.i}">Ver na partida</a>`;
 setTimeout(()=>{const b=$('[data-tr=next]');b&&b.focus({preventScroll:true})},30);
}

function segs(){const t=S.ui.tsub;const L=[['sessao','Hoje'],['livre','Por tema'],['derrotas','Derrotas'],['revisao','Domínio'],['finais','Finais']];if(TR.set&&TR.set.kind==='jogo')L.splice(1,0,['jogo','Partida']);return `<div class="seg" role="tablist" aria-label="Seções do treino">${L.map(([k,n])=>`<button role="tab" data-tsub="${k}" aria-selected="${t===k}">${n}</button>`).join('')}</div>`}
function streak(){const today=day(Date.now());let n=0;for(let d=new Date();;d.setDate(d.getDate()-1)){const k=day(d.getTime());if(S.log[k]?.n)n++;else if(k!==today)break;if(n>3650)break}return n}
function setBar(G){return `<div class="sessbar" aria-label="Progresso">${G.ids.map(id=>`<i class="${id===TR.p?.id&&TR.done?(TR.res?.ok?'ok':'no'):G.res[id]===true?'ok':G.res[id]===false?'no':id===TR.p?.id?'cur':''}"></i>`).join('')}</div>`}
function runSet(head){
 const G=TR.set;const next=G.ids.find(id=>!(id in G.res));
 if(!(TR.p&&TR.src===G.kind)){const p=next&&pById(next);if(p)load(p,G.kind);else resetTrainer()}
 if(!TR.p){const ok=Object.values(G.res).filter(Boolean).length;const g=byKey.get(keyOf(G.key));TR.set=null;
  if(G.kind==='derrota'&&g)return head+lossDone(g,ok,G.ids.length);
  return head+`<div class="card empty"><h3>Posições da partida contra ${esc(G.opp)} concluídas</h3><p>${ok} de ${G.ids.length} certas. Elas voltam para revisão nos próximos dias.</p><button class="btn pri" data-tsub="sessao">Voltar ao treino de hoje</button></div>`}
 return head+trainerHTML(TR.p,{head:`${G.title} · ${G.ids.indexOf(TR.p.id)+1} de ${G.ids.length} · `,bar:setBar(G)});
}
VIEWS.treino=function(){
 if(S.ui.tsub==='jogo'&&!(TR.set&&TR.set.kind==='jogo'))S.ui.tsub='sessao';
 const solving=puzzles().length&&(['sessao','livre','jogo'].includes(S.ui.tsub)||S.ui.tsub==='derrotas'&&TR.set);
 const head=`<div class="pg-h${solving?' slim':''}"><div><h1>Treino</h1><p>${S.ui.tsub==='finais'?'Técnica de finais em trilhas progressivas, jogando contra o motor.':S.ui.tsub==='derrotas'?'Os momentos que decidiram as suas derrotas, para resolver antes de ver a solução.':'Posições reais dos seus erros, priorizadas pelo seu diagnóstico.'}</p></div>${segs()}</div>`;
 const t=S.ui.tsub;
 if(t==='finais')return head+academy();
 if(t==='revisao')return head+revisao();
 const all=puzzles();
 if(!all.length)return head+`<div class="card empty"><h3>As posições de treino aparecem conforme a análise avança</h3><p>Cada erro ou mate perdido nas suas partidas vira uma posição para treinar. Enquanto isso, experimente a aba Finais.</p></div>`;
 if(t==='derrotas')return TR.set&&TR.set.kind==='derrota'?runSet(head):head+derrotas();
 if(t==='jogo')return runSet(head);
 if(t==='livre'){
  const chips=`<div class="chips tchips">${TEMAS.map(([k,n])=>{const c=all.filter(p=>temaOk(p,k)).length;return k==='dificeis'&&!c?'':`<button class="chip" data-tema="${k}" data-tsub="livre" aria-pressed="${S.ui.tema===k}">${n} <span class="faint">${c}</span></button>`}).join('')}</div>`;
  if(!TR.p||TR.src!=='livre'){const p=pickFree();if(p)load(p,'livre')}
  if(!TR.p)return head+chips+`<div class="card empty"><h3>${S.ui.tema==='dificeis'?'Nenhuma posição difícil pendente':'Tudo revisado neste tema'} ${ico('check','',18)}</h3><p>As próximas revisões chegam conforme os intervalos. Escolha outro tema ou volte amanhã.</p></div>`;
  return head+chips+trainerHTML(TR.p,{head:S.ui.tema==='dificeis'?'Difícil · ':''});
 }
 const s=ensureSession();const info=sessionInfo();const L=S.log[day(Date.now())]||{n:0,ok:0};const st=streak();
 const kpis=`<div class="grid g4 kpis"><div class="card kpi"><div class="l">Sessão de hoje</div><div class="v num">${info.done}/${info.total}</div><span class="sm mut">${info.mins}</span></div><div class="card kpi"><div class="l">De primeira hoje</div><div class="v num">${L.n?fmt((L.first||0)/L.n*100)+'%':'–'}</div><span class="sm mut">${L.first||0} de ${L.n} · ${L.ok} certas no total</span></div><div class="card kpi"><div class="l">Sequência</div><div class="v num">${st} ${st===1?'dia':'dias'}</div><span class="sm mut">treinando seguido</span></div><div class="card kpi"><div class="l">Banco de posições</div><div class="v num">${all.length}</div><span class="sm mut">${all.filter(difficult).length} difíceis</span></div></div>`;
 const keep=TR.p&&TR.src==='sessao'&&s.ids.includes(TR.p.id);const next=s.ids.find(id=>!s.res[id]);
 if(!keep&&next){const p=pById(next);if(p)load(p,'sessao')}
 if(!keep&&!next){
  const tg={};s.ids.forEach(id=>{const p=pById(id);p&&p.o.tags.forEach(t=>tg[t]=(tg[t]||0)+1)});
  return head+kpis+`<div class="card"><h2>Sessão concluída ${ico('check','',20)}</h2><p class="mut" style="margin-top:6px">${info.first} de primeira · ${info.ok} certas no total · ${info.total} posições. ${info.ok===info.total?'Excelente!':'As que você errou voltam em poucos minutos e de novo nos próximos dias.'}</p><div class="sessbar" style="margin:12px 0">${info.marks}</div>${Object.keys(tg).length?`<p class="sm"><b>Temas treinados:</b> ${Object.keys(tg).map(t=>`<span class="tag">${esc(TAGS[t].n)} · ${tg[t]}</span>`).join(' ')}</p>`:''}<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn pri" data-tsub="livre">Treinar mais por tema</button>${all.some(difficult)?`<button class="btn" data-tema="dificeis" data-tsub="livre">Revisar as difíceis</button>`:''}<button class="btn" data-tsub="finais">${ico('book')}Estudar finais</button></div></div>`;
 }
 return head+trainerHTML(TR.p,{head:`${s.ids.indexOf(TR.p.id)+1} de ${s.ids.length} · `,bar:`<div class="sessbar" aria-label="${info.done} de ${info.total}">${info.marks}</div>`})+kpis;
};
AFTER.treino=()=>{if(S.ui.tsub==='finais'){drawAcademy();return}if(TR.p&&$('#tbd')){drawTrainer();if(matchMedia('(max-height:520px) and (orientation:landscape)').matches)setTimeout(()=>$('.trn')?.scrollIntoView({block:'start'}),30);const f=$('#tmv');f&&f.addEventListener('submit',e=>{e.preventDefault();if(TR.done||TR.checking)return;const i=$('#tmvI');const u=parseTyped(TR.p.o.fen,i.value);if(!u){i.setAttribute('aria-invalid','true');LAL.toast('Lance inválido nesta posição.');return}i.value='';i.removeAttribute('aria-invalid');tryMove(u)})}};

/* ================= domínio por tema ================= */
function revisao(){
 const all=puzzles();const now=Date.now();
 const groups=Object.keys(TAGS).map(t=>({k:t,n:TAGS[t].n,m:mastery(p=>p.o.tags.includes(t))})).concat([['o','Abertura'],['m','Meio-jogo'],['e','Final']].map(([k,n])=>({k,n:'Fase: '+n,m:mastery(p=>p.o.ph===k)}))).filter(x=>x.m.n);
 const hard=all.filter(difficult);
 const days=[];for(let k=13;k>=0;k--){const d=new Date(now-k*864e5);const L=S.log[day(d.getTime())];days.push({d,n:L?.n||0,ok:L?.ok||0,f:L?.first||0})}const mx=Math.max(1,...days.map(x=>x.n));
 const recent=analysed().filter(x=>now-x.g.ts<14*864e5).flatMap(x=>x.a.sum.errs.filter(o=>o.cls==='b'||o.n).map(o=>({o,g:x.g}))).sort((a,b)=>b.g.ts-a.g.ts).slice(0,6);
 return `${hard.length?`<div class="card next-act"><div><div class="sm" style="color:var(--accink);font-weight:700">Posições difíceis</div><h2 style="margin:2px 0 4px">${hard.length} posição${hard.length>1?'ões':''} que você errou mais de uma vez</h2><p class="sm mut" style="margin:0">Revisá-las agora fixa o padrão antes que ele volte nas partidas.</p></div><button class="btn pri" data-tema="dificeis" data-tsub="livre">${ico('retry')}Revisar difíceis</button></div>`:''}
 <div class="card" style="margin-bottom:16px"><div class="card-h"><h3>Domínio por tema</h3><span class="sm faint">últimos 60 dias</span></div>
 <div class="mastery">${groups.map(x=>{const m=x.m;return `<div class="mrow"><div><button class="lnk" data-tema="${x.k}" data-tsub="livre">${esc(x.n)}</button><div class="sm mut">${m.n} posições · ${m.dom} dominadas${m.hard?` · ${m.hard} difíceis`:''}</div></div><div class="mstat">${m.level?`<span class="lvl ${m.lc}">${m.level}</span><span class="sm mut">${fmt(m.first*100)}% de primeira · ${m.att} tentativas${m.ms!=null?` · ${fmt(m.ms/1000)} s`:''}</span>`:`<span class="sm faint">${m.att} de 5 tentativas para avaliar</span>`}</div><div class="meter"><i style="width:${(m.level?m.score:m.domShare)*100}%"></i></div></div>`}).join('')}</div>
 <p class="sm faint" style="margin-top:8px">Nível = 60% acerto de primeira + 40% posições dominadas (3 acertos espaçados seguidos). São indicadores internos do treino, não rating.</p></div>
 <div class="grid g21" style="margin-bottom:16px"><div class="card"><h3 style="margin-bottom:10px">Últimos 14 dias</h3><div class="bars" role="img" aria-label="Posições resolvidas por dia">${days.map(x=>`<div title="${fdate(x.d.getTime())}: ${x.n} posições, ${x.f} de primeira"><i style="height:${x.n/mx*100}%"><b style="height:${x.n?x.f/x.n*100:0}%"></b></i></div>`).join('')}</div><div class="legend" style="margin-top:8px"><span><i style="background:var(--acc)"></i>De primeira</span><span><i style="background:var(--acc2)"></i>Demais tentativas</span></div></div>
 <div class="card"><h3>Seus erros recentes</h3><p class="sm mut">Últimos 14 dias. Toque para ver na partida.</p><div class="minis one">${recent.map(x=>mini(x.o,x.g)).join('')||'<p class="mut sm">Nenhum erro grave nos últimos 14 dias.</p>'}</div></div></div>`;
}
function mini(o,g,extra){
 const cap=o.n?(o.tags.includes('mate_perdido')?`Mate em ${o.n} perdido`:`Mate em ${o.n} virou mate em ${o.after}`):`${CLS[o.cls]||'Momento'} · −${o.drop} pts`;
 return `<a class="mini" href="#partida/${keyOf(g.key)}/${o.i}"><div class="bx">${boardSVG({fen:o.fen,flip:g.me==='b',arrows:[[o.u,'r'],[o.bu,'b']],coords:false,label:'Posição de '+o.mv})}</div><div class="tx"><b>${esc(cap)}</b><span>Jogou <span class="mv-p">${esc(o.mv)}</span> · melhor <span class="mv-b">${esc(o.best||'–')}</span></span><span class="mut">${PH[o.ph]} · ${esc(g.opp)} · ${fdate(g.ts)}</span>${extra||''}</div></a>`;
}
LAL.mini=mini;

/* ================= revisão de derrotas ================= */
function wpMe(a,g,i){const w=LAL.wpW(a.ev[i]);return g.me==='w'?w:100-w}
function lossInfo(g,a){
 const P=LAL.parseGame(g.pgn);const n=a.ev.length;
 /* ponto de virada: último lance seu depois do qual a chance nunca mais passou de 50% */
 let turn=null;for(let i=P.plies.length-1;i>=0;i--){const p=P.plies[i];if(p.c!==g.me)continue;const b=wpMe(a,g,i),af=wpMe(a,g,i+1);let rest=true;for(let k=i+1;k<n;k++)if(wpMe(a,g,k)>50){rest=false;break}if(!rest)break;if(b>=45&&af<45){turn=i;break}}
 const moments=a.sum.errs.filter(o=>eligible(o)&&o.drop>=15&&wpMe(a,g,o.i)>=30).sort((x,y)=>x.i-y.i).slice(0,4);
 const main=moments.slice().sort((x,y)=>y.drop-x.drop)[0]||a.sum.errs[0];
 const tag=main&&main.tags[0];
 let title,text;
 if(g.how==='timeout'&&(!main||main.drop<30)){title='Derrota por tempo';text='O relógio acabou antes de a posição ser decidida no tabuleiro.'+(a.sum.clk20!=null?` No lance 20 restavam ${fmt(a.sum.clk20*100)}% do tempo.`:'')}
 else if(a.sum.maxWp>=90){title='Vitória que escapou';text=`Você chegou a ${a.sum.maxWp}% de chance de vencer.${main?` O lance que mais pesou foi ${main.mv} (−${main.drop} pontos).`:''}`}
 else if(a.sum.evalOpen!=null&&a.sum.evalOpen<=-150&&(!main||main.ph==='o')){title='A abertura deixou a posição difícil';text=`Ao sair da abertura, a avaliação já era ${fmt(a.sum.evalOpen/100,1)} contra você.`}
 else if(main){title=`${CLS[main.cls]||'Erro'} no ${PH[main.ph].toLowerCase()}`;text=`${main.mv} derrubou a chance de vencer em ${main.drop} pontos${tag?`: ${TAGS[tag].n.toLowerCase()}`:''}.`}
 else{title='Derrota sem erro grave isolado';text='A posição piorou aos poucos, sem um único lance decisivo segundo o motor.'}
 return{title,text,moments,main,tag,turn,P};
}
function since(g,tag){/* o erro principal voltou a acontecer nas partidas seguintes? */
 if(!tag)return null;const A=analysed();const after=A.filter(x=>x.g.ts>g.ts),before=A.filter(x=>x.g.ts<g.ts).slice(0,20);
 const rate=L=>L.length?L.filter(x=>x.a.sum.tags[tag]).length/L.length:null;
 return{n:after.length,hit:after.filter(x=>x.a.sum.tags[tag]).length,ra:rate(after),rb:rate(before),nb:before.length};
}
function sinceTxt(s,tag){if(!s)return '';if(s.n<3)return `<span class="sm faint">Poucas partidas depois desta (${s.n}) para saber se “${esc(TAGS[tag].n.toLowerCase())}” voltou.</span>`;
 const better=s.rb!=null&&s.nb>=5&&s.ra<s.rb;return `<span class="sm">Depois desta derrota, “${esc(TAGS[tag].n.toLowerCase())}” apareceu em <b>${s.hit} de ${s.n}</b> partidas${s.rb!=null&&s.nb>=5?` (antes: ${fmt(s.rb*100)}%)`:''}. ${s.hit===0?'Não voltou a acontecer.':better?'Está acontecendo menos.':'Ainda se repete.'}</span>`}
function derrotas(){
 const L=analysed().filter(x=>x.g.res==='loss');
 if(!L.length)return '<div class="card empty"><h3>Nenhuma derrota analisada</h3><p>As derrotas aparecem aqui assim que forem analisadas.</p></div>';
 const infos=L.slice(0,30).map(x=>({...x,i:lossInfo(x.g,x.a)}));
 const tc={},ph={o:0,m:0,e:0};let to=0;infos.forEach(x=>{if(x.i.tag)tc[x.i.tag]=(tc[x.i.tag]||0)+1;if(x.i.main)ph[x.i.main.ph]++;if(x.g.how==='timeout')to++});
 const pat=Object.keys(tc).sort((a,b)=>tc[b]-tc[a]).slice(0,3);
 const patH=infos.length<5?LAL.insuf(infos.length,5,'derrotas analisadas'):`<div class="sum">${pat.map(t=>`<div class="it"><span class="ic r">${tc[t]}</span><div><b>${esc(TAGS[t].n)}</b>decidiu ${tc[t]} de ${infos.length} derrotas. ${esc(TAGS[t].lic)}</div></div>`).join('')}<div class="it"><span class="ic b">%</span><div><b>Onde as derrotas se decidem</b>Abertura ${ph.o} · meio-jogo ${ph.m} · final ${ph.e}${to?` · ${to} por tempo`:''}</div></div></div>`;
 return `<div class="grid g21" style="margin-bottom:16px"><div class="card"><div class="card-h"><h3>Padrões nas derrotas</h3><span class="sm faint">${infos.length} derrota${infos.length>1?'s':''} analisada${infos.length>1?'s':''}</span></div>${patH}</div>
 <div class="card"><h3>Como funciona</h3><ol class="sm mut" style="padding-left:18px;margin:8px 0 0;display:grid;gap:6px"><li>Escolha uma derrota.</li><li>Resolva os momentos decisivos antes de ver a solução.</li><li>Veja por que a partida foi perdida e se o erro voltou depois.</li><li>As posições entram na sua revisão espaçada.</li></ol></div></div>
 <div class="losses">${infos.slice(0,S.ui.lossN||8).map(x=>{const rv=S.lossrev[x.g.key];const n=x.i.moments.length;const s=since(x.g,x.i.tag);
  return `<div class="card loss"><div class="lh"><div><b>${esc(x.g.opp)}</b> <span class="sm mut">${fdate(x.g.ts)} · ${LAL.CLN[x.g.cls]} · ${esc(x.g.opening)}</span></div>${rv?`<span class="tag g">revisada</span>`:''}</div>
  <h3 style="margin:6px 0 2px">${esc(x.i.title)}</h3><p class="sm mut" style="margin:0 0 8px">${esc(x.i.text)}</p>${x.i.tag?`<p style="margin:0 0 10px">${sinceTxt(s,x.i.tag)}</p>`:''}
  <div style="display:flex;gap:8px;flex-wrap:wrap">${n?`<button class="btn sm ${rv?'':'pri'}" data-loss="${keyOf(x.g.key)}">${ico('target')}${rv?'Refazer':'Estudar'} ${n} momento${n>1?'s':''}</button>`:''}<a class="btn sm ghost" href="#partida/${keyOf(x.g.key)}${x.i.main?'/'+x.i.main.i:''}">Ver partida</a></div></div>`}).join('')}</div>${infos.length>(S.ui.lossN||8)?`<div style="text-align:center;margin-top:14px"><button class="btn" data-more-loss>Mostrar mais derrotas (${infos.length-(S.ui.lossN||8)})</button></div>`:''}`;
}
function lossDone(g,ok,n){
 const a=S.ana.get(g.key);const i=lossInfo(g,a);const s=since(g,i.tag);
 return `<div class="card"><h2>Por que esta partida foi perdida</h2><p class="mut" style="margin:6px 0 12px">Contra ${esc(g.opp)} em ${fdate(g.ts)} · você acertou ${ok} de ${n} momentos.</p>
 <div class="sum"><div class="it"><span class="ic r">!</span><div><b>${esc(i.title)}</b>${esc(i.text)}</div></div>
 ${i.main?`<div class="it"><span class="ic b">→</span><div><b>O que mudaria a partida</b>${LAL.explain(i.main).best}</div></div>`:''}
 ${i.tag?`<div class="it"><span class="ic y">≈</span><div><b>Padrão</b>${esc(TAGS[i.tag].d)}</div></div><div class="it"><span class="ic g">↻</span><div><b>Depois desta derrota</b>${sinceTxt(s,i.tag)}</div></div>`:''}</div>
 <p class="sm mut" style="margin-top:12px">Estas posições entraram na sua revisão espaçada e voltam nos próximos dias.</p>
 <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn pri" data-tsub="derrotas">Outras derrotas</button>${i.tag?`<button class="btn" data-tema="${i.tag}" data-tsub="livre">Treinar ${esc(TAGS[i.tag].n.toLowerCase())}</button>`:''}</div></div>`;
}
LAL.lossInfo=lossInfo;

/* ================= eventos do treinador ================= */
document.addEventListener('click',e=>{
 if(S.route.v!=='treino')return;
 if(e.target.closest('[data-more-loss]')){S.ui.lossN=(S.ui.lossN||8)+8;render();return}
 const lb=e.target.closest('[data-loss]');if(lb){const g=byKey.get(lb.dataset.loss);if(g){const i=lossInfo(g,S.ana.get(g.key));const ids=i.moments.map(o=>g.key+'#'+o.i).filter(id=>pById(id));if(ids.length){startSet('derrota',g,ids,'Derrota');render();window.scrollTo(0,0)}else LAL.toast('Os momentos desta derrota coincidem com posições de outras partidas e já estão no seu banco.')}return}
 if(S.ui.tsub==='finais'){acClick(e);return}
 if(!TR.p)return;
 const pr=e.target.closest('#tbs [data-promo]');if(pr&&TR.promo){const u=TR.promo.from+TR.promo.to+pr.dataset.promo;TR.promo=null;tryMove(u);return}
 if(e.target.closest('#tbs .promo')){TR.promo=null;drawTrainer();return}
 const sq=e.target.closest('#tbd [data-sq]');
 if(sq&&!TR.done&&!TR.checking){const st={fen:TR.p.o.fen,sel:TR.sel,promo:null};const r=clickSquare(st,sq.dataset.sq,u=>tryMove(u));if(r!=='move'){TR.sel=st.sel;TR.promo=st.promo;drawTrainer()}return}
 const b=e.target.closest('[data-tr]');if(!b)return;const t=b.dataset.tr;
 if(t==='next'||t==='skip'){
  if(t==='skip'){const s=S.train[TR.p.id];if(s){s.due=Date.now()+30*6e4;kvU('train',S.train)}if(TR.src==='sessao'&&S.sess){S.sess.ids=S.sess.ids.filter(id=>id!==TR.p.id).concat(TR.p.id);kvU('sess',S.sess)}if(TR.set&&TR.set.ids.includes(TR.p.id)&&!(TR.p.id in TR.set.res))TR.set.res[TR.p.id]=false}
  resetTrainer();render();window.scrollTo({top:0,behavior:'smooth'});
 }
 else if(t==='show')showSolution();
 else if(t==='hint'){TR.hints=Math.min(3,TR.hints+1);drawTrainer()}
});
document.addEventListener('keydown',e=>{
 if(S.route.v!=='treino')return;
 if(S.ui.tsub==='finais'&&AC.promo){if(/^[qrbn]$/i.test(e.key)){e.preventDefault();const u=AC.promo.from+AC.promo.to+e.key.toLowerCase();AC.promo=null;acMove(u)}else if(e.key==='Escape'){AC.promo=null;drawAcademy()}return}
 if(TR.promo&&/^[qrbn]$/i.test(e.key)){e.preventDefault();const u=TR.promo.from+TR.promo.to+e.key.toLowerCase();TR.promo=null;tryMove(u);return}
 if(e.key==='Escape'&&TR.promo){TR.promo=null;drawTrainer();return}
 if(e.target.closest('input,textarea,select'))return;
 if(TR.p&&TR.done&&(e.key==='Enter'||e.key===' ')&&!e.target.closest('a,button')){e.preventDefault();$('[data-tr=next]')?.click()}
});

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
