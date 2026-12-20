'use strict';
/* Lance a Lance · aberturas e variantes (núcleo de aprendizado, etapa 2)
   Fonte dos nomes e lances: lichess-org/chess-openings (CC0), convertida por tools/build-openings.js em data/openings.json.
   - reconhece a variante pela posição alcançada (pega transposições), não só pelo nome enviado pela API;
   - repertório por cor e variante: frequência, resultado, adversários, avaliação ao sair da abertura e onde a
     partida saiu da linha conhecida;
   - estudo de uma variante: linha no tabuleiro, continuações conhecidas, onde você saiu da linha, treino da linha
     (você joga o seu lado), experimentar alternativas com avaliação do motor e posições das suas partidas.
   O que vem da base, do motor e das suas partidas aparece sempre identificado. */
{
const {S,esc,fmt,ico,analysed,myGames,parseGame,wpW,MIN,kvU,day,mean,score,fdate,keyOf}=LAL;
const posKey=fen=>fen.split(' ').slice(0,4).join(' ');
function h32(s,seed){let h=seed>>>0;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)>>>0}return h}
const hkey=fen=>{const k=posKey(fen);return h32(k,2166136261).toString(36)+'.'+h32(k,0x9747b28c).toString(36)};
/* cor de quem estuda a linha: na Academia de Aberturas vem da entrada do catálogo (S.ui.acaCor); no repertório, da aba escolhida */
/* lance por extenso, sem notação algébrica: “Cavalo de g1 para f3”. m = lance do chess.js (com piece, from, to, flags, captured, promotion, san) */
const PN={p:'Peão',n:'Cavalo',b:'Bispo',r:'Torre',q:'Dama',k:'Rei'};
function moveWords(m){
 if(m.flags.includes('k'))return 'Roque curto';if(m.flags.includes('q'))return 'Roque longo';
 let t=`${PN[m.piece]} de ${m.from} ${m.captured?`captura ${m.flags.includes('e')?'en passant ':''}em`:'para'} ${m.to}`;
 if(m.promotion)t+=` e vira ${PN[m.promotion]}`;
 const x=/[+#]$/.exec(m.san);if(x)t+=x[0]==='#'?' (xeque-mate)':' (xeque)';return t;
}
const myc=()=>S.ui.acaFrom?(S.ui.acaCor||'w'):(S.ui.repCor||'w');

/* ---------- base ---------- */
let DB=null,loading=null,failed=false;
function load(){
 if(DB)return Promise.resolve(DB);
 if(!loading)loading=fetch('data/openings.json').then(r=>{if(!r.ok)throw new Error('HTTP '+r.status);return r.json()}).then(j=>{
  const lines=j.lines.map(([e,n,u,k],i)=>({i,e,n,u:u.split(' '),us:u,k,fam:n.split(':')[0]}));
  const byK=new Map(lines.map(l=>[l.k,l]));
  /* árvore de lances de todas as linhas: diz se um lance intermediário (sem nome próprio) ainda é da base */
  const T={m:new Map()};for(const l of lines){let n=T;for(const u of l.u){let x=n.m.get(u);if(!x){x={m:new Map()};n.m.set(u,x)}n=x}}const byU=new Map(lines.map(l=>[l.us,l]));
  /* pai = a linha nomeada mais longa cujos lances são o começo desta */
  for(const l of lines){for(let n=l.u.length-1;n>0;n--){const p=byU.get(l.u.slice(0,n).join(' '));if(p){l.parent=p.i;(p.kids=p.kids||[]).push(l.i);break}}}
  DB={meta:{source:j.source,url:j.url,license:j.license,fetched:j.fetched,rev:j.rev,count:j.count},lines,byK,T};failed=false;return DB})
  .catch(e=>{loading=null;failed=true;throw e});
 return loading;
}
const ready=()=>!!DB;
function ensure(){if(!DB&&!loading&&!failed)load().then(()=>{if(S.route.v==='analise'||S.route.v==='plano')LAL.render()}).catch(()=>{if(S.route.v==='analise')LAL.render()})}

/* ---------- reconhecimento ---------- */
const REC=new Map();
function recognize(g){
 if(!DB)return null;const c=REC.get(g.key);if(c&&c.ph===g.pgn.length)return c.r;
 let P=null;try{P=parseGame(g.pgn)}catch(e){}if(!P){REC.set(g.key,{ph:g.pgn.length,r:null});return null}
 let best=null;const N=Math.min(P.plies.length,40);
 for(let i=0;i<N;i++){const fen=P.plies[i+1]?P.plies[i+1].fen:P.final;const l=DB.byK.get(hkey(fen));if(l)best={l,ply:i+1}}
 let r=null;if(best){
  /* saída da base: a partir da posição nomeada (alcançada por qualquer ordem de lances), segue a árvore enquanto
     os lances da partida forem lances da base; compara com o caminho direto desde o primeiro lance */
  let n=DB.T;for(const u of best.l.u)n=n.m.get(u);let d=best.ply;while(d<P.plies.length&&n.m.has(P.plies[d].u)){n=n.m.get(P.plies[d].u);d++}
  let n2=DB.T,d2=0;while(d2<P.plies.length&&n2.m.has(P.plies[d2].u)){n2=n2.m.get(P.plies[d2].u);d2++}if(d2>d){d=d2;n=n2}
  const nx=P.plies[d];
  r={line:best.l,ply:best.ply,P,dev:nx?{i:d,c:nx.c,mine:nx.c===g.me,san:nx.san,u:nx.u,fen:nx.fen,full:nx.full,alts:[...n.m.keys()]}:null}}
 REC.set(g.key,{ph:g.pgn.length,r});return r;
}
/* continuações conhecidas a partir de uma linha (filhas diretas na base) */
const kids=l=>(l.kids||[]).map(i=>DB.lines[i]);

/* ---------- repertório ---------- */
function wu(a,i,me){if(!a||!a.ev||a.ev[i]==null)return null;const w=wpW(a.ev[i]);return me==='w'?w:100-w}
function repertoire(c){
 const G=myGames().filter(g=>g.me===c);const V=new Map();
 for(const g of G){const r=recognize(g);if(!r)continue;const k=r.line.n;let v=V.get(k);if(!v){v={name:k,fam:r.line.fam,eco:r.line.e,G:[],devs:[],LC:new Map()};V.set(k,v)}v.G.push(g);v.LC.set(r.line,(v.LC.get(r.line)||0)+1);
  const a=S.ana.get(g.key);if(r.dev&&a&&a.ev){const d=r.dev;const before=wu(a,d.i,g.me),after=wu(a,d.i+1,g.me);v.devs.push({g,d,line:r.line,drop:d.mine&&before!=null&&after!=null?Math.max(0,before-after):null,best:a.best&&a.best[d.i]||null})}}
 const rows=[...V.values()].map(v=>{v.line=[...v.LC.entries()].sort((a,b)=>b[1]-a[1]||a[0].u.length-b[0].u.length)[0][0];const A=v.G.map(g=>S.ana.get(g.key)).filter(a=>a&&a.sum);const ev=A.map(a=>a.sum.evalOpen).filter(x=>x!=null);
  const opp=v.G.map(g=>g.oelo).filter(Boolean),me=v.G.map(g=>g.elo).filter(Boolean);const mine=v.devs.filter(x=>x.d.mine);const bad=mine.filter(x=>x.drop!=null&&x.drop>=10);
  return {...v,n:v.G.length,sc:score(v.G),ev:ev.length>=3?mean(ev):null,opp:opp.length?mean(opp):null,me:me.length?mean(me):null,mineDev:mine.length,badDev:bad.length,M:mastery(v.line)}}).sort((a,b)=>b.n-a.n);
 return {rows,total:G.length,known:rows.reduce((s,r)=>s+r.n,0)};
}

/* ---------- domínio de uma linha treinada ---------- */
const lkey=l=>l.k;
function mastery(l){const R=(S.rep&&S.rep[lkey(l)])||{runs:[]};const clean=R.runs.filter(x=>x.clean);const days=new Set(clean.map(x=>day(x.t))).size;
 return {runs:R.runs.length,clean:clean.length,days,st:!R.runs.length?'novo':days>=2?'dominado':clean.length?'desenv':'estudo'}}
function saveRun(l,clean,len){S.rep=S.rep||{};const R=S.rep[lkey(l)]||{runs:[]};R.runs.push({t:Date.now(),clean,len});R.runs=R.runs.slice(-30);S.rep[lkey(l)]=R;kvU('rep',S.rep)}

/* ---------- nível: profundidade e quantidade de alternativas ---------- */
function depthFor(){const L=LAL.learnLevel?LAL.learnLevel():null;const lv=L?L.abe.lv:1;return {lv,plies:[8,14,40][lv],alts:[3,6,12][lv]}}

/* ---------- telas ---------- */
const STL={novo:['Linha não treinada','n'],estudo:['Começando','y'],desenv:['Em desenvolvimento','y'],dominado:['Linha dominada','g']};
const tagSt=st=>{const [t,k]=STL[st];return `<span class="tag ${k==='g'?'g':k==='n'?'n':''}" ${k==='y'?'style="color:var(--warn)"':''}>${t}</span>`};
const evT=v=>v==null?'–':(v>0?'+':'')+fmt(v/100,2);
const src=()=>DB?`<p class="sm faint" style="margin-top:10px">Nomes e lances das aberturas: <a href="${esc(DB.meta.url)}" target="_blank" rel="noopener">base de aberturas do Lichess</a> (${esc(DB.meta.license)}, ${DB.meta.count} linhas, coletada em ${esc(DB.meta.fetched)}). Avaliações: Stockfish. A variante é reconhecida pela posição alcançada, inclusive por transposição.</p>`:'';
function view(){
 if(!DB){ensure();return failed?null:`<div class="card empty"><h3>Carregando a base de aberturas…</h3><p>Na primeira vez, cerca de 100 KB. Depois fica guardada para uso offline.</p></div>`}
 if(S.ui.acaFrom){S.ui.acaFrom=false;S.ui.opSel=null}/* estudo aberto pela Academia não vaza para o repertório */
 if(S.ui.opSel)return study(S.ui.opSel);
 const c=S.ui.repCor||'w';const R=repertoire(c);const G=myGames();
 const head=`<div class="chips" style="margin-bottom:14px"><button class="chip" data-rep="w" aria-pressed="${c==='w'}"><span class="side-dot w"></span>Com brancas · ${G.filter(g=>g.me==='w').length}</button><button class="chip" data-rep="b" aria-pressed="${c==='b'}"><span class="side-dot b"></span>Com pretas · ${G.filter(g=>g.me==='b').length}</button></div>`;
 if(!R.rows.length)return head+`<div class="card empty"><h3>Nenhuma abertura reconhecida com esta cor</h3><p>As variantes aparecem quando as partidas chegam a uma posição da base de aberturas.</p></div>`+src();
 const fams=new Map();R.rows.forEach(r=>{const f=fams.get(r.fam)||{fam:r.fam,rows:[],n:0};f.rows.push(r);f.n+=r.n;fams.set(r.fam,f)});
 const F=[...fams.values()].sort((a,b)=>b.n-a.n);
 return head+`<p class="sm mut" style="margin:0 0 12px">${R.known} de ${R.total} partidas com variante reconhecida. Toque numa variante para estudar a linha, ver onde suas partidas saíram dela e treinar.</p>
 <div class="grid g2" style="gap:12px">${F.slice(0,12).map(f=>`<div class="card op-fam"><div class="card-h"><h3>${esc(f.fam)}</h3><span class="sm mut">${f.n} ${f.n>1?'partidas':'partida'}</span></div><ul class="op-list">${f.rows.slice(0,8).map(r=>`<li><button class="lrow" data-op="${esc(r.line.k)}"><span><b>${esc(r.name.includes(':')?r.name.split(':').slice(1).join(':').trim():'Linha principal')}</b><span class="sm faint"> · ${esc(r.eco)} · ${r.n} ${r.n>1?'partidas':'partida'} · ${fmt(r.sc)}% dos pontos${r.ev!=null?` · ${evT(r.ev)} ao sair da abertura`:''}${r.n<MIN.open?' · amostra pequena':''}</span>${r.badDev?`<span class="sm" style="display:block;color:var(--warn)">Você saiu da linha com um lance impreciso em ${r.badDev} de ${r.n}</span>`:''}</span>${tagSt(r.M.st)}</button></li>`).join('')}</ul></div>`).join('')}</div>
 <p class="sm faint" style="margin-top:10px">Resultado numa abertura não mostra, sozinho, que ela é boa ou ruim: depende da força dos adversários, da cor e da qualidade das decisões depois dela. Com menos de ${MIN.open} partidas, trate os números como indício.</p>`+src();
}
function findLine(k){return DB&&DB.byK.get(k)}
function study(k){
 const l=findLine(k);if(!l){S.ui.opSel=null;return view()}
 const c=myc();const R=repertoire(c);const row=R.rows.find(r=>r.name===l.n);const D=depthFor();
 const G=row?row.G:[];const M=mastery(l);const K=kids(l).slice(0,D.alts);
 const chain=[];for(let x=l;x;x=x.parent!=null?DB.lines[x.parent]:null)chain.unshift(x);
 const devs=row?row.devs.filter(x=>x.line===l).slice(0,8):[];const other=row?row.n-(row.LC.get(l)||0):0;
 const exIds=examples(G);
 return `<div class="op-study"><button class="lnk sm" data-op-back>${ico('back','',14)}${S.ui.acaFrom?'Academia de Aberturas':'Repertório'}</button>
  <h2 style="margin:6px 0 2px">${esc(l.n)}</h2><p class="sm mut" style="margin:0 0 12px">${esc(l.e)} · ${Math.ceil(l.u.length/2)} lances na base${row?` · ${row.n} ${row.n>1?'partidas suas':'partida sua'} com ${c==='w'?'brancas':'pretas'}, ${fmt(row.sc)}% dos pontos${row.opp?`, adversários com média ${fmt(row.opp)}`:''}`:''} · ${tagSt(M.st)}</p>
  <div class="op-grid"><div><div class="bstage" id="opbs"><div id="opbd"></div></div><div class="mesa-ctl" id="opctl"></div></div>
  <div class="op-side"><div id="opq" aria-live="polite"></div>
   <details class="sheet" open><summary><b>A linha</b><span class="sm mut">base de aberturas</span></summary><p class="sm op-chain" style="margin:6px 0 0">${(()=>{const N=chain.map(x=>x.n).filter((v,i,a)=>v!==a[i-1]);const sh=N.length>4?[N[0],'…',...N.slice(-2)]:N;return sh.map(v=>v==='…'?'<span class="faint">…</span>':`<span class="tag n">${esc(v)}</span>`).join(' ')})()}</p><p class="op-moves" id="opmv"></p></details>
   ${K.length?`<details class="sheet"${innerWidth>860?' open':''}><summary><b>Continuações conhecidas</b><span class="sm mut">${K.length} na base</span></summary><ul class="op-list">${K.map(x=>`<li><button class="lrow" data-op="${esc(x.k)}"><span>${esc(x.n.split(':').slice(1).join(':').trim()||x.n)}<span class="sm faint"> · ${esc(sanOf(x))}</span></span></button></li>`).join('')}</ul></details>`:''}
   ${devs.length?`<details class="sheet"${innerWidth>860?' open':''}><summary><b>Onde suas partidas saíram da linha</b><span class="sm mut">${devs.length}</span></summary><ul class="op-devs">${devs.map(x=>devRow(x,l)).join('')}</ul></details>`:''}
   ${other>0?`<p class="sm faint" style="margin:0">${other} ${other>1?'partidas suas chegaram':'partida sua chegou'} a outra posição com o mesmo nome.${[...row.LC.keys()].filter(x=>x!==l).slice(0,3).map(x=>` <button class="lnk sm" data-op="${esc(x.k)}">${esc(sanLine(x))}</button>`).join(' ·')}</p>`:''}
   ${mdRefs(l,c)}
   ${exIds.length?`<div class="card" style="padding:14px"><b>Posições das suas partidas nesta abertura</b><p class="sm mut" style="margin:4px 0 8px">${exIds.length} posições da abertura e do começo do meio-jogo, para aplicar em situações novas.</p><button class="btn sm" data-op-ex="${esc(l.k)}">${ico('target')}Resolver</button></div>`:''}
  </div></div>${src()}</div>`;
}
/* etapa 3: partidas de mestres na mesma variante ou família (js/models.js) */
function mdRefs(l,c){if(!LAL.modelsReady)return '';if(!LAL.modelsReady()){if(!LAL.modelsFailed())LAL.modelsLoad().then(()=>{if(S.ui.opSel===l.k)LAL.render()}).catch(()=>{});return ''}
 const L=LAL.modelsForOpening(l.n,l.fam,c);if(!L.length)return '';
 return `<details class="sheet"${innerWidth>860?' open':''}><summary><b>Partidas de mestres nesta abertura</b><span class="sm mut">${L.length}</span></summary>${LAL.modelRefList(L)}</details>`}
function sanLine(x){try{const ch=new Chess();return x.u.map((u,i)=>{const m=ch.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||undefined});return (i%2===0?`${i/2+1}.`:'')+m.san}).join(' ')}catch(e){return x.n}}
function sanOf(x){try{const ch=new Chess();let s='';x.u.forEach((u,i)=>{const m=ch.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||undefined});if(i===x.u.length-1)s=(ch.turn()==='b'?`${Math.ceil(x.u.length/2)}.`:`${Math.ceil(x.u.length/2)}…`)+m.san});return s}catch(e){return ''}}
function devRow(x,l){const g=x.g,d=x.d;
 const who=d.mine?`Você jogou ${esc(d.san)}`:`O adversário jogou ${esc(d.san)}`;
 const bk=(d.alts||[]).slice(0,3).map(u=>LAL.uciSan(d.fen,u)).filter(Boolean);
 const eng=x.best?LAL.uciSan(d.fen,x.best):null;
 return `<li><span class="sm"><b>Lance ${d.full}</b> · ${who}, um lance fora da base.${d.mine&&x.drop!=null?` ${x.drop>=10?`<span style="color:var(--warn)">A chance de vencer caiu ${fmt(x.drop)} pontos.</span>`:'Sem perda relevante.'}`:''}</span>
  <span class="sm faint" style="display:block">${bk.length?`Base: ${esc(bk.join(', '))}`:'A base não continua daqui'}${eng?` · Motor: ${esc(eng)}`:''} · <a href="#partida/${keyOf(g.key)}/${d.i}">ver na partida de ${fdate(g.ts)}</a></span></li>`}
function examples(G){if(!LAL.learnBank||!G.length)return[];const keys=new Set(G.map(g=>g.key));const cnt={};
 return LAL.learnBank().filter(p=>keys.has(p.g.key)&&(p.o.ph==='o'||p.o.i<30)).filter(p=>(cnt[p.g.key]=(cnt[p.g.key]||0)+1)<=2).slice(0,8).map(p=>p.id)}

/* ---------- treino da linha e exploração no tabuleiro ---------- */
const OP={l:null,i:0,mode:'ver',B:null,miss:0,clean:true,msg:null,ex:null,eng:null};
function setup(){
 const k=S.ui.opSel;const l=findLine(k);if(!l||!$('#opbd'))return;
 if(OP.l!==l)Object.assign(OP,{l,i:0,mode:'ver',miss:0,clean:true,msg:null,ex:null});
 const me=myc();
 OP.B=new LAL.Board($('#opbd'),{interactive:true,flip:me==='b',label:'Tabuleiro da linha de abertura',onMove:u=>onMove(u),onSwipe:d=>{if(OP.mode==='ver'){OP.i=Math.max(0,Math.min(lineLen(),OP.i+(d==='next'?1:-1)));draw()}}});
 draw();
}
const $=s=>document.querySelector(s);
const lineLen=()=>Math.min(OP.l.u.length,depthFor().plies);
function fenAt(n){const ch=new Chess();for(let j=0;j<n;j++){const u=OP.l.u[j];ch.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||undefined})}return ch}
function draw(){
 const l=OP.l;if(!l||!$('#opbd'))return;const me=myc();const N=lineLen();
 const mv=$('#opmv');if(mv){const ch=new Chess();mv.innerHTML=l.u.slice(0,N).map((u,j)=>{const m=ch.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||undefined});return `${j%2===0?`<span class="no">${j/2+1}.</span>`:''}<button class="${j===OP.i-1&&OP.mode==='ver'?'on':''}" data-op-ply="${j+1}" title="${esc(m.san)}">${esc(moveWords(m))}</button>`}).join(' ')+(l.u.length>N?(x=>` <span class="sm faint">(${x?`+${x} ${x>1?'lances':'lance'}`:'+1 resposta'} para níveis mais altos)</span>`)(Math.ceil(l.u.length/2)-Math.ceil(N/2)):'')}
 const ctl=$('#opctl'),q=$('#opq');
 if(OP.mode==='explorar'){const X=OP.ex;const f=X.i?X.line[X.i-1].fen:X.f0;const lm=X.i?X.line[X.i-1].u:null;
  OP.B.set({fen:f,last:lm?[lm.slice(0,2),lm.slice(2,4)]:[],arrows:[],interactive:true,color:'both',badges:[]});
  q.innerHTML=LAL.bubble({mood:'pensa',title:'Experimentar',text:'Mova as peças dos dois lados para testar uma alternativa. O motor avalia cada posição.',actions:'<span class="sm mut" id="opev">Avaliando…</span>'});
  ctl.innerHTML=`<div class="ctl-g"><button class="icon-btn" data-op-x="undo" aria-label="Desfazer" ${X.i?'':'disabled'}>↶</button><button class="icon-btn" data-op-x="redo" aria-label="Refazer" ${X.i<X.line.length?'':'disabled'}>↷</button></div><button class="btn pri" data-op-x="back">Voltar ao ponto de decisão</button>`;
  evalHere(f,me);return}
 if(OP.mode==='treino'){const ch=fenAt(OP.i);const myTurn=ch.turn()===me;const done=OP.i>=N;const lm=OP.i?OP.l.u[OP.i-1]:null;
  OP.B.set({fen:ch.fen(),last:lm?[lm.slice(0,2),lm.slice(2,4)]:[],arrows:OP.miss>=2&&!done?[[OP.l.u[OP.i],'g']]:[],interactive:myTurn&&!done,color:me,badges:OP.bad?[[OP.bad.slice(2,4),'no']]:[]});
  const prog=`Lance ${Math.ceil((OP.i+1)/2)} de ${Math.ceil(N/2)}`;
  if(done&&!OP.saved){OP.saved=true;saveRun(OP.l,OP.clean,N)}
  if(done){q.innerHTML=LAL.bubble({mood:OP.clean?'comemora':'incentiva',title:OP.clean?'Linha completa sem erros':'Linha completa',text:OP.clean?'Repita em outro dia para fixar: a linha conta como dominada depois de duas vezes sem erros, em dias diferentes.':'Você precisou de ajuda em algum ponto. Repita a linha para fixar.'})}
  else q.innerHTML=LAL.bubble({mood:OP.msg?OP.msg.mood:'apresenta',title:prog,text:OP.msg?OP.msg.t:'Jogue o lance da linha com as suas peças. O adversário responde sozinho.'});
  ctl.innerHTML=done?`<button class="btn ghost sm" data-op-mode="ver">Ver a linha</button><button class="btn pri" data-op-mode="treino">Treinar de novo</button>`:`<button class="btn ghost sm" data-op-mode="ver">Sair do treino</button><button class="icon-btn" data-op-mode="explorar" aria-label="Experimentar uma alternativa aqui" title="Experimentar uma alternativa">${ico('target')}</button>`;
  if(!done&&!myTurn){clearTimeout(OP.t);OP.t=setTimeout(()=>{if(OP.mode==='treino'&&OP.i<N){OP.i++;OP.bad=null;draw()}},450)}
  return}
 /* ver a linha */
 const ch=fenAt(Math.min(OP.i,N));const lm=OP.i?OP.l.u[OP.i-1]:null;
 OP.B.set({fen:ch.fen(),last:lm?[lm.slice(0,2),lm.slice(2,4)]:[],arrows:OP.i<N?[[OP.l.u[OP.i],'b']]:[],interactive:false,badges:[]});
 const M=mastery(l);
 q.innerHTML=LAL.bubble({mood:'explica',title:OP.i?`Lance ${Math.ceil(OP.i/2)}${OP.i%2?'':'…'}`:'Posição inicial',text:OP.i===0?`Esta é a sequência da base para “${l.n}”${l.u.length>N?`, até a profundidade indicada para o seu nível`:''}. A seta mostra o próximo lance. Depois, treine jogando o seu lado.`:LAL.plyText(fenAt(OP.i-1).fen(),OP.l.u[OP.i-1],fenAt(OP.i-1).turn()===me)});
 ctl.innerHTML=`<div class="ctl-g"><button class="icon-btn" data-op-nav="first" aria-label="Início">${ico('first')}</button><button class="icon-btn" data-op-nav="prev" aria-label="Lance anterior" ${OP.i?'':'disabled'}>${ico('prev')}</button><button class="icon-btn" data-op-nav="next" aria-label="Próximo lance" ${OP.i<N?'':'disabled'}>${ico('next')}</button></div><button class="icon-btn" data-op-mode="explorar" aria-label="Experimentar uma alternativa nesta posição" title="Experimentar">${ico('target')}</button><button class="btn pri" data-op-mode="treino">${M.runs?'Treinar de novo':'Treinar a linha'}</button>`;
}
async function evalHere(f,me){clearTimeout(OP.et);OP.et=setTimeout(async()=>{try{OP.eng=OP.eng||new LAL.Engine();await OP.eng.ready;const e=await LAL.evalPos(OP.eng,f,12);const el=$('#opev');if(el&&OP.mode==='explorar')el.outerHTML=`<span id="opev" class="sm">${LAL.posText(f,e,me)} <span class="faint">(motor)</span></span>`}catch(err){const el=$('#opev');if(el)el.textContent='Não foi possível avaliar agora.'}},150)}
function onMove(u){
 if(OP.mode==='explorar'){const X=OP.ex;X.line=X.line.slice(0,X.i);X.line.push({u,fen:OP.B.fen});X.i++;draw();return}
 if(OP.mode!=='treino')return;const want=OP.l.u[OP.i];
 if(u===want||u.slice(0,4)===want.slice(0,4)){OP.i++;OP.bad=null;OP.msg={mood:'comemora',t:OP.miss?'Isso. Continue.':'Certo, é o lance da linha.'};OP.miss=0;draw();return}
 OP.miss++;OP.clean=false;OP.bad=u;
 const fen=fenAt(OP.i).fen();const alt=DB.lines.find(x=>x.u.length===OP.i+1&&x.us.startsWith(OP.l.u.slice(0,OP.i).join(' '))&&x.u[OP.i]===u);
 OP.msg={mood:OP.miss>=2?'explica':'pensa',t:(alt?`Esse lance também está na base (${alt.n.split(':').slice(1).join(':').trim()||alt.n}), mas não é o desta linha. `:'Esse não é o lance desta linha. ')+(OP.miss>=2?'A seta mostra o lance da linha. Se quiser ver o que acontece com o seu lance, use “Experimentar”.':'Tente de novo: pense no que a posição pede.')};
 draw();setTimeout(()=>{if(OP.mode==='treino'&&OP.bad===u){OP.bad=null;draw()}},900);
}
document.addEventListener('click',e=>{
 const o=e.target.closest('[data-op]');if(o&&(o.dataset.opFrom==='academia'||S.ui.acaFrom&&S.route.v==='treino')){/* Academia de Aberturas: abre o estudo dentro do Treino, sem mexer na aba de repertório */
  S.ui.acaFrom=true;S.ui.acaCor=o.dataset.opc?(o.dataset.opc==='b'?'b':'w'):(S.ui.acaCor||'w');S.ui.opSel=o.dataset.op;OP.l=null;S.ui.tsub='aberturas';if(S.route.v!=='treino')LAL.go('treino');else{LAL.render();window.scrollTo(0,0)}return}
 if(o){if(S.ui.acaFrom){S.ui.acaFrom=false}if(o.dataset.opc)S.ui.repCor=o.dataset.opc;S.ui.opSel=o.dataset.op;OP.l=null;if(S.route.v!=='analise'){S.ui.sub='aberturas';LAL.go('analise')}else{LAL.render();window.scrollTo(0,0)}return}
 if(e.target.closest('[data-op-retry]')){failed=false;load().then(()=>LAL.render()).catch(()=>{LAL.toast&&LAL.toast('A base de aberturas não carregou. Verifique a conexão.')});return}
 if(e.target.closest('[data-op-back]')){S.ui.opSel=null;S.ui.acaFrom=false;LAL.render();return}
 const pl=e.target.closest('[data-op-ply]');if(pl){OP.mode='ver';OP.i=+pl.dataset.opPly;draw();return}
 const nv=e.target.closest('[data-op-nav]');if(nv){const t=nv.dataset.opNav,N=lineLen();OP.i=t==='first'?0:t==='prev'?Math.max(0,OP.i-1):Math.min(N,OP.i+1);draw();return}
 const md=e.target.closest('[data-op-mode]');if(md){const m=md.dataset.opMode;
  if(m==='treino'){clearTimeout(OP.t);Object.assign(OP,{mode:'treino',i:0,miss:0,clean:true,msg:null,bad:null,saved:false})}
  else if(m==='explorar'){OP.back={mode:OP.mode,i:OP.i};OP.ex={f0:fenAt(Math.min(OP.i,lineLen())).fen(),line:[],i:0};OP.mode='explorar'}
  else OP.mode='ver';draw();return}
 const x=e.target.closest('[data-op-x]');if(x&&OP.ex){const t=x.dataset.opX;if(t==='undo')OP.ex.i=Math.max(0,OP.ex.i-1);else if(t==='redo')OP.ex.i=Math.min(OP.ex.line.length,OP.ex.i+1);else{const b=OP.back||{mode:'ver',i:0};OP.mode=b.mode;OP.i=b.i;OP.ex=null;clearTimeout(OP.et);try{OP.eng&&OP.eng.kill&&OP.eng.kill()}catch(err){}OP.eng=null}draw();return}
 const ex=e.target.closest('[data-op-ex]');if(ex){const l=findLine(ex.dataset.opEx);const R=repertoire(myc());const row=R.rows.find(r=>r.name===l.n);const ids=examples(row?row.G:[]);if(ids.length){LAL.startConceptSet('abe_repert',ids,'Abertura · '+(l.n.split(':')[0]));LAL.go('treino')}return}
});

/* repertório mais frequente: usado pela trilha */
function topLine(c){if(!DB)return null;const R=repertoire(c);return R.rows[0]||null}
Object.assign(LAL,{openingsFailed:()=>failed,openingsLoad:load,openingsReady:ready,recognizeOpening:recognize,repertoireView:view,repertoire,openingSetup:setup,openingStudy:study,moveWords,openingKey:hkey,openingMastery:mastery,topLine,openingsMeta:()=>DB&&DB.meta,_op:OP,_opdb:()=>DB});
}
