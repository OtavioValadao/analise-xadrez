'use strict';
/* Lance a Lance · partidas de referência (núcleo de aprendizado, etapa 3)
   Fonte: brianerdelyi/ChessPGN (CC0), convertida por tools/build-models.js em data/models.json: partidas dos livros
   "My 60 Memorable Games" (Fischer) e "The Life and Games of Mikhail Tal" (Tal). Só lances e cabeçalhos: os
   comentários dos livros não fazem parte da fonte. Nada é completado: campo ausente na fonte fica ausente.
   - por que esta partida para você: relação real com o seu repertório (mesma variante ou família, pela posição) e
     com a fase em que o diagnóstico pede atenção; fatos tirados dos próprios lances (roques, troca de damas, final);
   - acompanhar lance a lance, com o lance da partida, a base de aberturas e o motor sempre identificados;
   - adivinhar os lances do mestre depois da teoria; nas diferenças, comparação opcional com o motor. */
{
const {S,esc,fmt,ico,kvU}=LAL;
const $=s=>document.querySelector(s);

/* ---------- base ---------- */
let DB=null,loading=null,failed=false;
function load(){
 if(DB)return Promise.resolve(DB);
 if(!loading)loading=fetch('data/models.json').then(r=>{if(!r.ok)throw new Error('HTTP '+r.status);return r.json()}).then(j=>{
  const books=new Map(j.books.map(b=>[b.id,b]));
  const games=j.games.map(g=>({...g,u:g.u.split(' '),B:books.get(g.bk),year:g.h.Date?+g.h.Date.slice(0,4)||null:null,fam:g.f.op?g.f.op.split(':')[0]:null}));
  DB={meta:{source:j.source,url:j.url,license:j.license,fetched:j.fetched,rev:j.rev,count:j.count,note:j.note},books,games,byId:new Map(games.map(g=>[g.id,g]))};failed=false;return DB})
  .catch(e=>{loading=null;failed=true;throw e});
 return loading;
}
function ensure(){if(!DB&&!loading&&!failed)load().then(()=>LAL.render()).catch(()=>LAL.render());if(LAL.openingsReady&&!LAL.openingsReady())LAL.openingsLoad().then(()=>LAL.render()).catch(()=>{})}

/* ---------- textos de identificação ---------- */
const short=n=>{if(!n)return '?';const p=n.trim().split(/\s+/);return p[p.length-1]};
const title=g=>`${short(g.h.White)} – ${short(g.h.Black)}`;
const resTxt=r=>r==='1-0'?'1–0':r==='0-1'?'0–1':r==='1/2-1/2'?'½–½':'';
const master=g=>g.B.short;
const sideW=g=>g.side==='w'?'brancas':'pretas';
function metaLine(g){const H=g.h;return [H.Event,H.Site,H.Date?H.Date.replace(/\.\?\?/g,'').split('.').reverse().join('/'):null,H.Round?`rodada ${H.Round}`:null].filter(Boolean).map(esc).join(' · ')}
const srcLine=g=>DB?`Do livro <i>${esc(g.B.title)}</i> (${esc(g.B.author)}, ${esc(g.B.pub)}). Lances e cabeçalhos: <a href="${esc(DB.meta.url)}" target="_blank" rel="noopener">${esc(DB.meta.source)}</a> (${esc(DB.meta.license)}, coletada em ${esc(DB.meta.fetched)}). Os comentários do livro não estão incluídos.`:'';

/* ---------- fatos tirados dos lances ---------- */
function facts(g){const f=g.f;const L=[];
 if(f.op)L.push(`Abertura: ${f.op}${f.out?`; segue a base de aberturas até o lance ${Math.ceil(f.out/2)}`:''}.`);
 if(f.opp)L.push(`Roques em lados opostos (brancas: ${f.cas.w}, pretas: ${f.cas.b}).`);
 else if(f.cas.w||f.cas.b)L.push(`Roque ${[f.cas.w&&`das brancas: ${f.cas.w}`,f.cas.b&&`das pretas: ${f.cas.b}`].filter(Boolean).join('; ')}${!f.cas.w?'; as brancas não rocaram':!f.cas.b?'; as pretas não rocaram':''}.`);
 if(f.qOff)L.push(`Damas fora do tabuleiro a partir do lance ${f.qOff}.`);
 if(f.endAt)L.push(`Chega à fase de final no lance ${f.endAt} (pelo critério de material do app) e vai até o lance ${f.moves}.`);
 if(f.mate)L.push('Termina em xeque-mate no tabuleiro.');
 L.push(`${f.moves} lances · resultado ${resTxt(g.h.Result)||'não informado'}.`);return L}

/* ---------- relação com você (só com dados reais) ---------- */
function myRep(){const out=[];if(!LAL.openingsReady||!LAL.openingsReady())return out;for(const c of ['w','b'])for(const r of LAL.repertoire(c).rows)out.push({c,name:r.name,fam:r.fam,n:r.n});return out}
function finNeed(){try{const P=LAL.learnPhases?LAL.learnPhases():[];const f=P.find(x=>x.k==='fin');return f&&(f.status==='precisa'||f.status==='atencao')}catch(e){return false}}
function relations(g,R,fin){const L=[];let sc=0;const f=g.f;
 const ex=R.filter(r=>r.name===f.op).sort((a,b)=>(b.c===g.side)-(a.c===g.side)||b.n-a.n)[0];
 if(ex){const same=ex.c===g.side;sc+=same?6:4;L.push(`Mesma variante que você jogou em ${ex.n} ${ex.n>1?'partidas':'partida'} com as ${ex.c==='w'?'brancas':'pretas'} (${f.op}). ${same?`${master(g)} joga do mesmo lado que você.`:`${master(g)} joga do outro lado: você vê o plano de quem enfrenta a sua escolha.`}`)}
 else{const fm=R.filter(r=>r.fam===g.fam).sort((a,b)=>(b.c===g.side)-(a.c===g.side)||b.n-a.n)[0];
  if(fm){sc+=fm.c===g.side?3:2;L.push(`Mesma família de abertura que você jogou com as ${fm.c==='w'?'brancas':'pretas'} (${g.fam}), em outra variante.`)}}
 if(fin&&f.endAt){sc+=2;L.push(`O diagnóstico pede atenção aos finais, e esta partida chega à fase de final no lance ${f.endAt}.`)}
 return {sc,L}}
function runsOf(id){return (S.mod&&S.mod[id]&&S.mod[id].runs)||[]}
function suggest(){if(!DB)return null;const R=myRep(),fin=finNeed();const dk=Math.floor(Date.now()/864e5);let best=null;
 for(const g of DB.games){const r=relations(g,R,fin);const seen=runsOf(g.id).length;const tie=((dk*31+g.id.length*7+g.ix*13)%97)/97;const s=r.sc+(seen?-3:0)+tie;if(!best||s>best.s)best={g,s,L:r.L,seen}}
 if(best&&!best.L.length)best.L=['Não há relação direta com as suas aberturas analisadas. Esta foi escolhida para variar, entre as que você ainda não estudou.'];
 return best}

/* ---------- lista ---------- */
const FIL=[['todas','Todas'],['sua','Nas suas aberturas'],['fis60','Fischer'],['tal','Tal'],['final','Chegam ao final'],['roques','Roques opostos']];
function statusTag(id){const r=runsOf(id);if(!r.length)return '<span class="tag n">Não estudada</span>';const l=r[r.length-1];return `<span class="tag g">${l.hit} de ${l.n} iguais</span>`}
function row(g,why){return `<li><button class="lrow" data-mod="${esc(g.id)}"><span><b>${esc(title(g))}</b> <span class="sm faint">${esc(resTxt(g.h.Result))}${g.year?` · ${g.year}`:''}${g.h.Event?` · ${esc(g.h.Event)}`:''}</span><span class="sm mut" style="display:block">${esc(g.f.op||'Abertura não reconhecida')} · ${g.f.moves} lances</span>${why?`<span class="sm" style="display:block;color:var(--accink)">${esc(why)}</span>`:''}</span>${statusTag(g.id)}</button></li>`}
function list(){
 if(!DB){ensure();return failed?`<div class="card empty"><h3>As partidas de referência não carregaram</h3><p>Verifique a conexão e tente de novo.</p><button class="btn" data-mod-retry>Tentar de novo</button></div>`:`<div class="card empty"><h3>Carregando as partidas de referência…</h3><p>Na primeira vez, cerca de 40 KB. Depois ficam guardadas para uso offline.</p></div>`}
 if(S.ui.modSel&&DB.byId.has(S.ui.modSel))return study(DB.byId.get(S.ui.modSel));
 const R=myRep(),fin=finNeed();const F=S.ui.modF||'todas';const sg=suggest();
 let G=DB.games.map(g=>({g,r:relations(g,R,fin)}));
 if(F==='sua')G=G.filter(x=>x.r.sc>=2&&x.r.L.some(t=>/variante|família/.test(t)));else if(F==='fis60'||F==='tal')G=G.filter(x=>x.g.bk===F);else if(F==='final')G=G.filter(x=>x.g.f.endAt);else if(F==='roques')G=G.filter(x=>x.g.f.opp);
 G.sort((a,b)=>b.r.sc-a.r.sc||(a.g.year||0)-(b.g.year||0));const N=S.ui.modN||30;
 return `${sg?`<div class="card learn-main" style="margin-bottom:14px">${LAL.bubble({mood:'apresenta',title:'Partida sugerida para você',text:`${title(sg.g)}, ${sg.g.year||''}. ${sg.L.join(' ')}`,actions:`<button class="btn pri" data-mod="${esc(sg.g.id)}">Estudar a partida</button>`})}</div>`:''}
 <div class="chips" style="margin-bottom:12px">${FIL.map(([k,n])=>`<button class="chip" data-modf="${k}" aria-pressed="${F===k}">${n}</button>`).join('')}</div>
 ${G.length?`<div class="card" style="padding:8px"><ul class="op-list">${G.slice(0,N).map(x=>row(x.g,x.r.L[0]&&x.r.sc>=2?(x.r.L[0].match(/^.*?\.(?=\s|$)/)||[x.r.L[0]])[0]:'')).join('')}</ul>${G.length>N?`<button class="btn ghost sm" data-modmore style="margin:6px 8px">Mostrar mais (${G.length-N})</button>`:''}</div>`:`<div class="card empty"><h3>Nenhuma partida com este filtro</h3><p>${F==='sua'?'Nenhuma partida da coleção chega às variantes ou famílias que você jogou.':'Tente outro filtro.'}</p></div>`}
 <p class="sm faint" style="margin-top:10px">${DB.meta.count} partidas de ${[...DB.books.values()].map(b=>`<i>${esc(b.title)}</i> (${esc(b.author)})`).join(' e ')}. Fonte: <a href="${esc(DB.meta.url)}" target="_blank" rel="noopener">${esc(DB.meta.source)}</a>, ${esc(DB.meta.license)}, coletada em ${esc(DB.meta.fetched)}. ${esc(DB.meta.note)} Como só há dois autores, de 1953 a 1967, a coleção não cobre todas as aberturas.</p>`;
}

/* ---------- estudo de uma partida ---------- */
function study(g){
 const R=myRep(),rel=relations(g,R,finNeed());const runs=runsOf(g.id);
 return `<div class="op-study md-study"><button class="lnk sm" data-mod-back>${ico('back','',14)}Partidas de referência</button>
  <h2 style="margin:6px 0 2px">${esc(g.h.White||'?')} – ${esc(g.h.Black||'?')} <span class="mut">${esc(resTxt(g.h.Result))}</span></h2>
  <p class="sm mut" style="margin:0 0 12px">${metaLine(g)}${metaLine(g)?' · ':''}${esc(master(g))} com as ${sideW(g)}</p>
  <div class="op-grid"><div><div class="bstage"><div id="mdbd"></div></div><div class="mesa-ctl" id="mdctl"></div></div>
  <div class="op-side"><div id="mdq" aria-live="polite"></div>
   <details class="sheet" open><summary><b>Por que esta partida</b></summary><div class="md-why">${rel.L.length?`<p class="sm" style="margin:0 0 8px"><b>Para você:</b> ${esc(rel.L.join(' '))}</p>`:''}<ul class="sm">${facts(g).map(t=>`<li>${esc(t)}</li>`).join('')}</ul><p class="sm faint" style="margin:6px 0 0">Os fatos acima são calculados a partir dos lances. Nenhum comentário do livro é reproduzido.</p></div></details>
   <details class="sheet"${innerWidth>860?' open':''}><summary><b>Lances da partida</b><span class="sm mut">${g.f.moves}</span></summary><p class="op-moves" id="mdmv"></p></details>
   ${runs.length?`<p class="sm mut" style="margin:0">Você já tentou adivinhar ${runs.length} ${runs.length>1?'vezes':'vez'}: última, ${runs[runs.length-1].hit} de ${runs[runs.length-1].n} lances iguais aos de ${esc(master(g))}.</p>`:''}
  </div></div><p class="sm faint" style="margin-top:10px">${srcLine(g)}</p></div>`;
}

/* ---------- tabuleiro: acompanhar e adivinhar ---------- */
const MD={g:null,i:0,mode:'ver',B:null,tries:0,res:null,hit:0,n:0,K:0,start:0,msg:null,eng:null,saved:false};
function lvl(){try{return LAL.learnLevel().mei.lv}catch(e){return 1}}
function fenAt(n){const ch=new Chess();for(let j=0;j<n;j++){const u=MD.g.u[j];ch.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||undefined})}return ch}
function setup(){
 if(!DB||!S.ui.modSel||!$('#mdbd'))return;const g=DB.byId.get(S.ui.modSel);if(!g)return;
 if(MD.g!==g)Object.assign(MD,{g,i:0,mode:'ver',tries:0,res:null,msg:null});
 MD.B=new LAL.Board($('#mdbd'),{interactive:true,flip:g.side==='b',label:'Tabuleiro da partida de referência',onMove:u=>onMove(u),onSwipe:d=>{if(MD.mode==='ver'){MD.i=Math.max(0,Math.min(g.u.length,MD.i+(d==='next'?1:-1)));draw()}}});
 draw();
}
function startPly(g){let s=Math.max(g.f.out||0,6);if(s>=g.u.length)s=Math.max(0,g.u.length-2);const t=s%2===0?'w':'b';if(t!==g.side)s++;return s}
function movesHTML(){const g=MD.g;const ch=new Chess();const lim=MD.mode==='adiv'?MD.i:g.u.length;
 return g.u.slice(0,lim).map((u,j)=>{const m=ch.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||undefined});return `${j%2===0?`<span class="no">${j/2+1}.</span>`:''}<button class="${j===MD.i-1&&MD.mode==='ver'?'on':''}${j<(g.f.out||0)?' bk':''}" data-md-ply="${j+1}" title="${esc(m.san)}">${esc(LAL.wordsOn()?LAL.moveWords(m):m.san)}</button>`}).join(' ')+(MD.mode==='adiv'&&lim<g.u.length?' <span class="sm faint">…</span>':'')}
function draw(){
 const g=MD.g;if(!g||!$('#mdbd'))return;const mv=$('#mdmv');if(mv)mv.innerHTML=movesHTML();
 const q=$('#mdq'),ctl=$('#mdctl');const who=master(g);
 if(MD.mode==='adiv'){const ch=fenAt(MD.i);const done=MD.i>=g.u.length||MD.n>=MD.K&&ch.turn()===g.side;const myTurn=ch.turn()===g.side&&!done;const lm=MD.i?g.u[MD.i-1]:null;
  const rv=MD.res&&MD.res.reveal;
  MD.B.set({fen:rv?MD.res.fen:ch.fen(),last:rv?[]:lm?[lm.slice(0,2),lm.slice(2,4)]:[],arrows:rv?[[MD.res.played,'g']]:[],interactive:myTurn&&!rv,color:g.side,badges:MD.bad?[[MD.bad.slice(2,4),'no']]:[]});
  if(done){if(!MD.saved){MD.saved=true;S.mod=S.mod||{};const R=S.mod[g.id]||{runs:[]};R.runs.push({t:Date.now(),n:MD.n,hit:MD.hit,from:MD.start});R.runs=R.runs.slice(-20);S.mod[g.id]=R;kvU('mod',S.mod)}
   q.innerHTML=LAL.bubble({mood:MD.hit>=MD.n*.6?'comemora':'incentiva',title:`${MD.hit} de ${MD.n} lances iguais aos de ${who}`,text:`Coincidir com o lance do mestre não é o único jeito certo: nas diferenças, a comparação com o motor mostra se o seu lance também era bom. Repita outro dia ou continue acompanhando a partida até o fim.`});
   ctl.innerHTML=`<button class="btn ghost sm" data-md-mode="ver">Acompanhar a partida</button><button class="btn pri" data-md-mode="adiv">Tentar de novo</button>`;return}
  if(rv){const r=MD.res;q.innerHTML=LAL.bubble({mood:'explica',title:`Na partida, ${who} jogou ${LAL.wordsOf(r.fen,r.san)}`,text:`Você jogou ${LAL.wordsOf(r.fen,r.mine)}. ${LAL.plyText(r.fen,r.played,false,who)}`,actions:`<span class="sm mut" id="mdev"></span>`});
   ctl.innerHTML=`<button class="btn ghost sm" data-md-cmp>Comparar com o motor</button><button class="btn pri" data-md-next>Continuar</button>`;return}
  q.innerHTML=LAL.bubble({mood:MD.msg?MD.msg.mood:'apresenta',title:`Lance ${Math.ceil((MD.i+1)/2)} · ${MD.n} de ${MD.K}`,text:MD.msg?MD.msg.t:`Qual lance ${who} jogou aqui? Jogue com as ${sideW(g)}; o adversário responde com o lance da partida.`});
  ctl.innerHTML=`<span class="sm mut">${MD.hit} iguais até agora</span><button class="btn ghost sm" data-md-mode="ver">Parar</button>`;
  if(!myTurn){clearTimeout(MD.t);MD.t=setTimeout(()=>{if(MD.mode==='adiv'&&!MD.res&&MD.i<g.u.length&&fenAt(MD.i).turn()!==g.side){MD.i++;MD.bad=null;draw()}},450)}
  return}
 /* acompanhar */
 const ch=fenAt(MD.i);const lm=MD.i?g.u[MD.i-1]:null;
 MD.B.set({fen:ch.fen(),last:lm?[lm.slice(0,2),lm.slice(2,4)]:[],arrows:[],interactive:false,badges:[]});
 let t;if(MD.i===0)t=`${g.h.White||'?'} contra ${g.h.Black||'?'}. Acompanhe lance a lance ou tente adivinhar os lances de ${who} a partir do lance ${Math.ceil((startPly(g)+1)/2)}, depois da teoria.`;
 else{const pf=fenAt(MD.i-1);const mover=pf.turn()==='w'?short(g.h.White):short(g.h.Black);t=LAL.plyText(pf.fen(),lm,false,mover);if(MD.i===g.f.opPly&&g.f.op)t+=` Posição da base de aberturas: ${g.f.op}.`;if(MD.i===g.f.out)t+=' Último lance que segue a base de aberturas.';if(MD.i===g.u.length)t+=` Fim da partida: ${resTxt(g.h.Result)}.`}
 q.innerHTML=LAL.bubble({mood:'explica',title:MD.i?`Lance ${Math.ceil(MD.i/2)}${MD.i%2?'':'…'} · lance da partida`:'Início',text:t});
 ctl.innerHTML=`<div class="ctl-g"><button class="icon-btn" data-md-nav="first" aria-label="Início">${ico('first')}</button><button class="icon-btn" data-md-nav="prev" aria-label="Lance anterior" ${MD.i?'':'disabled'}>${ico('prev')}</button><button class="icon-btn" data-md-nav="next" aria-label="Próximo lance" ${MD.i<g.u.length?'':'disabled'}>${ico('next')}</button><button class="icon-btn" data-md-nav="last" aria-label="Fim">${ico('last')}</button></div><button class="btn pri" data-md-mode="adiv">Adivinhar os lances</button>`;
}
function onMove(u){
 const g=MD.g;if(MD.mode!=='adiv'||MD.res)return;const want=g.u[MD.i];const fen=fenAt(MD.i).fen();
 if(u===want||u.slice(0,4)===want.slice(0,4)&&!want[4]){MD.hit++;MD.n++;MD.i++;MD.tries=0;MD.bad=null;MD.msg={mood:'comemora',t:`Isso: foi o lance de ${master(g)}.`};draw();return}
 MD.tries++;const allow=lvl()===0?2:1;
 if(MD.tries<allow){MD.bad=u;MD.msg={mood:'pensa',t:'Não foi o lance da partida. Tente mais uma vez.'};draw();setTimeout(()=>{if(MD.bad===u){MD.bad=null;draw()}},900);return}
 MD.n++;MD.tries=0;MD.bad=null;MD.res={reveal:true,fen,played:want,san:LAL.uciSan(fen,want),mine:LAL.uciSan(fen,u)||u,u};MD.msg=null;draw();
}
async function compare(){const r=MD.res;if(!r)return;const el=$('#mdev');if(el)el.textContent='Avaliando os dois lances…';
 try{MD.eng=MD.eng||new LAL.Engine();await MD.eng.ready;const side=MD.g.side;const after=u=>{const c=new Chess(r.fen);c.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||undefined});return c.fen()};
  const a=await LAL.evalPos(MD.eng,after(r.u),12),b=await LAL.evalPos(MD.eng,after(r.played),12);
  const v=e=>{const cp=e.mate!=null?(e.mate>0?1:-1)*10000:(e.cp||0);return side==='w'?cp:-cp};const fx=x=>Math.abs(x)>=9000?(x>0?'mate a favor':'mate contra'):(x>0?'+':'')+fmt(x/100,1);
  const va=v(a),vb=v(b);const d=vb-va;
  const s=Math.abs(d)<30?'Pelo motor, os dois lances têm avaliação parecida.':d>0?`Pelo motor, o lance de ${master(MD.g)} é avaliado como melhor.`:'Pelo motor, o seu lance tem avaliação melhor. O motor não sabe o que o jogador pretendia, e a diferença pode ser pequena.';
  const e2=$('#mdev');if(e2&&MD.res===r)e2.textContent=`${s} Seu lance: ${fx(va)}; lance da partida: ${fx(vb)} (Stockfish, profundidade 12, do ponto de vista das ${sideW(MD.g)}).`}
 catch(err){const e2=$('#mdev');if(e2)e2.textContent='Não foi possível avaliar agora. Nada foi registrado.'}}
function stopEngine(){try{MD.eng&&MD.eng.kill&&MD.eng.kill()}catch(e){}MD.eng=null}
document.addEventListener('click',e=>{
 const m=e.target.closest('[data-mod]');if(m){S.ui.modSel=m.dataset.mod;MD.g=null;if(S.route.v!=='treino'||S.ui.tsub!=='mestres'){S.ui.tsub='mestres';LAL.resetTrainer&&LAL.resetTrainer();LAL.go('treino')}else{LAL.render();window.scrollTo(0,0)}return}
 if(e.target.closest('[data-mod-back]')){S.ui.modSel=null;stopEngine();LAL.render();return}
 if(e.target.closest('[data-mod-retry]')){failed=false;load().then(()=>LAL.render()).catch(()=>LAL.toast&&LAL.toast('As partidas de referência não carregaram. Verifique a conexão.'));return}
 const f=e.target.closest('[data-modf]');if(f){S.ui.modF=f.dataset.modf;S.ui.modN=30;LAL.render();return}
 if(e.target.closest('[data-modmore]')){S.ui.modN=(S.ui.modN||30)+30;LAL.render();return}
 if(!MD.g)return;
 const p=e.target.closest('[data-md-ply]');if(p&&MD.mode==='ver'){MD.i=+p.dataset.mdPly;draw();return}
 const n=e.target.closest('[data-md-nav]');if(n){const t=n.dataset.mdNav,L=MD.g.u.length;MD.i=t==='first'?0:t==='last'?L:t==='prev'?Math.max(0,MD.i-1):Math.min(L,MD.i+1);draw();return}
 const md=e.target.closest('[data-md-mode]');if(md){clearTimeout(MD.t);if(md.dataset.mdMode==='adiv'){const s=startPly(MD.g);Object.assign(MD,{mode:'adiv',i:s,start:s,hit:0,n:0,K:[8,12,20][lvl()],tries:0,res:null,msg:null,bad:null,saved:false})}else{Object.assign(MD,{mode:'ver',res:null,msg:null,bad:null});stopEngine()}draw();return}
 if(e.target.closest('[data-md-next]')&&MD.res){MD.i++;MD.res=null;MD.msg=null;draw();return}
 if(e.target.closest('[data-md-cmp]')&&MD.res){compare();return}
});

/* partidas ligadas a uma variante (estudo da variante, js/openings.js) e à fase de final (trilha) */
function forOpening(name,fam,c){if(!DB)return[];const ex=DB.games.filter(g=>g.f.op===name),fm=DB.games.filter(g=>g.f.op!==name&&g.fam===fam);
 const o=(a,b)=>(b.side===c)-(a.side===c);return [...ex.sort(o).map(g=>({g,why:`Mesma variante; ${master(g)} com as ${sideW(g)}.`})),...fm.sort(o).map(g=>({g,why:`Mesma família (${fam}), outra variante; ${master(g)} com as ${sideW(g)}.`}))].slice(0,4)}
function forEndgames(){if(!DB)return[];return DB.games.filter(g=>g.f.endAt&&((g.h.Result==='1-0')===(g.side==='w'))&&g.h.Result!=='1/2-1/2').sort((a,b)=>(b.f.moves-b.f.endAt)-(a.f.moves-a.f.endAt)).slice(0,3).map(g=>({g,why:`Chega à fase de final no lance ${g.f.endAt}; ${master(g)} vence no lance ${g.f.moves}.`}))}
const refList=L=>L.length?`<ul class="op-list">${L.map(x=>row(x.g,x.why)).join('')}</ul>`:'';
Object.assign(LAL,{modelsLoad:load,modelsReady:()=>!!DB,modelsFailed:()=>failed,modelsView:list,modelSetup:setup,modelSuggest:suggest,modelsForOpening:forOpening,modelsForEndgames:forEndgames,modelRefList:refList,modelFacts:facts,modelRelations:g=>relations(g,myRep(),finNeed()),modelsMeta:()=>DB&&DB.meta,_md:MD,_mddb:()=>DB,_mdStop:stopEngine});
}
