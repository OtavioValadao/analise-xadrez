'use strict';
{
/* ================= utilidades ================= */
const $=(s,r=document)=>r.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=(n,d=0)=>n==null||!isFinite(n)?'–':Number(n).toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d});
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
const day=ts=>{const d=new Date(ts);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const fdate=ts=>new Date(ts).toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit',year:'2-digit'});
const ftime=ts=>new Date(ts).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});
const ago=ts=>{const m=Math.round((Date.now()-ts)/6e4);return m<1?'agora':m<60?`há ${m} min`:m<1440?`há ${Math.round(m/60)} h`:`há ${Math.round(m/1440)} d`};
const keyOf=id=>{let h=5381;for(const c of String(id))h=(h*33^c.charCodeAt(0))>>>0;return h.toString(36)};
const httpsOnly=u=>/^https:\/\//.test(u||'')?u:'';

const API='https://api.chess.com/pub/player/';
const VAL={p:0,n:3,b:3,r:5,q:9,k:0};
const PH={o:'Abertura',m:'Meio-jogo',e:'Final'};
const CLS={b:'Erro grave',m:'Erro',i:'Imprecisão'};
const CLN={bullet:'Bullet',blitz:'Blitz',rapid:'Rápida',daily:'Diária'};
const DRAWS=new Set(['agreed','repetition','stalemate','insufficient','50move','timevsinsufficient']);
const HOW={checkmated:'xeque-mate',resigned:'desistência',timeout:'tempo',abandoned:'abandono',agreed:'acordo',repetition:'repetição',stalemate:'afogamento',insufficient:'material insuficiente','50move':'50 lances',timevsinsufficient:'tempo e material',lose:'derrota',win:'vitória'};
const TAGS={
 deixou_peca:{n:'Peça sem defesa',d:'Depois do seu lance, a melhor resposta do adversário captura uma peça sua.',como:['Antes de soltar a peça: o que fica desprotegido depois deste lance?','Conte atacantes e defensores de cada peça sua atacada.','Treine as posições deste tema no modo Treino.']},
 tatica_perdida:{n:'Tática não vista',d:'O melhor lance era um xeque ou uma captura, e você jogou outra coisa perdendo vantagem.',como:['Em cada lance, liste xeques, capturas e ameaças, dos dois lados.','Temas: garfo, cravada, espeto, ataque descoberto, desvio.','Resolva as posições deste tema no Treino sem pressa.']},
 mate_permitido:{n:'Permitiu mate',d:'Depois do seu lance, o adversário passou a ter mate forçado.',como:['Antes de cada lance, veja todos os xeques que o adversário pode dar.','Evite abrir os peões do roque sem motivo; crie casa de fuga.','Padrões defensivos: mate de corredor e luft.']},
 mate_perdido:{n:'Mate perdido',d:'Havia mate forçado em até 6 lances e o lance jogado deixou o mate escapar.',como:['Com o rei adversário exposto, procure primeiro os xeques.','Mates em 2 e 3: corredor, sufocado, Anastasia, dama e bispo.','Refaça no Treino os mates que você perdeu.']},
 mate_lento:{n:'Mate mais lento',d:'Você manteve o mate, mas por um caminho mais longo que o mais curto.',como:['Antes do xeque, compare as opções: qual fecha a rede mais rápido?','Mate curto economiza relógio e evita contragolpes.','Treine as finalizações no modo Treino.']},
 pressa:{n:'Lance rápido demais',d:'Erro feito em poucos segundos, quando ainda havia tempo no relógio.',como:['Regra pessoal: havendo captura ou xeque possível, pense pelo menos 5 segundos.','Faça a checagem de segurança antes de mover.','Prefira ritmos com incremento enquanto ajusta o hábito.']},
 apuro_tempo:{n:'Erro com pouco tempo',d:'Erro com menos de 10% do tempo inicial no relógio.',como:['Gaste menos tempo na abertura com um repertório conhecido.','Meta: chegar ao lance 20 com pelo menos 40% do tempo.','Algumas partidas em ritmo mais lento para treinar o cálculo.']},
 vitoria_escapou:{n:'Vitória que escapou',d:'Você chegou a mais de 90% de chance de vencer e não venceu.',como:['Com vantagem, troque peças (não peões) e simplifique.','Numa posição ganha, verifique as ameaças antes de cada lance.','Finais básicos para converter: rei e peão, torre contra peões.']},
 sem_roque:{n:'Rei no centro',d:'Sem roque nos primeiros 15 lances com as damas no tabuleiro.',como:['Desenvolva cavalos e bispos e roque até o lance 10.','Não mova a mesma peça duas vezes antes de desenvolver tudo.','Revise as aberturas com pior resultado na aba Análise.']}
};
const WT={deixou_peca:1.4,mate_permitido:1.5,tatica_perdida:1.2,mate_perdido:1.3,vitoria_escapou:1.2,apuro_tempo:.9,pressa:.9,mate_lento:.6,sem_roque:.7};
const BANDS=[
 {max:800,nome:'até 800',meta:800,foco:['Não deixar peças desprotegidas: conferir o que o adversário ataca antes de cada lance.','Mates básicos: dama e rei contra rei, torre e rei contra rei.','Abertura por princípios: centro, peças para fora, roque até o lance 10.']},
 {max:1200,nome:'800 a 1200',meta:1200,foco:['Táticas básicas todo dia: garfo, cravada, espeto, ataque descoberto.','Verificação de xeques, capturas e ameaças antes de cada lance.','Mates em 1 e 2; mate com torre.']},
 {max:1600,nome:'1200 a 1600',meta:1600,foco:['Calcular 2 a 3 lances quando houver capturas e xeques.','Finais essenciais: oposição, regra do quadrado, Lucena e Philidor.','Repertório pequeno: uma defesa contra 1.e4 e uma contra 1.d4.','Gestão do relógio: guardar tempo para o meio-jogo.']},
 {max:2000,nome:'1600 a 2000',meta:2000,foco:['Planos de meio-jogo a partir da estrutura de peões.','Finais de torre e de peças menores.','Profilaxia: o que o adversário quer fazer?']},
 {max:1e9,nome:'acima de 2000',meta:null,foco:['Preparação de aberturas com análise própria.','Cálculo longo com visualização.','Revisão profunda das derrotas.']}
];
const IC={
 home:'<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
 list:'<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
 chart:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" fill="none"/>',
 target:'<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/>',
 plan:'<path d="M4 5h16v15H4zM4 9h16M9 3v4M15 3v4M8 13h3M8 16h6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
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
 ext:'<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'
};
const ico=(n,c='')=>`<svg viewBox="0 0 24 24" class="${c}" aria-hidden="true">${IC[n]}</svg>`;

/* ================= armazenamento (IndexedDB) ================= */
let idb=null;
function openDB(){return new Promise(res=>{try{const r=indexedDB.open('lance-a-lance',1);r.onupgradeneeded=()=>{const d=r.result;for(const s of ['games','ana','kv'])if(!d.objectStoreNames.contains(s))d.createObjectStore(s)};r.onsuccess=()=>res(r.result);r.onerror=()=>res(null);r.onblocked=()=>res(null)}catch(e){res(null)}})}
function put(store,k,v){if(!idb)return Promise.resolve();return new Promise(res=>{try{const t=idb.transaction(store,'readwrite');t.objectStore(store).put(v,k);t.oncomplete=res;t.onerror=()=>res()}catch(e){res()}})}
function putMany(store,arr){if(!idb||!arr.length)return Promise.resolve();return new Promise(res=>{try{const t=idb.transaction(store,'readwrite');const st=t.objectStore(store);arr.forEach(([k,v])=>st.put(v,k));t.oncomplete=res;t.onerror=()=>res()}catch(e){res()}})}
function getAll(store){if(!idb)return Promise.resolve([]);return new Promise(res=>{try{const t=idb.transaction(store);const st=t.objectStore(store);const ks=st.getAllKeys(),vs=st.getAll();t.oncomplete=()=>res(ks.result.map((k,i)=>[k,vs.result[i]]));t.onerror=()=>res([])}catch(e){res([])}})}
function clearAll(){if(!idb)return Promise.resolve();return new Promise(res=>{const t=idb.transaction(['games','ana','kv'],'readwrite');['games','ana','kv'].forEach(s=>t.objectStore(s).clear());t.oncomplete=res;t.onerror=()=>res()})}
const kv=(k,v)=>put('kv',k,v);

/* ================= estado ================= */
const S={user:'',profile:null,stats:null,games:new Map(),ana:new Map(),cfg:{months:6,limit:100,depth:12},fetched:{},train:{},log:{},lastSync:0,
 sync:{state:'idle',text:'',p:null},route:{v:'painel'},ui:{cls:null,res:'all',rit:'all',cor:'all',q:'',n:40,sub:'padroes',tagSel:'all',tema:'todos'},view:null,offline:false};
const byKey=new Map();
function myGames(){return [...S.games.values()].filter(g=>g.user===S.user).sort((a,b)=>b.ts-a.ts)}
function analysed(){return myGames().filter(g=>S.ana.has(g.id)).map(g=>({g,a:S.ana.get(g.id)}))}

/* ================= PGN ================= */
function headers(raw){const H={};raw.replace(/^\[(\w+)\s+"((?:[^"\\]|\\.)*)"\]\s*$/gm,(_,k,v)=>{H[k]=v;return ''});return H}
function material(ch){let m=0,q=0;for(const row of ch.board())for(const p of row)if(p){m+=VAL[p.type];if(p.type==='q')q++}return{m,q}}
function phaseOf(ch,full){const {m,q}=material(ch);if(m<=26||(q===0&&m<=34))return 'e';if(full<=12)return 'o';return 'm'}
function parseTC(tc){if(!tc||tc==='-'||tc.includes('/'))return{base:null,inc:0};const [b,i]=tc.split('+').map(Number);return{base:b,inc:i||0}}
function clsOfTC(tc){const {base,inc}=parseTC(tc);if(base==null)return 'daily';const t=base+40*inc;return t<180?'bullet':t<600?'blitz':'rapid'}
const parsedCache=new Map();
function parseGame(raw){
 if(parsedCache.has(raw))return parsedCache.get(raw);
 const H=headers(raw);if(H.Variant&&!/standard/i.test(H.Variant))return null;
 const body=raw.replace(/^\[.*\]\s*$/gm,'').trim();
 const ch=new Chess();if(H.SetUp==='1'&&H.FEN&&!ch.load(H.FEN))return null;
 const toks=body.replace(/\([^()]*\)/g,' ').match(/\{[^}]*\}|[^\s{}]+/g)||[];
 const plies=[];const tc=parseTC(H.TimeControl);
 for(let t of toks){
  if(t[0]==='{'){const m=/%clk\s+(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(t);if(m&&plies.length)plies[plies.length-1].clk=+m[1]*3600+ +m[2]*60+ +m[3];continue}
  t=t.replace(/^\d+\.+/,'').replace(/[!?]+$/,'');if(!t||/^(1-0|0-1|1\/2-1\/2|\*)$/.test(t)||/^\$\d+$/.test(t))continue;
  const fen=ch.fen(),full=+fen.split(' ')[5],ph=phaseOf(ch,full);
  const mv=ch.move(t,{sloppy:true});if(!mv)return null;
  plies.push({fen,san:mv.san,u:mv.from+mv.to+(mv.promotion||''),c:mv.color,full,ph,flags:mv.flags});
 }
 const last={w:tc.base,b:tc.base};
 plies.forEach(p=>{if(p.clk!=null){if(last[p.c]!=null)p.spent=Math.max(0,Math.round((last[p.c]-p.clk+tc.inc)*10)/10);last[p.c]=p.clk}});
 const out={H,plies,final:ch.fen(),tc};parsedCache.set(raw,out);return out;
}
function openingName(url,H){if(url){const seg=decodeURIComponent(url.split('/').pop()||'');const w=[];for(const x of seg.split('-')){if(/^\d/.test(x))break;w.push(x)}if(w.length)return w.join(' ').replace(/\bs\b/g,"'s")}return (H&&(H.Opening||H.ECO))||'Abertura desconhecida'}
function recFromJSON(g,u){
 if(g.rules&&g.rules!=='chess')return null;if(!g.pgn)return null;
 const w=g.white||{},b=g.black||{};const me=(w.username||'').toLowerCase()===u?'w':(b.username||'').toLowerCase()===u?'b':null;if(!me)return null;
 const M=me==='w'?w:b,O=me==='w'?b:w;const res=M.result==='win'?'win':DRAWS.has(M.result)?'draw':'loss';
 const id=g.url||g.uuid||keyOf(g.pgn);
 return{id,user:u,ts:(g.end_time||0)*1000,cls:g.time_class||clsOfTC(g.time_control),tc:g.time_control||'',rated:!!g.rated,me,res,how:res==='win'?O.result:M.result,opp:O.username||'?',oelo:O.rating||null,elo:M.rating||null,opening:openingName(g.eco),url:httpsOnly(g.url),acc:g.accuracies?g.accuracies[me==='w'?'white':'black']:null,pgn:g.pgn};
}
function recFromPGN(raw,u){
 const H=headers(raw);const me=(H.White||'').toLowerCase()===u?'w':(H.Black||'').toLowerCase()===u?'b':null;if(!me)return null;
 if(H.Variant&&!/standard/i.test(H.Variant))return null;
 const r=H.Result,res=r==='1/2-1/2'?'draw':(r==='1-0')===(me==='w')?'win':'loss';
 const d=(H.UTCDate||H.Date||'').replace(/\./g,'-'),ts=Date.parse(d+'T'+(H.UTCTime||'12:00:00')+'Z')||Date.now();
 const id=H.Link||keyOf(raw);
 return{id,user:u,ts,cls:clsOfTC(H.TimeControl),tc:H.TimeControl||'',rated:true,me,res,how:'',opp:(me==='w'?H.Black:H.White)||'?',oelo:+(me==='w'?H.BlackElo:H.WhiteElo)||null,elo:+(me==='w'?H.WhiteElo:H.BlackElo)||null,opening:openingName(H.ECOUrl,H),url:httpsOnly(H.Link),acc:null,pgn:raw};
}

/* ================= motor ================= */
class Engine{
 constructor(){
  const wasm=typeof WebAssembly==='object'&&WebAssembly.validate&&WebAssembly.validate(Uint8Array.of(0,97,115,109,1,0,0,0));
  this.w=new Worker(wasm?'stockfish.wasm.js':'stockfish.js');
  this.h=null;this.w.onmessage=e=>this.h&&this.h(String(e.data));this.w.onerror=e=>{this.err=e};
  this.ready=new Promise(r=>{this.h=l=>{if(l.trim()==='readyok'){this.h=null;r()}}});
  ['uci','setoption name Hash value 16','isready'].forEach(c=>this.w.postMessage(c));
 }
 go(fen,depth){return new Promise(res=>{let last={t:'cp',v:0};this.h=l=>{if(l.startsWith('info ')&&l.includes(' score ')&&!/bound/.test(l)){const m=/score (cp|mate) (-?\d+)/.exec(l);if(m)last={t:m[1],v:+m[2]}}else if(l.startsWith('bestmove')){this.h=null;const b=l.split(/\s+/)[1];res({...last,best:b&&b!=='(none)'?b:null})}};this.w.postMessage('position fen '+fen);this.w.postMessage('go depth '+depth+' movetime 3000')})}
 kill(){try{this.w.terminate()}catch(e){}}
}
async function evalPos(eng,fen,depth){
 const ch=new Chess(fen),s=fen.split(' ')[1]==='w'?1:-1;
 if(ch.in_checkmate())return{cp:-10000*s,mate:null,end:'mate',best:null};
 if(ch.game_over())return{cp:0,mate:null,end:'draw',best:null};
 const r=await eng.go(fen,depth);
 return r.t==='mate'?{cp:null,mate:r.v*s,best:r.best}:{cp:r.v*s,mate:null,best:r.best};
}
const enc=e=>e.end==='mate'?(e.cp>0?10000:-10000):e.mate!=null?(e.mate>0?10000-e.mate:-10000-e.mate):clamp(e.cp,-8999,8999);
const dec=v=>v>=9000?(v===10000?{cp:10000,mate:null,end:'mate'}:{cp:null,mate:10000-v}):v<=-9000?(v===-10000?{cp:-10000,mate:null,end:'mate'}:{cp:null,mate:-(10000+v)}):{cp:v,mate:null};
const wp=cp=>50+50*(2/(1+Math.exp(-0.00368208*clamp(cp,-4000,4000)))-1);
const cpOf=e=>e.mate!=null?(e.mate>0?10000-e.mate*10:-10000-e.mate*10):e.cp;
const wpW=v=>wp(cpOf(dec(v)));
function uciSan(fen,u){if(!u)return null;try{const ch=new Chess(fen);const m=ch.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||'q'});return m?m.san:null}catch(e){return null}}
const label=p=>p.full+(p.c==='w'?'. ':'... ')+p.san;

/* ================= análise de uma partida ================= */
function summarize(P,E,me){
 const U=e=>me==='w'?e:{cp:e.cp==null?null:-e.cp,mate:e.mate==null?null:-e.mate,end:e.end,best:e.best};
 const z=()=>({n:0,acc:0,b:0,m:0,i:0});
 const S2={phase:{o:z(),m:z(),e:z()},errs:[],mates:[],tags:{},mateCh:0,mateOk:0,acc:null,maxWp:0};
 const base=P.tc.base;let accSum=0,accN=0,castled=false;
 const tag=(t,o)=>{S2.tags[t]=(S2.tags[t]||0)+1;o&&o.tags.push(t)};
 P.plies.forEach((p,i)=>{
  if(p.c!==me)return;
  if(/[kq]/.test(p.flags)&&i<30)castled=true;
  const b=U(E[i]),a=U(E[i+1]);const wb=wp(cpOf(b)),wa=wp(cpOf(a));S2.maxWp=Math.max(S2.maxWp,wb);
  const drop=Math.max(0,wb-wa),acc=clamp(103.1668*Math.exp(-0.04354*drop)-3.1669,0,100);
  const Q=S2.phase[p.ph];Q.n++;Q.acc+=acc;accSum+=acc;accN++;
  const cls=drop>=30?'b':drop>=20?'m':drop>=10?'i':null;if(cls)Q[cls]++;
  const bestSan=uciSan(p.fen,E[i].best);
  const o={i,mv:label(p),san:p.san,best:bestSan,u:p.u,bu:E[i].best,cls,drop:Math.round(drop),ph:p.ph,fen:p.fen,clk:p.clk??null,spent:p.spent??null,tags:[]};
  let keep=cls==='b'||cls==='m';
  if(b.mate>0&&b.mate<=6){
   S2.mateCh++;
   if(a.end==='mate'||(a.mate>0&&a.mate<=b.mate-1))S2.mateOk++;
   else{const kind=a.mate>0?'mate_lento':'mate_perdido';tag(kind,o);keep=true;o.n=b.mate;o.after=a.mate>0?a.mate:null;S2.mates.push({i,n:b.mate,kind,after:o.after})}
  }
  if(cls==='b'||cls==='m'){
   if(a.mate<0&&!(b.mate<0))tag('mate_permitido',o);
   const ob=E[i+1].best;if(ob){const nx=new Chess(P.plies[i+1]?P.plies[i+1].fen:P.final);const pc=nx.get(ob.slice(2,4));if(pc&&pc.color===me&&VAL[pc.type]>=3)tag('deixou_peca',o)}
   if(bestSan&&bestSan!==p.san&&/[x+#]/.test(bestSan)&&!o.tags.some(t=>t.startsWith('mate')))tag('tatica_perdida',o);
   if(base&&p.spent!=null&&p.spent<(base>=600?5:base>=180?2.5:1)&&p.clk>base*.1)tag('pressa',o);
   if(base&&p.clk!=null&&p.clk<Math.max(10,base*.1))tag('apuro_tempo',o);
  }
  if(keep)S2.errs.push(o);
 });
 S2.maxWp=Math.round(S2.maxWp);S2.acc=accN?accSum/accN:null;
 S2.errs.sort((x,y)=>y.drop-x.drop);S2.errs=S2.errs.slice(0,16);
 return S2;
}
function gameTags(g,s,P){
 if(s.maxWp>=90&&g.res!=='win')s.tags.vitoria_escapou=1;
 if(P.plies.length>=30){let castled=P.plies.slice(0,30).some(p=>p.c===g.me&&/[kq]/.test(p.flags));if(!castled&&material(new Chess(P.plies[29].fen)).q===2)s.tags.sem_roque=1}
}

/* ================= fila de análise (vários motores) ================= */
const Q={running:false,engines:[],total:0,done:0,t0:0,stop:false,pos:0,posTotal:0};
function poolSize(){return clamp((navigator.hardwareConcurrency||2)-1,1,4)}
function queueList(){return myGames().slice(0,S.cfg.limit>=9999?1e9:S.cfg.limit).filter(g=>{const a=S.ana.get(g.id);return !a||a.v!==2}).filter(g=>parseGame(g.pgn))}
async function runQueue(){
 if(Q.running)return;const list=queueList();if(!list.length){idleStatus();return}
 Q.running=true;Q.stop=false;Q.total=list.length;Q.done=0;Q.t0=Date.now();Q.posTotal=list.reduce((s,g)=>s+parseGame(g.pgn).plies.length+1,0);Q.pos=0;
 const n=Math.min(poolSize(),list.length);
 try{
  while(Q.engines.length<n)Q.engines.push(new Engine());
  await Promise.all(Q.engines.slice(0,n).map(e=>Promise.race([e.ready,new Promise((_,r)=>setTimeout(()=>r(new Error('O motor não carregou')),20000))])));
  const depth=S.cfg.depth;
  await Promise.all(Q.engines.slice(0,n).map(async eng=>{
   while(list.length&&!Q.stop){
    const g=list.shift();const P=parseGame(g.pgn);const fens=P.plies.map(p=>p.fen).concat(P.final);const E=[];
    eng.w.postMessage('ucinewgame');
    for(const f of fens){if(Q.stop)return;E.push(await evalPos(eng,f,depth));Q.pos++;progress()}
    const s=summarize(P,E,g.me);gameTags(g,s,P);
    const rec={v:2,depth,ev:E.map(enc),best:E.map(e=>e.best||''),sum:s};
    S.ana.set(g.id,rec);put('ana',g.id,rec);Q.done++;progress(true);
   }
  }));
 }catch(e){console.error(e);setStatus('err',`Falha no motor: ${e.message}. Recarregue a página para tentar de novo.`)}
 Q.running=false;
 if(!Q.stop){idleStatus();if(Q.done)toast(`Análise concluída: ${Q.done} partida${Q.done>1?'s':''}.`);scheduleRender(true)}
}
let lastP=0;
function progress(force){
 const now=Date.now();if(!force&&now-lastP<400)return;lastP=now;
 const el=(now-Q.t0)/Math.max(1,Q.pos)*(Q.posTotal-Q.pos)/1000;
 const rest=el<60?'menos de 1 min':el<3600?`~${Math.ceil(el/60)} min`:`~${(el/3600).toFixed(1)} h`;
 setStatus('busy',`Analisando ${Q.done} de ${Q.total} partidas · ${rest}`,Q.pos/Q.posTotal);
 if(force)scheduleRender();
}
function stopQueue(){Q.stop=true;Q.engines.forEach(e=>e.kill());Q.engines=[];Q.running=false}

/* ================= sincronização ================= */
let syncing=false,retryT=null;
async function api(path){const r=await fetch(API+path,{cache:'no-cache'});if(!r.ok){const e=new Error('HTTP '+r.status);e.status=r.status;throw e}return r.json()}
function recentMonth(ym){const d=new Date(),p=new Date(d.getFullYear(),d.getMonth()-1,1);const f=x=>x.getFullYear()+'/'+String(x.getMonth()+1).padStart(2,'0');return ym>=f(p)}
async function sync(manual){
 if(syncing||!S.user)return;syncing=true;clearTimeout(retryT);
 setStatus('busy','Buscando partidas novas…');let add=0;
 try{
  const u=S.user;
  try{S.profile=await api(encodeURIComponent(u));kv('profile',S.profile)}catch(e){if(e.status===404){setStatus('err','Usuário não encontrado.');syncing=false;return}if(!e.status)throw e}
  try{S.stats=await api(encodeURIComponent(u)+'/stats');kv('stats',S.stats)}catch(e){if(!e.status)throw e}
  const arch=(await api(encodeURIComponent(u)+'/games/archives')).archives||[];
  const sel=S.cfg.months>=999?arch:arch.slice(-S.cfg.months);
  for(const [k,url] of sel.slice().reverse().entries()){
   const ym=url.slice(-7);if(S.fetched[ym]&&!recentMonth(ym))continue;
   setStatus('busy',`Baixando ${ym.slice(5)}/${ym.slice(0,4)} (${k+1} de ${sel.length})…`);
   let data;try{data=await getJSONurl(url)}catch(e){if(!e.status)throw e;continue}
   const batch=[];for(const g of data.games||[]){const r=recFromJSON(g,u);if(r&&!S.games.has(r.id)){S.games.set(r.id,r);byKey.set(keyOf(r.id),r);batch.push([r.id,r]);add++}}
   await putMany('games',batch);
   if(!recentMonth(ym))S.fetched[ym]=1;
   if(batch.length)scheduleRender();
  }
  S.lastSync=Date.now();S.offline=false;kv('fetched',S.fetched);kv('lastSync',S.lastSync);
  if(add&&(manual||S.lastSync))toast(add===1?'1 partida nova encontrada.':`${add} partidas novas encontradas.`);
  else if(manual)toast('Tudo em dia. Nenhuma partida nova.');
 }catch(e){
  console.warn(e);S.offline=!e.status;
  setStatus('err',e.status===429?'Muitas consultas seguidas. Tentando de novo em 1 minuto.':e.status?`A API respondeu ${e.status}. Tentando de novo em 1 minuto.`:'Sem acesso à API agora. Tentando de novo em 1 minuto.');
  retryT=setTimeout(()=>sync(),60000);syncing=false;scheduleRender(true);runQueue();return;
 }
 syncing=false;scheduleRender(true);runQueue();if(!Q.running)idleStatus();
}
async function getJSONurl(url){if(!/^https:\/\/api\.chess\.com\/pub\//.test(url))throw Object.assign(new Error('url'),{status:400});const r=await fetch(url,{cache:'no-cache'});if(!r.ok){const e=new Error('HTTP '+r.status);e.status=r.status;throw e}return r.json()}
function idleStatus(){if(syncing||Q.running)return;const pend=queueList().length;setStatus(S.offline?'err':'ok',S.offline?'Sem acesso à API. Mostrando dados salvos.':S.lastSync?`Tudo em dia · atualizado ${ago(S.lastSync)}`:'Pronto')}
setInterval(()=>{if(document.visibilityState==='visible'&&S.user&&Date.now()-S.lastSync>10*6e4)sync();else idleStatus()},60000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&S.user&&Date.now()-S.lastSync>3*6e4)sync()});

/* ================= status e toasts ================= */
function setStatus(state,text,p){S.sync={state,text,p:p??null};for(const el of document.querySelectorAll('[data-status]')){el.className='status'+(state==='busy'?' busy':state==='err'?' err':'');el.innerHTML=`<span class="dot"></span><div style="flex:1;min-width:0"><div class="txt">${esc(text)}</div>${p!=null?`<div class="pbar"><i style="width:${(p*100).toFixed(1)}%"></i></div>`:''}</div>`}}
function toast(t){const el=document.createElement('div');el.className='toast';el.textContent=t;$('#toasts').append(el);setTimeout(()=>el.remove(),4200)}

/* ================= agregados ================= */
const rate=(A,t)=>A.length?A.reduce((s,x)=>s+(x.a.sum.tags[t]||0),0)/A.length:0;
function phaseStats(A,ph){let n=0,acc=0,b=0,m=0;A.forEach(x=>{const P=x.a.sum.phase[ph];n+=P.n;acc+=P.acc;b+=P.b;m+=P.m});return{n,acc:n?acc/n:null,b:b/(A.length||1),err:(b+m)/(A.length||1)}}
const graves=x=>x.a.sum.phase.o.b+x.a.sum.phase.m.b+x.a.sum.phase.e.b;
const errosN=x=>graves(x)+x.a.sum.phase.o.m+x.a.sum.phase.m.m+x.a.sum.phase.e.m;
function weaknesses(A){return Object.keys(TAGS).map(t=>({t,r:rate(A,t),c:A.reduce((s,x)=>s+(x.a.sum.tags[t]||0),0)})).filter(x=>x.c>0).sort((a,b)=>b.r*WT[b.t]-a.r*WT[a.t])}
function mainClass(G){const c={};G.forEach(g=>c[g.cls]=(c[g.cls]||0)+1);return Object.keys(c).sort((a,b)=>c[b]-c[a])[0]||'blitz'}
function curRating(cls){const st=S.stats&&S.stats['chess_'+cls];if(st&&st.last)return st.last.rating;const g=myGames().find(g=>g.cls===cls&&g.elo);return g?g.elo:null}
const score=G=>G.length?G.reduce((s,g)=>s+(g.res==='win'?1:g.res==='draw'?.5:0),0)/G.length*100:null;
function months(A){const m={};A.forEach(x=>{const k=day(x.g.ts).slice(0,7);(m[k]=m[k]||[]).push(x)});return Object.keys(m).sort().map(k=>({k,A:m[k]}))}

/* ================= tabuleiro SVG ================= */
function boardSVG(o){
 const {fen,flip=false,arrows=[],hl=[],dests=[],sel=null,hit=false,coords=true}=o;
 const rows=fen.split(' ')[0].split('/').map(r=>r.replace(/\d/g,d=>'1'.repeat(+d)));
 const pos=sq=>{const F=sq.charCodeAt(0)-97,R=8-+sq[1];return[(flip?7-F:F)*40,(flip?7-R:R)*40]};
 let s=`<svg class="board" viewBox="0 0 320 320" role="img" aria-label="Tabuleiro">`;
 for(let r=0;r<8;r++)for(let f=0;f<8;f++)s+=`<rect x="${f*40}" y="${r*40}" width="40" height="40" class="${(r+f)%2?'d':'l'}"/>`;
 hl.forEach(sq=>{if(!sq)return;const [x,y]=pos(sq);s+=`<rect x="${x}" y="${y}" width="40" height="40" fill="var(--hl)"/>`});
 if(sel){const [x,y]=pos(sel);s+=`<rect x="${x}" y="${y}" width="40" height="40" fill="rgba(76,111,255,.45)"/>`}
 if(coords)for(let k=0;k<8;k++){const file=String.fromCharCode(97+(flip?7-k:k)),rank=flip?k+1:8-k;s+=`<text class="co" x="${k*40+35}" y="317" text-anchor="end" fill="${k%2?'#6b7c96':'#e3e8ef'}">${file}</text><text class="co" x="2.5" y="${k*40+8.5}" fill="${k%2?'#e3e8ef':'#6b7c96'}">${rank}</text>`}
 for(let R=0;R<8;R++)for(let F=0;F<8;F++){const c=rows[R][F];if(c==='1')continue;const x=(flip?7-F:F)*40,y=(flip?7-R:R)*40;s+=`<use href="#p-${c===c.toUpperCase()?'w':'b'}${c.toLowerCase()}" x="${x}" y="${y}" width="40" height="40"/>`}
 dests.forEach(d=>{const [x,y]=pos(d.to);s+=d.cap?`<circle cx="${x+20}" cy="${y+20}" r="17" fill="none" stroke="rgba(20,30,50,.35)" stroke-width="4"/>`:`<circle cx="${x+20}" cy="${y+20}" r="6" fill="rgba(20,30,50,.35)"/>`});
 arrows.forEach(([u,c])=>{if(!u)return;const [x1,y1]=pos(u.slice(0,2)),[x2,y2]=pos(u.slice(2,4));const ax=x1+20,ay=y1+20,bx=x2+20,by=y2+20,dx=bx-ax,dy=by-ay,L=Math.hypot(dx,dy)||1,ex=bx-dx/L*12,ey=by-dy/L*12;const col=c==='r'?'#e0483a':c==='g'?'#1f9d63':'#3d63f5';s+=`<line x1="${ax}" y1="${ay}" x2="${ex}" y2="${ey}" stroke="${col}" stroke-width="7" stroke-linecap="round" opacity=".82" marker-end="url(#ah-${c})"/>`});
 if(hit)for(let r=0;r<8;r++)for(let f=0;f<8;f++){const F=flip?7-f:f,R=flip?7-r:r;s+=`<rect class="hit" data-sq="${String.fromCharCode(97+F)}${8-R}" x="${f*40}" y="${r*40}" width="40" height="40"/>`}
 return s+'</svg>';
}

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
  if(se.fill)s+=`<path d="${d}L${X(se.pts[se.pts.length-1].x)},${H-mb}L${X(se.pts[0].x)},${H-mb}Z" fill="${se.color}" opacity=".10"/>`;
  s+=`<path d="${d}" fill="none" stroke="${se.color}" stroke-width="${se.w||2.2}" stroke-linejoin="round" stroke-linecap="round"/>`;
  if(se.dots)se.pts.forEach(p=>s+=`<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="3.2" fill="${se.color}"/>`);
  const L=se.pts[se.pts.length-1];s+=`<circle cx="${X(L.x)}" cy="${Y(L.y)}" r="4" fill="${se.color}" stroke="var(--sf)" stroke-width="2"/>`});
 return `<svg>${s}</svg>`})}
function spark(vals,color){if(vals.length<2)return '';const W=200,H=34,mn=Math.min(...vals),mx=Math.max(...vals),r=mx-mn||1;const d=vals.map((v,i)=>(i?'L':'M')+(i/(vals.length-1)*W).toFixed(1)+','+(H-3-(v-mn)/r*(H-6)).toFixed(1)).join('');return `<svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><path d="${d}" fill="none" stroke="${color}" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`}
function delta(v,good,unit='',d=0){if(v==null||!isFinite(v))return '';const g=good==='up'?v>0:v<0;const flat=Math.abs(v)<(d?0.05:0.5);return `<span class="d ${flat?'delta-flat':g?'delta-up':'delta-down'}">${v>0?'+':''}${fmt(v,d)}${unit}</span>`}

/* ================= navegação ================= */
const NAV=[['painel','Painel','home'],['partidas','Partidas','list'],['analise','Análise','chart'],['treino','Treino','target'],['plano','Plano','plan']];
function parseHash(){const h=decodeURIComponent(location.hash.slice(1));const [v,a,b]=h.split('/');if(v==='partida'&&a)return{v,key:a,ply:b!=null?+b:null};return{v:NAV.some(n=>n[0]===v)?v:'painel'}}
window.addEventListener('hashchange',()=>{S.route=parseHash();S.view=null;render();window.scrollTo(0,0)});
function go(h){if(location.hash==='#'+h){S.route=parseHash();render()}else location.hash=h}

/* ================= renderização ================= */
let rT=null;
function scheduleRender(now){
 const live=['painel','partidas','analise','plano'].includes(S.route.v)||(S.route.v==='treino'&&!TR.cur);
 if(!live){updBadges();return}
 clearTimeout(rT);rT=setTimeout(render,now?0:1200);
}
function updBadges(){const n=dueList().length;document.querySelectorAll('[data-badge]').forEach(el=>{el.textContent=n>99?'99+':n;el.hidden=!n})}
function shell(){
 const pr=S.profile||{},av=httpsOnly(pr.avatar);
 const nav=NAV.map(([k,n,i])=>`<a href="#${k}" data-nav="${k}">${ico(i)}<span>${n}</span>${k==='treino'?'<span class="badge" data-badge hidden></span>':''}</a>`).join('');
 $('#root').innerHTML=`<div class="app">
 <aside class="side"><div class="brand"><span class="logo">${logo()}</span>Lance a Lance</div><nav class="nav">${nav}</nav>
  <div class="foot"><div data-status class="status"></div><div class="me" id="me"><span class="av" style="${av?`background-image:url('${esc(av)}')`:''}">${av?'':esc((pr.username||S.user||'?')[0].toUpperCase())}</span><div style="flex:1;min-width:0"><b>${esc(pr.name||pr.username||S.user)}</b><span>@${esc(pr.username||S.user)}</span></div><button class="icon-btn" data-act="cfg" aria-label="Configurações">${ico('gear')}</button></div></div></aside>
 <div><header class="top"><div class="brand"><span class="logo">${logo()}</span><span class="bt">Lance a Lance</span></div><div data-status class="status"></div><button class="icon-btn" data-act="cfg" aria-label="Configurações">${ico('gear')}</button></header>
 <main id="main"></main></div>
 <nav class="bnav">${nav}</nav></div>`;
}
const logo=()=>`<svg viewBox="0 0 32 32" width="20" height="20"><path d="M9 25h14v-3H9zm2-5h10l-2-7 3-3-4-3-2 2-2-2-4 3 3 3z" fill="#fff"/></svg>`;
function render(){
 ROs.splice(0).forEach(r=>r.disconnect());
 if(!S.user){onboarding();return}
 if(!$('.app'))shell();
 document.querySelectorAll('[data-nav]').forEach(a=>a.setAttribute('aria-current',a.dataset.nav===(S.route.v==='partida'?'partidas':S.route.v)?'page':'false'));
 const m=$('#main');const V={painel:vPainel,partidas:vPartidas,partida:vPartida,analise:vAnalise,treino:vTreino,plano:vPlano}[S.route.v]||vPainel;
 m.innerHTML=V();const after=AFTER[S.route.v];after&&after();
 setStatus(S.sync.state,S.sync.text||'Pronto',S.sync.p);updBadges();updMe();
}
function updMe(){const el=$('#me');if(!el)return;const pr=S.profile||{},av=httpsOnly(pr.avatar);const a=el.querySelector('.av');a.style.backgroundImage=av?`url('${av.replace(/'/g,'%27')}')`:'';a.textContent=av?'':(pr.username||S.user||'?')[0].toUpperCase();el.querySelector('b').textContent=pr.name||pr.username||S.user;el.querySelector('span:not(.av)').textContent='@'+(pr.username||S.user)}
const AFTER={};

/* ---------- onboarding ---------- */
function onboarding(){
 $('#root').innerHTML=`<div class="onb"><div class="box">
 <div class="brand" style="padding:0"><span class="logo">${logo()}</span>Lance a Lance</div>
 <div class="hero" aria-hidden="true">${'<i></i>'.repeat(16)}</div>
 <div><h1>Descubra onde você perde pontos e treine exatamente isso.</h1><p class="mut" style="margin-top:10px">Digite seu usuário. O resto é automático: buscamos suas partidas, analisamos cada lance com o Stockfish e montamos seu plano de treino.</p></div>
 <form id="onbF" class="card" style="display:grid;gap:12px">
  <div><label class="lb" for="onbU">Usuário no Chess.com</label><input class="f" id="onbU" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="ex.: seu_usuario" required></div>
  <div id="onbP" class="sm mut" aria-live="polite"></div>
  <button class="btn pri" id="onbB" type="submit">Começar análise</button>
 </form>
 <ul><li>${ico('check')}Sem baixar ou importar arquivos: tudo é sincronizado sozinho.</li><li>${ico('check')}A análise roda no seu navegador; nada é enviado para servidores.</li><li>${ico('check')}Padrões de erro, fases do jogo, mates perdidos e treino com as suas posições.</li></ul>
 <p class="sm faint">Este app usa a API pública de dados e não tem ligação com o Chess.com.</p>
 </div></div>`;
 const f=$('#onbF'),inp=$('#onbU'),pv=$('#onbP');let tm=null;
 inp.addEventListener('input',()=>{clearTimeout(tm);const u=inp.value.trim().toLowerCase();pv.textContent='';if(!/^[\w-]{3,30}$/.test(u))return;tm=setTimeout(async()=>{try{const p=await api(encodeURIComponent(u));if(inp.value.trim().toLowerCase()!==u)return;const av=httpsOnly(p.avatar);pv.innerHTML=`<div class="prev"><span class="av" style="${av?`background-image:url('${esc(av)}')`:''}"></span><div><b>${esc(p.name||p.username)}</b><div class="sm mut">@${esc(p.username)} · encontrado</div></div></div>`}catch(e){pv.textContent=e.status===404?'Usuário não encontrado.':''}},450)});
 f.addEventListener('submit',async e=>{e.preventDefault();const u=inp.value.trim().toLowerCase();if(!/^[\w-]{2,30}$/.test(u)){pv.textContent='Digite um usuário válido.';return}
  $('#onbB').disabled=true;$('#onbB').textContent='Verificando…';
  try{await api(encodeURIComponent(u))}catch(err){if(err.status===404){pv.textContent='Usuário não encontrado. Confira a grafia.';$('#onbB').disabled=false;$('#onbB').textContent='Começar análise';return}}
  await setUser(u);});
 setTimeout(()=>inp.focus(),50);
}
async function setUser(u){
 if(u!==S.user){stopQueue();S.fetched={};S.profile=null;S.stats=null;S.lastSync=0;kv('fetched',{});kv('profile',null);kv('stats',null)}
 S.user=u;kv('user',u);S.route=parseHash();shell();render();sync();
}

/* ---------- painel ---------- */
function vPainel(){
 const G=myGames(),A=analysed();
 if(!G.length)return `<div class="pg-h"><div><h1>Olá${S.profile?.name?', '+esc(S.profile.name.split(' ')[0]):''}!</h1><p>Estamos buscando suas partidas. Isso leva poucos segundos.</p></div></div><div class="grid g4">${'<div class="card"><div class="sk" style="height:80px"></div></div>'.repeat(4)}</div>`;
 const mc=S.ui.cls||mainClass(G),cur=curRating(mc);const GC=G.filter(g=>g.cls===mc&&g.elo);
 const old=GC.find(g=>g.ts<=Date.now()-30*864e5);const d30=cur!=null&&old?cur-old.elo:null;
 const rec=A.slice(0,20),prev=A.slice(20,40);
 const acc=mean(rec.map(x=>x.a.sum.acc).filter(v=>v!=null)),accP=prev.length?mean(prev.map(x=>x.a.sum.acc).filter(v=>v!=null)):null;
 const gr=mean(rec.map(graves)),grP=prev.length?mean(prev.map(graves)):null;
 const mch=A.reduce((s,x)=>s+x.a.sum.mateCh,0),mok=A.reduce((s,x)=>s+x.a.sum.mateOk,0);
 const W=weaknesses(A.slice(0,40));const top=W[0];const due=dueList();
 const ph=['o','m','e'].map(p=>({p,...phaseStats(A,p)})).filter(x=>x.n);const worst=ph.slice().sort((a,b)=>a.acc-b.acc)[0];
 const classes=Object.keys(CLN).filter(c=>G.some(g=>g.cls===c));
 const st=S.stats||{};const rch=['bullet','blitz','rapid','daily'].filter(c=>st['chess_'+c]?.last).map(c=>`<span class="tag n">${CLN[c]} <b class="num" style="color:var(--ink)">${st['chess_'+c].last.rating}</b></span>`).join(' ');
 const pend=queueList().length;
 return `<div class="pg-h"><div><h1>${A.length?(worst?`Seu ponto mais fraco: ${PH[worst.p].toLowerCase()}${top?` e ${TAGS[top.t].n.toLowerCase()}`:''}`:'Seu painel'):'Analisando suas partidas…'}</h1><p>${G.length} partidas sincronizadas · ${A.length} analisadas${pend?` · ${pend} na fila`:''}</p></div><div class="chips">${rch}</div></div>
 ${top?`<div class="card" style="margin-bottom:16px;display:flex;flex-wrap:wrap;gap:14px 24px;align-items:center;background:linear-gradient(120deg,var(--acc2),var(--sf) 70%)"><div style="flex:1 1 320px"><div class="sm" style="color:var(--accink);font-weight:700">Foco desta semana</div><h2 style="margin:4px 0 4px">${esc(TAGS[top.t].n)}</h2><div class="mut">${esc(TAGS[top.t].d)} Acontece ${fmt(top.r,2)} vez por partida.</div></div><div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn pri" href="#treino" data-tema="${top.t}">${ico('target')}Treinar agora${due.length?` · ${due.length}`:''}</a><a class="btn" href="#plano">Ver plano</a></div></div>`:''}
 <div class="grid g4" style="margin-bottom:16px">
  <div class="card kpi"><div class="l">Rating ${CLN[mc]||''}</div><div class="v num">${cur??'–'}</div>${d30!=null?delta(d30,'up')+' <span class="sm mut">em 30 dias</span>':'<span class="sm mut">rating oficial atual</span>'}${spark(GC.slice(0,60).reverse().map(g=>g.elo),'var(--acc)')}</div>
  <div class="card kpi"><div class="l">Precisão média<span class="faint">últimas 20</span></div><div class="v num">${acc!=null?fmt(acc,1)+'%':'–'}</div>${accP!=null?delta(acc-accP,'up',' pts',1)+' <span class="sm mut">vs. 20 anteriores</span>':'<span class="sm mut">dos seus lances</span>'}${spark(A.slice(0,40).reverse().map(x=>x.a.sum.acc||0),'var(--win)')}</div>
  <div class="card kpi"><div class="l">Erros graves<span class="faint">por partida</span></div><div class="v num">${gr!=null?fmt(gr,2):'–'}</div>${grP!=null?delta(gr-grP,'down','',2)+' <span class="sm mut">vs. 20 anteriores</span>':'<span class="sm mut">queda de 30%+ na chance</span>'}${spark(A.slice(0,40).reverse().map(graves),'var(--loss)')}</div>
  <div class="card kpi"><div class="l">Mates no caminho certo</div><div class="v num">${mch?fmt(mok/mch*100)+'%':'–'}</div><span class="sm mut">${mch?`${mok} de ${mch} chances de mate`:'nenhuma chance ainda'}</span></div>
 </div>
 <div class="grid g21" style="margin-bottom:16px">
  <div class="card"><div class="card-h"><h3>Evolução do rating</h3><div class="chips">${classes.map(c=>`<button class="chip" data-cls="${c}" aria-pressed="${c===mc}">${CLN[c]}</button>`).join('')}</div></div><div class="fig" id="chR"></div></div>
  <div class="card"><h3 style="margin-bottom:12px">Precisão por fase</h3>${ph.length?ph.map(x=>`<div class="hb"><span>${PH[x.p]}</span><div class="t"><i style="width:${x.acc}%;background:${x===worst?'var(--loss)':'var(--acc)'}"></i></div><span class="v">${fmt(x.acc,1)}%</span></div>`).join(''):'<p class="mut sm">Aguardando a análise.</p>'}
   <h3 style="margin:18px 0 8px">O que mais custa pontos</h3>${W.slice(0,4).map(x=>{const mx=W[0].r||1;return `<div class="hb"><span>${esc(TAGS[x.t].n)}</span><div class="t"><i style="width:${x.r/mx*100}%"></i></div><span class="v">${fmt(x.r,2)}</span></div>`}).join('')||'<p class="mut sm">Nenhum padrão ainda.</p>'}
   <a class="btn sm" href="#analise" style="margin-top:10px">Ver análise completa</a></div>
 </div>
 <div class="card" style="padding:0"><div class="card-h" style="padding:16px 18px 0"><h3>Partidas recentes</h3><a href="#partidas" class="sm">Ver todas</a></div>${gameRows(G.slice(0,6))}</div>`;
}
AFTER.painel=()=>{const el=$('#chR');if(!el)return;const G=myGames();const mc=S.ui.cls||mainClass(G);const GC=G.filter(g=>g.cls===mc&&g.elo).reverse();if(GC.length<2){el.innerHTML='<p class="mut sm">Poucas partidas neste ritmo.</p>';return}
 const t0=GC[0].ts,t1=GC[GC.length-1].ts,xt=[0,.25,.5,.75,1].map(f=>({x:t0+(t1-t0)*f,l:fdate(t0+(t1-t0)*f).slice(0,5)}));
 lineChart(el,[{pts:GC.map(g=>({x:g.ts,y:g.elo})),color:'#4c6fff',fill:true}],{xt})};

/* ---------- lista de partidas ---------- */
function gameRows(G){
 if(!G.length)return '<div class="empty"><h3>Nenhuma partida</h3><p>Nada encontrado com esses filtros.</p></div>';
 const R={win:'Vitória',draw:'Empate',loss:'Derrota'};
 return `<div class="gl">${G.map(g=>{const a=S.ana.get(g.id),x=a?{g,a}:null;const acc=a?a.sum.acc:g.acc;const how=HOW[g.how]?` · ${HOW[g.how]}`:'';
  return `<a class="gr" href="#partida/${keyOf(g.id)}"><span class="bar" style="background:var(--${g.res})"></span><span class="dt sm mut num">${fdate(g.ts).slice(0,5)}<span class="sm faint" style="display:block">${ftime(g.ts)}</span></span>
  <span class="opp"><b><span class="side-dot ${g.me}"></span>${esc(g.opp)} <span class="mut num" style="font-weight:500">${g.oelo??''}</span></b><span class="sm ${g.res}">${R[g.res]}${how}</span></span>
  <span class="open">${esc(g.opening)}</span><span class="tc sm mut">${CLN[g.cls]} ${esc(fmtTC(g.tc))}</span>
  <span class="acc">${acc!=null?fmt(acc,1)+'%':'<span class="faint sm">—</span>'}</span>
  <span class="er">${x?(graves(x)?`<span class="sev bb">??${graves(x)}</span>`:'')+(errosN(x)-graves(x)?`<span class="sev mm">?${errosN(x)-graves(x)}</span>`:'')+(!errosN(x)?'<span class="tag g">limpa</span>':''):`<span class="tag n">${Q.running?'na fila':'pendente'}</span>`}</span></a>`}).join('')}</div>`;
}
const fmtTC=tc=>{const {base,inc}=parseTC(tc);if(base==null)return 'diária';const m=base>=60?`${base/60} min`:`${base} s`;return inc?`${m} +${inc}`:m};
function vPartidas(){
 const u=S.ui;let G=myGames();const tot=G.length;
 if(u.rit!=='all')G=G.filter(g=>g.cls===u.rit);if(u.res!=='all')G=G.filter(g=>g.res===u.res);if(u.cor!=='all')G=G.filter(g=>g.me===u.cor);
 if(u.q){const q=u.q.toLowerCase();G=G.filter(g=>g.opp.toLowerCase().includes(q)||g.opening.toLowerCase().includes(q))}
 const c=(k,v,l)=>`<button class="chip" data-f="${k}" data-v="${v}" aria-pressed="${u[k]===v}">${l}</button>`;
 const sc=score(G);
 return `<div class="pg-h"><div><h1>Partidas</h1><p>${G.length} de ${tot} · ${fmt(sc)}% dos pontos · ${G.filter(g=>g.res==='win').length}V ${G.filter(g=>g.res==='draw').length}E ${G.filter(g=>g.res==='loss').length}D</p></div><input class="f" id="q" placeholder="Buscar adversário ou abertura" value="${esc(u.q)}" style="max-width:320px"></div>
 <div class="card" style="display:flex;flex-wrap:wrap;gap:10px 18px;margin-bottom:14px;padding:12px 14px"><div class="chips">${c('rit','all','Todos os ritmos')}${Object.keys(CLN).filter(k=>myGames().some(g=>g.cls===k)).map(k=>c('rit',k,CLN[k])).join('')}</div><div class="chips">${c('res','all','Todos')}${c('res','win','Vitórias')}${c('res','loss','Derrotas')}${c('res','draw','Empates')}</div><div class="chips">${c('cor','all','Ambas as cores')}${c('cor','w','Brancas')}${c('cor','b','Pretas')}</div></div>
 <div class="card" style="padding:0">${gameRows(G.slice(0,u.n))}</div>${G.length>u.n?`<div style="text-align:center;margin-top:14px"><button class="btn" data-act="more">Mostrar mais ${Math.min(40,G.length-u.n)}</button></div>`:''}`;
}
AFTER.partidas=()=>{const q=$('#q');q&&q.addEventListener('input',()=>{S.ui.q=q.value;S.ui.n=40;const p=q.selectionStart;render();const n=$('#q');n.focus();n.setSelectionRange(p,p)})};

/* ---------- visualizador ---------- */
function vPartida(){
 const g=byKey.get(S.route.key);if(!g)return `<div class="empty"><h3>Partida não encontrada</h3><p><a href="#partidas">Voltar para a lista</a></p></div>`;
 const P=parseGame(g.pgn);if(!P)return '<div class="empty"><h3>Não foi possível ler esta partida</h3></div>';
 const a=S.ana.get(g.id);
 if(!S.view||S.view.id!==g.id)S.view={id:g.id,ply:S.route.ply!=null?S.route.ply+1:P.plies.length,flip:g.me==='b',best:true};
 const R={win:'Vitória',draw:'Empate',loss:'Derrota'};const W=g.me==='w'?S.user:g.opp,B=g.me==='w'?g.opp:S.user,We=g.me==='w'?g.elo:g.oelo,Be=g.me==='w'?g.oelo:g.elo;
 const crit=a?a.sum.errs:[];
 return `<div class="pg-h"><div><a href="#partidas" class="sm" style="display:inline-flex;align-items:center;gap:4px">${ico('back').replace('<svg','<svg width="14" height="14"')}Partidas</a><h1 style="margin-top:6px"><span class="${g.res}">${R[g.res]}</span> contra ${esc(g.opp)}</h1><p>${esc(g.opening)} · ${CLN[g.cls]} ${esc(fmtTC(g.tc))} · ${fdate(g.ts)} ${ftime(g.ts)}${HOW[g.how]?' · '+HOW[g.how]:''}</p></div>${g.url?`<a class="btn" href="${esc(g.url)}" target="_blank" rel="noopener">${ico('ext')}Abrir no site</a>`:''}</div>
 <div class="vw"><div><div class="bwrap"><div class="evbar" id="evb"><i></i></div><div id="bd"></div></div>
  <div class="ctrl"><button class="icon-btn" data-nv="first" aria-label="Início">${ico('first')}</button><button class="icon-btn" data-nv="prev" aria-label="Anterior">${ico('prev')}</button><button class="icon-btn" data-nv="next" aria-label="Próximo">${ico('next')}</button><button class="icon-btn" data-nv="last" aria-label="Fim">${ico('last')}</button><button class="icon-btn" data-nv="flip" aria-label="Girar tabuleiro">${ico('flip')}</button><button class="icon-btn" data-nv="best" aria-label="Mostrar melhor lance" aria-pressed="${S.view.best}">${ico('bulb')}</button></div>
  <div class="note" id="mvnote" style="margin-top:12px"></div></div>
 <div class="grid" style="gap:14px"><div class="card"><div class="players"><div class="pl"><span><span class="side-dot w"></span><b>${esc(W)}</b> <span class="mut num">${We??''}</span></span><span class="num mut">${a?'':'análise pendente'}</span></div><div class="pl"><span><span class="side-dot b"></span><b>${esc(B)}</b> <span class="mut num">${Be??''}</span></span>${a?`<span class="tag b">Sua precisão ${fmt(a.sum.acc,1)}%</span>`:''}</div></div>
  ${a?'<div class="evg" id="evg"></div>':''}<div class="moves" id="mvs"></div></div>
  ${crit.length?`<div class="card"><h3 style="margin-bottom:10px">Momentos críticos</h3><div class="grid" style="gap:6px">${crit.slice(0,8).map(o=>`<button class="btn sm" style="justify-content:space-between" data-ply="${o.i}"><span><span class="mv-p">${esc(o.mv)}</span> → <span class="mv-b">${esc(o.best||'')}</span></span><span class="sev ${o.cls==='b'||o.tags.some(t=>t.startsWith('mate'))?'bb':'mm'}">${o.tags[0]?esc(TAGS[o.tags[0]].n):CLS[o.cls]||''}</span></button>`).join('')}</div></div>`:''}</div></div>`;
}
function plyCls(a,P,i){if(!a)return null;const p=P.plies[i];const s=p.c==='w'?1:-1;const b=wpW(a.ev[i]),af=wpW(a.ev[i+1]);const d=(b-af)*s;return d>=30?'b':d>=20?'m':d>=10?'i':null}
AFTER.partida=()=>{
 const g=byKey.get(S.route.key);if(!g)return;const P=parseGame(g.pgn);if(!P)return;const a=S.ana.get(g.id);const V=S.view;
 const cls=P.plies.map((p,i)=>plyCls(a,P,i));const SYM={b:'??',m:'?',i:'?!'};
 let mh='';P.plies.forEach((p,i)=>{if(p.c==='w'||i===0)mh+=`<span class="no num">${p.full}.</span>`;if(i===0&&p.c==='b')mh+='<span></span>';mh+=`<button data-ply="${i}">${esc(p.san)}${cls[i]?`<span class="s-${cls[i]}">${SYM[cls[i]]}</span>`:''}</button>`});
 $('#mvs').innerHTML=mh;
 const draw=()=>{
  const k=V.ply;const fen=k===0?P.plies[0]?.fen||new Chess().fen():(P.plies[k]?P.plies[k].fen:P.final);const lp=P.plies[k-1];
  const arrows=[];if(V.best&&a&&a.best[k])arrows.push([a.best[k],'b']);
  $('#bd').innerHTML=boardSVG({fen,flip:V.flip,hl:lp?[lp.u.slice(0,2),lp.u.slice(2,4)]:[],arrows});
  if(a){const w=wpW(a.ev[k]);const bar=$('#evb i');bar.style.height=w+'%';$('#evb').style.transform=V.flip?'rotate(180deg)':''}else $('#evb').style.visibility='hidden';
  document.querySelectorAll('#mvs button').forEach(b=>b.classList.toggle('on',+b.dataset.ply===k-1));
  const on=$('#mvs button.on');if(on){const box=$('#mvs');const top=on.offsetTop-box.offsetTop;if(top<box.scrollTop||top>box.scrollTop+box.clientHeight-30)box.scrollTop=top-box.clientHeight/2}
  let note='';
  if(k===0)note='Posição inicial. Use as setas do teclado ou os botões para avançar.';
  else{const p=lp,c=cls[k-1];const mine=p.c===g.me;const e=a?dec(a.ev[k]):null;const ev=e?(e.end==='mate'?'xeque-mate':e.mate!=null?`mate em ${Math.abs(e.mate)} para ${e.mate>0?'as brancas':'as pretas'}`:`${e.cp>0?'+':''}${fmt(e.cp/100,1)}`):null;
   const bestPrev=a?uciSan(p.fen,a.best[k-1]):null;const o=a&&a.sum.errs.find(x=>x.i===k-1);
   note=`<b>${esc(label(p))}</b> ${mine?'(você)':'(adversário)'}${c?` · <span class="${c==='i'?'':'loss'}" style="font-weight:700">${CLS[c]}</span>`:''}${ev?` · avaliação ${esc(ev)}`:''}${p.clk!=null?` · relógio ${Math.floor(p.clk/60)}:${String(Math.floor(p.clk%60)).padStart(2,'0')}${p.spent!=null?` (${fmt(p.spent,1)} s)`:''}`:''}`;
   if(c&&bestPrev&&bestPrev!==p.san)note+=`<div style="margin-top:6px">Melhor era <span class="mv-b">${esc(bestPrev)}</span>.${o&&o.tags.length?' '+o.tags.map(t=>`<span class="tag">${esc(TAGS[t].n)}</span>`).join(' '):''}</div>`;
   if(!a)note+='<div class="sm mut" style="margin-top:6px">A análise desta partida ainda não terminou.</div>';}
  $('#mvnote').innerHTML=note;
  drawEvg();
 };
 const drawEvg=()=>{const el=$('#evg');if(!el||!a)return;const W=el.clientWidth,H=el.clientHeight;if(!W)return;const n=a.ev.length;const X=i=>i/(n-1)*W,Y=v=>H-(wpW(v)/100)*H;
  let d=`M0,${H/2}`;a.ev.forEach((v,i)=>d+=`L${X(i).toFixed(1)},${Y(v).toFixed(1)}`);d+=`L${W},${H/2}Z`;
  let s=`<rect width="${W}" height="${H}" fill="#2a2f37"/><path d="M0,${H}${a.ev.map((v,i)=>`L${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join('')}L${W},${H}Z" fill="#eef1f5"/><line x1="0" x2="${W}" y1="${H/2}" y2="${H/2}" stroke="#8b9bb3" stroke-dasharray="3 3"/>`;
  cls.forEach((c,i)=>{if(c&&c!=='i'&&P.plies[i].c===g.me)s+=`<circle cx="${X(i+1)}" cy="${Y(a.ev[i+1])}" r="3.5" fill="${c==='b'?'#e0483a':'#f2b84b'}"/>`});
  s+=`<line x1="${X(V.ply)}" x2="${X(V.ply)}" y1="0" y2="${H}" stroke="#4c6fff" stroke-width="2"/>`;
  el.innerHTML=`<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${s}</svg>`};
 const ro=new ResizeObserver(drawEvg);const eg=$('#evg');if(eg){ro.observe(eg);ROs.push(ro);eg.addEventListener('click',e=>{const r=eg.getBoundingClientRect();V.ply=Math.round((e.clientX-r.left)/r.width*(a.ev.length-1));draw()})}
 const max=P.plies.length;
 const nav=t=>{if(t==='first')V.ply=0;else if(t==='prev')V.ply=Math.max(0,V.ply-1);else if(t==='next')V.ply=Math.min(max,V.ply+1);else if(t==='last')V.ply=max;else if(t==='flip')V.flip=!V.flip;else if(t==='best'){V.best=!V.best;$('[data-nv=best]').setAttribute('aria-pressed',V.best)}draw()};
 $('#main').querySelectorAll('[data-nv]').forEach(b=>b.addEventListener('click',()=>nav(b.dataset.nv)));
 $('#main').querySelectorAll('[data-ply]').forEach(b=>b.addEventListener('click',()=>{V.ply=+b.dataset.ply+1;draw();if(innerWidth<1100)$('#bd').scrollIntoView({block:'center',behavior:'smooth'})}));
 V.nav=nav;let sx=null;$('#bd').addEventListener('touchstart',e=>{sx=e.touches[0].clientX},{passive:true});$('#bd').addEventListener('touchend',e=>{if(sx==null)return;const dx=e.changedTouches[0].clientX-sx;if(Math.abs(dx)>40)nav(dx<0?'next':'prev');sx=null});
 draw();
};
document.addEventListener('keydown',e=>{if(e.target.closest('input,textarea,select'))return;if(S.route.v==='partida'&&S.view?.nav){const m={ArrowLeft:'prev',ArrowRight:'next',Home:'first',End:'last',f:'flip'}[e.key];if(m){e.preventDefault();S.view.nav(m)}}if(S.route.v==='treino'&&TR.done&&(e.key==='Enter'||e.key===' ')){e.preventDefault();nextPuzzle()}});

/* ---------- análise ---------- */
function mini(o,g,extra){
 const cap=o.n?(o.tags.includes('mate_perdido')?`Mate em ${o.n} perdido`:`Mate em ${o.n} virou mate em ${o.after}`):`${CLS[o.cls]||'Momento'} · −${o.drop}%`;
 return `<a class="mini" href="#partida/${keyOf(g.id)}/${o.i}"><div class="bx">${boardSVG({fen:o.fen,flip:g.me==='b',arrows:[[o.u,'r'],[o.bu,'b']],coords:false})}</div><div class="tx"><b>${esc(cap)}</b><span>Jogou <span class="mv-p">${esc(o.mv)}</span> · melhor <span class="mv-b">${esc(o.best||'–')}</span></span><span class="mut">${PH[o.ph]} · ${esc(g.opp)} · ${fdate(g.ts)}</span>${extra||''}</div></a>`;
}
function vAnalise(){
 const A=analysed();const sub=S.ui.sub;
 const segs=[['padroes','Padrões de erro'],['fases','Fases do jogo'],['mates','Mates'],['aberturas','Aberturas']];
 const head=`<div class="pg-h"><div><h1>Análise</h1><p>${A.length} partidas analisadas pelo Stockfish (profundidade ${S.cfg.depth}).</p></div><div class="seg" role="tablist">${segs.map(([k,n])=>`<button role="tab" data-sub="${k}" aria-selected="${sub===k}">${n}</button>`).join('')}</div></div>`;
 if(!A.length)return head+`<div class="card empty"><h3>A análise está começando</h3><p>Os resultados aparecem aqui assim que as primeiras partidas forem analisadas.</p></div>`;
 return head+({padroes:aPadroes,fases:aFases,mates:aMates,aberturas:aAberturas}[sub]||aPadroes)(A);
}
function aPadroes(A){
 const W=weaknesses(A);const mx=W[0]?.r||1;const sel=S.ui.tagSel;
 const all=A.flatMap(x=>x.a.sum.errs.map(o=>({o,g:x.g}))).filter(x=>sel==='all'?x.o.cls==='b'||x.o.tags.length:x.o.tags.includes(sel)).sort((a,b)=>b.o.drop-a.o.drop).slice(0,12);
 return `<div class="grid g21" style="margin-bottom:16px"><div class="card"><h3 style="margin-bottom:6px">Frequência por partida</h3><p class="sm mut">Erro = queda de 20 pontos ou mais na chance de vencer; erro grave = 30 ou mais.</p>${W.map(x=>`<div class="hb"><span>${esc(TAGS[x.t].n)}</span><div class="t"><i style="width:${x.r/mx*100}%"></i></div><span class="v">${fmt(x.r,2)}</span></div>`).join('')||'<p class="mut">Nenhum padrão encontrado.</p>'}</div>
 <div class="card">${W.slice(0,3).map(x=>`<h3>${esc(TAGS[x.t].n)}</h3><p class="sm mut" style="margin:4px 0 14px">${esc(TAGS[x.t].d)}</p>`).join('')}<a class="btn pri sm" href="#treino" data-tema="${W[0]?W[0].t:'todos'}">${ico('target')}Treinar esses erros</a></div></div>
 <div class="card-h"><h3>Momentos críticos</h3><span class="sm mut">Vermelho: seu lance · Azul: melhor lance</span></div>
 <div class="chips" style="margin-bottom:14px">${[['all','Erros graves']].concat(W.map(x=>[x.t,TAGS[x.t].n])).map(([k,n])=>`<button class="chip" data-tag="${k}" aria-pressed="${sel===k}">${esc(n)}</button>`).join('')}</div>
 <div class="minis">${all.map(x=>mini(x.o,x.g)).join('')||'<p class="mut">Nenhum momento nesta categoria.</p>'}</div>`;
}
function aFases(A){
 const ph=['o','m','e'].map(p=>({p,...phaseStats(A,p)}));const worst=ph.filter(x=>x.n).sort((a,b)=>a.acc-b.acc)[0];
 const tg=p=>{const c={};A.forEach(x=>x.a.sum.errs.filter(o=>o.ph===p).forEach(o=>o.tags.forEach(t=>c[t]=(c[t]||0)+1)));return Object.keys(c).sort((a,b)=>c[b]-c[a]).slice(0,3).map(t=>`<span class="tag">${esc(TAGS[t].n)} · ${c[t]}</span>`).join(' ')||'<span class="sm faint">sem padrão marcante</span>'};
 const ADV={o:'Repertório curto e princípios: desenvolvimento, centro e roque. Veja a aba Aberturas.',m:'Táticas diárias e checagem de xeques, capturas e ameaças. É onde a maioria das partidas se decide.',e:'Finais básicos: rei e peão (oposição, quadrado), torre (Lucena e Philidor). Com vantagem, simplifique.'};
 const ms=months(A);
 return `<div class="grid g3" style="margin-bottom:16px">${ph.map(x=>`<div class="card kpi" style="${x===worst?'border-color:var(--loss)':''}"><div class="l">${PH[x.p]}${x===worst?'<span class="tag">mais fraca</span>':''}</div><div class="v num">${x.n?fmt(x.acc,1)+'%':'–'}</div><div class="sm mut">${fmt(x.err,2)} erros por partida · ${fmt(x.b,2)} graves</div><div style="margin:10px 0">${tg(x.p)}</div><p class="sm" style="margin:0">${ADV[x.p]}</p></div>`).join('')}</div>
 <div class="card"><div class="card-h"><h3>Precisão por fase, mês a mês</h3><div class="legend"><span><i style="background:#4c6fff"></i>Abertura</span><span><i style="background:#1f9d63"></i>Meio-jogo</span><span><i style="background:#e0483a"></i>Final</span></div></div><div class="fig" id="chF"></div></div>`;
}
AFTER.analise=()=>{const el=$('#chF');if(!el)return;const ms=months(analysed());if(ms.length<1)return;const col={o:'#4c6fff',m:'#1f9d63',e:'#e0483a'};
 lineChart(el,['o','m','e'].map(p=>({color:col[p],dots:true,pts:ms.map((m,k)=>({x:k,y:phaseStats(m.A,p).acc})).filter(q=>q.y!=null)})),{y1:100,xt:ms.map((m,k)=>({x:k,l:m.k.slice(5)+'/'+m.k.slice(2,4)}))})};
function aMates(A){
 const ch=A.reduce((s,x)=>s+x.a.sum.mateCh,0),ok=A.reduce((s,x)=>s+x.a.sum.mateOk,0);
 const ms=A.flatMap(x=>x.a.sum.errs.filter(o=>o.n&&o.tags.some(t=>t==='mate_perdido'||t==='mate_lento')).map(o=>({o,g:x.g})));
 const lost=ms.filter(x=>x.o.tags.includes('mate_perdido')).length,slow=ms.filter(x=>x.o.tags.includes('mate_lento'));
 const extra=slow.length?mean(slow.map(x=>x.o.after-(x.o.n-1))):null;
 const byN=[1,2,3,4,5,6].map(n=>({n,m:ms.filter(x=>x.o.n===n).length}));const mx=Math.max(1,...byN.map(x=>x.m));
 return `<div class="grid g4" style="margin-bottom:16px"><div class="card kpi"><div class="l">Chances de mate</div><div class="v num">${ch}</div><span class="sm mut">mate forçado em até 6</span></div><div class="card kpi"><div class="l">Caminho mais curto</div><div class="v num win">${ch?fmt(ok/ch*100)+'%':'–'}</div><span class="sm mut">${ok} vezes</span></div><div class="card kpi"><div class="l">Mates mais lentos</div><div class="v num" style="color:var(--warn)">${slow.length}</div><span class="sm mut">${extra!=null?`${fmt(extra,1)} lance(s) a mais em média`:'—'}</span></div><div class="card kpi"><div class="l">Mates perdidos</div><div class="v num loss">${lost}</div><span class="sm mut">o mate escapou</span></div></div>
 <div class="grid g21" style="margin-bottom:16px"><div class="card"><h3 style="margin-bottom:8px">Onde os mates escapam</h3>${byN.map(x=>`<div class="hb"><span>Mate em ${x.n}</span><div class="t"><i style="width:${x.m/mx*100}%"></i></div><span class="v">${x.m}</span></div>`).join('')}</div><div class="card"><h3>Como melhorar</h3><ul class="sm mut" style="padding-left:18px">${TAGS.mate_perdido.como.map(c=>`<li>${esc(c)}</li>`).join('')}</ul><a class="btn pri sm" href="#treino" data-tema="mates">${ico('target')}Treinar meus mates</a></div></div>
 <div class="minis">${ms.sort((a,b)=>a.o.n-b.o.n).slice(0,12).map(x=>mini(x.o,x.g)).join('')||'<div class="card empty" style="grid-column:1/-1"><h3>Nenhum mate escapou</h3><p>Ótimo sinal. Continue assim.</p></div>'}</div>`;
}
function aAberturas(A){
 const op={};A.forEach(x=>{const k=x.g.opening+'|'+x.g.me;(op[k]=op[k]||[]).push(x)});
 const rows=Object.entries(op).map(([k,L])=>({n:k.split('|')[0],c:k.split('|')[1],L,sc:score(L.map(x=>x.g)),acc:phaseStats(L,'o').acc,err:phaseStats(L,'o').err})).sort((a,b)=>b.L.length-a.L.length).slice(0,20);
 return `<div class="card" style="padding:0"><div class="scroll"><table class="t"><thead><tr><th>Abertura</th><th>Cor</th><th class="n">Partidas</th><th class="n">Pontos</th><th class="n">Precisão na abertura</th><th class="n">Erros na abertura</th></tr></thead><tbody>${rows.map(r=>`<tr><td class="w"><b>${esc(r.n)}</b></td><td><span class="side-dot ${r.c}"></span>${r.c==='w'?'Brancas':'Pretas'}</td><td class="n">${r.L.length}</td><td class="n ${r.sc>=55?'win':r.sc<45?'loss':''}">${fmt(r.sc)}%</td><td class="n">${fmt(r.acc,1)}%</td><td class="n">${fmt(r.err,2)}</td></tr>`).join('')}</tbody></table></div></div>`;
}

/* ---------- treino ---------- */
const TR={cur:null,sel:null,done:false,res:null,checking:false,eng:null};
const TEMAS=[['todos','Todas'],['mates','Mates'],['deixou_peca','Peças sem defesa'],['tatica_perdida','Táticas'],['mate_permitido','Defesa'],['o','Abertura'],['m','Meio-jogo'],['e','Final']];
function puzzles(){const out=[];for(const {g,a} of analysed())for(const o of a.sum.errs){if(!o.bu||!o.best||o.best===o.san)continue;if(!(o.cls==='b'||o.cls==='m'||o.n))continue;out.push({id:g.id+'#'+o.i,g,a,o})}return out}
function temaOk(p,t){if(t==='todos')return true;if(t==='mates')return !!p.o.n;if('ome'.includes(t)&&t.length===1)return p.o.ph===t;return p.o.tags.includes(t)}
function dueList(){const now=Date.now();return puzzles().filter(p=>{const s=S.train[p.id];return !s||s.due<=now})}
function pickPuzzle(){const now=Date.now();const L=puzzles().filter(p=>temaOk(p,S.ui.tema)).map(p=>({p,s:S.train[p.id]})).filter(x=>!x.s||x.s.due<=now);
 L.sort((a,b)=>(a.s?0:1)-(b.s?0:1)||(b.p.o.n?1:0)-(a.p.o.n?1:0)||b.p.o.drop-a.p.o.drop);return L[0]?.p||null}
function vTreino(){
 const all=puzzles(),due=dueList();const today=day(Date.now());const L=S.log[today]||{n:0,ok:0};
 let streak=0;for(let d=new Date();;d.setDate(d.getDate()-1)){const k=day(d.getTime());if(S.log[k]?.n){streak++}else if(k!==today)break;if(streak>3650)break}
 const tot=Object.values(S.train).reduce((s,x)=>({ok:s.ok+(x.ok||0),n:s.n+(x.ok||0)+(x.fail||0)}),{ok:0,n:0});
 if(!TR.cur||TR.cur.temaKey!==S.ui.tema){TR.cur=pickPuzzle();if(TR.cur)TR.cur.temaKey=S.ui.tema;TR.sel=null;TR.done=false;TR.res=null}
 const head=`<div class="pg-h"><div><h1>Treino com os seus erros</h1><p>Posições reais das suas partidas, revistas em intervalos crescentes até você acertar de primeira.</p></div></div>
 <div class="grid g4" style="margin-bottom:16px"><div class="card kpi"><div class="l">Para revisar</div><div class="v num">${due.length}</div><span class="sm mut">de ${all.length} posições</span></div><div class="card kpi"><div class="l">Hoje</div><div class="v num">${L.n}</div><span class="sm mut">${L.ok} certas</span></div><div class="card kpi"><div class="l">Sequência</div><div class="v num">${streak} ${streak===1?'dia':'dias'}</div><span class="sm mut">treinando seguido</span></div><div class="card kpi"><div class="l">Acerto total</div><div class="v num">${tot.n?fmt(tot.ok/tot.n*100)+'%':'–'}</div><span class="sm mut">${tot.n} tentativas</span></div></div>
 <div class="chips" style="margin-bottom:16px">${TEMAS.map(([k,n])=>`<button class="chip" data-tema="${k}" aria-pressed="${S.ui.tema===k}">${n} <span class="faint">${puzzles().filter(p=>temaOk(p,k)).length}</span></button>`).join('')}</div>`;
 if(!all.length)return head+`<div class="card empty"><h3>As posições de treino aparecem conforme a análise avança</h3><p>Cada erro ou mate perdido nas suas partidas vira uma posição para treinar.</p></div>`;
 if(!TR.cur)return head+`<div class="card empty"><h3>Tudo revisado neste tema ${ico('check').replace('<svg','<svg width="18" height="18" style="color:var(--win);vertical-align:-3px"')}</h3><p>Volte amanhã para a próxima revisão ou escolha outro tema.</p></div>`;
 const p=TR.cur,o=p.o,turn=o.fen.split(' ')[1]==='w'?'Brancas':'Pretas';
 return head+`<div class="tr"><div id="tbd"></div><div class="grid" style="gap:14px">
  <div class="card"><div class="sm" style="color:var(--accink);font-weight:700">${o.n?`Mate em ${o.n}`:PH[o.ph]} · ${turn} jogam</div><h2 style="margin:4px 0 8px">${o.n?'Encontre o caminho mais rápido para o mate':'Encontre o melhor lance'}</h2><p class="mut sm">Da sua partida contra ${esc(p.g.opp)} em ${fdate(p.g.ts)}. Toque numa peça e depois na casa de destino.</p>
  <div id="tfb" style="margin-top:12px"></div>
  <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px" id="tact"></div></div>
  ${o.tags.length?`<div class="card sm"><b>Tema:</b> ${o.tags.map(t=>`<span class="tag">${esc(TAGS[t].n)}</span>`).join(' ')}<p class="mut" style="margin-top:8px">${esc(TAGS[o.tags[0]].d)}</p></div>`:''}</div></div>`;
}
AFTER.treino=()=>{if(!TR.cur)return;drawTrainer()};
function drawTrainer(){
 const p=TR.cur,o=p.o;const ch=new Chess(o.fen);const flip=o.fen.split(' ')[1]==='b';
 const dests=TR.sel&&!TR.done?ch.moves({square:TR.sel,verbose:true}).map(m=>({to:m.to,cap:!!m.captured})):[];
 let arrows=[];if(TR.done){if(TR.res?.u&&TR.res.u!==o.bu)arrows.push([TR.res.u,TR.res.ok?'g':'r']);arrows.push([o.bu,TR.res?.ok&&TR.res.u!==o.bu?'b':'g'])}
 $('#tbd').innerHTML=boardSVG({fen:TR.res?.fen&&TR.done?o.fen:o.fen,flip,sel:TR.sel,dests,hit:!TR.done,arrows,hl:TR.res?.u?[TR.res.u.slice(0,2),TR.res.u.slice(2,4)]:[]});
 const fb=$('#tfb'),ac=$('#tact');
 if(TR.checking){fb.innerHTML='<div class="fb wait">Conferindo o seu lance com o motor…</div>';ac.innerHTML='';return}
 if(!TR.done){fb.innerHTML='';ac.innerHTML=`<button class="btn" data-tr="hint">${ico('bulb')}Dica</button><button class="btn ghost" data-tr="show">Ver solução</button><button class="btn ghost" data-tr="skip">Pular</button>`;return}
 const r=TR.res;const s=S.train[p.id];
 fb.innerHTML=r.ok?`<div class="fb ok">${ico('check').replace('<svg','<svg width="18" height="18" style="vertical-align:-3px"')} ${r.u===o.bu?'Exato! Esse é o melhor lance.':`Boa! ${esc(r.san)} também resolve. O motor preferia ${esc(o.best)}.`}</div>`:`<div class="fb no">${r.show?'Solução':'Não foi dessa vez'}: o melhor era <b>${esc(o.best)}</b>.${r.san&&!r.show?` Você jogou ${esc(r.san)}.`:''}</div>`;
 fb.innerHTML+=`<p class="sm mut" style="margin:10px 0 0">Na partida você jogou <span class="mv-p">${esc(o.mv)}</span>. Próxima revisão desta posição: ${s?nextTxt(s.due):'—'}.</p>`;
 ac.innerHTML=`<button class="btn pri" data-tr="next">Próxima posição</button><a class="btn" href="#partida/${keyOf(p.g.id)}/${o.i}">Ver na partida</a>`;
}
const nextTxt=ts=>{const d=Math.round((ts-Date.now())/864e5);return d<=0?'ainda hoje':d===1?'amanhã':`em ${d} dias`};
const BOX=[0,1,3,7,14,30,60];
function grade(id,ok){const s=S.train[id]||{box:0,ok:0,fail:0};if(ok){s.box=Math.min(6,s.box+1);s.ok++;s.due=Date.now()+BOX[s.box]*864e5}else{s.box=0;s.fail++;s.due=Date.now()+10*6e4}S.train[id]=s;kv('train',S.train);const t=day(Date.now());const L=S.log[t]||{n:0,ok:0};L.n++;if(ok)L.ok++;S.log[t]=L;kv('log',S.log);updBadges()}
async function tryMove(u){
 const p=TR.cur,o=p.o;const ch=new Chess(o.fen);const m=ch.move({from:u.slice(0,2),to:u.slice(2,4),promotion:'q'});if(!m)return;
 const uu=m.from+m.to+(m.promotion||'');TR.sel=null;
 if(uu===o.bu||uu.slice(0,4)===o.bu.slice(0,4)){TR.done=true;TR.res={ok:true,u:o.bu,san:m.san};grade(p.id,true);drawTrainer();return}
 if(ch.in_checkmate()){TR.done=true;TR.res={ok:true,u:uu,san:m.san};grade(p.id,true);drawTrainer();return}
 TR.checking=true;drawTrainer();let ok=false;
 try{TR.eng=TR.eng||new Engine();await TR.eng.ready;const me=o.fen.split(' ')[1];const e=await evalPos(TR.eng,ch.fen(),12);const sg=me==='w'?1:-1;
  const best=dec(p.a.ev[o.i]);const bU={cp:best.cp==null?null:best.cp*sg,mate:best.mate==null?null:best.mate*sg};const aU={cp:e.cp==null?null:e.cp*sg,mate:e.mate==null?null:e.mate*sg};
  if(o.n)ok=aU.mate>0&&aU.mate<=o.n-1;else ok=wp(cpOf(bU))-wp(cpOf(aU))<6;
 }catch(err){ok=false}
 TR.checking=false;TR.done=true;TR.res={ok,u:uu,san:m.san};grade(p.id,ok);drawTrainer();
}
function nextPuzzle(){TR.cur=null;render()}
document.addEventListener('click',e=>{
 if(S.route.v!=='treino'||!TR.cur)return;
 const sq=e.target.closest('#tbd [data-sq]');
 if(sq&&!TR.done&&!TR.checking){const s=sq.dataset.sq;const ch=new Chess(TR.cur.o.fen);const pc=ch.get(s);
  if(TR.sel&&TR.sel!==s&&ch.moves({square:TR.sel,verbose:true}).some(m=>m.to===s)){tryMove(TR.sel+s);return}
  TR.sel=pc&&pc.color===ch.turn()?(TR.sel===s?null:s):null;drawTrainer();return}
 const b=e.target.closest('[data-tr]');if(!b)return;const t=b.dataset.tr;
 if(t==='next'||t==='skip'){if(t==='skip'){const s=S.train[TR.cur.id]||{box:0,ok:0,fail:0,due:0};s.due=Date.now()+30*6e4;S.train[TR.cur.id]=s;kv('train',S.train)}nextPuzzle()}
 else if(t==='show'){TR.done=true;TR.res={ok:false,show:true};grade(TR.cur.id,false);drawTrainer()}
 else if(t==='hint'){TR.sel=TR.cur.o.bu.slice(0,2);drawTrainer();toast('A peça certa está destacada.')}
});

/* ---------- plano ---------- */
function vPlano(){
 const A=analysed(),G=myGames();
 if(!A.length)return `<div class="pg-h"><div><h1>Plano de treino</h1><p>O plano é montado automaticamente assim que as primeiras partidas forem analisadas.</p></div></div>`;
 const mc=mainClass(G),cur=curRating(mc)||1000;const band=BANDS.find(b=>cur<b.max);const prevBand=BANDS[BANDS.indexOf(band)-1];
 const lo=prevBand?prevBand.meta:0,pct=band.meta?clamp((cur-lo)/(band.meta-lo)*100,0,100):100;
 const rec=A.slice(0,20),prev=A.slice(20,40);const steps=[];
 weaknesses(A.slice(0,40)).slice(0,3).forEach(x=>{const a=rate(rec,x.t),b=prev.length?rate(prev,x.t):null;const goal=Math.max(.05,x.r*.5);steps.push({t:TAGS[x.t].n,tema:x.t,why:`${TAGS[x.t].d} Acontece ${fmt(x.r,2)} vez por partida.`,como:TAGS[x.t].como,a,b,goal,ok:a<=goal&&rec.length>=10,lower:true})});
 const ph=['o','m','e'].map(p=>({p,...phaseStats(A,p),r:phaseStats(rec,p).acc,pv:prev.length?phaseStats(prev,p).acc:null})).filter(x=>x.n>=10).sort((a,b)=>a.acc-b.acc)[0];
 if(ph){const C={o:['Uma abertura com brancas e uma defesa com pretas, por um mês.','Compare seus 10 primeiros lances com a referência da abertura.','Veja em Análise › Aberturas as linhas com pior precisão.'],m:['Antes de cada lance: o que mudou com o último lance do adversário?','Procure alvos: peças sem defesa, rei exposto, peões fracos.','Treine as posições de meio-jogo no Treino.'],e:['Um final por semana: oposição, quadrado, Lucena, Philidor.','Com vantagem, troque peças e leve o rei ao centro.','Treine as posições de final no Treino.']};
  const goal=Math.min(100,Math.round(ph.acc+5));steps.push({t:`Melhorar o ${PH[ph.p].toLowerCase()}`,tema:ph.p,why:`É a sua fase com menor precisão: ${fmt(ph.acc,1)}%.`,como:C[ph.p],a:ph.r,b:ph.pv,goal,ok:ph.r>=goal,pct:true})}
 const curStep=steps.findIndex(s=>!s.ok);
 const dias=['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'];const td=(new Date().getDay()+6)%7;
 const foco=steps.filter(s=>!s.ok).concat(steps).slice(0,3);
 const rot=dias.map((d,k)=>{const s=foco[k%Math.max(1,foco.length)];const items=k===6?[['Revisar as derrotas da semana','#partidas']]:k===5?[['Jogar 2 a 3 partidas mais lentas (10+5 ou mais)',null],['Revisar cada partida no app',null]]:[[`15 min de treino: ${s?s.t.toLowerCase():'posições variadas'}`,`#treino`,s?.tema],[k%2?'10 min: um final básico':'10 min: princípios de abertura',null]];return `<div class="day${k===td?' today':''}"><b>${d}${k===td?' · hoje':''}</b>${items.map(([t,h,tm])=>h?`<a href="${h}"${tm?` data-tema="${tm}"`:''}>${esc(t)}</a>`:`<span>${esc(t)}</span>`).join('')}</div>`}).join('');
 const ms=months(A).slice(-12);
 return `<div class="pg-h"><div><h1>Plano para ${band.meta?`chegar a ${band.meta}`:'continuar evoluindo'}</h1><p>Rating atual em ${CLN[mc]}: ${cur} · faixa ${band.nome}. As metas se atualizam sozinhas a cada partida analisada.</p></div></div>
 <div class="card" style="margin-bottom:16px"><div class="card-h"><h3>Rumo a ${band.meta||'próximo nível'}</h3><span class="num mut">${cur} / ${band.meta||'—'}</span></div><div class="meter"><i style="width:${pct}%"></i></div><p class="sm mut" style="margin:10px 0 0">Fundamentos desta faixa: ${band.foco.map(esc).join(' ')}</p></div>
 <div class="grid g21" style="margin-bottom:16px"><div class="card"><h3>Etapas</h3>${steps.map((s,k)=>{const f=v=>v==null?'–':s.pct?fmt(v,1)+'%':fmt(v,2);const st=s.ok?'ok':k===curStep?'cur':'';return `<div class="step ${st}"><span class="sn">${s.ok?ico('check').replace('<svg','<svg width="16" height="16"'):k+1}</span><div><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><h3>${esc(s.t)}</h3>${s.ok?'<span class="tag g">Meta atingida</span>':k===curStep?'<span class="tag b">Em foco</span>':''}</div><p class="sm mut" style="margin:4px 0 0">${esc(s.why)}</p><ul class="sm">${s.como.map(c=>`<li>${esc(c)}</li>`).join('')}</ul>
  <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center"><span class="tag n">Últimas 20: <b class="num" style="color:var(--ink)">&nbsp;${f(s.a)}</b></span>${s.b!=null?`<span class="tag n">20 anteriores: ${f(s.b)}</span>`:''}<span class="tag n">Meta: ${s.lower?'até':'acima de'} ${f(s.goal)}</span><a class="btn sm" href="#treino" data-tema="${s.tema}">${ico('target')}Treinar</a></div></div></div>`}).join('')}</div>
  <div class="card"><h3 style="margin-bottom:12px">Rotina da semana</h3><div class="week" style="grid-template-columns:minmax(0,1fr)">${rot}</div></div></div>
 <div class="card" style="padding:0"><div class="card-h" style="padding:16px 18px 0"><h3>Progresso mês a mês</h3></div><div class="scroll"><table class="t"><thead><tr><th>Mês</th><th class="n">Partidas</th><th class="n">Pontos</th><th class="n">Rating</th><th class="n">Precisão</th><th class="n">Abertura</th><th class="n">Meio-jogo</th><th class="n">Final</th><th class="n">Graves/partida</th><th class="n">Mates perdidos</th></tr></thead><tbody>${ms.slice().reverse().map(({k,A:L})=>{const last=L.find(x=>x.g.cls===mc&&x.g.elo);return `<tr><td>${k.slice(5)}/${k.slice(0,4)}</td><td class="n">${L.length}</td><td class="n">${fmt(score(L.map(x=>x.g)))}%</td><td class="n">${last?last.g.elo:'–'}</td><td class="n">${fmt(mean(L.map(x=>x.a.sum.acc).filter(v=>v!=null)),1)}%</td>${['o','m','e'].map(p=>`<td class="n">${fmt(phaseStats(L,p).acc,1)}</td>`).join('')}<td class="n">${fmt(mean(L.map(graves)),2)}</td><td class="n">${L.reduce((s,x)=>s+(x.a.sum.tags.mate_perdido||0),0)}</td></tr>`}).join('')}</tbody></table></div></div>`;
}

/* ---------- configurações ---------- */
function openCfg(){
 const d=$('#dlg');const c=S.cfg;const sel=(id,v,opts)=>`<select class="f" id="${id}">${opts.map(([k,n])=>`<option value="${k}"${+k===+v?' selected':''}>${n}</option>`).join('')}</select>`;
 d.innerHTML=`<form method="dialog" class="in" id="cfgF"><div class="card-h" style="margin:0"><h2>Configurações</h2><button class="icon-btn" value="x" aria-label="Fechar">✕</button></div>
 <div><label class="lb" for="cU">Usuário</label><div style="display:flex;gap:8px"><input class="f" id="cU" value="${esc(S.user)}" autocapitalize="none" spellcheck="false"><button class="btn" type="button" id="cUb">Trocar</button></div></div>
 <div class="grid g2"><div><label class="lb" for="cM">Buscar partidas de</label>${sel('cM',c.months,[[3,'3 meses'],[6,'6 meses'],[12,'12 meses'],[999,'Todo o histórico']])}</div><div><label class="lb" for="cL">Analisar automaticamente</label>${sel('cL',c.limit,[[50,'50 mais recentes'],[100,'100 mais recentes'],[200,'200 mais recentes'],[9999,'Todas']])}</div></div>
 <div><label class="lb" for="cD">Profundidade do motor</label>${sel('cD',c.depth,[[10,'Rápida (10)'],[12,'Normal (12)'],[14,'Profunda (14)']])}<p class="sm mut" style="margin-top:6px">Usando ${poolSize()} motor${poolSize()>1?'es':''} em paralelo neste aparelho.</p></div>
 <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" type="button" id="cS">${ico('refresh')}Atualizar agora</button><button class="btn" type="button" id="cR">Reanalisar tudo</button></div>
 <details><summary>Importar PGN (quando não houver acesso à API)</summary><div style="display:grid;gap:8px;margin-top:10px"><textarea class="f" id="cP" placeholder="Cole aqui um ou mais PGNs"></textarea><input type="file" id="cF" accept=".pgn,.txt" multiple><button class="btn" type="button" id="cPb">Importar</button></div></details>
 <details><summary>Dados deste aparelho</summary><p class="sm mut" style="margin:8px 0">Partidas, análises e progresso do treino ficam salvos neste navegador. Apagar exige sincronizar e analisar de novo.</p><button class="btn" type="button" id="cX" style="color:var(--loss)">Apagar dados e sair</button></details>
 <p class="sm faint">Peças: Cburnett, CC BY-SA 3.0 · Motor: Stockfish (GPLv3) · Dados: API pública de partidas.</p>
 <div style="display:flex;justify-content:flex-end"><button class="btn pri" value="ok">Salvar</button></div></form>`;
 d.showModal();
 $('#cUb').onclick=async()=>{const u=$('#cU').value.trim().toLowerCase();if(/^[\w-]{2,30}$/.test(u)&&u!==S.user){d.close();await setUser(u)}};
 $('#cS').onclick=()=>{d.close();sync(true)};
 $('#cR').onclick=()=>{saveCfg();stopQueue();S.ana.clear();clearStore('ana');d.close();toast('Reanalisando todas as partidas.');render();runQueue()};
 $('#cPb').onclick=async()=>{let t=$('#cP').value;for(const f of $('#cF').files)t+='\n\n'+await f.text();const n=importPGN(t);d.close();toast(n?`${n} partida(s) importada(s).`:'Nenhuma partida deste usuário encontrada no texto.');render();runQueue()};
 $('#cX').onclick=async()=>{stopQueue();await clearAll();location.hash='';location.reload()};
 d.onclose=()=>{if(d.returnValue==='ok'){const ch=saveCfg();if(ch.months)sync(true);else runQueue();render()}};
}
function saveCfg(){const old={...S.cfg};S.cfg={months:+$('#cM').value,limit:+$('#cL').value,depth:+$('#cD').value};kv('cfg',S.cfg);if(old.months!==S.cfg.months)S.fetched={};return{months:old.months!==S.cfg.months}}
function clearStore(s){if(!idb)return;const t=idb.transaction(s,'readwrite');t.objectStore(s).clear()}
function importPGN(txt){const blocks=txt.replace(/\r/g,'').split(/\n\s*\n(?=\[)/).map(s=>s.trim()).filter(s=>s.startsWith('['));let n=0;const batch=[];for(const b of blocks){const r=recFromPGN(b,S.user);if(r&&!S.games.has(r.id)&&parseGame(b)){S.games.set(r.id,r);byKey.set(keyOf(r.id),r);batch.push([r.id,r]);n++}}putMany('games',batch);return n}

/* ---------- eventos globais ---------- */
document.addEventListener('click',e=>{
 const t=e.target.closest('[data-tema]');if(t){S.ui.tema=t.dataset.tema;TR.cur=null;if(t.tagName==='BUTTON'){render();return}}
 const a=e.target.closest('[data-act]');if(a){if(a.dataset.act==='cfg')openCfg();else if(a.dataset.act==='more'){S.ui.n+=40;render()}return}
 const f=e.target.closest('[data-f]');if(f){S.ui[f.dataset.f]=f.dataset.v;S.ui.n=40;render();return}
 const c=e.target.closest('[data-cls]');if(c){S.ui.cls=c.dataset.cls;render();return}
 const s=e.target.closest('[data-sub]');if(s){S.ui.sub=s.dataset.sub;render();return}
 const g=e.target.closest('[data-tag]');if(g){S.ui.tagSel=g.dataset.tag;render();return}
});

/* ================= início ================= */
(async()=>{
 idb=await openDB();
 const K=Object.fromEntries(await getAll('kv'));
 S.user=K.user||'';S.cfg={...S.cfg,...(K.cfg||{})};S.fetched=K.fetched||{};S.train=K.train||{};S.log=K.log||{};S.profile=K.profile||null;S.stats=K.stats||null;S.lastSync=K.lastSync||0;
 for(const [k,v] of await getAll('games')){S.games.set(k,v);byKey.set(keyOf(k),v)}
 for(const [k,v] of await getAll('ana'))S.ana.set(k,v);
 const qu=new URLSearchParams(location.search).get('u');
 if(qu&&/^[\w-]{2,30}$/.test(qu)&&qu.toLowerCase()!==S.user){await setUser(qu.toLowerCase());return}
 S.route=parseHash();
 if(!idb)setTimeout(()=>toast('Este navegador não permite salvar dados; a análise será refeita a cada visita.'),800);
 render();
 if(S.user){idleStatus();sync();runQueue()}
})();
}
