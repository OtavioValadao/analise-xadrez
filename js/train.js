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
const pById=id=>{puzzles();return pc.map.get(id)||(LAL.extraP?LAL.extraP(id):null)};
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
 const entry={t:now,id:p.id,g:p.g.key,tags:p.o.tags,ph:p.o.ph,mate:!!p.o.n,k,ms,h:hints,tr:tries,src:TR.src,c:TR.set&&TR.set.c||null,ks:p.o.kind||'erro',qa:TR.qOk,timed:!!TR.deadline,mo:LAL.motifs?LAL.motifs(p.o.fen,p.o.bu):[]};
 if(k==='engine'){/* o motor não conferiu: guarda a tentativa, não mexe no domínio nem na repetição espaçada e deixa avançar */
  entry.q=null;S.tlog.push(entry);kvU('tlog',S.tlog);
  if(TR.src==='sessao'&&S.sess&&S.sess.ids.includes(p.id)&&!S.sess.res[p.id]){S.sess.res[p.id]={q:null,ok:null,k};kvU('sess',S.sess)}
  if(TR.set&&TR.set.ids.includes(p.id))TR.set.res[p.id]=null;
  LAL.updBadges();return}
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
 /* plano personalizado (áreas do diagnóstico); sem diagnóstico suficiente, cai na prioridade geral abaixo */
 try{const P=LAL.planSession&&LAL.planSession(p=>priority(p,tw,now));if(P&&P.ids.length>=5){S.sess={day:day(now),ids:P.ids,res:{},why:P.why,focus:P.focus,drill:P.drill,lv:P.lv,timed:P.timed};kvU('sess',S.sess);return}}catch(e){console.warn('plano',e)}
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
 return{total:ids.length,done,ok,first,mins:ids.length>=8?'10 a 15 min':`cerca de ${Math.max(3,ids.length*1.3|0)} min`,marks:ids.map((id,k)=>`<i class="${s.res[id]?(s.res[id].ok?'ok':s.res[id].ok===null?'skip':'no'):k===cur?'cur':''}"></i>`).join('')};
}
function dueCount(){const s=ensureSession();return s?s.ids.filter(id=>!s.res[id]).length:0}
Object.assign(LAL,{sessionInfo,dueCount});

/* ================= estado do treinador =================
   Etapas de cada exercício: pergunta sobre a posição (opcional) → lance → avaliação →
   explicação com a consequência no tabuleiro → comparação com a melhor ideia. */
const TR={p:null,src:null,hints:0,tries:0,done:false,res:null,checking:false,eng:null,fb:null,set:null,t0:0,wrongU:null,engFail:false,base:null,stage:'move',q:null,qTry:0,qOk:null,qMsg:null,qMiss:null,lastTry:null,ex:null,cv:null,B:null,timer:null,deadline:0,showing:false};
function resetTrainer(){clearInterval(TR.timer);clearTimeout(TR.backT);clearTimeout(TR.cvT);Object.assign(TR,{p:null,hints:0,tries:0,done:false,res:null,checking:false,fb:null,wrongU:null,engFail:false,base:null,stage:'move',q:null,qTry:0,qOk:null,qMsg:null,ex:null,cv:null,timer:null,deadline:0,showing:false})}
LAL.resetTrainer=resetTrainer;LAL.trainerIdle=()=>S.ui.tsub==='mestres'?!(LAL._md&&LAL._md.mode==='adiv'&&S.ui.modSel):(S.ui.tsub==='revisao'||(S.ui.tsub==='derrotas'&&!TR.set)||(S.ui.tsub==='finais'?!AC.L:!TR.p));
const timeLimit=p=>p.o.n?Math.min(90,25+15*p.o.n):45;
function load(p,src){resetTrainer();TR.p=p;TR.src=src;TR.t0=Date.now();TR.q=question(p);TR.stage=TR.q?'ask':'move';if(!TR.q)startMoveStage()}
function startMoveStage(){TR.stage='move';TR.t0=Date.now();if((S.ui.timed&&TR.src!=='derrota')||(TR.src==='sessao'&&LAL.planTimed&&LAL.planTimed(TR.p.id)))TR.deadline=Date.now()+timeLimit(TR.p)*1000}
function pickFree(){
 const now=Date.now(),tw=themeWeights();const hard=S.ui.tema==='dificeis';
 const L=puzzles().filter(p=>temaOk(p,S.ui.tema)).filter(p=>{const s=S.train[p.id];return hard?!(s&&now-s.last<10*6e4):!s||s.due<=now});
 L.sort((a,b)=>hard?((S.train[b.id].fail||0)-(S.train[a.id].fail||0)):(S.train[a.id]?0:1)-(S.train[b.id]?0:1)||priority(b,tw,now)-priority(a,tw,now));return L[0]||null}
function startSet(kind,g,ids,title){TR.set={kind,key:g.key,opp:g.opp,ids,res:{},title};S.ui.tsub=kind==='jogo'?'jogo':'derrotas';resetTrainer()}
/* sessão de um conceito da trilha (núcleo de aprendizado) */
LAL.startConceptSet=(c,ids,title)=>{TR.set={kind:'jogo',key:'',opp:'',ids,res:{},title,c:c||null,learn:true};S.ui.tsub='jogo';resetTrainer()};
function startGameSession(g){startSet('jogo',g,gamePuzzles(g).map(p=>p.id),'Desta partida')}
LAL.startGameSession=startGameSession;

/* ================= pergunta sobre a posição (tocando no tabuleiro) ================= */
const pcAt=(fen,sq)=>{const G=LAL.grid(fen);const r=8-+sq[1],f='abcdefgh'.indexOf(sq[0]);return G[r]&&G[r][f]};
const nmA=t=>({q:'a dama',r:'a torre'}[t]||'o '+LAL.NM[t]);
function question(p){
 const o=p.o;const lv=TR.src==='derrota'?0:TR.src==='sessao'&&LAL.planLevel?LAL.planLevel():1;
 if(lv===2?!difficult(p):lv===1&&S.train[p.id]&&!difficult(p))return null;/* revisões vão direto ao lance; no nível avançado só as difíceis têm pergunta; no nível base, todas */
 const me=o.fen.split(' ')[1],op=me==='w'?'b':'w';const F=LAL.features(o.fen,o.bu);if(!F)return null;
 const G=LAL.grid(o.fen);const T=LAL.threats(o.fen);
 if(T.mate)return{g:'Encontre a ameaça do adversário',t:'Qual é a principal ameaça do adversário? Toque na peça dele que poderia dar xeque-mate.',ans:[T.mate.from],why:`${nmA(T.mate.t)[0].toUpperCase()+nmA(T.mate.t).slice(1)} adversári${/^a /.test(nmA(T.mate.t))?'a':'o'} ameaça xeque-mate. Antes de qualquer plano, é preciso resolver isso.`};
 const own=LAL.hanging(G,me);if(own.length&&F.saves)return{g:'Encontre a sua peça em perigo',t:'Uma das suas peças está em perigo. Toque nela.',ans:own.map(h=>h.sq),why:`${nmA(own[0].t)[0].toUpperCase()+nmA(own[0].t).slice(1)} está ${own[0].free?'sem defesa':'atacad'+(/^a /.test(nmA(own[0].t))?'a':'o')+' por uma peça de menor valor'}.`};
 const opp=LAL.hanging(G,op);if(opp.length&&F.cap&&F.freeCap)return{g:'Encontre a peça adversária sem proteção',t:'Existe uma peça adversária sem proteção suficiente. Qual é?',ans:opp.map(h=>h.sq),why:`${nmA(opp[0].t)[0].toUpperCase()+nmA(opp[0].t).slice(1)} adversári${/^a /.test(nmA(opp[0].t))?'a':'o'} pode ser capturad${/^a /.test(nmA(opp[0].t))?'a':'o'} sem perda.`};
 if(F.fork)return{g:'Encontre o alvo de um ataque duplo',t:'Existe uma tática aqui: duas peças adversárias podem ser atacadas ao mesmo tempo. Toque em uma delas.',ans:F.targets.map(x=>x.sq),why:`Um único lance ataca ${F.targets.slice(0,2).map(x=>x.t==='k'?'o rei':nmA(x.t)).join(' e ')}.`};
 if(F.pin)return{g:'Encontre a peça que pode ser cravada',t:'Uma peça adversária pode ficar presa (cravada). Qual?',ans:[F.pin.sq],why:`${nmA(F.pin.t)[0].toUpperCase()+nmA(F.pin.t).slice(1)} está na mesma linha de ${F.pin.behind==='k'?'o rei':nmA(F.pin.behind)}.`};
 if(o.n)return{g:'Com qual peça começa o mate?',t:`Existe mate forçado em ${o.n}. Com qual peça você começaria? Toque nela.`,ans:[o.bu.slice(0,2)],why:`O primeiro lance é com ${nmA(F.t)}.`};
 if(F.develop||F.castle)return{g:'Qual peça deve entrar no jogo?',t:'Qual peça deveria entrar no jogo agora? Toque nela.',ans:[o.bu.slice(0,2)],why:F.castle?'O rei: está na hora do roque.':`${nmA(F.t)[0].toUpperCase()+nmA(F.t).slice(1)} ainda está na posição inicial.`};
 return null;
}
function answerQ(sq){
 const q=TR.q;if(!q||TR.stage!=='ask'||TR.qOk!=null)return;const ok=q.ans.includes(sq);TR.qTry++;
 if(ok){TR.qOk=TR.qTry===1;TR.qMsg={mood:'comemora',t:`Isso! ${q.why}`}}
 else if(TR.qTry===1){TR.qMiss=sq;const pc=pcAt(TR.p.o.fen,sq);TR.qMsg={mood:'pensa',t:`${pc?'Não é '+nmA(pc.t)+'.':'Essa casa está vazia.'} Olhe de novo. ${q.t}`}}
 else{TR.qOk=false;TR.qMsg={mood:'explica',t:`A resposta está destacada no tabuleiro. ${q.why}`}}
 drawTrainer();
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
/* consequência do lance em linguagem humana, a partir da melhor resposta do adversário */
function consequence(fenAfter,pv){
 if(!pv||!pv.length)return 'Esse lance não aproveita a oportunidade da posição.';
 const L=playLine(fenAfter,pv);const r1=LAL.features(fenAfter,pv[0]);
 if(L.mate)return 'Depois desse lance, o adversário consegue dar xeque-mate.';
 if(L.gain>=1&&r1&&r1.cap)return `Depois desse lance, o adversário captura ${nmA(r1.cap).replace(/^(o|a) /,(m)=>m+(m==='a '?'sua ':'seu '))} e fica com ${matName(L.gain)} a mais.`;
 if(L.gain>=1)return `Depois desse lance, o adversário encontra uma resposta que ganha ${matName(L.gain)}.`;
 if(r1&&r1.fork)return 'Depois desse lance, o adversário ataca duas peças ao mesmo tempo.';
 return 'Esse lance não perde material de imediato, mas deixa passar a melhor oportunidade da posição.';
}
async function tryMove(u){
 const p=TR.p,o=p.o;if(TR.done||TR.checking||TR.stage!=='move')return;
 const ch=new Chess(o.fen);const m=ch.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||undefined});if(!m)return;
 const uu=m.from+m.to+(m.promotion||'');const ms=Date.now()-TR.t0;TR.showing=true;TR.lastTry=uu;
 const finish=(ok,extra)=>{TR.done=true;TR.stage='done';clearInterval(TR.timer);TR.flash=ok?'ok':'no';const k=ok?(TR.tries?'second':TR.hints?'hint':'first'):'fail';TR.res={ok,u:uu,san:m.san,k,ms,...extra};grade(p,k,{ms,hints:TR.hints,tries:TR.tries+(ok?0:1)});startCv();drawTrainer()};
 if(uu===o.bu){finish(true,{why:'É exatamente a ideia que a posição pedia.',myPv:o.pv&&o.pv[0]===o.bu?o.pv:[o.bu]});return}
 if(ch.in_checkmate()){finish(true,{alt:true,why:'Xeque-mate imediato.',myPv:[uu]});return}
 let verdict=null;
 if(uu===o.u&&o.rpv&&o.rpv.length){
  verdict={ok:false,pv:o.rpv,why:consequence(ch.fen(),o.rpv)+' Foi o lance jogado na partida.',tech:`Na partida a chance de vencer caiu ${o.drop} pontos com este lance.`};
 }else{
  TR.checking=true;drawTrainer();
  try{
   if(!TR.base)TR.base=await evalAfter(o.fen,o.bu);
   const A=await evalAfter(o.fen,uu);if(TR.p!==p)return;
   const B=TR.base.e,U=A.e;
   if(o.n){
    const bestN=B.end==='mate'?1:B.mate>0?B.mate+1:o.n;const myN=U.mate>0?U.mate+1:null;
    if(myN&&myN<=bestN)verdict={ok:true,pv:A.pv,why:`Também força o mate em ${myN} lance${myN>1?'s':''}.`,tech:`Mate em ${myN}; o mais curto era em ${bestN}.`};
    else if(myN)verdict={ok:false,pv:A.pv,why:`O mate continua, mas fica mais longo (${myN} lances). Existe um caminho mais curto.`,tech:`Mate em ${myN}; existe mate em ${bestN}.`};
    else verdict={ok:false,pv:A.pv,why:'O mate forçado se perde: o rei adversário encontra uma saída.',tech:`Sem mate forçado depois do lance (existia mate em ${bestN}).`};
   }else{
    const wb=wpU(B),wu=wpU(U);const d=Math.max(0,Math.round(wb-wu));const same=cat(wb)===cat(wu);
    const tech=`Chance de vencer: melhor lance ${fmt(wb)}%, seu lance ${fmt(wu)}% (diferença de ${d} ponto${d===1?'':'s'}; aceito até ${TOL} sem mudar o resultado esperado). Profundidade ${DEPTH_CHECK}.`;
    verdict=d<=TOL&&same?{ok:true,pv:A.pv,why:`A posição continua ${cat(wu)}, praticamente igual à do melhor lance.`,tech}
     :{ok:false,pv:A.pv,why:consequence(A.fen,A.pv)+(!same?` A posição passa de ${cat(wb)} para ${cat(wu)}.`:''),tech};
   }
  }catch(err){
   TR.checking=false;TR.showing=false;if(TR.p!==p)return;TR.engFail=true;TR.flash=null;
   TR.fb={kind:'engine',t:'Não consegui conferir esse lance agora. Isso não conta como erro: tente outro lance, peça uma dica, veja a solução ou pule para a próxima.'};
   try{TR.eng&&TR.eng.restart().catch(()=>{})}catch(_){}
   drawTrainer();return;
  }
  TR.checking=false;
 }
 if(verdict.ok){finish(true,{alt:true,why:verdict.why,tech:verdict.tech,myPv:[uu].concat(verdict.pv||[])});return}
 if(TR.tries===0){
  TR.tries=1;TR.wrongU=uu;TR.flash='no';
  TR.fb={kind:'retry',t:verdict.why+' Tente de novo.',tech:verdict.tech};drawTrainer();
  /* mostra o lance por um instante e volta a peça para a posição original */
  clearTimeout(TR.backT);TR.backT=setTimeout(()=>{if(TR.p===p&&!TR.done){TR.showing=false;drawTrainer()}},900);return;
 }
 finish(false,{why:verdict.why,tech:verdict.tech,myPv:[uu].concat(verdict.pv||[])});
}
function showSolution(timeout){const ms=Date.now()-TR.t0;TR.done=true;TR.stage='done';clearInterval(TR.timer);TR.flash=null;const k=TR.engFail?'engine':timeout?'fail':'shown';TR.res={ok:false,show:true,k,ms,timeout};grade(TR.p,k,{ms,hints:TR.hints,tries:TR.tries});startCv();drawTrainer()}

/* ================= consequências: seu lance x melhor lance ================= */
function linePos(fen,us){const out=[{fen}];const ch=new Chess(fen);for(const u of us.slice(0,8)){const m=ch.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||undefined});if(!m)break;out.push({fen:ch.fen(),u:m.from+m.to+(m.promotion||''),san:m.san,c:m.color,prev:out[out.length-1].fen})}return out}
function startCv(){
 const o=TR.p.o,r=TR.res;const best=o.pv&&o.pv.length?(o.pv[0]===o.bu?o.pv:[o.bu].concat(o.pv)):[o.bu];
 const mine=r.u&&r.u!==o.bu?(r.myPv||[r.u]):null;
 TR.cv={lines:{best:linePos(o.fen,best),mine:mine?linePos(o.fen,mine):null},mode:mine&&!r.ok?'mine':'best',i:r.u?1:0};
 clearTimeout(TR.cvT);if(r.u&&TR.cv.lines[TR.cv.mode].length>2)TR.cvT=setTimeout(()=>{if(TR.cv&&TR.cv.i===1){TR.cv.i=2;drawTrainer()}},750);
}
function cvCaption(){const C=TR.cv;const L=C.lines[C.mode];const x=L[C.i];const me=TR.p.o.fen.split(' ')[1];
 if(!x||!x.u)return C.mode==='best'?'Posição do exercício. Avance para ver a melhor ideia.':'Posição do exercício. Avance para ver o seu lance.';
 return LAL.plyText(x.prev,x.u,x.c===me)}

/* ================= telas do treino ================= */
function ctxLine(p){
 const o=p.o,g=p.g;const me=o.fen.split(' ')[1];let st='';
 if(p.a&&p.a.ev&&p.a.ev[o.i]!=null){const w=LAL.wpW(p.a.ev[o.i]);const m=me==='w'?w:100-w;st=m>=80?'você estava ganhando':m>=60?'você estava melhor':m>40?'posição equilibrada':m>20?'você estava pior':'a posição já era difícil'}
 return `Da sua partida contra ${esc(g.opp)} (${fdate(g.ts)}) · de ${me==='w'?'brancas':'pretas'} · lance ${o.fen.split(' ')[5]}${st?' · '+st:''}`;
}
/* ================= mesa de aprendizado =================
   atividade e progresso → etapa → objetivo → tabuleiro → controles da etapa → balão do treinador → próxima etapa */
function activity(p,src){
 if(src==='sessao'){const w=LAL.planWhy?LAL.planWhy(p.id):'';return w||'Treino de hoje'}
 if(src==='livre'){const t=TEMAS.find(x=>x[0]===S.ui.tema);return 'Por tema · '+(t?t[1]:'Todas')}
 if(TR.set)return TR.set.learn?`Trilha · ${TR.set.title}`:`${TR.set.title} · contra ${TR.set.opp}`;return 'Treino';
}
function trainerHTML(p,ctx){
 const o=p.o,me=o.fen.split(' ')[1];
 return `<section class="mesa" id="mesa" aria-label="Exercício">
  <div class="mesa-r">
   <header class="mesa-top">${ctx.why?`<details class="mesa-why"${innerWidth>860?' open':''}><summary><span class="mesa-k">${esc(ctx.whyShort||activity(p,TR.src))}</span><span class="mesa-wl">por quê?</span>${ctx.n?`<span class="mesa-n num">${esc(ctx.n)}</span>`:''}</summary><div class="mesa-wx">${ctx.why}</div></details>`:`<div class="mesa-act"><span class="mesa-k">${esc(activity(p,TR.src))}</span>${ctx.n?`<span class="mesa-n num">${esc(ctx.n)}</span>`:''}</div>`}${ctx.bar||''}
    <ol class="mesa-steps" id="tsteps" aria-label="Etapas do exercício"><li data-s="ask">Observar</li><li data-s="move">Jogar</li><li data-s="done">Entender</li></ol></header>
   <h2 class="mesa-goal" id="tgoal"></h2>
   <p class="mesa-ctx">${ctxLine(p)}</p>
  </div>
  <div class="mesa-l">
   <div class="mesa-board"><div class="bstage" id="tbs"><div id="tbd"></div></div></div>
   <div class="mesa-turn"><span class="side-dot ${me}"></span><span>${me==='w'?'Brancas':'Pretas'} jogam</span><span class="ttag">${o.n?`mate em ${o.n}`:PH[o.ph].toLowerCase()}</span><span class="tclock" id="tclock" hidden></span></div>
   <div class="mesa-ctl" id="tctl"></div>
   <form id="tmv" class="tmv" autocomplete="off" hidden><label class="sr" for="tmvI">Digitar lance</label><input class="f" id="tmvI" placeholder="Digite o lance (ex.: Cf3)" autocapitalize="none" spellcheck="false" enterkeyhint="go"><button class="btn sm" type="submit">Jogar</button></form>
  </div>
  <div class="mesa-q" id="tq" aria-live="polite"></div>
 </section>`;
}
function boardFor(){
 if(TR.B&&document.contains(TR.B.root))return TR.B;
 const o=TR.p.o;TR.B=new LAL.Board($('#tbd'),{interactive:true,flip:o.fen.split(' ')[1]==='b',label:'Posição do exercício',
  onMove:(u)=>{if(TR.stage==='explore'){const X=TR.ex;X.line=X.line.slice(0,X.i);X.line.push({u,fen:TR.B.fen});X.i++;drawTrainer();return}tryMove(u)},
  onPick:sq=>answerQ(sq)});
 return TR.B;
}
const moreMenu=items=>`<details class="more"><summary class="icon-btn" aria-label="Mais opções">⋯</summary><div class="more-m" role="menu">${items.join('')}</div></details>`;
/* ajuda progressiva: pista → outra pista → solução */
function helpLadder(){const h=TR.hints;const lab=['Pista','Outra pista','Ver solução'][Math.min(h,2)];
 return `<div class="help" role="group" aria-label="Ajuda, passo ${h} de 3"><button class="btn" data-tr="${h>=2?'show':'hint'}">${ico('bulb')}${lab}</button><span class="help-d" aria-hidden="true">${[0,1,2].map(k=>`<i class="${k<h?'on':''}"></i>`).join('')}</span>${TR.engFail&&h<2?'<button class="btn ghost sm" data-tr="show">Ver solução</button>':''}</div>`}
function drawTrainer(){
 const p=TR.p;if(!p||!$('#tbd'))return;const o=p.o,me=o.fen.split(' ')[1];const B=boardFor();
 const stepK=TR.stage==='ask'?'ask':TR.done?'done':'move';
 $('#mesa').dataset.stage=TR.stage;document.querySelectorAll('#tsteps li').forEach(li=>{const k=['ask','move','done'];const a=k.indexOf(li.dataset.s),b=k.indexOf(stepK);li.className=a<b?'past':a===b?'cur':'';if(a===b)li.setAttribute('aria-current','step');else li.removeAttribute('aria-current')});
 if(!TR.q)$('#tsteps li[data-s=ask]')?.classList.add('skip');
 /* tabuleiro: feedback no próprio tabuleiro */
 if(TR.stage==='ask'){const bd=TR.qOk!=null?TR.q.ans.map(sq=>[sq,TR.qMsg&&TR.qMsg.mood==='comemora'?'ok':'q']):(TR.qMiss?[[TR.qMiss,'no']]:[]);B.set({fen:o.fen,interactive:TR.qOk==null,pick:TR.qOk==null,arrows:[],last:[],marks:TR.qOk!=null?TR.q.ans:[],badges:bd})}
 else if(TR.stage==='explore'){const X=TR.ex;const f=X.i?X.line[X.i-1].fen:o.fen;const lm=X.i?X.line[X.i-1].u:null;B.set({fen:f,interactive:true,pick:false,color:'both',arrows:[],marks:[],badges:[],last:lm?[lm.slice(0,2),lm.slice(2,4)]:[]})}
 else if(TR.stage==='done'){const C=TR.cv;const L=C.lines[C.mode];const x=L[Math.min(C.i,L.length-1)];const r=TR.res;
  const bd=C.i===1&&x.u?[[x.u.slice(2,4),C.mode==='best'?'ok':r.ok?'ok':'no']]:[];
  B.set({fen:x.fen,interactive:false,pick:false,arrows:C.i===0?[[o.bu,C.mode==='best'?'g':'b']]:[],marks:[],badges:bd,last:x.u?[x.u.slice(0,2),x.u.slice(2,4)]:[]})}
 else if(!TR.showing&&!TR.checking){const mk=[];if(TR.hints>=2)mk.push(o.bu.slice(0,2));B.set({fen:o.fen,interactive:true,pick:false,color:me,arrows:[],marks:mk,badges:[],last:[]})}
 else B.set({interactive:false,badges:TR.showing&&TR.lastTry?[[TR.lastTry.slice(2,4),TR.checking?'q':'no']]:[]});
 const st=$('#tbs');if(TR.flash){const f=TR.flash;TR.flash=null;st.classList.remove('flash-ok','flash-no');void st.offsetWidth;st.classList.add('flash-'+f);if(navigator.vibrate&&matchMedia('(pointer:coarse)').matches)try{navigator.vibrate(f==='ok'?20:[30,40,30])}catch(e){}}
 const goal=$('#tgoal'),q=$('#tq'),ctl=$('#tctl'),form=$('#tmv');form.hidden=!(TR.stage==='move'&&TR.typing&&!TR.checking);
 /* relógio do treino com tempo */
 const ck=$('#tclock');ck.hidden=!(TR.deadline&&TR.stage==='move');clearInterval(TR.timer);
 if(TR.deadline&&TR.stage==='move'){const tick=()=>{const left=Math.max(0,Math.ceil((TR.deadline-Date.now())/1000));ck.textContent=`${left} s`;ck.classList.toggle('low',left<=10);if(left<=0&&!TR.done&&!TR.checking){clearInterval(TR.timer);showSolution(true)}};tick();TR.timer=setInterval(tick,500)}
 const skipItem=`<button role="menuitem" data-tr="skip">Pular esta posição</button>`;
 /* etapa 1: observar */
 if(TR.stage==='ask'){
  goal.textContent=TR.q.g||'Observe a posição';
  q.innerHTML=LAL.bubble({mood:TR.qMsg?TR.qMsg.mood:'apresenta',text:TR.qMsg?TR.qMsg.t:TR.q.t,
   actions:TR.qOk!=null?`<button class="btn pri" data-tr="tomove">Agora, o lance ${ico('next','',16)}</button>`:`<button class="btn ghost sm" data-tr="skipq">Pular a pergunta</button>`});
  ctl.innerHTML='';return}
 /* explorar */
 if(TR.stage==='explore'){const X=TR.ex;
  goal.textContent=TR.done?'Teste outras ideias':'Explore antes de responder';
  q.innerHTML=LAL.bubble({mood:'pensa',text:TR.done?'Mova as peças dos dois lados. Eu avalio cada posição.':'Mova as peças dos dois lados para testar ideias. Nada aqui conta como resposta.',html:false,actions:TR.done?'<span class="sm mut" id="txev">Avaliando…</span>':''});
  ctl.innerHTML=`<div class="ctl-g" role="group" aria-label="Explorar"><button class="icon-btn" data-tr="exundo" aria-label="Desfazer" ${X.i?'':'disabled'}>↶</button><button class="icon-btn" data-tr="exredo" aria-label="Refazer" ${X.i<X.line.length?'':'disabled'}>↷</button><button class="btn ghost sm" data-tr="exreset">Posição inicial</button></div><button class="btn pri" data-tr="exback">${TR.done?'Voltar à explicação':'Voltar a responder'}</button>`;
  if(TR.done){const f=X.i?X.line[X.i-1].fen:o.fen;clearTimeout(TR.exT);TR.exT=setTimeout(async()=>{try{const eng=await engineFor();const e=await evalPos(eng,f,12);const el=$('#txev');if(el&&TR.stage==='explore')el.outerHTML=`<span id="txev" class="sm">${LAL.posText(f,e,me)}</span>`}catch(err){const el=$('#txev');if(el)el.textContent='Não foi possível avaliar agora.'}},150)}
  return}
 /* etapa 2: jogar */
 if(!TR.done){
  goal.textContent=o.n?`Encontre o mate em ${o.n}`:'Encontre o melhor lance';
  if(TR.checking){q.innerHTML=LAL.bubble({mood:'pensa',text:'Conferindo o seu lance…'});ctl.innerHTML=`<div class="help"><button class="btn" disabled>${ico('bulb')}Pista</button></div>`;return}
  const hintTxt=TR.hints?LAL.hint(o,TR.hints):'';
  let mood='explica',text,tech='';
  if(TR.fb){mood=TR.fb.kind==='engine'?'pensa':'alerta';text=TR.fb.t;tech=TR.fb.tech||''}
  else if(TR.hints){mood='explica';text=hintTxt}
  else text=TR.qOk!=null?'Agora jogue no tabuleiro: toque na peça e depois na casa, ou arraste.':(o.tags[0]?TAGS[o.tags[0]].q:'Quais são as ameaças dos dois lados?');
  const prevHints=TR.fb&&TR.hints?`<p class="cbub-h">${ico('bulb','',14)}${esc(hintTxt)}</p>`:'';
  q.innerHTML=LAL.bubble({mood,title:TR.fb?'':TR.hints?`Pista ${TR.hints} de 2`:'',text:esc(text)+prevHints,html:true,more:tech?`<p class="sm">${esc(tech)}</p>`:'',moreLabel:'Detalhes técnicos'});
  ctl.innerHTML=`${helpLadder()}<button class="icon-btn" data-tr="explore" aria-label="Explorar a posição" title="Explorar">${ico('target')}</button>${moreMenu([`<button role="menuitem" data-tr="type">${TR.typing?'Esconder o campo de lance':'Digitar o lance'}</button>`,skipItem])}`;
  return}
 /* etapa 3: entender */
 const r=TR.res;const s=S.train[p.id];const C=TR.cv;const L=C.lines[C.mode];
 const mood=r.ok?(r.k==='first'?'comemora':'orgulho'):r.k==='engine'?'pensa':'incentiva';
 goal.textContent=r.ok?(r.k==='first'?'Resolvido de primeira':r.k==='hint'?'Resolvido com pista':'Resolvido na segunda tentativa'):r.k==='engine'?'Lance não conferido':r.timeout?'O tempo acabou':'Veja a ideia';
 const headTxt=r.ok?(r.alt?`Também resolve! ${r.why}`:r.k==='first'?LAL.coachSay('bom'):`Certo! ${r.why}`):r.show?(r.timeout?'Veja a ideia no tabuleiro: avance os lances abaixo.':'Esta é a ideia da posição. Avance os lances abaixo do tabuleiro.'):`${r.why} ${LAL.coachSay('erro')}`;
 const X=LAL.explainMove(o);const tg=o.tags[0];const skill=tg?TAGS[tg].n:'';
 const more=`${LAL.explainHTML(X)}${X.motifs&&X.motifs.length?`<p class="sm" style="margin:8px 0 0">${X.motifs.map(m=>`<span class="tag n">${esc(LAL.MOTIF[m])}</span>`).join(' ')}</p>`:''}${r.tech?`<details class="tech"><summary>Números do motor</summary><p>${esc(r.tech)}</p></details>`:''}<p class="sm faint" style="margin:8px 0 0">${r.ms!=null?`Tempo: ${fmt(r.ms/1000,0)} s · `:''}Próxima revisão: ${s&&r.k!=='engine'?nextTxt(s.due):'quando você quiser'}.</p>`;
 const last=TR.set&&TR.set.ids.filter(id=>!(id in TR.set.res)&&id!==p.id).length===0;
 const cmp=C.lines.mine?`<div class="seg sm cvcmp" role="tablist" aria-label="Comparar"><button role="tab" data-cv="mine" aria-selected="${C.mode==='mine'}">Seu lance</button><button role="tab" data-cv="best" aria-selected="${C.mode==='best'}">Melhor ideia</button></div>`:'';
 q.innerHTML=LAL.bubble({mood,text:`${headTxt}${skill?` <span class="cbub-skill">Ponto que você está treinando: ${esc(skill.toLowerCase())}.</span>`:''}`,html:true,more,moreLabel:'Por quê? Ver a explicação',open:innerWidth>860,
  actions:`${cmp}<button class="btn ghost sm" data-tr="explore">${ico('target','',16)}Testar outra ideia</button>${TR.src==='derrota'&&tg?`<button class="btn ghost sm" data-tema="${tg}" data-tsub="livre">Treinar ${esc(TAGS[tg].n.toLowerCase())}</button>`:''}`});
 ctl.innerHTML=`<div class="ctl-g" role="group" aria-label="Avançar a linha"><button class="icon-btn" data-tr="cvprev" aria-label="Lance anterior" ${C.i?'':'disabled'}>${ico('prev')}</button><button class="icon-btn" data-tr="cvnext" aria-label="Próximo lance" ${C.i<L.length-1?'':'disabled'}>${ico('next')}</button></div>${moreMenu([`<a role="menuitem" href="#partida/${keyOf(p.g.key)}/${o.i}">Ver na partida</a>`])}<button class="btn pri" data-tr="next">${last?'Concluir':'Próxima'} ${ico('next','',16)}</button><p class="cvcap" aria-live="polite">${esc(cvCaption())}</p>`;
 setTimeout(()=>{const b=$('[data-tr=next]');b&&!document.activeElement?.closest('#tbd,#tctl')&&b.focus({preventScroll:true})},30);
}

/* lance digitado: aceita notação inglesa (Nf3), portuguesa (Cf3) ou coordenadas (g1f3) */
function parseTyped(fen,txt){
 const t=txt.trim().replace(/\s+/g,'').replace(/[!?]+$/,'');if(!t)return null;const ch=new Chess(fen);
 if(/^[a-h][1-8][a-h][1-8][qrbn]?$/i.test(t)){const m=ch.move({from:t.slice(0,2).toLowerCase(),to:t.slice(2,4).toLowerCase(),promotion:(t[4]||'').toLowerCase()||undefined});return m?m.from+m.to+(m.promotion||''):null}
 let m=ch.move(t,{sloppy:true});
 if(!m){const pt=t.replace(/^R/,'K').replace(/^D/,'Q').replace(/^T/,'R').replace(/^C/,'N').replace(/=([DTBC])$/,(_,p)=>'='+({D:'Q',T:'R',B:'B',C:'N'}[p]));m=ch.move(pt,{sloppy:true})}
 return m?m.from+m.to+(m.promotion||''):null;
}


function segs(){const t=S.ui.tsub;const L=[['sessao','Hoje'],['livre','Por tema'],['derrotas','Review guiado'],['revisao','Domínio'],['finais','Finais'],['mestres','Mestres']];if(TR.set&&TR.set.kind==='jogo')L.splice(1,0,['jogo',TR.set.learn?'Trilha':'Partida']);return `<div class="seg" role="tablist" aria-label="Seções do treino">${L.map(([k,n])=>`<button role="tab" data-tsub="${k}" aria-selected="${t===k}">${n}</button>`).join('')}</div>`}
function streak(){const today=day(Date.now());let n=0;for(let d=new Date();;d.setDate(d.getDate()-1)){const k=day(d.getTime());if(S.log[k]?.n)n++;else if(k!==today)break;if(n>3650)break}return n}
function setBar(G){return `<div class="sessbar" role="img" aria-label="Progresso">${G.ids.map(id=>`<i class="${id===TR.p?.id&&TR.done?(TR.res?.ok?'ok':'no'):G.res[id]===true?'ok':G.res[id]===false?'no':id===TR.p?.id?'cur':''}"></i>`).join('')}</div>`}
function runSet(head){
 const G=TR.set;const next=G.ids.find(id=>!(id in G.res));
 if(G.kind==='derrota'&&!G.started&&!Object.keys(G.res).length){}else if(!(TR.p&&TR.src===G.kind)){const p=next&&pById(next);if(p)load(p,G.kind);else resetTrainer()}
 if(G.kind==='derrota'&&!G.started&&!Object.keys(G.res).length){const g=byKey.get(keyOf(G.key));const n=G.ids.length;const loss=g&&g.res==='loss';
  return head+`<div class="card guided-intro">${LAL.coach('apresenta',`Vamos rever a partida contra ${esc(G.opp)}${g?` (${fdate(g.ts)})`:''}. Separei ${n} momento${n>1?'s':''} que ${loss?'decidiram o resultado':'mais pesaram'}. Em cada um, você vê a posição antes do lance e me diz o que faria: pode mover as peças à vontade. Só depois comparamos com a melhor ideia e o que aconteceu na partida.`,{title:'Review guiado',force:true})}
  <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn pri" data-gstart>${ico('target')}Começar</button>${g?`<a class="btn ghost" href="#partida/${keyOf(g.key)}">Ver a partida inteira primeiro</a>`:''}<button class="btn ghost" data-gcancel>Voltar</button></div></div>`}
 if(!TR.p){const ok=Object.values(G.res).filter(Boolean).length;const g=byKey.get(keyOf(G.key));TR.lastSet=G.ids;TR.set=null;
  if(G.kind==='derrota'&&g)return head+lossDone(g,ok,G.ids.length);
  if(G.learn)return head+`<div class="card empty"><h3>${esc(G.title)}: sessão concluída</h3><p>${ok} de ${G.ids.length} certas. As posições voltam em revisão espaçada; o domínio do tema conta posições diferentes em dias diferentes.</p><div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center">${G.c?`<a class="btn pri" href="#plano" data-learn-open="${G.c}">Ver o tema na trilha</a>`:`<a class="btn pri" href="#plano" data-k="psub" data-sub="trilha">Ver a trilha</a>`}<button class="btn" data-tsub="sessao">Treino de hoje</button></div></div>`;
  if(G.title==='Posições parecidas')return head+`<div class="card empty"><h3>Posições parecidas concluídas</h3><p>${ok} de ${G.ids.length} certas. Elas entram na sua revisão espaçada.</p><button class="btn pri" data-tsub="sessao">Voltar ao treino de hoje</button></div>`;
  return head+`<div class="card empty"><h3>Posições da partida contra ${esc(G.opp)} concluídas</h3><p>${ok} de ${G.ids.length} certas. Elas voltam para revisão nos próximos dias.</p><button class="btn pri" data-tsub="sessao">Voltar ao treino de hoje</button></div>`}
 return head+trainerHTML(TR.p,{n:`${G.ids.indexOf(TR.p.id)+1} de ${G.ids.length}`,bar:setBar(G)});
}
VIEWS.treino=function(){
 if(S.ui.tsub==='jogo'&&!(TR.set&&TR.set.kind==='jogo'))S.ui.tsub='sessao';
 const solving=puzzles().length&&(['sessao','livre','jogo'].includes(S.ui.tsub)||S.ui.tsub==='derrotas'&&TR.set);
 const head=`<div class="pg-h${solving||S.ui.tsub==='mestres'&&S.ui.modSel?' slim':''}"><div><h1>Treino</h1><p>${S.ui.tsub==='mestres'?'Partidas de mestres de fonte identificada, ligadas às suas aberturas e fases.':S.ui.tsub==='finais'?'Técnica de finais em trilhas progressivas, jogando contra o motor.':S.ui.tsub==='derrotas'?(TR.set?'Os momentos decisivos da partida: você responde antes de ver a solução.':'Os momentos que decidiram as suas derrotas, para resolver antes de ver a solução.'):'Posições reais dos seus erros, priorizadas pelo seu diagnóstico.'}</p></div>${segs()}</div>`;
 const t=S.ui.tsub;
 if(t==='finais')return head+academy();
 if(t==='mestres')return head+(LAL.modelsView?LAL.modelsView():'');
 if(t==='revisao')return head+revisao();
 const all=puzzles();
 if(!all.length)return head+`<div class="card empty"><h3>As posições de treino aparecem conforme a análise avança</h3><p>Cada erro ou mate perdido nas suas partidas vira uma posição para treinar. Enquanto isso, experimente a aba Finais.</p></div>`;
 if(t==='derrotas')return TR.set&&TR.set.kind==='derrota'?runSet(head):head+derrotas();
 if(t==='jogo')return runSet(head);
 if(t==='livre'){
  const chips=`<div class="chips tchips">${TEMAS.map(([k,n])=>{const c=all.filter(p=>temaOk(p,k)).length;return k==='dificeis'&&!c?'':`<button class="chip" data-tema="${k}" data-tsub="livre" aria-pressed="${S.ui.tema===k}">${n} <span class="faint">${c}</span></button>`}).join('')}<button class="chip" data-timed aria-pressed="${!!S.ui.timed}">Com relógio</button></div>`;
  if(!TR.p||TR.src!=='livre'){const p=pickFree();if(p)load(p,'livre')}
  if(!TR.p)return head+chips+`<div class="card empty"><h3>${S.ui.tema==='dificeis'?'Nenhuma posição difícil pendente':'Tudo revisado neste tema'} ${ico('check','',18)}</h3><p>As próximas revisões chegam conforme os intervalos. Escolha outro tema ou volte amanhã.</p></div>`;
  return head+chips+trainerHTML(TR.p,{});
 }
 const s=ensureSession();const info=sessionInfo();const L=S.log[day(Date.now())]||{n:0,ok:0};const st=streak();
 const kpis=`<div class="grid g4 kpis"><div class="card kpi"><div class="l">Sessão de hoje</div><div class="v num">${info.done}/${info.total}</div><span class="sm mut">${info.mins}</span></div><div class="card kpi"><div class="l">De primeira hoje</div><div class="v num">${L.n?fmt((L.first||0)/L.n*100)+'%':'–'}</div><span class="sm mut">${L.first||0} de ${L.n} · ${L.ok} certas no total</span></div><div class="card kpi"><div class="l">Sequência</div><div class="v num">${st} ${st===1?'dia':'dias'}</div><span class="sm mut">treinando seguido</span></div><div class="card kpi"><div class="l">Banco de posições</div><div class="v num">${all.length}</div><span class="sm mut">${all.filter(difficult).length} difíceis</span></div></div>`;
 const keep=TR.p&&TR.src==='sessao'&&s.ids.includes(TR.p.id);const next=s.ids.find(id=>!s.res[id]);
 if(!keep&&next){const p=pById(next);if(p)load(p,'sessao')}
 if(!keep&&!next){
  const tg={};s.ids.forEach(id=>{const p=pById(id);p&&p.o.tags.forEach(t=>tg[t]=(tg[t]||0)+1)});
  return head+kpis+`<div class="card"><h2>Sessão concluída ${ico('check','',20)}</h2><p class="mut" style="margin-top:6px">${info.first} de primeira · ${info.ok} certas no total · ${info.total} posições. ${info.ok===info.total?'Excelente!':'As que você errou voltam em poucos minutos e de novo nos próximos dias.'}</p><div class="sessbar" style="margin:12px 0">${info.marks}</div>${Object.keys(tg).length?`<p class="sm"><b>Temas treinados:</b> ${Object.keys(tg).map(t=>`<span class="tag">${esc(TAGS[t].n)} · ${tg[t]}</span>`).join(' ')}</p>`:''}<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn pri" data-tsub="livre">Treinar mais por tema</button>${all.some(difficult)?`<button class="btn" data-tema="dificeis" data-tsub="livre">Revisar as difíceis</button>`:''}<button class="btn" data-tsub="finais">${ico('book')}Estudar finais</button></div></div>`;
 }
 const pi=info.done===0&&LAL.planIntro?LAL.planIntro():null;
 /* no celular o motivo do dia fica recolhido para o tabuleiro aparecer inteiro */
 const why=pi?`${LAL.bubble({mood:pi.mood,text:pi.t+(pi.tip?' '+pi.tip:'')})}<a class="lnk sm" href="#plano" data-k="psub" data-sub="plano">Ver o plano da semana</a>`:'';
 return head+trainerHTML(TR.p,{why,whyShort:pi&&pi.short,n:`${s.ids.indexOf(TR.p.id)+1} de ${s.ids.length}`,bar:`<div class="sessbar" role="img" aria-label="${info.done} de ${info.total}">${info.marks}</div>`})+kpis;
};
AFTER.treino=()=>{if(S.ui.tsub==='finais'){drawAcademy();return}if(S.ui.tsub==='mestres'){LAL.modelSetup&&LAL.modelSetup();return}if(TR.p&&$('#tbd')){drawTrainer();if(matchMedia('(max-height:520px) and (orientation:landscape)').matches)setTimeout(()=>$('.mesa')?.scrollIntoView({block:'start'}),30);const f=$('#tmv');f&&f.addEventListener('submit',e=>{e.preventDefault();if(TR.done||TR.checking)return;const i=$('#tmvI');const u=parseTyped(TR.p.o.fen,i.value);if(!u){i.setAttribute('aria-invalid','true');LAL.toast('Lance inválido nesta posição.');return}i.value='';i.removeAttribute('aria-invalid');tryMove(u)})}};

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
 const a=S.ana.get(g.key);const loss=g.res==='loss';const i=loss?lossInfo(g,a):null;const ms=guidedMoments(g,a);const main=i?i.main:ms.slice().sort((x,y)=>y.drop-x.drop)[0];const tag=i?i.tag:main&&main.tags[0];const s=since(g,tag);
 const X=main&&LAL.explainMove?LAL.explainMove(main):null;const rel=relatedIds(g,tag);
 const mood=ok===n?'orgulho':loss?'incentiva':'explica';
 const msg=ok===n?`Você encontrou ${n===1?'o lance':'todos os lances'} que faltaram na partida. O próximo passo é enxergar isso no relógio.`:loss?`Derrotas ensinam mais que vitórias. Você acertou ${ok} de ${n} momentos: o padrão abaixo é o que vale levar para a próxima partida.`:`Você acertou ${ok} de ${n} momentos. O padrão abaixo é o que mais custou nesta partida.`;
 return `<div class="card"><h2>${loss?'Por que esta partida foi perdida':'O que esta partida ensina'}</h2><p class="mut" style="margin:6px 0 12px">Contra ${esc(g.opp)} em ${fdate(g.ts)} · você acertou ${ok} de ${n} momentos.</p>
 ${LAL.coach(mood,msg,{force:true})}
 <div class="sum" style="margin-top:12px">${i?`<div class="it"><span class="ic r">!</span><div><b>${esc(i.title)}</b>${esc(X?X.what:i.text)}</div></div>`:X?`<div class="it"><span class="ic r">!</span><div><b>Momento que mais pesou</b>${esc(X.what)}</div></div>`:''}
 ${X?`<div class="it"><span class="ic b">→</span><div><b>O que mudaria a partida</b>${esc(X.idea)}</div></div>`:''}
 ${tag?`<div class="it"><span class="ic y">≈</span><div><b>Padrão</b>${esc(TAGS[tag].d)}${X&&X.lesson?' '+esc(X.lesson):''}</div></div><div class="it"><span class="ic g">↻</span><div><b>Depois desta partida</b>${sinceTxt(s,tag)}</div></div>`:''}</div>
 <p class="sm mut" style="margin-top:12px">Estas posições entraram na sua revisão espaçada e voltam nos próximos dias.</p>
 <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">${rel.length?`<button class="btn pri" data-related="${keyOf(g.key)}" data-rtag="${tag||''}">${ico('target')}${rel.length} posiç${rel.length>1?'ões parecidas':'ão parecida'} de outras partidas</button>`:''}<button class="btn${rel.length?'':' pri'}" data-tsub="derrotas">Outras derrotas</button><a class="btn ghost" href="#partida/${keyOf(g.key)}">Ver a partida</a></div></div>`;
}
LAL.lossInfo=lossInfo;
/* momentos decisivos de qualquer partida (derrota: os da revisão de derrotas) */
function guidedMoments(g,a){
 if(g.res==='loss'){const m=lossInfo(g,a).moments;if(m.length)return m}
 return a.sum.errs.filter(o=>eligible(o)&&o.drop>=10).sort((x,y)=>y.drop-x.drop).slice(0,4).sort((x,y)=>x.i-y.i);
}
function startGuided(g){const a=S.ana.get(g.key);if(!a)return false;const ids=guidedMoments(g,a).map(o=>g.key+'#'+o.i).filter(id=>pById(id));if(!ids.length)return false;startSet('derrota',g,ids,'Review guiado');return true}
LAL.startGuided=startGuided;LAL.guidedCount=g=>{const a=S.ana.get(g.key);return a?guidedMoments(g,a).filter(o=>pById(g.key+'#'+o.i)).length:0};
/* posições parecidas de outras partidas, para fixar o padrão */
function relatedIds(g,tag){const done=new Set(TR.lastSet||[]);return puzzles().filter(p=>p.g.key!==g.key&&(tag?p.o.tags.includes(tag):true)&&!done.has(p.id)).sort((a,b)=>b.g.ts-a.g.ts).slice(0,5).map(p=>p.id)}

/* ================= eventos do treinador ================= */
document.addEventListener('click',e=>{
 if(S.route.v!=='treino')return;
 if(e.target.closest('[data-more-loss]')){S.ui.lossN=(S.ui.lossN||8)+8;render();return}
 const lb=e.target.closest('[data-loss]');if(lb){const g=byKey.get(lb.dataset.loss);if(g){if(startGuided(g)){render();window.scrollTo(0,0)}else LAL.toast('Os momentos desta derrota coincidem com posições de outras partidas e já estão no seu banco.')}return}
 if(e.target.closest('[data-gstart]')&&TR.set){TR.set.started=true;render();return}
 if(e.target.closest('[data-gcancel]')){TR.set=null;resetTrainer();render();return}
 const rl=e.target.closest('[data-related]');if(rl){const g=byKey.get(rl.dataset.related);if(g){const ids=relatedIds(g,rl.dataset.rtag||null);if(ids.length){startSet('jogo',g,ids,'Posições parecidas');render();window.scrollTo(0,0)}}return}
 if(S.ui.tsub==='finais'){acClick(e);return}
 if(S.ui.tsub==='mestres')return;
 if(e.target.closest('[data-timed]')){S.ui.timed=!S.ui.timed;resetTrainer();render();return}
 if(!TR.p)return;
 const cvb=e.target.closest('[data-cv]');if(cvb&&TR.cv){TR.cv.mode=cvb.dataset.cv;TR.cv.i=1;clearTimeout(TR.cvT);drawTrainer();return}
 const b=e.target.closest('[data-tr]');if(!b)return;const t=b.dataset.tr;
 if(t==='next'||t==='skip'){
  if(t==='skip'){const s=S.train[TR.p.id];if(s){s.due=Date.now()+30*6e4;kvU('train',S.train)}if(TR.src==='sessao'&&S.sess){if(TR.engFail&&!S.sess.res[TR.p.id]){S.sess.res[TR.p.id]={q:null,ok:null,k:'engine'};}else S.sess.ids=S.sess.ids.filter(id=>id!==TR.p.id).concat(TR.p.id);kvU('sess',S.sess)}if(TR.set&&TR.set.ids.includes(TR.p.id)&&!(TR.p.id in TR.set.res))TR.set.res[TR.p.id]=TR.engFail?null:false}
  resetTrainer();render();window.scrollTo({top:0,behavior:'smooth'});return}
 if(t==='show'){showSolution();return}
 if(t==='hint'){TR.hints=Math.min(2,TR.hints+1);drawTrainer();return}
 if(t==='type'){TR.typing=!TR.typing;b.closest('details')?.removeAttribute('open');drawTrainer();if(TR.typing)setTimeout(()=>$('#tmvI')?.focus(),30);return}
 if(t==='skipq'||t==='tomove'){startMoveStage();drawTrainer();return}
 if(t==='explore'){clearTimeout(TR.backT);TR.showing=false;TR.stage='explore';TR.ex={line:[],i:0};drawTrainer();return}
 if(t==='exback'){TR.stage=TR.done?'done':'move';TR.ex=null;drawTrainer();return}
 if(t==='exundo'&&TR.ex){TR.ex.i=Math.max(0,TR.ex.i-1);drawTrainer();return}
 if(t==='exredo'&&TR.ex){TR.ex.i=Math.min(TR.ex.line.length,TR.ex.i+1);drawTrainer();return}
 if(t==='exreset'&&TR.ex){TR.ex.i=0;drawTrainer();return}
 if((t==='cvprev'||t==='cvnext')&&TR.cv){clearTimeout(TR.cvT);const L=TR.cv.lines[TR.cv.mode];TR.cv.i=Math.max(0,Math.min(L.length-1,TR.cv.i+(t==='cvnext'?1:-1)));drawTrainer();return}
});
document.addEventListener('keydown',e=>{
 if(S.route.v!=='treino'||!TR.p||S.ui.tsub==='finais'||S.ui.tsub==='mestres')return;
 if(e.target.closest('input,textarea,select'))return;
 if(TR.stage==='done'&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){e.preventDefault();$(`[data-tr=${e.key==='ArrowLeft'?'cvprev':'cvnext'}]`)?.click();return}
 if(TR.stage==='explore'&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){e.preventDefault();$(`[data-tr=${e.key==='ArrowLeft'?'exundo':'exredo'}]`)?.click();return}
 if(TR.stage==='explore'&&e.key==='Escape'){$('[data-tr=exback]')?.click();return}
 if(TR.done&&(e.key==='Enter'||e.key===' ')&&!e.target.closest('a,button,.cb')){e.preventDefault();$('[data-tr=next]')?.click()}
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
  {id:'r2',n:'Philidor: defesa na terceira',fen:'3k4/8/r7/3PK3/8/8/8/7R b - - 0 1',goal:'hold',max:25,side:'b',como:['Mantenha a torre na sua terceira fileira enquanto o peão não avançar.','Quando o peão chegar à sexta, leve a torre para trás e dê xeques.','Mantenha o rei na frente do peão.']}]},
 /* etapa 4: novas posições teóricas; cada FEN é conferida com o Stockfish no teste tests/structures.js */
 {id:'corrida',n:'Corrida de peões',d:'Regra do quadrado e peão passado afastado.',L:[
  {id:'c1',n:'Regra do quadrado',fen:'8/8/8/8/1P3k2/8/8/7K b - - 0 1',goal:'hold',max:10,side:'b',como:['Imagine um quadrado do peão até a casa de promoção: se o seu rei consegue entrar nele, alcança o peão.','Ande em diagonal na direção do peão: a diagonal aproxima o rei em duas direções ao mesmo tempo.','Alcançado o peão, capture-o. Rei contra rei é empate.']},
  {id:'c2',n:'Peão passado afastado',fen:'8/6pp/4k3/8/P7/8/5KPP/8 w - - 0 1',goal:'promote',max:30,como:['O peão da coluna a está longe dos outros: ele atrai o rei adversário para o canto.','Avance o peão passado; enquanto o rei preto corre atrás dele, leve o seu rei para os peões da ala do rei.','Capture os peões adversários e promova um dos seus.']}]},
 {id:'menores',n:'Bispo e peão',d:'Com peão da coluna da torre, a cor do bispo decide.',L:[
  {id:'b1',n:'Bispo da cor certa',fen:'1k6/8/1K6/P7/8/8/8/5B2 w - - 0 1',goal:'promote',max:20,como:['O peão promove em a8, uma casa clara, e este bispo anda pelas casas claras: ele pode controlar a casa de promoção.','Avance o peão com o apoio do rei e use o bispo para tirar casas do rei preto.','Cuidado com o afogamento: com o rei preto preso no canto, deixe sempre um lance para ele.']},
  {id:'b2',n:'Bispo da cor errada',fen:'1k6/8/1K6/P7/8/8/8/2B5 b - - 0 1',goal:'hold',max:15,side:'b',como:['Agora o bispo branco anda pelas casas escuras: ele nunca controla a8, a casa de promoção.','Leve o rei para o canto a8 e fique entre a8 e b8.','Não se afaste do canto: se o rei branco cercar o seu rei por fora, o peão promove.']}]}
];
const ALL_L=TRACKS.flatMap(t=>t.L.map(l=>({...l,track:t.id})));
LAL.TRACKS=TRACKS;LAL.ALL_L=ALL_L;
LAL.startLessonById=id=>{startLesson(id);LAL.render()};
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
 const lm=AC.hist.length?AC.hist[AC.hist.length-1].u:null;
 if(!AC.B||!document.contains(AC.B.root))AC.B=new LAL.Board($('#abd'),{interactive:true,flip:side==='b',label:'Exercício de final',onMove:u=>acMove(u)});
 AC.B.set({fen:AC.fen,flip:side==='b',last:lm?[lm.slice(0,2),lm.slice(2,4)]:[],interactive:!AC.over&&!AC.thinking&&ch.turn()===side,color:side});
 const left=l.max-AC.moves;
 $('#amsg').innerHTML=AC.over?(AC.over.ok?`<div class="fb ok">${ico('check','',18)} ${esc(AC.over.t)}</div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">${nextLessonBtn()}</div>`:`<div class="fb no">${esc(AC.over.t)}</div>`):AC.thinking?'<div class="fb wait">O motor está respondendo…</div>':`<div class="sm"><b>Lances: ${AC.moves}</b> · ${l.goal==='hold'?`faltam ${left} para segurar`:`restam ${left}`}</div>${AC.msg?`<p class="sm mut" style="margin:6px 0 0">${esc(AC.msg)}</p>`:''}`;
}
function nextLessonBtn(){const k=ALL_L.findIndex(x=>x.id===AC.L.id);const n=ALL_L.slice(k+1).find(x=>!S.acad[x.id]?.done)||ALL_L[k+1];return n?`<button class="btn pri" data-lesson="${n.id}">Próximo: ${esc(n.n)}</button>`:'<button class="btn pri" data-acexit>Voltar às trilhas</button>'}
async function acEngine(){AC.eng=AC.eng||new Engine();try{await AC.eng.ready}catch(e){await AC.eng.restart()}return AC.eng}
function acEnd(ok,t){AC.over={ok,t};if(ok){const s=S.acad[AC.L.id];s.done=true;s.w=(s.w||[]).concat(Date.now()).slice(-20);s.best=s.best?Math.min(s.best,AC.moves):AC.moves;kvU('acad',S.acad)}drawAcademy()}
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
 const b=e.target.closest('[data-ac]');if(!b||AC.thinking)return;
 if(b.dataset.ac==='reset'){Object.assign(AC,{fen:AC.L.fen,hist:[],sel:null,promo:null,over:null,moves:0,msg:''});drawAcademy()}
 else if(b.dataset.ac==='undo'){let h=AC.hist;while(h.length&&h[h.length-1].opp){AC.fen=h.pop().fen}if(h.length){AC.fen=h.pop().fen;AC.moves=Math.max(0,AC.moves-1)}AC.over=null;AC.sel=null;drawAcademy()}
}
}
