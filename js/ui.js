'use strict';
/* Lance a Lance · interface: componentes, navegação, painel, partidas e visualizador */
{
const {S,byKey,Q,$,esc,fmt,clamp,mean,day,fdate,ftime,ago,keyOf,httpsOnly,PH,CLS,CLN,HOW,TAGS,WT,PIECE,parseGame,parseTC,dec,wpW,uciSan,label,evalTxt,explain,myGames,analysed,queueList,ENGINE_NAME}=LAL;

/* ================= ícones ================= */
const IC={
 home:'<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
 list:'<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
 chart:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" fill="none"/>',
 target:'<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/>',
 plan:'<path d="M4 19l5-6 4 3 7-9M15 7h5v5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
 gear:'<path d="M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" fill="none" stroke="currentColor" stroke-width="1.5"/>',
 refresh:'<path d="M21 12a9 9 0 1 1-2.6-6.4M21 4v5h-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
 first:'<path d="M6 5v14M18 6l-8 6 8 6z" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>',
 prev:'<path d="M16 6l-8 6 8 6z" fill="currentColor"/>',
 next:'<path d="M8 6l8 6-8 6z" fill="currentColor"/>',
 last:'<path d="M18 5v14M6 6l8 6-8 6z" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>',
 flip:'<path d="M7 4v16M7 20l-3-3M7 20l3-3M17 20V4M17 4l-3 3M17 4l3 3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
 bulb:'<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.4 1 1.1 1 1.8V16h5v-.3c0-.7.4-1.4 1-1.8A6 6 0 0 0 12 3Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
 back:'<path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
 check:'<path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
 ext:'<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
 book:'<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 21V5M8 7h7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
 moon:'<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
 sun:'<circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
 auto:'<circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 3.5v17a8.5 8.5 0 0 0 0-17Z" fill="currentColor"/>',
 down:'<path d="M12 4v11M7 10l5 5 5-5M5 20h14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
 retry:'<path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
 info:'<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 11v6M12 7.5v.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'
};
const ico=(n,c='',sz)=>`<svg viewBox="0 0 24 24" class="${c}" aria-hidden="true"${sz?` width="${sz}" height="${sz}"`:''}>${IC[n]}</svg>`;
const logo=()=>`<svg viewBox="0 0 32 32" width="20" height="20" aria-hidden="true"><path d="M9 25h14v-3H9zm2-5h10l-2-7 3-3-4-3-2 2-2-2-4 3 3 3z" fill="#fff"/></svg>`;
Object.assign(LAL,{ico,IC,logo});

/* ================= status e avisos ================= */
function setStatus(state,text,p){
 S.sync={state,text,p:p??null};
 for(const el of document.querySelectorAll('[data-status]')){el.className='status'+(state==='busy'?' busy':state==='err'?' err':'');el.setAttribute('role','status');el.innerHTML=`<span class="dot"></span><div style="flex:1;min-width:0"><div class="txt">${esc(text)}</div>${p!=null?`<div class="pbar"><i style="width:${(p*100).toFixed(1)}%"></i></div>`:''}</div>`}
}
function idleStatus(){
 if(LAL.isSyncing()||Q.running)return;
 if(S.syncErr){setStatus('err',S.syncErr);return}
 if(S.syncFails){setStatus('err',`${S.syncFails} mês(es) não puderam ser baixados agora (a API respondeu com erro). Nova tentativa em alguns minutos.`);return}
 setStatus(S.offline?'err':'ok',S.offline?'Sem acesso à API. Mostrando dados salvos.':S.lastSync?`Tudo em dia · atualizado ${ago(S.lastSync)}`:'Pronto');
}
function toast(t,o={}){
 const box=$('#toasts');if(!box)return;const el=document.createElement('div');el.className='toast';el.setAttribute('role','status');
 el.innerHTML=`<span>${esc(t)}</span>${o.href?`<a href="${esc(o.href)}">${esc(o.label||'Ver')}</a>`:o.act?`<button type="button" data-act="${esc(o.act)}">${esc(o.label||'Abrir')}</button>`:''}`;
 el.addEventListener('click',e=>{if(e.target.closest('a,button'))el.remove()});
 box.append(el);setTimeout(()=>el.remove(),o.ms||(o.href||o.act?7000:4200));
}
Object.assign(LAL,{setStatus,idleStatus,toast});

/* ================= agregados ================= */
const MIN={diag:10,phase:30,open:5,week:5,conv:5,clock:10};
const rate=(A,t)=>A.length?A.reduce((s,x)=>s+(x.a.sum.tags[t]||0),0)/A.length:0;
function phaseStats(A,ph){let n=0,acc=0,b=0,m=0;A.forEach(x=>{const P=x.a.sum.phase[ph];n+=P.n;acc+=P.acc;b+=P.b;m+=P.m});return{n,acc:n?acc/n:null,b:b/(A.length||1),err:(b+m)/(A.length||1)}}
const graves=x=>x.a.sum.phase.o.b+x.a.sum.phase.m.b+x.a.sum.phase.e.b;
const errosN=x=>graves(x)+x.a.sum.phase.o.m+x.a.sum.phase.m.m+x.a.sum.phase.e.m;
function weaknesses(A){return Object.keys(TAGS).map(t=>({t,r:rate(A,t),c:A.reduce((s,x)=>s+(x.a.sum.tags[t]||0),0)})).filter(x=>x.c>0).sort((a,b)=>b.r*WT[b.t]-a.r*WT[a.t])}
function mainClass(G){const c={};G.forEach(g=>c[g.cls]=(c[g.cls]||0)+1);return Object.keys(c).sort((a,b)=>c[b]-c[a])[0]||'blitz'}
function curRating(cls){const st=S.stats&&S.stats['chess_'+cls];if(st&&st.last)return st.last.rating;const g=myGames().find(g=>g.cls===cls&&g.elo);return g?g.elo:null}
const score=G=>G.length?G.reduce((s,g)=>s+(g.res==='win'?1:g.res==='draw'?.5:0),0)/G.length*100:null;
function monthsOf(A){const m={};A.forEach(x=>{const k=day(x.g.ts).slice(0,7);(m[k]=m[k]||[]).push(x)});return Object.keys(m).sort().map(k=>({k,A:m[k]}))}
const accOf=A=>mean(A.map(x=>x.a.sum.acc).filter(v=>v!=null));
const insuf=(n,min,what='partidas analisadas')=>`<div class="insuf">Amostra insuficiente: ${n} de ${min} ${what}. O diagnóstico aparece quando houver dados suficientes.</div>`;
Object.assign(LAL,{MIN,rate,phaseStats,graves,errosN,weaknesses,mainClass,curRating,score,monthsOf,accOf,insuf});

/* ================= tabuleiro SVG ================= */
function boardSVG(o){
 const {fen,flip=false,arrows=[],hl=[],dests=[],sel=null,hit=false,coords=true,mark=[],label:lb}=o;
 const rows=fen.split(' ')[0].split('/').map(r=>r.replace(/\d/g,d=>'1'.repeat(+d)));
 const pos=sq=>{const F=sq.charCodeAt(0)-97,R=8-+sq[1];return[(flip?7-F:F)*40,(flip?7-R:R)*40]};
 let s=`<svg class="board" viewBox="0 0 320 320" role="img" aria-label="${esc(lb||'Tabuleiro')}">`;
 for(let r=0;r<8;r++)for(let f=0;f<8;f++)s+=`<rect x="${f*40}" y="${r*40}" width="40" height="40" class="${(r+f)%2?'d':'l'}"/>`;
 hl.forEach(sq=>{if(!sq)return;const [x,y]=pos(sq);s+=`<rect x="${x}" y="${y}" width="40" height="40" fill="var(--hl)"/>`});
 mark.forEach(sq=>{const [x,y]=pos(sq);s+=`<rect x="${x+2}" y="${y+2}" width="36" height="36" rx="4" fill="none" stroke="#3d63f5" stroke-width="4"/>`});
 if(sel){const [x,y]=pos(sel);s+=`<rect x="${x}" y="${y}" width="40" height="40" fill="rgba(76,111,255,.45)"/>`}
 if(coords)for(let k=0;k<8;k++){const file=String.fromCharCode(97+(flip?7-k:k)),rank=flip?k+1:8-k;s+=`<text class="co" x="${k*40+35}" y="317" text-anchor="end" fill="${k%2?'#6b7c96':'#e3e8ef'}">${file}</text><text class="co" x="2.5" y="${k*40+8.5}" fill="${k%2?'#e3e8ef':'#6b7c96'}">${rank}</text>`}
 for(let R=0;R<8;R++)for(let F=0;F<8;F++){const c=rows[R][F];if(c==='1')continue;const x=(flip?7-F:F)*40,y=(flip?7-R:R)*40;s+=`<use href="#p-${c===c.toUpperCase()?'w':'b'}${c.toLowerCase()}" x="${x}" y="${y}" width="40" height="40"/>`}
 dests.forEach(d=>{const [x,y]=pos(d.to);s+=d.cap?`<circle cx="${x+20}" cy="${y+20}" r="17" fill="none" stroke="rgba(20,30,50,.35)" stroke-width="4"/>`:`<circle cx="${x+20}" cy="${y+20}" r="6.5" fill="rgba(20,30,50,.38)"/>`});
 arrows.forEach(([u,c])=>{if(!u)return;const [x1,y1]=pos(u.slice(0,2)),[x2,y2]=pos(u.slice(2,4));const ax=x1+20,ay=y1+20,bx=x2+20,by=y2+20,dx=bx-ax,dy=by-ay,L=Math.hypot(dx,dy)||1,ex=bx-dx/L*12,ey=by-dy/L*12;const col=c==='r'?'#e0483a':c==='g'?'#1f9d63':'#3d63f5';s+=`<line x1="${ax}" y1="${ay}" x2="${ex}" y2="${ey}" stroke="${col}" stroke-width="7" stroke-linecap="round" opacity=".82" marker-end="url(#ah-${c})"/>`});
 if(hit)for(let r=0;r<8;r++)for(let f=0;f<8;f++){const F=flip?7-f:f,R=flip?7-r:r;const sq=String.fromCharCode(97+F)+(8-R);s+=`<rect class="hit" data-sq="${sq}" x="${f*40}" y="${r*40}" width="40" height="40"><title>${sq}</title></rect>`}
 return s+'</svg>';
}
function promoPicker(color){return `<div class="promo" role="dialog" aria-label="Escolha a promoção"><div>${['q','r','b','n'].map(p=>`<button type="button" data-promo="${p}" aria-label="${PIECE[p]}"><svg viewBox="0 0 40 40"><use href="#p-${color}${p}"/></svg></button>`).join('')}</div><button type="button" class="btn sm pc" data-promo-x>Cancelar</button></div>`}
Object.assign(LAL,{boardSVG,promoPicker});

/* ================= tabuleiro interativo e animado =================
   As casas são desenhadas uma vez; cada peça é um elemento próprio que desliza entre casas (transform),
   então avançar, voltar, roque, captura e promoção só movem o que mudou. */
const FILES='abcdefgh';
const PNAME={k:'rei',q:'dama',r:'torre',b:'bispo',n:'cavalo',p:'peão'};
LAL.applyBoard=()=>{const b=S.cfg.board;if(b)document.documentElement.dataset.board=b;else delete document.documentElement.dataset.board};
const animOn=()=>S.cfg.anim!=='off'&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
function parseBoard(fen){const m=new Map();fen.split(' ')[0].split('/').forEach((row,r)=>{let f=0;for(const c of row){if(/\d/.test(c)){f+=+c;continue}m.set(FILES[f]+(8-r),(c===c.toUpperCase()?'w':'b')+c.toLowerCase());f++}});return m}
const sqXY=(sq,flip)=>{const F=FILES.indexOf(sq[0]),R=8-+sq[1];return flip?[7-F,7-R]:[F,R]};
const dist=(a,b)=>Math.hypot(FILES.indexOf(a[0])-FILES.indexOf(b[0]),a[1]-b[1]);
class Board{
 constructor(el,o={}){
  this.el=el;this.o=o;this.flip=!!o.flip;this.fen=null;this.pcs=new Map();this.sel=null;this.dests=[];this.cursor=null;this.promo=null;this.drag=null;this.st={};
  el.innerHTML=`<div class="cb${o.small?' sm':''}" tabindex="${o.interactive?0:-1}" role="${o.interactive?'application':'img'}" aria-roledescription="tabuleiro de xadrez" aria-label="${esc(o.label||'Tabuleiro')}">
   <svg class="cb-sq" viewBox="0 0 8 8" preserveAspectRatio="none" aria-hidden="true"></svg><svg class="cb-hl" viewBox="0 0 8 8" aria-hidden="true"></svg>
   <div class="cb-pcs" aria-hidden="true"></div><svg class="cb-ov" viewBox="0 0 320 320" aria-hidden="true"></svg><div class="sr cb-live" aria-live="polite"></div></div>`;
  this.root=el.firstElementChild;this.sqL=this.root.querySelector('.cb-sq');this.hlL=this.root.querySelector('.cb-hl');this.pcL=this.root.querySelector('.cb-pcs');this.ovL=this.root.querySelector('.cb-ov');this.live=this.root.querySelector('.cb-live');
  this.drawSquares();this.bind();
 }
 drawSquares(){let s='';for(let r=0;r<8;r++)for(let f=0;f<8;f++){const F=this.flip?7-f:f,R=this.flip?7-r:r;const sq=FILES[F]+(8-R);s+=`<rect x="${f}" y="${r}" width="1" height="1" class="${(r+f)%2?'d':'l'}" data-sq="${sq}"/>`}
  if(this.o.coords!==false)for(let k=0;k<8;k++){const file=FILES[this.flip?7-k:k],rank=this.flip?k+1:8-k;s+=`<text class="co ${k%2?'cd':'cl'}" x="${k+.94}" y="7.95" text-anchor="end">${file}</text><text class="co ${k%2?'cl':'cd'}" x=".05" y="${k+.24}">${rank}</text>`}
  this.sqL.innerHTML=s}
 place(el,sq){const [x,y]=sqXY(sq,this.flip);el.style.transform=`translate(${x*100}%,${y*100}%)`}
 mk(sq,k){const el=document.createElement('div');el.className='pc';el.innerHTML=`<svg viewBox="0 0 40 40"><use href="#p-${k}"/></svg>`;this.place(el,sq);this.pcL.appendChild(el);return el}
 /* posição nova: mantém peças paradas, desliza as que se moveram, apaga as capturadas */
 set(st,opt={}){
  const anim=opt.anim!==false&&animOn()&&this.fen!=null;const flipCh=st.flip!=null&&!!st.flip!==this.flip;
  if(flipCh){this.flip=!!st.flip;this.drawSquares()}
  this.root.classList.toggle('na',!anim||flipCh);
  if(st.fen&&st.fen!==this.fen){
   const nb=parseBoard(st.fen);const keep=new Map(),need=[];
   for(const [sq,k] of nb){const c=this.pcs.get(sq);if(c&&c.k===k&&!opt.fresh){keep.set(sq,c);}else need.push([sq,k])}
   const free=[...this.pcs].filter(([sq,c])=>keep.get(sq)!==c);
   const moved=new Map();
   for(const [sq,k] of need){let bi=-1,bd=99;free.forEach(([fs,c],i)=>{if(c&&c.k===k){const d=dist(fs,sq);if(d<bd){bd=d;bi=i}}});
    if(bi>=0){const c=free[bi][1];free[bi]=[free[bi][0],null];this.place(c.el,sq);moved.set(sq,c)}
    else{/* peça nova: promoção (o peão desliza até a casa e se transforma) ou posição trocada */
     const el=this.mk(sq,k);const pw=free.findIndex(([fs,c])=>c&&c.k===k[0]+'p'&&Math.abs(FILES.indexOf(fs[0])-FILES.indexOf(sq[0]))<=1&&Math.abs(+fs[1]-+sq[1])===1);
     if(anim){el.classList.add('in');requestAnimationFrame(()=>requestAnimationFrame(()=>el.classList.remove('in')))}
     if(pw>=0&&anim){const c=free[pw][1];free[pw]=[free[pw][0],null];this.place(c.el,sq);c.el.classList.add('out');setTimeout(()=>c.el.remove(),260)}else if(pw>=0){free[pw][1].el.remove();free[pw]=[free[pw][0],null]}
     moved.set(sq,{el,k})}}
   for(const [,c] of free){if(!c)continue;if(anim){c.el.classList.add('out');setTimeout(()=>c.el.remove(),220)}else c.el.remove()}
   this.pcs=new Map([...keep,...moved]);this.fen=st.fen;
  }else if(flipCh){for(const [sq,c] of this.pcs)this.place(c.el,sq)}
  Object.assign(this.st,st);if(st.fen)this.sel=null,this.dests=[];
  this.decor();
  if(!anim)requestAnimationFrame(()=>this.root.classList.remove('na'));
 }
 decor(){
  const st=this.st,R=(sq,cls)=>{if(!sq)return '';const [x,y]=sqXY(sq,this.flip);return `<rect x="${x}" y="${y}" width="1" height="1" class="${cls}"/>`};
  let h='';(st.last||[]).forEach(sq=>h+=R(sq,'lm'));(st.hl||[]).forEach(sq=>h+=R(sq,'lm'));
  if(this.fen){const ch=new Chess(this.fen);if(ch.in_check()){for(const [sq,c] of this.pcs)if(c.k===ch.turn()+'k')h+=R(sq,'ck')}}
  (st.marks||[]).forEach(sq=>h+=R(sq,'mk'));if(this.sel)h+=R(this.sel,'se');/* o cursor tracejado é só para quem usa o teclado: toque e mouse não deixam marca */if(this.cursor&&this.kbd&&this.root===document.activeElement)h+=R(this.cursor,'cu');if(this.drag&&this.drag.over)h+=R(this.drag.over,'ov');
  this.hlL.innerHTML=h;
  let o='';const P=sq=>{const [x,y]=sqXY(sq,this.flip);return[x*40+20,y*40+20]};
  this.dests.forEach(d=>{const [x,y]=P(d.to);o+=d.cap?`<circle cx="${x}" cy="${y}" r="17" class="dc"/>`:`<circle cx="${x}" cy="${y}" r="6" class="dd"/>`});
  (st.arrows||[]).forEach(([u,c])=>{if(!u)return;const [ax,ay]=P(u.slice(0,2)),[bx,by]=P(u.slice(2,4));const dx=bx-ax,dy=by-ay,L=Math.hypot(dx,dy)||1,ex=bx-dx/L*12,ey=by-dy/L*12;o+=`<line x1="${ax}" y1="${ay}" x2="${ex}" y2="${ey}" class="ar ${c}" marker-end="url(#ah-${c})"/>`});
  /* marcas de acerto/erro no canto da casa: feedback no próprio tabuleiro, sem cobrir a peça */
  (st.badges||[]).forEach(([sq,k])=>{if(!sq)return;const [x,y]=P(sq);const cx=x+13,cy=y-13;o+=`<g class="bdg ${k}"><circle cx="${cx}" cy="${cy}" r="8"/>${k==='ok'?`<path d="M${cx-4} ${cy}l3 3 5-6"/>`:k==='no'?`<path d="M${cx-3.5} ${cy-3.5}l7 7M${cx+3.5} ${cy-3.5}l-7 7"/>`:`<text x="${cx}" y="${cy+3.5}" text-anchor="middle">!</text>`}</g>`});
  this.ovL.innerHTML=o;
 }
 /* ----- interação ----- */
 movable(sq){if(!this.o.interactive||!this.st.interactive||!this.fen)return false;const k=parseBoard(this.fen).get(sq);if(!k)return false;const t=this.fen.split(' ')[1];return k[0]===t&&(this.st.color==null||this.st.color===t||this.st.color==='both')}
 select(sq){this.sel=sq;this.dests=sq?new Chess(this.fen).moves({square:sq,verbose:true}).map(m=>({to:m.to,cap:!!m.captured,pr:!!m.promotion})):[];this.decor()}
 sqAt(x,y){const r=this.root.getBoundingClientRect();const f=Math.floor((x-r.left)/r.width*8),rr=Math.floor((y-r.top)/r.height*8);if(f<0||f>7||rr<0||rr>7)return null;const F=this.flip?7-f:f,R=this.flip?7-rr:rr;return FILES[F]+(8-R)}
 tryTo(to,dragged){const from=this.sel;const d=this.dests.find(x=>x.to===to);if(!d)return false;
  if(d.pr){this.askPromo(from,to);return true}
  this.commit(from+to,dragged);return true}
 commit(u,dragged){/* mostra o lance na hora (sem esperar o dono do tabuleiro) */
  const ch=new Chess(this.fen);const m=ch.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||undefined});if(!m)return;
  const t0=performance.now();
  if(dragged){const c=this.pcs.get(m.from);if(c){c.el.classList.add('snap');requestAnimationFrame(()=>requestAnimationFrame(()=>c.el.classList.remove('snap')))}}
  this.set({fen:ch.fen(),last:[m.from,m.to],arrows:[],marks:[]});this.lastLatency=performance.now()-t0;
  this.say(`${PNAME[m.piece]} para ${m.to}${m.captured?', captura '+PNAME[m.captured]:''}${ch.in_check()?', xeque':''}`);
  this.o.onMove&&this.o.onMove(m.from+m.to+(m.promotion||''),m);
 }
 askPromo(from,to){
  const color=new Chess(this.fen).turn();this.promo={from,to};const [x,y]=sqXY(to,this.flip);const down=y===0;
  const box=document.createElement('div');box.className='cb-promo';box.setAttribute('role','dialog');box.setAttribute('aria-label','Escolha a peça da promoção');
  box.style.left=x*12.5+'%';box.style.top=(down?0:37.5)+'%';
  box.innerHTML=(down?['q','n','r','b']:['b','r','n','q']).map(p=>`<button type="button" data-promo="${p}" aria-label="${PNAME[p]}"><svg viewBox="0 0 40 40"><use href="#p-${color}${p}"/></svg></button>`).join('')+`<button type="button" class="x" data-promo-x aria-label="Cancelar promoção">✕</button>`;
  if(!down)box.insertBefore(box.lastElementChild,box.firstElementChild);
  this.root.appendChild(box);this.select(null);setTimeout(()=>box.querySelector('[data-promo=q]')?.focus(),20);
 }
 endPromo(p){const pr=this.promo;this.promo=null;this.root.querySelector('.cb-promo')?.remove();if(p&&pr){this.select(pr.from);this.commit(pr.from+pr.to+p)}else this.root.focus({preventScroll:true})}
 say(t){this.live.textContent=t}
 bind(){
  const R=this.root;
  R.addEventListener('pointerdown',e=>{
   if(e.button>0)return;const pb=e.target.closest('[data-promo]');if(pb){e.preventDefault();this.endPromo(pb.dataset.promo);return}
   if(e.target.closest('[data-promo-x]')){e.preventDefault();this.endPromo(null);return}
   if(this.promo){this.endPromo(null);return}
   const sq=this.sqAt(e.clientX,e.clientY);if(!sq)return;this.cursor=sq;if(this.kbd){this.kbd=false;this.decor()}
   if(this.st.pick){e.preventDefault();this.o.onPick&&this.o.onPick(sq);return}
   if(this.sel&&sq!==this.sel&&this.tryTo(sq,false)){e.preventDefault();return}
   if(this.movable(sq)){e.preventDefault();const was=this.sel===sq;this.select(sq);const c=this.pcs.get(sq);
    this.drag={sq,x:e.clientX,y:e.clientY,el:c&&c.el,was,on:false,id:e.pointerId};try{R.setPointerCapture(e.pointerId)}catch(_){}}
   else{this.select(null);this.sw={x:e.clientX,y:e.clientY}}
  });
  R.addEventListener('pointermove',e=>{const d=this.drag;if(!d||e.pointerId!==d.id)return;
   if(!d.on&&Math.hypot(e.clientX-d.x,e.clientY-d.y)>5){d.on=true;d.el&&d.el.classList.add('drag')}
   if(d.on&&d.el){const r=R.getBoundingClientRect(),s=r.width/8;d.el.style.transform=`translate(${e.clientX-r.left-s/2}px,${e.clientY-r.top-s/2}px)`;const ov=this.sqAt(e.clientX,e.clientY);if(ov!==d.over){d.over=ov;this.decor()}}});
  const up=e=>{
   const d=this.drag;
   if(!d){if(this.sw&&this.o.onSwipe){const dx=e.clientX-this.sw.x,dy=e.clientY-this.sw.y;if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy)*1.3)this.o.onSwipe(dx<0?'next':'prev')}this.sw=null;return}
   this.drag=null;if(d.el)d.el.classList.remove('drag');
   if(d.on){const to=this.sqAt(e.clientX,e.clientY);if(!(to&&to!==d.sq&&this.tryTo(to,true))){if(d.el){this.place(d.el,d.sq)}this.decor()}}
   else if(d.was){this.select(null)}
  };
  R.addEventListener('pointerup',up);R.addEventListener('pointercancel',e=>{const d=this.drag;this.drag=null;if(d&&d.el){d.el.classList.remove('drag');this.place(d.el,d.sq)}this.decor()});
  /* teclado: setas movem o cursor, Enter/Espaço seleciona e joga */
  R.addEventListener('keydown',e=>{
   if(this.promo){if(/^[qrbn]$/i.test(e.key)){e.preventDefault();this.endPromo(e.key.toLowerCase())}else if(e.key==='Escape'){e.preventDefault();this.endPromo(null)}return}
   if(!this.o.interactive||!this.st.interactive)return;
   const k=e.key;if(/^Arrow|^Enter$|^ $|^Tab$/.test(k)&&!this.kbd){this.kbd=true;this.decor()}const c=this.cursor||(this.fen&&this.fen.split(' ')[1]==='b'?'e7':'e2');
   const dv={ArrowUp:[0,1],ArrowDown:[0,-1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[k];
   if(dv){e.preventDefault();e.stopPropagation();const s=this.flip?-1:1;const f=Math.min(7,Math.max(0,FILES.indexOf(c[0])+dv[0]*s)),r=Math.min(8,Math.max(1,+c[1]+dv[1]*s));this.cursor=FILES[f]+r;const p=parseBoard(this.fen).get(this.cursor);this.say(`${this.cursor}${p?': '+PNAME[p[1]]+(p[0]==='w'?' branco':' preto'):': vazia'}`);this.decor();return}
   if(k==='Enter'||k===' '){e.preventDefault();e.stopPropagation();const sq=c;this.cursor=sq;if(this.st.pick){this.o.onPick&&this.o.onPick(sq);return}if(this.sel&&sq!==this.sel&&this.tryTo(sq,false))return;if(this.movable(sq)){this.select(this.sel===sq?null:sq);this.say(this.sel?`${PNAME[parseBoard(this.fen).get(sq)[1]]} em ${sq} selecionado. ${this.dests.length} lance${this.dests.length===1?'':'s'} possíve${this.dests.length===1?'l':'is'}.`:'Seleção cancelada')}else this.select(null);return}
   if(k==='Escape'&&this.sel){this.select(null)}
  });
  R.addEventListener('focus',()=>{try{this.kbd=R.matches(':focus-visible')}catch(_){}if(!this.cursor)this.cursor=this.fen&&this.fen.split(' ')[1]==='b'?'e7':'e2';this.decor()});R.addEventListener('blur',()=>this.decor());
 }
}
LAL.Board=Board;LAL.PNAME=PNAME;


/* ================= gráficos ================= */
const ROs=[];
function chart(el,draw){const go=()=>{const W=el.clientWidth,H=el.clientHeight;if(W)el.innerHTML=draw(W,H)};const ro=new ResizeObserver(go);ro.observe(el);ROs.push(ro);go()}
function lineChart(el,series,opt={}){chart(el,(W,H)=>{
 const ml=40,mr=14,mt=12,mb=24;const pts=series.flatMap(s=>s.pts);if(!pts.length)return '';
 let x0=Math.min(...pts.map(p=>p.x)),x1=Math.max(...pts.map(p=>p.x));if(x0===x1){x0-=1;x1+=1}
 let y0=opt.y0??Math.min(...pts.map(p=>p.y)),y1=opt.y1??Math.max(...pts.map(p=>p.y));if(opt.y0==null||opt.y1==null){const pad=Math.max(10,(y1-y0)*.12);if(opt.y0==null)y0=Math.floor((y0-pad)/10)*10;if(opt.y1==null)y1=Math.ceil((y1+pad)/10)*10}
 const X=x=>ml+(x-x0)/(x1-x0)*(W-ml-mr),Y=y=>mt+(1-(y-y0)/(y1-y0))*(H-mt-mb);let s='';
 for(let k=0;k<=4;k++){const v=y0+(y1-y0)*k/4;s+=`<line x1="${ml}" x2="${W-mr}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${ml-8}" y="${Y(v)+4}" text-anchor="end">${Math.round(v)}</text>`}
 (opt.xt||[]).forEach((t,k,a)=>{if(W<480&&k%2&&k!==a.length-1)return;s+=`<text x="${clamp(X(t.x),ml+14,W-mr-14)}" y="${H-6}" text-anchor="middle">${esc(t.l)}</text>`});
 series.forEach(se=>{if(!se.pts.length)return;const d=se.pts.map((p,k)=>(k?'L':'M')+X(p.x).toFixed(1)+','+Y(p.y).toFixed(1)).join('');
  if(se.fill)s+=`<path d="${d}L${X(se.pts[se.pts.length-1].x)},${H-mb}L${X(se.pts[0].x)},${H-mb}Z" fill="${se.color}" opacity=".12"/>`;
  s+=`<path d="${d}" fill="none" stroke="${se.color}" stroke-width="${se.w||2.4}" stroke-linejoin="round" stroke-linecap="round"/>`;
  if(se.dots)se.pts.forEach(p=>s+=`<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="3.4" fill="${se.color}"/>`);
  const L=se.pts[se.pts.length-1];s+=`<circle cx="${X(L.x)}" cy="${Y(L.y)}" r="4.5" fill="${se.color}" stroke="var(--sf)" stroke-width="2"/>`});
 return `<svg role="img" aria-label="${esc(opt.aria||'Gráfico')}">${s}</svg>`})}
function spark(vals,color){if(vals.length<2)return '';const W=200,H=34,mn=Math.min(...vals),mx=Math.max(...vals),r=mx-mn||1;const d=vals.map((v,i)=>(i?'L':'M')+(i/(vals.length-1)*W).toFixed(1)+','+(H-3-(v-mn)/r*(H-6)).toFixed(1)).join('');return `<svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" fill="none" stroke="${color}" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`}
function delta(v,good,unit='',d=0){if(v==null||!isFinite(v))return '';const g=good==='up'?v>0:v<0;const flat=Math.abs(v)<(d?0.05:0.5);return `<span class="d ${flat?'delta-flat':g?'delta-up':'delta-down'}">${v>0?'+':''}${fmt(v,d)}${unit}</span>`}
Object.assign(LAL,{ROs,chart,lineChart,spark,delta});

/* ================= navegação ================= */
const NAV=[['painel','Painel','home'],['partidas','Partidas','list'],['analise','Análise','chart'],['treino','Treino','target'],['plano','Evolução','plan']];
function parseHash(){const h=decodeURIComponent(location.hash.slice(1));const [v,a,b]=h.split('/');if(v==='partida'&&a)return{v,key:a,ply:b!=null&&b!==''?+b:null};return{v:NAV.some(n=>n[0]===v)?v:'painel'}}
window.addEventListener('hashchange',()=>{S.route=parseHash();S.view=null;render();window.scrollTo(0,0)});
function go(h){if(location.hash==='#'+h){S.route=parseHash();render()}else location.hash=h}
Object.assign(LAL,{NAV,parseHash,go});

/* ================= renderização ================= */
let rT=null;
function scheduleRender(now){
 const live=['painel','partidas','analise','plano'].includes(S.route.v)||(S.route.v==='treino'&&LAL.trainerIdle&&LAL.trainerIdle())||(S.route.v==='treino'&&LAL.rpLive&&LAL.rpLive())||(S.route.v==='partida'&&S.view&&!S.view.hadAna&&S.ana.get(S.view.key));
 if(!live){updBadges();return}
 clearTimeout(rT);rT=setTimeout(render,now?0:1200);
}
function updBadges(){const n=LAL.dueCount?LAL.dueCount():0;document.querySelectorAll('[data-badge]').forEach(el=>{el.textContent=n>99?'99+':n;el.hidden=!n})}
const AFTER={},VIEWS={};
function shell(){
 const pr=S.profile||{},av=httpsOnly(pr.avatar);
 const nav=NAV.map(([k,n,i])=>`<a href="#${k}" data-nav="${k}">${ico(i)}<span>${n}</span>${k==='treino'?'<span class="badge" data-badge hidden></span>':''}</a>`).join('');
 $('#root').innerHTML=`<div class="app">
 <aside class="side"><div class="brand"><span class="logo">${logo()}</span>Lance a Lance</div><nav class="nav" aria-label="Principal">${nav}</nav>
  <div class="foot"><div data-status class="status"></div><div class="me" id="me"><span class="av" style="${av?`background-image:url('${esc(av)}')`:''}">${av?'':esc((pr.username||S.user||'?')[0].toUpperCase())}</span><div style="flex:1;min-width:0"><b>${esc(pr.name||pr.username||S.user)}</b><span>@${esc(pr.username||S.user)}</span></div><button class="icon-btn" data-act="theme" aria-label="Tema">${themeIco()}</button><button class="icon-btn" data-act="cfg" aria-label="Configurações">${ico('gear')}</button></div></div></aside>
 <div><header class="top"><div class="brand"><span class="logo">${logo()}</span><span class="bt">Lance a Lance</span></div><div data-status class="status"></div><button class="icon-btn" data-act="theme" aria-label="Tema">${themeIco()}</button><button class="icon-btn" data-act="cfg" aria-label="Configurações">${ico('gear')}</button></header>
 <main id="main"></main></div>
 <nav class="bnav" aria-label="Principal">${nav}</nav></div>`;
}
function render(){
 ROs.splice(0).forEach(r=>r.disconnect());
 if(!S.user){onboarding();return}
 if(!$('.app'))shell();
 document.querySelectorAll('[data-nav]').forEach(a=>{const on=a.dataset.nav===(S.route.v==='partida'?'partidas':S.route.v);if(on)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
 const m=$('#main');const V=VIEWS[S.route.v]||VIEWS.painel;
 m.innerHTML=V();const after=AFTER[S.route.v];after&&after();
 /* modo de estudo: no celular, a barra superior sai enquanto há uma mesa de exercício aberta */
 document.body.classList.toggle('study',!!m.querySelector('.mesa,.vw,.op-study'));
 {const sb=m.querySelector('.pg-h .seg [aria-selected=true]');if(sb){const sg=sb.parentElement;if(sg.scrollWidth>sg.clientWidth)sg.scrollLeft=sb.offsetLeft-(sg.clientWidth-sb.offsetWidth)/2}}
 setStatus(S.sync.state,S.sync.text||'Pronto',S.sync.p);updBadges();updMe();
}
function updMe(){const el=$('#me');if(!el)return;const pr=S.profile||{},av=httpsOnly(pr.avatar);const a=el.querySelector('.av');a.style.backgroundImage=av?`url('${av.replace(/'/g,'%27')}')`:'';a.textContent=av?'':(pr.username||S.user||'?')[0].toUpperCase();el.querySelector('b').textContent=pr.name||pr.username||S.user;el.querySelector('span:not(.av)').textContent='@'+(pr.username||S.user)}
Object.assign(LAL,{scheduleRender,render,shell,updMe,updBadges,AFTER,VIEWS});

/* ================= tema ================= */
const theme=()=>{try{return localStorage.getItem('lal-theme')||'auto'}catch(e){return 'auto'}};
function themeIco(){const t=theme();return ico(t==='light'?'sun':t==='dark'?'moon':'auto')}
function setTheme(t){try{localStorage.setItem('lal-theme',t)}catch(e){}if(t==='auto')delete document.documentElement.dataset.theme;else document.documentElement.dataset.theme=t;document.querySelectorAll('[data-act=theme]').forEach(b=>b.innerHTML=themeIco());
 const dark=t==='dark'||(t==='auto'&&matchMedia('(prefers-color-scheme: dark)').matches);const mt=document.querySelector('meta[name=theme-color]');if(mt)mt.content=dark?'#0d1014':'#f3f5f8'}
function cycleTheme(){const n={auto:'light',light:'dark',dark:'auto'}[theme()];setTheme(n);toast(n==='auto'?'Tema automático (segue o aparelho).':n==='light'?'Tema claro.':'Tema escuro.')}
Object.assign(LAL,{theme,setTheme,cycleTheme});

/* ================= boas-vindas ================= */
function onboarding(){
 $('#root').innerHTML=`<div class="onb"><div class="box">
 <div class="brand" style="padding:0"><span class="logo">${logo()}</span>Lance a Lance</div>
 <div class="hero" aria-hidden="true">${'<i></i>'.repeat(16)}</div>
 <div><h1>Descubra onde você perde pontos e treine exatamente isso.</h1><p class="mut" style="margin-top:10px">Digite seu usuário. Buscamos suas partidas pela API pública, analisamos cada lance com o Stockfish no seu navegador e montamos o treino a partir dos seus erros.</p></div>
 <form id="onbF" class="card" style="display:grid;gap:12px">
  <div><label class="lb" for="onbU">Usuário no Chess.com</label><input class="f" id="onbU" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="ex.: seu_usuario" required></div>
  <div id="onbP" class="sm mut" aria-live="polite"></div>
  <button class="btn pri" id="onbB" type="submit">Começar análise</button>
 </form>
 <ul><li>${ico('check')}Sem baixar ou importar arquivos: a sincronização é automática.</li><li>${ico('check')}A análise roda no seu aparelho; nada é enviado a servidores do app.</li><li>${ico('check')}Depende da API pública de partidas: sem internet, você vê os dados já salvos.</li></ul>
 <p class="sm faint">Este app usa a API pública de dados e não tem ligação com o Chess.com.</p>
 </div></div>`;
 const f=$('#onbF'),inp=$('#onbU'),pv=$('#onbP');let tm=null;
 inp.addEventListener('input',()=>{clearTimeout(tm);const u=inp.value.trim().toLowerCase();pv.textContent='';if(!/^[\w-]{3,30}$/.test(u))return;tm=setTimeout(async()=>{try{const p=await LAL.fetchJSON(LAL.API+encodeURIComponent(u),1);if(inp.value.trim().toLowerCase()!==u)return;const av=httpsOnly(p.avatar);pv.innerHTML=`<div class="prev"><span class="av" style="${av?`background-image:url('${esc(av)}')`:''}"></span><div><b>${esc(p.name||p.username)}</b><div class="sm mut">@${esc(p.username)} · encontrado</div></div></div>`}catch(e){pv.textContent=e.status===404?'Usuário não encontrado.':e.offline?'Sem conexão com a API agora.':''}},450)});
 f.addEventListener('submit',async e=>{e.preventDefault();const u=inp.value.trim().toLowerCase();if(!/^[\w-]{2,30}$/.test(u)){pv.textContent='Digite um usuário válido.';return}
  const b=$('#onbB');b.disabled=true;b.textContent='Verificando…';
  try{await LAL.fetchJSON(LAL.API+encodeURIComponent(u),2)}catch(err){if(err.status===404){pv.textContent='Usuário não encontrado. Confira a grafia.';b.disabled=false;b.textContent='Começar análise';return}}
  await LAL.setUser(u);});
 setTimeout(()=>inp.focus(),50);
}

/* ================= painel ================= */
VIEWS.painel=function(){
 const G=myGames(),A=analysed();
 if(!G.length)return `<div class="pg-h"><div><h1>Olá${S.profile?.name?', '+esc(S.profile.name.split(' ')[0]):''}!</h1><p>${S.offline?'Sem conexão com a API. Assim que ela responder, suas partidas aparecem aqui.':'Estamos buscando suas partidas. Isso leva poucos segundos.'}</p></div></div><div class="grid g4">${'<div class="card"><div class="sk" style="height:80px"></div></div>'.repeat(4)}</div>`;
 const mc=S.ui.cls||mainClass(G),cur=curRating(mc);const GC=G.filter(g=>g.cls===mc&&g.elo);
 const old=GC.find(g=>g.ts<=Date.now()-30*864e5);const d30=cur!=null&&old?cur-old.elo:null;
 const rec=A.slice(0,20),prev=A.slice(20,40);
 const acc=accOf(rec),accP=prev.length>=10?accOf(prev):null;
 const gr=rec.length?mean(rec.map(graves)):null,grP=prev.length>=10?mean(prev.map(graves)):null;
 const mch=A.reduce((s,x)=>s+x.a.sum.mateCh,0),mok=A.reduce((s,x)=>s+x.a.sum.mateOk,0);
 const W=weaknesses(A.slice(0,40));const top=A.length>=MIN.diag?W[0]:null;
 const ph=['o','m','e'].map(p=>({p,...phaseStats(A,p)})).filter(x=>x.n>=MIN.phase);const worst=A.length>=MIN.diag?ph.slice().sort((a,b)=>a.acc-b.acc)[0]:null;
 const classes=Object.keys(CLN).filter(c=>G.some(g=>g.cls===c));
 const st=S.stats||{};const rch=['bullet','blitz','rapid','daily'].filter(c=>st['chess_'+c]?.last).map(c=>`<span class="tag n">${CLN[c]} <b class="num" style="color:var(--ink)">${st['chess_'+c].last.rating}</b></span>`).join(' ');
 const pend=queueList().length;const sess=LAL.sessionInfo?LAL.sessionInfo():null;
 const title=A.length>=MIN.diag?(worst?`Seu ponto mais fraco: ${PH[worst.p].toLowerCase()}${top?` e ${TAGS[top.t].n.toLowerCase()}`:''}`:'Seu painel'):A.length?'Seu painel':'Analisando suas partidas…';
 return `<div class="pg-h"><div><h1>${title}</h1><p>${G.length} partidas sincronizadas · ${A.length} analisadas${pend?` · ${pend} na fila`:''}</p></div><div class="chips">${rch}</div></div>
 ${sess&&sess.total?`<div class="card" style="margin-bottom:16px;display:flex;flex-wrap:wrap;gap:14px 24px;align-items:center;background:linear-gradient(120deg,var(--acc2),var(--sf) 70%)"><div style="flex:1 1 320px"><div class="sm" style="color:var(--accink);font-weight:700">Treino de hoje · ${sess.mins}</div><h2 style="margin:4px 0 8px">${sess.done>=sess.total?'Sessão concluída':top?`Foco: ${esc(TAGS[top.t].n.toLowerCase())}`:'Posições das suas partidas'}</h2><div class="sessbar" role="img" aria-label="${sess.done} de ${sess.total} posições">${sess.marks}</div><div class="sm mut" style="margin-top:6px">${sess.done} de ${sess.total} posições${sess.done>=sess.total?` · ${sess.ok} certas`:''}</div></div><div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn pri" href="#treino" data-tsub="sessao">${ico('target')}${sess.done>=sess.total?'Ver resultado':sess.done?'Continuar':'Começar'}</a><a class="btn" href="#plano">Ver evolução</a></div></div>`:''}
 ${A.length&&LAL.recommend?LAL.recCard(LAL.recommend(),{compact:true}):''}
 ${LAL.rpCard?LAL.rpCard():''}
 <div class="grid g4" style="margin-bottom:16px">
  <div class="card kpi"><div class="l">Rating ${CLN[mc]||''}<span class="faint">oficial</span></div><div class="v num">${cur??'–'}</div>${d30!=null?delta(d30,'up')+' <span class="sm mut">em 30 dias</span>':'<span class="sm mut">dado da API</span>'}${spark(GC.slice(0,60).reverse().map(g=>g.elo),'var(--acc)')}</div>
  <div class="card kpi"><div class="l">Precisão estimada<span class="faint">motor · últimas 20</span></div><div class="v num">${acc!=null?fmt(acc,1)+'%':'–'}</div>${accP!=null?delta(acc-accP,'up',' pts',1)+' <span class="sm mut">vs. 20 anteriores</span>':'<span class="sm mut">calculada pelo Stockfish</span>'}${spark(A.slice(0,40).reverse().map(x=>x.a.sum.acc||0),'var(--win)')}</div>
  <div class="card kpi"><div class="l">Erros graves<span class="faint">por partida</span></div><div class="v num">${gr!=null?fmt(gr,2):'–'}</div>${grP!=null?delta(gr-grP,'down','',2)+' <span class="sm mut">vs. 20 anteriores</span>':'<span class="sm mut">queda de 30+ pontos na chance</span>'}${spark(A.slice(0,40).reverse().map(graves),'var(--loss)')}</div>
  <div class="card kpi"><div class="l">Mates no caminho certo</div><div class="v num">${mch?fmt(mok/mch*100)+'%':'–'}</div><span class="sm mut">${mch?`${mok} de ${mch} chances de mate`:'nenhuma chance ainda'}</span></div>
 </div>
 <div class="grid g21" style="margin-bottom:16px">
  <div class="card"><div class="card-h"><h3>Evolução do rating</h3><div class="chips">${classes.map(c=>`<button class="chip" data-cls="${c}" aria-pressed="${c===mc}">${CLN[c]}</button>`).join('')}</div></div><div class="fig" id="chR"></div></div>
  <div class="card"><h3 style="margin-bottom:12px">Precisão por fase</h3>${ph.length?ph.map(x=>`<div class="hb"><span>${PH[x.p]}</span><div class="t"><i style="width:${x.acc}%;background:${x===worst?'var(--loss)':'var(--acc)'}"></i></div><span class="v">${fmt(x.acc,1)}%</span></div>`).join(''):`<p class="mut sm">${A.length?'Ainda poucos lances analisados por fase.':'Aguardando a análise.'}</p>`}
   <h3 style="margin:18px 0 8px">O que mais custa pontos</h3>${A.length<MIN.diag?insuf(A.length,MIN.diag):W.slice(0,4).map(x=>{const mx=W[0].r||1;return `<div class="hb"><span>${esc(TAGS[x.t].n)}</span><div class="t"><i style="width:${x.r/mx*100}%"></i></div><span class="v">${fmt(x.r,2)}</span></div>`}).join('')||'<p class="mut sm">Nenhum padrão ainda.</p>'}
   <a class="btn sm" href="#analise" style="margin-top:10px">Ver análise completa</a></div>
 </div>
 <div class="card" style="padding:0"><div class="card-h" style="padding:16px 18px 0"><h3>Partidas recentes</h3><a href="#partidas" class="sm">Ver todas</a></div>${gameRows(G.slice(0,6))}</div>`;
};
AFTER.painel=()=>{if(S.user&&!S.cfg.coachIntro&&LAL.coachIntro)setTimeout(()=>{if(S.route.v==='painel')LAL.coachIntro()},700);const el=$('#chR');if(!el)return;const G=myGames();const mc=S.ui.cls||mainClass(G);const GC=G.filter(g=>g.cls===mc&&g.elo).reverse();if(GC.length<2){el.innerHTML='<p class="mut sm">Poucas partidas neste ritmo.</p>';return}
 const t0=GC[0].ts,t1=GC[GC.length-1].ts,xt=[0,.25,.5,.75,1].map(f=>({x:t0+(t1-t0)*f,l:fdate(t0+(t1-t0)*f).slice(0,5)}));
 lineChart(el,[{pts:GC.map(g=>({x:g.ts,y:g.elo})),color:'#4c6fff',fill:true}],{xt,aria:'Evolução do rating'})};

/* ================= lista de partidas ================= */
const RES={win:'Vitória',draw:'Empate',loss:'Derrota'};
function gameRows(G){
 if(!G.length)return '<div class="empty"><h3>Nenhuma partida</h3><p>Nada encontrado com esses filtros.</p></div>';
 return `<div class="gl">${G.map(g=>{const a=S.ana.get(g.key),x=a&&a.sum?{g,a}:null;const how=HOW[g.how]?` · ${HOW[g.how]}`:'';
  const accH=x&&x.a.sum.acc!=null?`${fmt(x.a.sum.acc,1)}%<span class="sm faint" style="display:block;font-weight:500">motor</span>`:g.offAcc!=null?`${fmt(g.offAcc,1)}%<span class="sm faint" style="display:block;font-weight:500">oficial</span>`:'<span class="faint sm">—</span>';
  const st=x?(graves(x)?`<span class="sev bb" title="Erros graves">??${graves(x)}</span>`:'')+(errosN(x)-graves(x)?`<span class="sev mm" title="Erros">?${errosN(x)-graves(x)}</span>`:'')+(!errosN(x)?'<span class="tag g">limpa</span>':'')+(LAL.needsAnalysis(a)?'<span class="tag n" title="Será reanalisada com a configuração atual">antiga</span>':''):`<span class="tag n">${Q.running?'na fila':(Q.failed.get(g.key)||0)>=2?'falhou':'pendente'}</span>`;
  return `<a class="gr" href="#partida/${keyOf(g.key)}"><span class="bar" style="background:var(--${g.res})"></span><span class="dt sm mut num">${fdate(g.ts).slice(0,5)}<span class="sm faint" style="display:block">${ftime(g.ts)}</span></span>
  <span class="opp"><b><span class="side-dot ${g.me}" aria-label="${g.me==='w'?'brancas':'pretas'}"></span>${esc(g.opp)} <span class="mut num" style="font-weight:500">${g.oelo??''}</span></b><span class="sm ${g.res}">${RES[g.res]}${how}</span></span>
  <span class="open">${esc(g.opening)}</span><span class="tc sm mut">${CLN[g.cls]} ${esc(fmtTC(g.tc))}</span>
  <span class="acc">${accH}</span><span class="er">${st}</span></a>`}).join('')}</div>`;
}
const fmtTC=tc=>{const {base,inc}=parseTC(tc);if(base==null)return 'diária';const m=base>=60?`${base/60} min`:`${base} s`;return inc?`${m} +${inc}`:m};
Object.assign(LAL,{gameRows,fmtTC,RES});
VIEWS.partidas=function(){
 const u=S.ui;let G=myGames();const tot=G.length;
 if(u.rit!=='all')G=G.filter(g=>g.cls===u.rit);if(u.res!=='all')G=G.filter(g=>g.res===u.res);if(u.cor!=='all')G=G.filter(g=>g.me===u.cor);
 if(u.q){const q=u.q.toLowerCase();G=G.filter(g=>g.opp.toLowerCase().includes(q)||g.opening.toLowerCase().includes(q))}
 const c=(k,v,l)=>`<button class="chip" data-f="${k}" data-v="${v}" aria-pressed="${u[k]===v}">${l}</button>`;
 return `<div class="pg-h"><div><h1>Partidas</h1><p>${G.length} de ${tot} · ${fmt(score(G))}% dos pontos · ${G.filter(g=>g.res==='win').length}V ${G.filter(g=>g.res==='draw').length}E ${G.filter(g=>g.res==='loss').length}D</p></div><input class="f" id="q" type="search" aria-label="Buscar" placeholder="Buscar adversário ou abertura" value="${esc(u.q)}" style="max-width:320px"></div>
 <div class="card" style="display:flex;flex-wrap:wrap;gap:10px 18px;margin-bottom:14px;padding:12px 14px"><div class="chips">${c('rit','all','Todos os ritmos')}${Object.keys(CLN).filter(k=>myGames().some(g=>g.cls===k)).map(k=>c('rit',k,CLN[k])).join('')}</div><div class="chips">${c('res','all','Todos')}${c('res','win','Vitórias')}${c('res','loss','Derrotas')}${c('res','draw','Empates')}</div><div class="chips">${c('cor','all','Ambas as cores')}${c('cor','w','Brancas')}${c('cor','b','Pretas')}</div></div>
 <div class="card" style="padding:0">${gameRows(G.slice(0,u.n))}</div>${G.length>u.n?`<div style="text-align:center;margin-top:14px"><button class="btn" data-act="more">Mostrar mais ${Math.min(40,G.length-u.n)}</button></div>`:''}
 <p class="sm faint" style="margin-top:12px">Precisão “motor” é estimada pelo Stockfish neste aparelho: cada lance vale pela queda da chance de vencer, erros graves pesam mais (média ponderada e média harmônica, como no método público do Lichess) e lances com a partida já decidida ficam fora da média. “Oficial” é o valor informado pela API, quando existe; o método dela não é público, por isso os números diferem.</p>`;
};
AFTER.partidas=()=>{const q=$('#q');q&&q.addEventListener('input',()=>{S.ui.q=q.value;S.ui.n=40;const p=q.selectionStart;render();const n=$('#q');n.focus();n.setSelectionRange(p,p)})};

/* ================= resumo pós-partida ================= */
function postSummary(g,a){
 const s=a.sum;const errs=s.errs.filter(o=>o.cls==='b'||o.cls==='m'||o.tags.some(t=>t.startsWith('mate')));
 const worst=errs.slice().sort((x,y)=>y.drop-x.drop)[0];
 const tc={};s.errs.forEach(o=>o.tags.forEach(t=>tc[t]=(tc[t]||0)+1));Object.keys(s.tags).forEach(t=>{if(t==='vitoria_escapou'||t==='sem_roque')tc[t]=(tc[t]||0)+1});
 const topTag=Object.keys(tc).sort((x,y)=>tc[y]*WT[y]-tc[x]*WT[x])[0];
 const phErr=['o','m','e'].map(p=>({p,n:s.phase[p].b+s.phase[p].m})).sort((x,y)=>y.n-x.n)[0];
 const it=(c,sym,t,body)=>`<div class="it"><span class="ic ${c}" aria-hidden="true">${sym}</span><div><b>${t}</b>${body}</div></div>`;
 let h='';
 if(s.bestMoment){const pl=parseGame(g.pgn).plies[s.bestMoment.i];h+=it('g','✓','Melhor momento',`${pl?esc(LAL.plyText(pl.fen,pl.u,true)):''} Foi o melhor lance da posição e aumentou bastante a sua chance de vencer. <button class="lnk" data-ply="${s.bestMoment.i}">Ver o lance ${Math.floor(s.bestMoment.i/2)+1}</button>`)}
 else if(s.acc!=null&&!errs.length)h+=it('g','✓','Melhor momento','Partida sem erros e sem mates perdidos segundo o motor.');
 if(worst){
  const X=LAL.explainMove(worst);
  h+=it('r','!','Momento que mais pesou',`${esc((X.what+' '+X.why).trim())} <button class="lnk" data-ply="${worst.i}">Ver o lance ${Math.floor(worst.i/2)+1}</button>`);
  h+=it('b','→','O que poderia ter sido feito',esc(X.idea));
 }
 if(topTag)h+=it('y','≈','Padrão de erro',`${esc(TAGS[topTag].n)}${tc[topTag]>1?` (${tc[topTag]} vezes)`:''}: ${esc(TAGS[topTag].d)}`);
 else if(phErr.n)h+=it('y','≈','Padrão de erro',`Os erros se concentraram no ${PH[phErr.p].toLowerCase()} (${phErr.n}).`);
 const lesson=topTag?TAGS[topTag].lic:phErr.n?{o:'Na abertura, siga os princípios: centro, desenvolvimento e roque antes de atacar.',m:'No meio-jogo, antes de cada lance, compare as ameaças dos dois lados.',e:'No final, ative o rei e calcule as corridas de peões com calma.'}[phErr.p]:'Continue jogando com a mesma atenção: revise as posições críticas quando aparecerem.';
 h+=it('b','★','Lição principal',esc(lesson));
 const nP=LAL.gamePuzzles?LAL.gamePuzzles(g).length:0;
 return `<div class="card"><div class="card-h"><h3>Resumo da partida</h3></div><div class="sum">${h}</div>
 ${nP?`<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px">${LAL.guidedCount&&LAL.guidedCount(g)?`<button class="btn pri sm" data-guided="${keyOf(g.key)}">${ico('target')}Review guiado</button>`:''}<button class="btn sm" data-train-game="${keyOf(g.key)}">${ico('target')}Treinar ${nP} ${nP>1?'posições':'posição'} desta partida</button>${topTag?`<a class="btn sm" href="#treino" data-tema="${topTag}" data-tsub="livre">Mais exercícios: ${esc(TAGS[topTag].n.toLowerCase())}</a>`:''}</div>`:''}</div>`;
}
LAL.postSummary=postSummary;

/* ================= visualizador ================= */
VIEWS.partida=function(){
 const g=byKey.get(S.route.key);if(!g)return `<div class="empty"><h3>Partida não encontrada</h3><p><a href="#partidas">Voltar para a lista</a></p></div>`;
 const P=parseGame(g.pgn);if(!P)return '<div class="empty"><h3>Não foi possível ler esta partida</h3><p>O PGN recebido não pôde ser interpretado.</p></div>';
 const a=S.ana.get(g.key);const ok=a&&a.sum;
 if(S.view&&S.view.key!==g.key&&S.view.eng){S.view.eng.kill();S.view.eng=null}
 if(S.view){S.view.ex=null;S.view.bl=null}
 if(!S.view||S.view.key!==g.key)S.view={key:g.key,ply:S.route.ply!=null?S.route.ply+1:(ok?0:P.plies.length),flip:g.me==='b',best:true};
 if(S.route.ply!=null&&S.view.routePly!==S.route.ply){S.view.ply=S.route.ply+1;S.view.routePly=S.route.ply}
 S.view.hadAna=!!ok;
 const top=g.me==='w'?{n:g.opp,e:g.oelo,c:'b'}:{n:g.opp,e:g.oelo,c:'w'},bot={n:S.profile?.username||S.user,e:g.elo,c:g.me};
 if(S.view.flip!==(g.me==='b')){/* tabuleiro girado: inverte barras */}
 const crit=ok?a.sum.errs:[];const wide=innerWidth>1100;const V0mode=()=>S.view.bl?'line':'free';
 const accHelp=a=>`Estimada pelo Stockfish neste aparelho: cada lance vale pela queda da chance de vencer; erros graves pesam mais (média ponderada e média harmônica, como no método público do Lichess)${a.sum.accOut?`; ${a.sum.accOut} ${a.sum.accOut>1?'lances':'lance'} com a partida já decidida ficaram fora da média`:''}. A precisão oficial usa outro método, que não é público, então os números diferem.`;
 const pbar=p=>`<div class="pl"><span><span class="side-dot ${p.c}"></span><b>${esc(p.n)}</b> <span class="mut num">${p.e??''}</span></span><span class="num mut clk" data-clk="${p.c}"></span></div>`;
 const hasG=ok&&LAL.guidedCount&&LAL.guidedCount(g);const mode=V0mode();
 const meta=`${esc(CLN[g.cls]+' '+fmtTC(g.tc)+' · '+fdate(g.ts))}${ok?` · <span class="acc-h" title="${esc(accHelp(a))}">precisão ${fmt(a.sum.acc,1)}% (motor)</span>`:''}${g.offAcc!=null?` · <span title="Informada pela API; método não público">oficial ${fmt(g.offAcc,1)}%</span>`:''}`;
 return `<header class="vhd"><a href="#partidas" class="icon-btn vhd-b" aria-label="Voltar para Partidas">${ico('back','',18)}</a><div class="vhd-t"><h1><span class="${g.res}">${RES[g.res]}</span> contra ${esc(g.opp)}</h1><p title="${esc(g.opening)} · ${CLN[g.cls]} ${esc(fmtTC(g.tc))} · ${fdate(g.ts)} ${ftime(g.ts)}${HOW[g.how]?' · '+HOW[g.how]:''}">${meta} · ${esc(g.opening)}</p></div>${g.url?`<a class="icon-btn" href="${esc(g.url)}" target="_blank" rel="noopener" aria-label="Abrir no site de origem" title="Abrir no site de origem">${ico('ext')}</a>`:''}</header>
 ${LAL.rpGameLine?LAL.rpGameLine(g):''}
 <div class="seg vmodes" role="tablist" aria-label="Modo de estudo">${hasG?`<button role="tab" data-vmode="guided" aria-selected="false" title="Revisão guiada: você responde nos momentos decisivos">Revisão guiada</button>`:''}<button role="tab" data-vmode="free" aria-selected="${mode==='free'}">Análise livre</button><button role="tab" data-vmode="line" aria-selected="${mode==='line'}" ${ok?'':'disabled'}>Melhor linha</button></div>
 <div class="vw"><div>
  <div class="players" style="margin-bottom:6px">${pbar(S.view.flip?bot:top)}</div>
  <div class="bwrap bstage"><div class="evbar" id="evb" aria-hidden="true"><i></i></div><div id="bd"></div></div>
  <div class="exbar" id="exbar" hidden><span id="exinfo"></span><button class="btn sm" data-nv="exit">Voltar à partida</button></div>
  <div class="players" style="margin-top:6px">${pbar(S.view.flip?top:bot)}</div>
  <div class="navbar" role="group" aria-label="Navegar pelos lances"><button data-nv="first" aria-label="Início">${ico('first')}</button><button class="main" data-nv="prev" aria-label="Lance anterior">${ico('prev')}</button><button class="main" data-nv="next" aria-label="Próximo lance">${ico('next')}</button><button data-nv="last" aria-label="Fim">${ico('last')}</button></div>
  <div class="tools"><button class="icon-btn" data-nv="explore" aria-label="Explorar variantes: mover peças livremente" aria-pressed="false" title="Explorar variantes">${ico('target')}</button><button class="icon-btn" data-nv="flip" aria-label="Girar tabuleiro">${ico('flip')}</button><button class="icon-btn" data-nv="best" aria-label="Mostrar melhor lance" aria-pressed="${S.view.best}">${ico('bulb')}</button>${crit.length?`<button class="icon-btn" data-nv="crit" aria-label="Próximo momento crítico">!</button>`:''}<span class="evv num" id="evv" title="Avaliação do motor (brancas)"></span></div>
  </div>
 <div class="grid vside" style="gap:14px;align-content:start">
  <div class="mvbox"><div class="note" id="mvnote" aria-live="polite"></div><button class="lnk sm" id="mvmore" hidden aria-expanded="false">Ver explicação completa</button></div>
  ${ok?postSummary(g,a):`<div class="card"><h3>Resumo da partida</h3><p class="sm mut" style="margin:6px 0 0">${(Q.failed.get(g.key)||0)>=2?'A análise desta partida falhou duas vezes neste aparelho. Use “Reanalisar tudo” nas configurações para tentar de novo.':'A análise desta partida ainda não terminou. O resumo aparece aqui automaticamente.'}</p></div>`}
  <details class="sheet" id="mvsheet"${wide?' open':''}><summary><b>Lances</b><span class="sm mut" id="mvcur"></span></summary><div class="moves" id="mvs"></div></details>
  ${ok?`<details class="sheet" id="evsheet"${S.ui.evOpen?' open':''}><summary><b>Gráfico e momentos críticos</b><span class="sm mut">avaliação do motor</span></summary><div style="padding:4px 0 0"><div class="evg" id="evg" role="img" aria-label="Gráfico da avaliação ao longo da partida"></div>`:''}
  ${crit.length?`<div style="margin-top:12px"><h3 style="margin-bottom:10px">Momentos críticos</h3><div class="grid" style="gap:6px">${crit.slice(0,8).map(o=>`<button class="btn sm" style="justify-content:space-between" data-ply="${o.i}"><span><span class="mv-p">${esc(LAL.mvText(o))}</span> → <span class="mv-b">${esc(LAL.wordsOf(o.fen,o.best)||'')}</span></span><span class="sev ${o.cls==='b'||o.tags.some(t=>t.startsWith('mate'))?'bb':'mm'}">${o.tags[0]?esc(TAGS[o.tags[0]].n):CLS[o.cls]||''}</span></button>`).join('')}</div></div>`:''}${ok?'</div></details>':''}
 </div></div>`;
};
function plyCls(a,P,i){if(!a)return null;const p=P.plies[i];const s=p.c==='w'?1:-1;const b=wpW(a.ev[i]),af=wpW(a.ev[i+1]);const d=(b-af)*s;return d>=30?'b':d>=20?'m':d>=10?'i':null}
const clk=s=>s==null?'':`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`;
/* no celular a explicação começa recolhida (primeiras linhas) e abre com um toque */
function clampNote(){const n=$('#mvnote'),b=$('#mvmore');if(!n||!b)return;const small=innerWidth<=700;n.classList.toggle('clamp',small&&!n.classList.contains('open'));b.hidden=!small||(n.scrollHeight<=n.clientHeight+4&&!n.classList.contains('open'));b.textContent=n.classList.contains('open')?'Recolher':'Ver explicação completa';b.setAttribute('aria-expanded',n.classList.contains('open'))}
document.addEventListener('click',e=>{if(e.target.closest('#mvmore')){const n=$('#mvnote');n.classList.toggle('open');clampNote()}});
document.addEventListener('toggle',e=>{if(e.target.id==='evsheet')S.ui.evOpen=e.target.open},true);
AFTER.partida=()=>{
 const g=byKey.get(S.route.key);if(!g)return;const P=parseGame(g.pgn);if(!P)return;const a0=S.ana.get(g.key);const a=a0&&a0.sum?a0:null;const V=S.view;
 const cls=P.plies.map((p,i)=>plyCls(a,P,i));const SYM={b:'??',m:'?',i:'?!'};
 let mh='';P.plies.forEach((p,i)=>{if(p.c==='w'||i===0)mh+=`<span class="no num">${p.full}.</span>`;if(i===0&&p.c==='b')mh+='<span></span>';mh+=`<button data-ply="${i}" aria-label="${esc(label(p))}">${esc(LAL.wordsOf(p.fen,p.san))}${cls[i]?`<span class="s-${cls[i]}">${SYM[cls[i]]}</span>`:''}</button>`});
 $('#mvs').innerHTML=mh;
 const B=new LAL.Board($('#bd'),{interactive:true,flip:V.flip,label:'Tabuleiro da partida',onSwipe:d=>{if(!V.ex)nav(d)},onMove:(u,m)=>{const X=V.ex;if(!X)return;X.line=X.line.slice(0,X.i);X.line.push({u,san:m.san,w:LAL.moveWords(m),fen:B.fen});X.i++;drawEx()}});V.B=B;
 /* modo explorar: variantes livres a partir da posição atual, com desfazer/refazer e avaliação do motor */
 const exFen=()=>{const X=V.ex;return X.i?X.line[X.i-1].fen:X.fen0};
 const drawEx=()=>{const X=V.ex;const f=exFen();const lm=X.i?X.line[X.i-1].u:null;
  B.set({fen:f,flip:V.flip,last:lm?[lm.slice(0,2),lm.slice(2,4)]:[],arrows:[],interactive:true,color:'both'});
  $('#exbar').hidden=false;$('#exinfo').textContent='Explorando · '+(X.line.length?X.line.map((m,j)=>{const t=LAL.wordsOn()?m.w:m.san;return j<X.i?t:'('+t+')'}).join(LAL.wordsOn()?' · ':' '):'mova qualquer peça');
  $('#mvnote').innerHTML='<span class="mut">Avaliando a posição…</span>';clearTimeout(V.exT);V.exT=setTimeout(()=>exEval(f),120)};
 const exEval=async f=>{try{V.eng=V.eng||new LAL.Engine();await V.eng.ready;const ch=new Chess(f);const e=ch.in_checkmate()?{end:'mate'}:(ch.in_draw()||ch.in_stalemate())?{cp:0}:await LAL.evalPos(V.eng,f,12);if(!V.ex||exFen()!==f)return;
   const tw=f.split(' ')[1]==='w';const sg=tw?1:-1;const cp=e.end==='mate'?(tw?-1e4:1e4):e.mate!=null?(e.mate*sg>0?1e4:-1e4):(e.cp||0)*sg;
   $('#evb').style.setProperty('--w',LAL.wp(cp)+'%');$('#evb').style.visibility='';const vt=e.end==='mate'?'#':e.mate!=null?(e.mate*sg>0?'M':'−M')+Math.abs(e.mate):(cp>0?'+':cp<0?'−':'')+fmt(Math.abs(cp)/100,1);$('#evv').textContent=vt;
   $('#mvnote').innerHTML=LAL.posText?LAL.posText(f,e,g.me):`Avaliação do motor: ${vt}`}catch(err){if(V.ex)$('#mvnote').innerHTML='<span class="mut">Não foi possível avaliar esta posição agora.</span>'}};
 /* modo melhor linha: a sequência sugerida pelo motor a partir da posição atual, lance a lance */
 const curFen=()=>V.ply===0?P.plies[0]?.fen||new Chess().fen():(P.plies[V.ply]?P.plies[V.ply].fen:P.final);
 const drawBl=()=>{const L=V.bl;const st=L.line[L.i-1];const f=st?st.fen:L.fen0;
  B.set({fen:f,flip:V.flip,last:st?[st.u.slice(0,2),st.u.slice(2,4)]:[],arrows:L.i<L.line.length?[[L.line[L.i].u,'g']]:[],interactive:false,badges:[]});
  $('#exbar').hidden=false;$('#exinfo').textContent=L.line.length?`Melhor linha · ${L.i} de ${L.line.length}`:'Melhor linha · calculando…';
  if(L.err){$('#mvnote').innerHTML='<p class="mut" style="margin:0">Não foi possível calcular a melhor linha agora. Tente de novo em instantes.</p>';return}
  if(!L.line.length){$('#mvnote').innerHTML='<p class="mut" style="margin:0">Calculando a melhor linha a partir desta posição…</p>';return}
  const txt=st?LAL.plyText(L.line[L.i-1].pre,st.u,L.line[L.i-1].pre.split(' ')[1]===g.me):'';
  $('#mvnote').innerHTML=LAL.bubble({mood:'explica',title:L.i?`Melhor linha · lance ${L.i} de ${L.line.length}`:'Melhor linha',text:L.i?txt:`A partir desta posição, o motor sugere ${L.line.length} lance${L.line.length>1?'s':''}. A seta mostra o próximo; avance com os botões.`});clampNote()};
 const startBl=async()=>{const f0=curFen();V.ex=null;V.bl={fen0:f0,line:[],i:0};setMode();drawBl();
  try{V.eng=V.eng||new LAL.Engine();await V.eng.ready;const e=await LAL.evalPos(V.eng,f0,12);if(!V.bl||V.bl.fen0!==f0)return;
   const ch=new Chess(f0);const line=[];for(const u of (e.pv||[]).slice(0,8)){const pre=ch.fen();const m=ch.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||undefined});if(!m)break;line.push({u,san:m.san,fen:ch.fen(),pre})}
   V.bl.line=line;drawBl()}catch(err){if(V.bl){V.bl.err=true;drawBl()}}};
 const navBl=t=>{const L=V.bl;if(t==='prev')L.i=Math.max(0,L.i-1);else if(t==='next')L.i=Math.min(L.line.length,L.i+1);else if(t==='first')L.i=0;else if(t==='last')L.i=L.line.length;else return false;drawBl();return true};
 const setMode=()=>document.querySelectorAll('[data-vmode]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.vmode===(V.bl?'line':'free'))));
 $('#main').querySelectorAll('[data-vmode]').forEach(b=>b.addEventListener('click',()=>{const m=b.dataset.vmode;
  if(m==='guided'){const G=byKey.get(S.route.key);if(G&&LAL.startGuided&&LAL.startGuided(G))go('treino');return}
  if(m==='line'){if(!V.bl)startBl();return}
  if(V.bl){V.bl=null;setMode();draw()}}));
 const navEx=t=>{const X=V.ex;if(t==='prev')X.i=Math.max(0,X.i-1);else if(t==='next')X.i=Math.min(X.line.length,X.i+1);else if(t==='first')X.i=0;else if(t==='last')X.i=X.line.length;else return false;drawEx();return true};
 const draw=()=>{
  const k=V.ply;const fen=k===0?P.plies[0]?.fen||new Chess().fen():(P.plies[k]?P.plies[k].fen:P.final);const lp=P.plies[k-1];
  const arrows=[];if(V.best&&a&&a.best[k])arrows.push([a.best[k],'b']);
  if(V.ex){drawEx();return}
  if(V.bl){drawBl();return}
  B.set({fen,flip:V.flip,last:lp?[lp.u.slice(0,2),lp.u.slice(2,4)]:[],arrows,interactive:false,badges:[]});B.root.setAttribute('aria-label',lp?'Posição após '+label(lp):'Posição inicial');$('#exbar').hidden=true;
  const eb=$('#evb');if(a){eb.style.setProperty('--w',wpW(a.ev[k])+'%');eb.classList.toggle('fl',V.flip);eb.style.visibility='';const e0=dec(a.ev[k]);$('#evv').textContent=e0.end==='mate'?'#':e0.mate!=null?(e0.mate>0?'M':'−M')+Math.abs(e0.mate):(e0.cp>0?'+':e0.cp<0?'−':'')+fmt(Math.abs(e0.cp)/100,1)}else{eb.style.visibility='hidden';$('#evv').textContent=''}
  const last={w:null,b:null};for(let i=0;i<k;i++){const p=P.plies[i];if(p.clk!=null)last[p.c]=p.clk}
  document.querySelectorAll('[data-clk]').forEach(el=>{const c=el.dataset.clk;el.textContent=clk(last[c]??P.tc.base)});
  document.querySelectorAll('#mvs button').forEach(b=>b.classList.toggle('on',+b.dataset.ply===k-1));
  const on=$('#mvs button.on');if(on&&$('#mvsheet').open){const box=$('#mvs');const top=on.offsetTop-box.offsetTop;if(top<box.scrollTop||top>box.scrollTop+box.clientHeight-30)box.scrollTop=top-box.clientHeight/2}
  $('#mvcur').textContent=lp?label(lp)+` · ${k}/${P.plies.length}`:`0/${P.plies.length}`;
  let note='';
  if(k===0)note=`<p class="mut" style="margin:0">Posição inicial. ${matchMedia('(pointer:coarse)').matches?'Deslize no tabuleiro ou use os botões para avançar.':'Use as setas do teclado ou os botões para avançar.'}</p>`;
  else{const p=lp,c=cls[k-1];const mine=p.c===g.me;const e=a?dec(a.ev[k]):null;
   const o=a&&a.sum.errs.find(x=>x.i===k-1);
   const ev=e?(e.end==='mate'?'xeque-mate':e.mate!=null?`mate em ${Math.abs(e.mate)} para ${e.mate>0?'as brancas':'as pretas'}`:`${e.cp>0?'+':''}${fmt(e.cp/100,1)}`):null;
   const tech=`<details class="tech"><summary>Detalhes técnicos</summary><p>${esc(label(p))}${ev?` · avaliação ${esc(ev)}`:''}${p.clk!=null?` · relógio ${clk(p.clk)}${p.spent!=null?` (${fmt(p.spent,1)} s)`:''}`:''}${a&&a.best[k-1]?` · melhor ${esc(LAL.wordsU(p.fen,a.best[k-1])||'')}`:''}</p></details>`;
   if(o&&mine&&(c==='b'||c==='m'||o.n)){const X=LAL.explainMove(o);const mood=o.tags.includes('mate_perdido')?'pensa':'alerta';
    note=LAL.coach(mood,`<span class="ex-k">${esc(X.kind)} · lance ${p.full}</span>`,{html:true,fallback:''})+LAL.explainHTML(X,{noKind:S.cfg.coach!==false})}
   else if(o&&mine){const X=LAL.explainMove(o);note=LAL.explainHTML(X)}
   else{const txt=LAL.plyText(p.fen,p.u,mine);const cw=e?(e.end==='mate'?'Xeque-mate.':e.mate!=null?`Há mate forçado para ${e.mate>0?'as brancas':'as pretas'}.`:LAL.evalWords(e.cp)):'';
    const good=a&&mine&&a.best[k-1]===p.u&&cls[k-1]==null;
    note=`<div class="ex">${c?`<span class="ex-k">${CLS[c]}</span>`:good?'<span class="ex-k ok">Melhor lance</span>':''}<div class="ex-r"><b>${mine?'Seu lance':'Lance do adversário'}</b><span>${esc(txt)}${cw?' '+esc(cw):''}</span></div>${tech}</div>`;}
   if(!a)note+='<div class="sm mut" style="margin-top:6px">A análise desta partida ainda não terminou.</div>';}
  $('#mvnote').innerHTML=note;clampNote();
  drawEvg();
 };
 const drawEvg=()=>{const el=$('#evg');if(!el||!a)return;const W=el.clientWidth,H=el.clientHeight;if(!W)return;const n=a.ev.length;const X=i=>i/(n-1)*W,Y=v=>H-(wpW(v)/100)*H;
  let s=`<rect width="${W}" height="${H}" fill="#2a2f37"/><path d="M0,${H}${a.ev.map((v,i)=>`L${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join('')}L${W},${H}Z" fill="#eef1f5"/><line x1="0" x2="${W}" y1="${H/2}" y2="${H/2}" stroke="#8b9bb3" stroke-dasharray="3 3"/>`;
  cls.forEach((c,i)=>{if(c&&c!=='i'&&P.plies[i].c===g.me)s+=`<circle cx="${X(i+1)}" cy="${Y(a.ev[i+1])}" r="4" fill="${c==='b'?'#e0483a':'#f2b84b'}" stroke="#2a2f37" stroke-width="1"/>`});
  s+=`<line x1="${X(V.ply)}" x2="${X(V.ply)}" y1="0" y2="${H}" stroke="#4c6fff" stroke-width="2"/>`;
  el.innerHTML=`<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${s}</svg>`};
 const ro=new ResizeObserver(drawEvg);const eg=$('#evg');if(eg){ro.observe(eg);ROs.push(ro);eg.addEventListener('click',e=>{const r=eg.getBoundingClientRect();V.ply=Math.round((e.clientX-r.left)/r.width*(a.ev.length-1));draw()})}
 const max=P.plies.length;const critI=a?a.sum.errs.map(o=>o.i+1).sort((x,y)=>x-y):[];
 const nav=t=>{if(V.bl&&navBl(t))return;if(V.bl&&t!=='best'&&t!=='flip'){V.bl=null;setMode();if(t==='exit'){draw();return}}if(V.ex&&navEx(t))return;if(t==='explore'){if(V.ex)t='exit';else{const f=V.ply===0?P.plies[0]?.fen||new Chess().fen():(P.plies[V.ply]?P.plies[V.ply].fen:P.final);V.ex={fen0:f,line:[],i:0};$('[data-nv=explore]').setAttribute('aria-pressed','true');drawEx();return}}
  if(t==='exit'){V.ex=null;$('[data-nv=explore]').setAttribute('aria-pressed','false');draw();return}
  if(t==='first')V.ply=0;else if(t==='prev')V.ply=Math.max(0,V.ply-1);else if(t==='next')V.ply=Math.min(max,V.ply+1);else if(t==='last')V.ply=max;else if(t==='flip'){V.flip=!V.flip;if(V.eng){V.eng.kill();V.eng=null}V.ex=null;render();return}else if(t==='best'){V.best=!V.best;$('[data-nv=best]').setAttribute('aria-pressed',V.best)}else if(t==='crit'){const n=critI.find(i=>i>V.ply)??critI[0];if(n!=null)V.ply=n-1}draw()};
 $('#main').querySelectorAll('[data-nv]').forEach(b=>b.addEventListener('click',()=>nav(b.dataset.nv)));
 $('#main').querySelectorAll('[data-ply]').forEach(b=>b.addEventListener('click',()=>{V.ply=+b.dataset.ply+1;if(V.bl){V.bl=null;setMode()}draw();if(innerWidth<1100)$('#bd').scrollIntoView({block:'center',behavior:'smooth'})}));
 if(matchMedia('(max-height:520px) and (orientation:landscape)').matches&&S.route.ply==null)setTimeout(()=>$('.vw')?.scrollIntoView({block:'start'}),50);
 V.nav=nav;
 draw();
};
document.addEventListener('keydown',e=>{if(e.target.closest('input,textarea,select'))return;if(S.route.v==='partida'&&S.view?.nav){const m={ArrowLeft:'prev',ArrowRight:'next',Home:'first',End:'last',f:'flip'}[e.key];if(m){e.preventDefault();S.view.nav(m)}}});

/* ================= eventos globais ================= */
document.addEventListener('click',e=>{
 const gd=e.target.closest('[data-guided]');if(gd){const g=byKey.get(gd.dataset.guided);if(g&&LAL.startGuided&&LAL.startGuided(g))go('treino');else toast('Esta partida não tem momentos decisivos para revisar.');return}
 const tg=e.target.closest('[data-train-game]');if(tg){const g=byKey.get(tg.dataset.trainGame);if(g&&LAL.startGameSession){LAL.startGameSession(g);go('treino')}return}
 const t=e.target.closest('[data-tema]');if(t){S.ui.tema=t.dataset.tema;if(t.dataset.tsub)S.ui.tsub=t.dataset.tsub;else if(t.closest('#main'))S.ui.tsub='livre';LAL.resetTrainer&&LAL.resetTrainer();if(t.tagName==='BUTTON'){render();return}}
 else{const ts=e.target.closest('[data-tsub]');if(ts){S.ui.tsub=ts.dataset.tsub;LAL.resetTrainer&&LAL.resetTrainer();if(ts.tagName==='BUTTON'){render();return}}}
 const a=e.target.closest('[data-act]');if(a){const k=a.dataset.act;if(k==='cfg')LAL.openCfg();else if(k==='theme')cycleTheme();else if(k==='more'){S.ui.n+=40;render()}else if(k==='install')LAL.install&&LAL.install();else if(k==='reload')location.reload();return}
 const f=e.target.closest('[data-f]');if(f){S.ui[f.dataset.f]=f.dataset.v;S.ui.n=40;render();return}
 const c=e.target.closest('[data-cls]');if(c){S.ui.cls=c.dataset.cls;render();return}
 const s=e.target.closest('[data-sub]');if(s){S.ui[s.dataset.k||'sub']=s.dataset.sub;render();return}
 const g=e.target.closest('[data-tag]');if(g){S.ui.tagSel=g.dataset.tag;render();return}
 const r=e.target.closest('[data-rep]');if(r){S.ui.repCor=r.dataset.rep;S.ui.opSel=null;render();return}
});

/* aviso quando novas partidas terminam de ser analisadas */
LAL.onAnalysed=fin=>{
 const fresh=fin.filter(g=>S.fresh.has(g.key));if(!fresh.length)return;
 fresh.forEach(g=>S.fresh.delete(g.key));
 const last=fresh.sort((x,y)=>y.ts-x.ts)[0];
 toast(fresh.length===1?`Partida contra ${last.opp} analisada.`:`${fresh.length} partidas novas analisadas.`,{href:'#partida/'+keyOf(last.key),label:'Ver resumo'});
};
}
