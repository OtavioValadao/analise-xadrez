'use strict';
/* Lance a Lance · núcleo: utilidades, armazenamento, PGN, motor, análise e sincronização */
const LAL={};
{
/* ================= utilidades ================= */
const $=(s,r=document)=>r.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=(n,d=0)=>n==null||!isFinite(n)?'–':Number(n).toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d});
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const day=ts=>{const d=new Date(ts);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const fdate=ts=>new Date(ts).toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit',year:'2-digit'});
const ftime=ts=>new Date(ts).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});
const ago=ts=>{const m=Math.round((Date.now()-ts)/6e4);return m<1?'agora':m<60?`há ${m} min`:m<1440?`há ${Math.round(m/60)} h`:`há ${Math.round(m/1440)} d`};
const keyOf=id=>{let h=5381;for(const c of String(id))h=(h*33^c.charCodeAt(0))>>>0;return h.toString(36)};
const httpsOnly=u=>/^https:\/\//.test(u||'')?u:'';
Object.assign(LAL,{$,esc,fmt,clamp,mean,sleep,day,fdate,ftime,ago,keyOf,httpsOnly});

/* ================= constantes ================= */
const API='https://api.chess.com/pub/player/';
const SCHEMA=3;
const ENG_WASM=typeof WebAssembly==='object'&&typeof WebAssembly.validate==='function'&&WebAssembly.validate(Uint8Array.of(0,97,115,109,1,0,0,0));
const ENGINE_ID=ENG_WASM?'sf18-lite':'sf10-asm';
const ENGINE_NAME=ENG_WASM?'Stockfish 18 lite':'Stockfish 10 (modo compatível)';
const VAL={p:1,n:3,b:3,r:5,q:9,k:0};
const NPV={p:0,n:3,b:3,r:5,q:9,k:0};
const PH={o:'Abertura',m:'Meio-jogo',e:'Final'};
const CLS={b:'Erro grave',m:'Erro',i:'Imprecisão'};
const CLN={bullet:'Bullet',blitz:'Blitz',rapid:'Rápida',daily:'Diária'};
const DRAWS=new Set(['agreed','repetition','stalemate','insufficient','50move','timevsinsufficient']);
const HOW={checkmated:'xeque-mate',resigned:'desistência',timeout:'tempo',abandoned:'abandono',agreed:'acordo',repetition:'repetição',stalemate:'afogamento',insufficient:'material insuficiente','50move':'50 lances',timevsinsufficient:'tempo e material',lose:'derrota',win:'vitória'};
const PIECE={p:'peão',n:'cavalo',b:'bispo',r:'torre',q:'dama',k:'rei'};
const TAGS={
 deixou_peca:{n:'Peça sem defesa',d:'Depois do seu lance, a melhor resposta do adversário captura uma peça sua.',q:'Antes de mover: o que este lance deixa desprotegido?',lic:'Antes de cada lance, confira quais peças suas ficam sem defesa.',h:'Uma peça sua está em perigo. O que precisa de proteção?',como:['Antes de soltar a peça: o que fica desprotegido depois deste lance?','Conte atacantes e defensores de cada peça sua atacada.','Treine as posições deste tema.']},
 tatica_perdida:{n:'Tática não vista',d:'O melhor lance era um xeque ou uma captura, e você jogou outra coisa perdendo vantagem.',q:'Quais são todos os xeques, capturas e ameaças desta posição?',lic:'Em toda posição com peças em contato, liste xeques e capturas antes de decidir.',h:'Há um lance forçado aqui: comece pelos xeques e capturas.',como:['Em cada lance, liste xeques, capturas e ameaças, dos dois lados.','Temas: garfo, cravada, espeto, ataque descoberto, desvio.','Resolva as posições deste tema sem pressa.']},
 mate_permitido:{n:'Permitiu mate',d:'Depois do seu lance, o adversário passou a ter mate forçado.',q:'Quais xeques o adversário pode dar depois do meu lance?',lic:'Antes de atacar, verifique a segurança do seu rei: todos os xeques do adversário.',h:'Seu rei corre perigo. Que xeques o adversário tem?',como:['Antes de cada lance, veja todos os xeques que o adversário pode dar.','Evite abrir os peões do roque sem motivo; crie casa de fuga.','Padrões defensivos: mate de corredor e luft.']},
 mate_perdido:{n:'Mate perdido',d:'Havia mate forçado em até 6 lances e o lance jogado deixou o mate escapar.',q:'O rei adversário tem casas de fuga? Que xeques eu tenho?',lic:'Quando o rei adversário está exposto, procure o mate antes de qualquer outra coisa.',h:'Existe mate forçado. Comece pelos xeques.',como:['Com o rei adversário exposto, procure primeiro os xeques.','Mates em 2 e 3: corredor, sufocado, Anastasia, dama e bispo.','Refaça os mates que você perdeu.']},
 mate_lento:{n:'Mate mais lento',d:'Você manteve o mate, mas por um caminho mais longo que o mais curto.',q:'Entre os xeques possíveis, qual tira mais casas do rei?',lic:'Compare as finalizações: o mate mais curto economiza relógio e evita contragolpes.',h:'Há um mate mais rápido. Qual xeque tira mais casas do rei?',como:['Antes do xeque, compare as opções: qual fecha a rede mais rápido?','Mate curto economiza relógio e evita contragolpes.','Treine as finalizações.']},
 pressa:{n:'Lance rápido demais',d:'Erro feito em poucos segundos, quando ainda havia tempo no relógio.',q:'Esta posição tem capturas ou xeques? Então vale pensar mais 5 segundos.',lic:'Em posições tensas, invista alguns segundos a mais antes de mover.',h:'Calma: olhe a posição inteira antes de decidir.',como:['Regra pessoal: havendo captura ou xeque possível, pense pelo menos 5 segundos.','Faça a checagem de segurança antes de mover.','Prefira ritmos com incremento enquanto ajusta o hábito.']},
 apuro_tempo:{n:'Erro com pouco tempo',d:'Erro com menos de 10% do tempo inicial no relógio.',q:'Estou gastando tempo demais na abertura?',lic:'Distribua o relógio: chegue ao lance 20 com pelo menos 40% do tempo.',h:'Com pouco tempo, prefira o lance mais seguro.',como:['Gaste menos tempo na abertura com um repertório conhecido.','Meta: chegar ao lance 20 com pelo menos 40% do tempo.','Algumas partidas em ritmo mais lento para treinar o cálculo.']},
 vitoria_escapou:{n:'Vitória que escapou',d:'Você chegou a mais de 90% de chance de vencer e não venceu.',q:'Com vantagem: dá para trocar peças e simplificar?',lic:'Com vantagem, simplifique: troque peças, elimine o contrajogo e confira as ameaças.',h:'Você está melhor. Qual lance mantém o controle sem riscos?',como:['Com vantagem, troque peças (não peões) e simplifique.','Numa posição ganha, verifique as ameaças antes de cada lance.','Finais básicos para converter: rei e peão, torre contra peões.']},
 sem_roque:{n:'Rei no centro',d:'Sem roque nos primeiros 15 lances com as damas no tabuleiro.',q:'Meu rei está seguro? Já posso rocar?',lic:'Desenvolva as peças e roque cedo; o rei no centro vira alvo.',h:'Pense na segurança do seu rei.',como:['Desenvolva cavalos e bispos e roque até o lance 10.','Não mova a mesma peça duas vezes antes de desenvolver tudo.','Revise as aberturas com pior resultado.']}
};
const WT={deixou_peca:1.4,mate_permitido:1.5,tatica_perdida:1.2,mate_perdido:1.3,vitoria_escapou:1.2,apuro_tempo:.9,pressa:.9,mate_lento:.6,sem_roque:.7};
const BANDS=[
 {max:800,nome:'até 800',meta:800,g:{graves:1.5,acc:60,conv:60,mate:65},foco:['Não deixar peças desprotegidas.','Mates básicos: dama e rei contra rei, torre e rei contra rei.','Abertura por princípios: centro, peças para fora, roque até o lance 10.']},
 {max:1200,nome:'800 a 1200',meta:1200,g:{graves:1.0,acc:68,conv:70,mate:75},foco:['Táticas básicas todo dia: garfo, cravada, espeto, ataque descoberto.','Verificação de xeques, capturas e ameaças antes de cada lance.','Mates em 1 e 2; mate com torre.']},
 {max:1600,nome:'1200 a 1600',meta:1600,g:{graves:.6,acc:75,conv:80,mate:80},foco:['Calcular 2 a 3 lances quando houver capturas e xeques.','Finais essenciais: oposição, regra do quadrado, Lucena e Philidor.','Repertório pequeno e bem conhecido.']},
 {max:2000,nome:'1600 a 2000',meta:2000,g:{graves:.35,acc:82,conv:85,mate:85},foco:['Planos de meio-jogo a partir da estrutura de peões.','Finais de torre e de peças menores.','Profilaxia: o que o adversário quer fazer?']},
 {max:1e9,nome:'acima de 2000',meta:null,g:{graves:.2,acc:88,conv:90,mate:90},foco:['Preparação de aberturas com análise própria.','Cálculo longo com visualização.','Revisão profunda das derrotas.']}
];
Object.assign(LAL,{API,SCHEMA,ENG_WASM,ENGINE_ID,ENGINE_NAME,VAL,PH,CLS,CLN,DRAWS,HOW,PIECE,TAGS,WT,BANDS});

/* ================= estado ================= */
const S={gen:0,user:'',profile:null,profAt:0,stats:null,games:new Map(),ana:new Map(),cfg:{months:6,limit:100,depth:14},months:{},train:{},tlog:[],log:{},acad:{},sess:null,lossrev:{},acab:{},cycle:null,lastSync:0,
 sync:{state:'idle',text:'',p:null},route:{v:'painel'},ui:{cls:null,res:'all',rit:'all',cor:'all',q:'',n:40,sub:'padroes',tsub:'sessao',psub:'trilha',tagSel:'all',tema:'todos',repCor:'w'},view:null,offline:false,fresh:new Set(),storageWarned:false};
const byKey=new Map();
LAL.S=S;LAL.byKey=byKey;

/* ================= armazenamento (IndexedDB) ================= */
let idb=null;
function openDB(){return new Promise(res=>{try{const r=indexedDB.open('lance-a-lance',1);r.onupgradeneeded=()=>{const d=r.result;for(const s of ['games','ana','kv'])if(!d.objectStoreNames.contains(s))d.createObjectStore(s)};r.onsuccess=()=>{idb=r.result;res(idb)};r.onerror=()=>res(null);r.onblocked=()=>res(null)}catch(e){res(null)}})}
function txp(stores,mode,fn){return new Promise((res,rej)=>{if(!idb)return res();let t;try{t=idb.transaction(stores,mode)}catch(e){return rej(e)}t.oncomplete=()=>res();t.onerror=()=>rej(t.error||new Error('Falha ao gravar'));t.onabort=()=>rej(t.error||new Error('Gravação cancelada'));try{fn(t)}catch(e){try{t.abort()}catch(_){}rej(e)}})}
const put=(store,k,v)=>txp(store,'readwrite',t=>t.objectStore(store).put(v,k));
const putMany=(store,arr)=>arr.length?txp(store,'readwrite',t=>{const st=t.objectStore(store);arr.forEach(([k,v])=>st.put(v,k))}):Promise.resolve();
const delMany=(store,keys)=>keys.length?txp(store,'readwrite',t=>{const st=t.objectStore(store);keys.forEach(k=>st.delete(k))}):Promise.resolve();
function getAll(store){if(!idb)return Promise.resolve([]);return new Promise(res=>{try{const t=idb.transaction(store);const st=t.objectStore(store);const ks=st.getAllKeys(),vs=st.getAll();t.oncomplete=()=>res(ks.result.map((k,i)=>[k,vs.result[i]]));t.onerror=()=>res([])}catch(e){res([])}})}
const clearAll=()=>txp(['games','ana','kv'],'readwrite',t=>['games','ana','kv'].forEach(s=>t.objectStore(s).clear()));
function storageErr(e){
 console.warn('armazenamento',e);
 if(S.storageWarned)return;S.storageWarned=true;
 const full=e&&(e.name==='QuotaExceededError'||/quota/i.test(e.message||''));
 LAL.toast(full?'Armazenamento cheio neste aparelho. Libere espaço ou reduza o número de partidas analisadas nas configurações.':'Não foi possível salvar dados neste aparelho. O progresso pode se perder ao fechar.',{label:'Configurações',act:'cfg'});
}
const kv=(k,v)=>put('kv',k,v).catch(storageErr);
const kvU=(k,v)=>kv(k+':'+S.user,v);
Object.assign(LAL,{openDB,put,putMany,delMany,getAll,clearAll,kv,kvU,storageErr,idbOk:()=>!!idb});

/* migração dos dados da versão 2 (chaves por id, treino global) para a 3 (chaves por usuário) */
async function migrate(){
 const K=Object.fromEntries(await getAll('kv'));if((K.schema||0)>=3)return K;
 const user=K.user||'';const games=await getAll('games'),ana=await getAll('ana');
 const gp=[],gd=[],idToKey=new Map();
 for(const [k,g] of games){if(String(k).includes('|'))continue;const u=(g.user||user||'').toLowerCase();if(!u)continue;const nk=u+'|'+g.id;g.user=u;g.key=nk;gp.push([nk,g]);gd.push(k);idToKey.set(g.id,nk)}
 const ap=[],ad=[];for(const [k,a] of ana){if(String(k).includes('|'))continue;ad.push(k);if(idToKey.has(k))ap.push([idToKey.get(k),a])}
 try{
  await putMany('games',gp);await putMany('ana',ap);await delMany('games',gd);await delMany('ana',ad);
  if(user){
   const tr={};for(const [id,s] of Object.entries(K.train||{})){const [gid,i]=id.split('#');const nk=idToKey.get(gid);if(!nk)continue;tr[nk+'#'+i]={ef:2.5,reps:s.box||0,int:[0,1,3,7,14,30,60][s.box||0]||0,due:s.due||0,ok:s.ok||0,fail:s.fail||0}}
   const months={};for(const ym of Object.keys(K.fetched||{}))months[ym]={done:true,at:K.lastSync||0};
   await putMany('kv',[['train:'+user,tr],['log:'+user,K.log||{}],['months:'+user,months],['profile:'+user,K.profile||null],['stats:'+user,K.stats||null],['lastSync:'+user,K.lastSync||0]]);
  }
  const cfg={...(K.cfg||{})};if(!cfg.depth||cfg.depth===12)cfg.depth=14;
  await putMany('kv',[['cfg',cfg],['schema',3]]);await delMany('kv',['train','log','fetched','profile','stats','lastSync']);
 }catch(e){storageErr(e)}
 return Object.fromEntries(await getAll('kv'));
}
LAL.migrate=migrate;

/* ================= PGN ================= */
function headers(raw){const H={};raw.replace(/^\[(\w+)\s+"((?:[^"\\]|\\.)*)"\]\s*$/gm,(_,k,v)=>{H[k]=v;return ''});return H}
function material(ch){let m=0,q=0;for(const row of ch.board())for(const p of row)if(p){m+=NPV[p.type];if(p.type==='q')q++}return{m,q}}
function phaseOf(ch,full){const {m,q}=material(ch);if(m<=26||(q===0&&m<=34))return 'e';if(full<=12)return 'o';return 'm'}
function parseTC(tc){if(!tc||tc==='-'||tc.includes('/'))return{base:null,inc:0};const [b,i]=tc.split('+').map(Number);return{base:b,inc:i||0}}
function clsOfTC(tc){const {base,inc}=parseTC(tc);if(base==null)return 'daily';const t=base+40*inc;return t<180?'bullet':t<600?'blitz':'rapid'}
const parsedCache=new Map();
function parseGame(raw){
 if(parsedCache.has(raw))return parsedCache.get(raw);
 let out=null;
 try{
  const H=headers(raw);
  if(!(H.Variant&&!/standard/i.test(H.Variant))){
   const body=raw.replace(/^\[.*\]\s*$/gm,'').trim();
   const ch=new Chess();
   if(!(H.SetUp==='1'&&H.FEN&&!ch.load(H.FEN))){
    const toks=body.replace(/\([^()]*\)/g,' ').match(/\{[^}]*\}|[^\s{}]+/g)||[];
    const plies=[];const tc=parseTC(H.TimeControl);let ok=true;
    for(let t of toks){
     if(t[0]==='{'){const m=/%clk\s+(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(t);if(m&&plies.length)plies[plies.length-1].clk=+m[1]*3600+ +m[2]*60+ +m[3];continue}
     t=t.replace(/^\d+\.+/,'').replace(/[!?]+$/,'');if(!t||/^(1-0|0-1|1\/2-1\/2|\*)$/.test(t)||/^\$\d+$/.test(t))continue;
     const fen=ch.fen(),full=+fen.split(' ')[5],ph=phaseOf(ch,full);
     const mv=ch.move(t,{sloppy:true});if(!mv){ok=false;break}
     plies.push({fen,san:mv.san,u:mv.from+mv.to+(mv.promotion||''),c:mv.color,full,ph,flags:mv.flags});
    }
    if(ok){const last={w:tc.base,b:tc.base};plies.forEach(p=>{if(p.clk!=null){if(last[p.c]!=null)p.spent=Math.max(0,Math.round((last[p.c]-p.clk+tc.inc)*10)/10);last[p.c]=p.clk}});out={H,plies,final:ch.fen(),tc}}
   }
  }
 }catch(e){out=null}
 parsedCache.set(raw,out);return out;
}
function openingName(url,H){if(url){const seg=decodeURIComponent(url.split('/').pop()||'');const w=[];for(const x of seg.split('-')){if(/^\d/.test(x))break;w.push(x)}if(w.length&&!/^undefined$/i.test(w.join('')))return w.join(' ').replace(/\bs\b/g,"'s")}return (H&&(H.Opening||H.ECO))||'Abertura desconhecida'}
function family(name){const m=/^(.*?\b(Defense|Defence|Opening|Game|Gambit|Attack|System))\b/.exec(name);return m?m[1]:name.split(' ').slice(0,2).join(' ')}
function recFromJSON(g,u){
 if(g.rules&&g.rules!=='chess')return null;if(!g.pgn)return null;
 const w=g.white||{},b=g.black||{};const me=(w.username||'').toLowerCase()===u?'w':(b.username||'').toLowerCase()===u?'b':null;if(!me)return null;
 const M=me==='w'?w:b,O=me==='w'?b:w;const res=M.result==='win'?'win':DRAWS.has(M.result)?'draw':'loss';
 const id=g.url||g.uuid||keyOf(g.pgn);
 const oa=g.accuracies&&typeof g.accuracies[me==='w'?'white':'black']==='number'?g.accuracies[me==='w'?'white':'black']:null;
 return{key:u+'|'+id,id,user:u,ts:(g.end_time||0)*1000,cls:g.time_class||clsOfTC(g.time_control),tc:g.time_control||'',rated:!!g.rated,me,res,how:res==='win'?O.result:M.result,opp:O.username||'?',oelo:O.rating||null,elo:M.rating||null,opening:openingName(g.eco),url:httpsOnly(g.url),offAcc:oa,pgn:g.pgn};
}
function recFromPGN(raw,u){
 const H=headers(raw);const me=(H.White||'').toLowerCase()===u?'w':(H.Black||'').toLowerCase()===u?'b':null;if(!me)return null;
 if(H.Variant&&!/standard/i.test(H.Variant))return null;
 const r=H.Result,res=r==='1/2-1/2'?'draw':(r==='1-0')===(me==='w')?'win':'loss';
 const d=(H.UTCDate||H.Date||'').replace(/\./g,'-'),ts=Date.parse(d+'T'+(H.UTCTime||'12:00:00')+'Z')||Date.now();
 const id=H.Link||keyOf(raw);
 return{key:u+'|'+id,id,user:u,ts,cls:clsOfTC(H.TimeControl),tc:H.TimeControl||'',rated:true,me,res,how:'',opp:(me==='w'?H.Black:H.White)||'?',oelo:+(me==='w'?H.BlackElo:H.WhiteElo)||null,elo:+(me==='w'?H.WhiteElo:H.BlackElo)||null,opening:openingName(H.ECOUrl,H),url:httpsOnly(H.Link),offAcc:null,pgn:raw};
}
Object.assign(LAL,{headers,material,parseTC,clsOfTC,parseGame,openingName,family,recFromJSON,recFromPGN});

/* ================= motor (Stockfish em Web Worker, com tempo limite e reinício) ================= */
class Engine{
 constructor(){this.start()}
 start(){
  this.h=null;this.fail=null;
  this.w=new Worker(ENG_WASM?'stockfish-18-lite-single.js':'stockfish.js');
  this.w.onmessage=e=>this.h&&this.h(String(e.data));
  this.w.onerror=e=>{if(e&&e.preventDefault)e.preventDefault();const f=this.fail;f&&f(new Error('O motor parou de responder'))};
  this.ready=new Promise((res,rej)=>{const t=setTimeout(()=>{this.h=null;this.fail=null;rej(new Error('O motor não carregou a tempo'))},30000);this.fail=e=>{clearTimeout(t);this.h=null;this.fail=null;rej(e)};this.h=l=>{if(l.trim()==='readyok'){clearTimeout(t);this.h=null;this.fail=null;res()}}});
  this.ready.catch(()=>{});
  ['uci','setoption name Hash value 16','isready'].forEach(c=>this.w.postMessage(c));
 }
 async restart(){if(this.dead)throw new Error('motor encerrado');try{this.w.terminate()}catch(e){}this.start();await this.ready}
 go(fen,depth,ms){
  ms=ms||(ENG_WASM?10000:20000);
  return new Promise((res,rej)=>{
   let last={t:'cp',v:0,pv:[]},t2=null;
   const done=(f,v)=>{clearTimeout(t1);clearTimeout(t2);this.h=null;this.fail=null;f(v)};
   const t1=setTimeout(()=>{try{this.w.postMessage('stop')}catch(e){}t2=setTimeout(()=>done(rej,new Error('Tempo limite do motor')),2000)},ms);
   this.fail=e=>done(rej,e);
   this.h=l=>{
    if(l.startsWith('info ')&&l.includes(' score ')&&!/ (upper|lower)bound/.test(l)&&!/ multipv [2-9]/.test(l)){const m=/score (cp|mate) (-?\d+)/.exec(l);const pv=/ pv (.+)$/.exec(l);if(m)last={t:m[1],v:+m[2],pv:pv?pv[1].trim().split(/\s+/).slice(0,10):last.pv}}
    else if(l.startsWith('bestmove')){const b=l.split(/\s+/)[1];done(res,{...last,best:b&&b!=='(none)'?b:null})}
   };
   try{this.w.postMessage('position fen '+fen);this.w.postMessage('go depth '+depth)}catch(e){done(rej,e)}
  });
 }
 kill(){this.dead=true;const f=this.fail;try{this.w.terminate()}catch(e){}f&&f(new Error('motor encerrado'))}
}
async function evalPos(eng,fen,depth){
 const ch=new Chess(fen),s=fen.split(' ')[1]==='w'?1:-1;
 if(ch.in_checkmate())return{cp:-10000*s,mate:null,end:'mate',best:null,pv:[]};
 if(ch.game_over())return{cp:0,mate:null,end:'draw',best:null,pv:[]};
 let r;
 try{r=await eng.go(fen,depth)}
 catch(e){await eng.restart();r=await eng.go(fen,Math.max(8,depth-4),(ENG_WASM?15000:30000))}
 return r.t==='mate'?{cp:null,mate:r.v*s,best:r.best,pv:r.pv}:{cp:r.v*s,mate:null,best:r.best,pv:r.pv};
}
const enc=e=>e.end==='mate'?(e.cp>0?10000:-10000):e.mate!=null?(e.mate>0?10000-e.mate:-10000-e.mate):clamp(e.cp,-8999,8999);
const dec=v=>v>=9000?(v===10000?{cp:10000,mate:null,end:'mate'}:{cp:null,mate:10000-v}):v<=-9000?(v===-10000?{cp:-10000,mate:null,end:'mate'}:{cp:null,mate:-(10000+v)}):{cp:v,mate:null};
const wp=cp=>50+50*(2/(1+Math.exp(-0.00368208*clamp(cp,-4000,4000)))-1);
const cpOf=e=>e.mate!=null?(e.mate>0?10000-e.mate*10:-10000-e.mate*10):e.cp;
const wpW=v=>wp(cpOf(dec(v)));
function uciSan(fen,u){if(!u)return null;try{const ch=new Chess(fen);const m=ch.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||undefined});return m?m.san:null}catch(e){return null}}
const vez=r=>`${fmt(r,2)} ${r>=2?'vezes':'vez'}`;LAL.vez=vez;
/* notação dos lances: por extenso (“Cavalo de g1 para f3”, padrão) ou algébrica curta (“Nf3”), conforme S.cfg.notation.
   Os dados salvos (análises, treino) continuam em notação algébrica; só o texto mostrado muda. */
const PN={p:'Peão',n:'Cavalo',b:'Bispo',r:'Torre',q:'Dama',k:'Rei'};
function moveWords(m){
 if(m.flags.includes('k'))return 'Roque curto';if(m.flags.includes('q'))return 'Roque longo';
 let t=`${PN[m.piece]} de ${m.from} ${m.captured?`captura ${m.flags.includes('e')?'en passant ':''}em`:'para'} ${m.to}`;
 if(m.promotion)t+=` e vira ${PN[m.promotion]}`;
 const x=/[+#]$/.exec(m.san);if(x)t+=x[0]==='#'?' (xeque-mate)':' (xeque)';return t;
}
const wordsOn=()=>S.cfg.notation!=='san';
function wordsOf(fen,san){if(!san||!wordsOn())return san;try{const m=new Chess(fen).move(san,{sloppy:true});return m?moveWords(m):san}catch(e){return san}}
const wordsU=(fen,u)=>{const s=uciSan(fen,u);return s?wordsOf(fen,s):s};
const labelRaw=p=>p.full+(p.c==='w'?'. ':'... ')+p.san;
const labelF=(fen,san)=>{const f=fen.split(' ');return f[5]+(f[1]==='w'?'. ':'... ')+wordsOf(fen,san)};
const label=p=>p.fen?labelF(p.fen,p.san):labelRaw(p);
const mvText=o=>o&&o.fen&&o.san?labelF(o.fen,o.san):(o&&o.mv)||'';
Object.assign(LAL,{Engine,evalPos,enc,dec,wp,cpOf,wpW,uciSan,label,labelRaw,labelF,mvText,moveWords,wordsOf,wordsU,wordsOn});

/* linha do motor em notação legível e consequência material */
function playLine(fen,pv,max=8){
 const ch=new Chess(fen);const me=ch.turn();const out=[];let mate=false,checks=0;
 const bal=()=>{let s=0;for(const row of ch.board())for(const p of row)if(p)s+=(p.color===me?1:-1)*VAL[p.type];return s};
 const b0=bal();const bals=[];
 for(const u of (pv||[]).slice(0,max)){const fenNow=ch.fen();const m=ch.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||undefined});if(!m)break;out.push({san:m.san,w:moveWords(m),c:m.color,full:+fenNow.split(' ')[5]});if(m.san.includes('+'))checks++;bals.push(bal());if(ch.in_checkmate()){mate=true;break}}
 let k=bals.length;if(!mate&&k>=2&&k%2===1)k--;const gain=k?bals[k-1]-b0:0;
 return{moves:out,mate,gain,checks,len:out.length};
}
const mt=m=>m?(wordsOn()?m.w:m.san):'';
function lineText(moves,n=6){return moves.slice(0,n).map((m,i)=>(m.c==='w'?m.full+'. ':i===0?m.full+'... ':'')+mt(m)).join(wordsOn()?' · ':' ')}
function matName(g){g=Math.abs(g);return g>=8?'a dama':g>=5?'uma torre':g>=3?'uma peça':g>=2?'material':'um peão'}
function evalTxt(e){if(!e)return '';if(e.end==='mate')return 'xeque-mate';if(e.mate!=null)return `mate em ${Math.abs(e.mate)}`;return (e.cp>0?'+':'')+fmt(e.cp/100,1)}
Object.assign(LAL,{playLine,lineText,matName,evalTxt});

/* explicação didática a partir das linhas reais do motor */
function explain(o){
 const out={best:'',played:'',key:''};const bw=wordsOf(o.fen,o.best),sw=wordsOf(o.fen,o.san);
 if(o.best&&o.pv&&o.pv.length){const L=playLine(o.fen,o.pv);const t=lineText(L.moves);
  out.best=L.mate?`${esc(bw)} leva a mate à força: ${esc(t)}.`:L.gain>=1?`${esc(bw)} ganha ${matName(L.gain)}: ${esc(t)}.`:`${esc(bw)} mantém a melhor posição. Linha principal: ${esc(t)}.`}
 else if(o.best)out.best=`O melhor lance era ${esc(bw)}.`;
 if(o.san&&o.rpv&&o.rpv.length&&o.san!==o.best){const ch=new Chess(o.fen);const m=ch.move(o.san,{sloppy:true});
  if(m){const L=playLine(ch.fen(),o.rpv);const t=lineText(L.moves);
   out.played=L.mate?`Depois de ${esc(sw)}, o adversário tem mate: ${esc(t)}.`:L.gain>=1?`Depois de ${esc(sw)}, a resposta ${esc(mt(L.moves[0]))} ganha ${matName(L.gain)} para o adversário: ${esc(t)}.`:`Depois de ${esc(sw)}, a melhor resposta é ${esc(mt(L.moves[0]))} e a sua chance de vencer cai ${o.drop||0} pontos.`}}
 const tg=(o.tags||[])[0];out.key=tg?TAGS[tg].q:o.ph==='e'?'No final: o rei é uma peça forte. Ele está ativo?':'Antes de decidir: quais são as ameaças dos dois lados?';
 return out;
}
LAL.explain=explain;

/* ================= precisão da partida =================
   Por lance: queda da chance de vencer de quem jogou (fórmula pública do Lichess). Na partida e em cada fase: média
   de (a) média ponderada pela volatilidade da posição, em janelas de lances, e (b) média harmônica, como o método
   público do Lichess. Regra do Lance a Lance: lances com a partida já decidida (chance de vencer de quem joga até 5%
   ou a partir de 95%, antes e depois do lance) ficam fora da média, porque valem quase sempre 100% e escondiam os
   erros nas derrotas; se todos os lances de uma fase estiverem nessa situação, a fase usa todos. Não é o mesmo
   número da precisão "oficial" do site de partidas, cujo método não é público.
   W: chance de vencer das brancas em cada posição (0..n); plies: lances com a cor (c) e a fase (ph). */
const ACC_M=2,ACC_Z=5;
const moveAcc=d=>clamp(103.1668*Math.exp(-0.04354*Math.max(0,d))-3.1669,0,100);
function accFrom(W,plies,me){
 const n=W.length,ws=clamp(Math.floor(n/10),2,8);
 const sd=a=>{const m=a.reduce((x,y)=>x+y,0)/a.length;return Math.sqrt(a.reduce((x,y)=>x+(y-m)**2,0)/a.length)};
 const wt=[];for(let k=0;k<n;k++){const st=Math.min(Math.max(0,k-ws+1),Math.max(0,n-ws));wt.push(clamp(sd(W.slice(st,st+ws)),.5,12))}
 const comb=L=>{if(!L.length)return null;let sw=0,sa=0,inv=0;L.forEach(x=>{sw+=x.w;sa+=x.a*x.w;inv+=1/Math.max(x.a,1)});return ((sa/sw)+(L.length/inv))/2};
 const all=[],ph={o:[],m:[],e:[]};let out=0;
 plies.forEach((p,k)=>{if(p.c!==me||W[k+1]==null)return;const b=me==='w'?W[k]:100-W[k],a=me==='w'?W[k+1]:100-W[k+1];
  const dz=(b<=ACC_Z&&a<=ACC_Z)||(b>=100-ACC_Z&&a>=100-ACC_Z);if(dz)out++;const x={a:moveAcc(b-a),w:wt[k],dz};all.push(x);ph[p.ph].push(x)});
 const pick=L=>{const c=L.filter(x=>!x.dz);return comb(c.length?c:L)};
 return {acc:pick(all),ph:{o:pick(ph.o),m:pick(ph.m),e:pick(ph.e)},decided:out,total:all.length};
}
/* recalcula a precisão de uma análise salva a partir das avaliações guardadas (sem motor) */
function reAcc(a,g){if(!a||!a.sum||!a.ev||a.sum.am===ACC_M)return false;const P=parseGame(g.pgn);if(!P||a.ev.length<P.plies.length+1)return false;
 const R=accFrom(a.ev.map(v=>wpW(v)),P.plies,g.me);a.sum.acc=R.acc;a.sum.accOut=R.decided;for(const k of ['o','m','e']){const Q=a.sum.phase[k];if(Q&&Q.n)Q.acc=R.ph[k]!=null?R.ph[k]*Q.n:Q.acc}a.sum.am=ACC_M;return true}

Object.assign(LAL,{accFrom,reAcc,ACC_M,ACC_Z});
/* ================= resumo de uma partida analisada ================= */
function summarize(P,E,g){
 const me=g.me;
 const U=e=>me==='w'?e:{cp:e.cp==null?null:-e.cp,mate:e.mate==null?null:-e.mate,end:e.end,best:e.best};
 const z=()=>({n:0,acc:0,b:0,m:0,i:0});
 const S2={phase:{o:z(),m:z(),e:z()},errs:[],tags:{},mateCh:0,mateOk:0,acc:null,maxWp:0,moves:0,clk20:null,evalOpen:null,bestMoment:null,minWp:100};
 const base=P.tc.base;let accSum=0,accN=0,userN=0,lastOpen=-1;
 const tag=(t,o)=>{S2.tags[t]=(S2.tags[t]||0)+1;o&&o.tags.push(t)};
 P.plies.forEach((p,i)=>{
  if(p.ph==='o')lastOpen=i;
  if(p.c!==me)return;
  userN++;
  if(userN===20&&base&&p.clk!=null)S2.clk20=p.clk/base;
  const b=U(E[i]),a=U(E[i+1]);const wb=wp(cpOf(b)),wa=wp(cpOf(a));S2.maxWp=Math.max(S2.maxWp,wb);S2.minWp=Math.min(S2.minWp,wb);
  const drop=Math.max(0,wb-wa),acc=clamp(103.1668*Math.exp(-0.04354*drop)-3.1669,0,100);
  const Q=S2.phase[p.ph];Q.n++;Q.acc+=acc;accSum+=acc;accN++;
  const cls=drop>=30?'b':drop>=20?'m':drop>=10?'i':null;if(cls)Q[cls]++;
  const bestSan=uciSan(p.fen,E[i].best);
  if(i>0&&(p.u===E[i].best||p.san===bestSan)){const prev=wp(cpOf(U(E[i-1])));const gain=wa-prev;if(gain>=15&&wa>=55&&(!S2.bestMoment||gain>S2.bestMoment.gain))S2.bestMoment={i,mv:labelRaw(p),san:p.san,gain:Math.round(gain),fen:p.fen,u:p.u,pv:E[i].pv||[],ph:p.ph}}
  const o={i,mv:labelRaw(p),san:p.san,best:bestSan,u:p.u,bu:E[i].best,cls,drop:Math.round(drop),ph:p.ph,fen:p.fen,clk:p.clk??null,spent:p.spent??null,tags:[],pv:E[i].pv||[],rpv:E[i+1].pv||[]};
  let keep=cls==='b'||cls==='m';
  if(b.mate>0&&b.mate<=6){
   S2.mateCh++;
   if(a.end==='mate'||(a.mate>0&&a.mate<=b.mate-1))S2.mateOk++;
   else{const kind=a.mate>0?'mate_lento':'mate_perdido';tag(kind,o);keep=true;o.n=b.mate;o.after=a.mate>0?a.mate:null}
  }
  if(cls==='b'||cls==='m'){
   if(a.mate<0&&!(b.mate<0))tag('mate_permitido',o);
   const ob=E[i+1].best;if(ob){const nx=new Chess(P.plies[i+1]?P.plies[i+1].fen:P.final);const pc=nx.get(ob.slice(2,4));if(pc&&pc.color===me&&NPV[pc.type]>=3)tag('deixou_peca',o)}
   if(bestSan&&bestSan!==p.san&&/[x+#]/.test(bestSan)&&!o.tags.some(t=>t.startsWith('mate')))tag('tatica_perdida',o);
   if(base&&p.spent!=null&&p.spent<(base>=600?5:base>=180?2.5:1)&&p.clk>base*.1)tag('pressa',o);
   if(base&&p.clk!=null&&p.clk<Math.max(10,base*.1))tag('apuro_tempo',o);
  }
  if(keep)S2.errs.push(o);
 });
 if(lastOpen>=0&&E[lastOpen+1]){const e=U(E[lastOpen+1]);S2.evalOpen=clamp(cpOf(e),-1500,1500)}
 S2.moves=userN;S2.maxWp=Math.round(S2.maxWp);S2.minWp=Math.round(S2.minWp);
 {const R=accFrom(E.map(e=>wp(cpOf(e))),P.plies,me);S2.acc=accN?R.acc:null;S2.accOut=R.decided;for(const k of ['o','m','e']){const Q=S2.phase[k];if(Q.n&&R.ph[k]!=null)Q.acc=R.ph[k]*Q.n}S2.am=ACC_M}
 if(S2.maxWp>=90&&g.res!=='win')S2.tags.vitoria_escapou=1;
 if(P.plies.length>=30){const castled=P.plies.slice(0,30).some(p=>p.c===me&&/[kq]/.test(p.flags));if(!castled&&material(new Chess(P.plies[29].fen)).q===2)S2.tags.sem_roque=1}
 S2.errs.sort((x,y)=>y.drop-x.drop);S2.errs=S2.errs.slice(0,16);
 return S2;
}
LAL.summarize=summarize;
function needsAnalysis(a,g){return !a||a.schema!==SCHEMA||a.engine!==ENGINE_ID||(a.depth||0)<S.cfg.depth||!!(g&&a.ph&&a.ph!==keyOf(g.pgn))}
LAL.needsAnalysis=needsAnalysis;

/* ================= fila de análise (vários motores em paralelo) ================= */
const Q={running:false,engines:[],total:0,done:0,t0:0,stop:false,pos:0,posTotal:0,failed:new Map()};
LAL.Q=Q;
function poolSize(){const mem=navigator.deviceMemory||4;return clamp(Math.min((navigator.hardwareConcurrency||2)-1,mem<=2?1:mem<=4?2:4),1,4)}
LAL.poolSize=poolSize;
function myGames(){return [...S.games.values()].filter(g=>g.user===S.user).sort((a,b)=>b.ts-a.ts)}
function analysed(){return myGames().filter(g=>{const a=S.ana.get(g.key);return a&&a.sum}).map(g=>({g,a:S.ana.get(g.key)}))}
LAL.myGames=myGames;LAL.analysed=analysed;
function queueList(){
 const G=myGames().slice(0,S.cfg.limit>=9999?1e9:S.cfg.limit).filter(g=>(Q.failed.get(g.key)||0)<2&&parseGame(g.pgn));
 const missing=G.filter(g=>!S.ana.get(g.key)),old=G.filter(g=>{const a=S.ana.get(g.key);return a&&needsAnalysis(a,g)});
 return missing.concat(old);
}
LAL.queueList=queueList;
async function runQueue(){
 if(Q.running||!S.user)return;const list=queueList();if(!list.length){LAL.idleStatus();return}
 const gen=S.gen,run={};Q.run=run;let halted=false;const live_=()=>Q.run===run&&alive(gen);
 Q.running=true;Q.total=list.length;Q.done=0;Q.t0=Date.now();Q.posTotal=list.reduce((s,g)=>s+parseGame(g.pgn).plies.length+1,0);Q.pos=0;
 const n=Math.min(poolSize(),list.length);const finished=[];
 try{
  while(Q.engines.length<n)Q.engines.push(new Engine());
  const live=[];
  for(const e of Q.engines.slice(0,n)){try{await e.ready;live.push(e)}catch(err){try{await e.restart();live.push(e)}catch(_){}}}
  if(!live_())return;
  if(!live.length)throw new Error('O motor não pôde ser iniciado neste navegador');
  const depth=S.cfg.depth;
  await Promise.all(live.map(async eng=>{
   while(list.length&&live_()){
    const g=list.shift();const P=parseGame(g.pgn);const fens=P.plies.map(p=>p.fen).concat(P.final);const E=[];
    try{
     eng.w.postMessage('ucinewgame');
     for(const f of fens){if(!live_())return;E.push(await evalPos(eng,f,depth));Q.pos++;progress()}
     if(!live_())return;
     const s=summarize(P,E,g);
     const rec={schema:SCHEMA,engine:ENGINE_ID,depth,ph:keyOf(g.pgn),at:Date.now(),ev:E.map(enc),best:E.map(e=>e.best||''),sum:s};
     if(!live_())return;await put('ana',g.key,rec);
     if(!live_())return;/* gravado com a chave do usuário antigo; nunca entra na memória do perfil novo */
     S.ana.set(g.key,rec);Q.done++;finished.push(g);progress(true);
    }catch(err){
     if(!live_()||eng.dead)return;/* cancelado (troca de usuário ou parada): não conta como falha da partida */
     console.warn('análise falhou',g.key,err);
     if(err&&(err.name==='QuotaExceededError'||/quota/i.test(err.message||''))){storageErr(err);halted=true;Q.run=null;return}
     Q.failed.set(g.key,(Q.failed.get(g.key)||0)+1);Q.pos+=Math.max(0,fens.length-E.length);
     try{await eng.restart()}catch(_){return}
    }
   }
  }));
 }catch(e){console.error(e);if(live_())LAL.setStatus('err',`Falha no motor: ${e.message}. Tentaremos de novo na próxima atualização.`)}
 finally{if(Q.run===run||halted){Q.running=false;if(Q.run===run)Q.run=null}}
 if(alive(gen)&&!Q.running){LAL.idleStatus();LAL.onAnalysed&&LAL.onAnalysed(finished);LAL.scheduleRender(true)}
}
let lastP=0;
function progress(force){
 const now=Date.now();if(!force&&now-lastP<400)return;lastP=now;
 const el=(now-Q.t0)/Math.max(1,Q.pos)*(Q.posTotal-Q.pos)/1000;
 const rest=el<60?'menos de 1 min':el<3600?`~${Math.ceil(el/60)} min`:`~${(el/3600).toFixed(1)} h`;
 LAL.setStatus('busy',`Analisando ${Q.done} de ${Q.total} partidas · ${rest}${S.offline?' · sem conexão com a API':''}`,Q.posTotal?Q.pos/Q.posTotal:0);
 if(force)LAL.scheduleRender();
}
function stopQueue(){Q.run=null;Q.engines.forEach(e=>e.kill());Q.engines=[];Q.running=false}
Object.assign(LAL,{runQueue,stopQueue});

/* ================= sincronização com a API ================= */
/* Cada troca de usuário cria uma nova "sessão" (S.gen). Operações de sessões anteriores
   são canceladas (AbortController) e nunca escrevem no estado nem na interface do usuário novo. */
let running=null,retryT=null;
class Cancelled extends Error{constructor(){super('cancelado');this.cancelled=true}}
const alive=gen=>gen===S.gen;
function wait(ms,signal){return new Promise((res,rej)=>{if(signal&&signal.aborted)return rej(new Cancelled());const t=setTimeout(res,ms);signal&&signal.addEventListener('abort',()=>{clearTimeout(t);rej(new Cancelled())},{once:true})})}
/* Retry-After em segundos ou data HTTP; null quando ausente ou inválido (429 sem prazo = pausa padrão de 60 s, sem nova tentativa imediata) */
function retryAfter(h){if(h==null||h==='')return null;const n=+h;if(n>=0&&isFinite(n))return n*1000;const d=Date.parse(h);return isNaN(d)?null:Math.max(0,d-Date.now())}
/* GET com tempo limite, repetição em 429/5xx/tempo esgotado e respeito ao Retry-After.
   fresh=true revalida no servidor (o navegador envia If-None-Match/If-Modified-Since por conta própria);
   fresh=false deixa o navegador usar a cópia ainda válida segundo o Cache-Control da API. */
async function fetchJSON(url,o){
 o=typeof o==='number'?{tries:o}:(o||{});const tries=o.tries||4,signal=o.signal,gen=o.gen??S.gen;
 let pause=0;
 for(let k=0;;k++){
  if(pause)await wait(pause,signal);
  const ac=new AbortController();const onAbort=()=>ac.abort();signal&&signal.addEventListener('abort',onAbort,{once:true});
  const tm=setTimeout(()=>ac.abort(),o.timeout||20000);
  let r,text;
  try{r=await fetch(url,{cache:o.fresh===false?'default':'no-cache',signal:ac.signal});text=r.ok?await r.text():''}
  catch(e){
   clearTimeout(tm);signal&&signal.removeEventListener('abort',onAbort);
   if(signal&&signal.aborted)throw new Cancelled();
   const timeout=ac.signal.aborted;
   if(k<(timeout?tries-1:1)){pause=timeout?[3e3,8e3,20e3][k]||20e3:1500;if(alive(gen)&&timeout)LAL.setStatus('busy',`A API demorou para responder. Nova tentativa em ${Math.round(pause/1000)} s…`);continue}
   const er=new Error(timeout?'A API não respondeu a tempo':'Sem conexão com a API');er.offline=!timeout;er.timeout=timeout;throw er;
  }
  clearTimeout(tm);signal&&signal.removeEventListener('abort',onAbort);
  if(r.ok){let j;try{j=JSON.parse(text)}catch(e){const er=new Error('Resposta inválida da API');er.status=r.status;throw er}
   const cc=r.headers.get('cache-control')||'';const ma=/max-age=(\d+)/.exec(cc);
   return{j,h:keyOf(text),maxAge:ma?+ma[1]*1000:null,lm:r.headers.get('last-modified')||null}}
  const ra=retryAfter(r.headers.get('Retry-After'));
  /* 429: só espera aqui se a pausa pedida for curta; senão a sincronização inteira para e volta no tempo pedido */
  if(((r.status===429&&ra!=null&&ra<=1e4)||r.status>=500)&&k<tries-1){
   pause=r.status===429?ra:(ra||[2e3,6e3,15e3][k]||15e3);
   if(alive(gen))LAL.setStatus('busy',r.status===429?`A API pediu uma pausa. Nova tentativa em ${Math.round(pause/1000)} s…`:`A API está instável (${r.status}). Nova tentativa em ${Math.round(pause/1000)} s…`);
   continue;
  }
  const er=new Error('HTTP '+r.status);er.status=r.status;er.retry=ra;throw er;
 }
}
LAL.fetchJSON=async(url,o)=>(await fetchJSON(url,o)).j;
function recentMonth(ym){const d=new Date(),p=new Date(d.getFullYear(),d.getMonth()-1,1);const f=x=>x.getFullYear()+'/'+String(x.getMonth()+1).padStart(2,'0');return ym>=f(p)}
function monthAge(ym){const [y,m]=ym.split('/').map(Number);return Date.now()-new Date(y,m,1).getTime()}/* tempo desde o fim do mês */
const encU=u=>encodeURIComponent(u);
const MIN_RECENT=10*6e4,MAX_CACHE=12*36e5;
/* quando um mês precisa ser consultado de novo */
function monthDue(ym,m,manual){
 if(!m||!m.done&&!recentMonth(ym))return true;/* nunca concluído */
 const age=Date.now()-(m.at||0);
 if(recentMonth(ym)){if(manual)return true;return age>=clamp(m.maxAge||0,MIN_RECENT,MAX_CACHE)}
 /* meses encerrados: revalidar de vez em quando (precisão oficial e correções chegam depois) */
 return monthAge(ym)<60*864e5?age>7*864e5:age>30*864e5;
}
/* campos que podem mudar sem alterar a partida em si */
const META=['offAcc','elo','oelo','res','how','opening','url','ts','cls','tc','rated','opp'];
function mergeRecord(old,r){
 if(old.pgn!==r.pgn)return{kind:'pgn',rec:{...old,...r}};
 const upd={};for(const f of META){const v=r[f];if(v==null&&old[f]!=null)continue;if(v!==old[f])upd[f]=v}
 return Object.keys(upd).length?{kind:'meta',rec:{...old,...upd},upd}:null;
}
LAL.mergeRecord=mergeRecord;
function sync(manual){
 if(!S.user)return Promise.resolve();
 if(running&&running.gen===S.gen){if(manual)running.again=true;return running.p}
 const prev=running;if(prev)prev.ctrl.abort();
 clearTimeout(retryT);
 const job={gen:S.gen,user:S.user,ctrl:new AbortController(),again:false};
 job.p=(prev?prev.p.catch(()=>{}):Promise.resolve()).then(()=>doSync(job,manual)).catch(e=>{if(!e.cancelled)console.warn(e)}).finally(()=>{
  if(running===job){running=null;if(job.again&&alive(job.gen))sync(true);else if(alive(job.gen)&&!Q.running&&S.sync.state==='busy')LAL.idleStatus()}
 });
 running=job;return job.p;
}
async function doSync(job,manual){
 const {gen,user:u,ctrl}=job;const sig=ctrl.signal;const chk=()=>{if(!alive(gen)||sig.aborted)throw new Cancelled()};
 const F=(url,o={})=>fetchJSON(url,{...o,gen,signal:sig});
 let add=0,meta=0,pgn=0,fails=0;
 try{
  chk();LAL.setStatus('busy','Verificando sua conta…');
  if(manual||!S.profile||Date.now()-(S.profAt||0)>6*36e5){
   try{const r=await F(API+encU(u),{fresh:manual});chk();S.profile=r.j;S.profAt=Date.now();kvU('profile',S.profile);kvU('profAt',S.profAt)}
   catch(e){if(e.cancelled)throw e;if(e.status===404){chk();LAL.setStatus('err','Usuário não encontrado na API. Confira o nome nas configurações.');return}throw e}
   {const r=await F(API+encU(u)+'/stats',{fresh:manual});chk();S.stats=r.j;kvU('stats',S.stats)}
   chk();LAL.updMe&&LAL.updMe();
  }
  const ar=await F(API+encU(u)+'/games/archives',{fresh:manual});chk();
  const arch=ar.j.archives||[];
  const sel=(S.cfg.months>=999?arch:arch.slice(-S.cfg.months)).slice().reverse();
  let oldBudget=manual?99:2;/* poucas revalidações de meses antigos por vez */
  const todo=sel.filter(url=>{const ym=url.slice(-7);const m=S.months[ym];if(!monthDue(ym,m,manual))return false;if(m&&m.done&&!recentMonth(ym)){if(oldBudget<=0)return false;oldBudget--}return true});
  const seen=new Set();
  for(const [k,url] of todo.entries()){
   chk();const ym=url.slice(-7);const m0=S.months[ym];
   LAL.setStatus('busy',`Sincronizando ${ym.slice(5)}/${ym.slice(0,4)} (${k+1} de ${todo.length})…`,todo.length>1?k/todo.length:null);
   let r;
   try{r=await F(url,{fresh:manual||recentMonth(ym)})}
   catch(e){if(e.cancelled||e.offline||e.status===429)throw e;chk();if(e.status===404||e.status===410){S.months[ym]={done:true,at:Date.now(),n:0};await kvU('months',S.months);continue}fails++;continue}
   chk();
   const base={done:!recentMonth(ym),at:Date.now(),h:r.h,maxAge:r.maxAge,lm:r.lm};
   if(m0&&m0.h===r.h){S.months[ym]={...m0,...base,n:m0.n};await kvU('months',S.months);continue}/* conteúdo idêntico: nada a processar */
   const batch=[],anaDel=[];let n=0;const first=!S.lastSync;const fresh=[];
   for(const g of r.j.games||[]){
    const rec=recFromJSON(g,u);if(!rec)continue;
    if(seen.has(rec.key))continue;seen.add(rec.key);n++;/* partidas repetidas na resposta contam uma vez */
    const old=S.games.get(rec.key);
    if(!old){batch.push([rec.key,rec]);fresh.push(rec);continue}
    const mg=mergeRecord(old,rec);if(!mg)continue;
    batch.push([rec.key,mg.rec]);
    if(mg.kind==='pgn'){pgn++;anaDel.push(rec.key)}else meta++;
   }
   try{await putMany('games',batch);if(anaDel.length)await delMany('ana',anaDel)}catch(e){chk();storageErr(e);fails++;break}
   chk();
   batch.forEach(([key,rec])=>{S.games.set(key,rec);byKey.set(keyOf(key),rec)});
   anaDel.forEach(k=>{S.ana.delete(k);Q.failed.delete(k)});
   fresh.forEach(rec=>{if(!first)S.fresh.add(rec.key)});add+=fresh.length;
   S.months[ym]={...base,n};
   await kvU('months',S.months);
   if(batch.length)LAL.scheduleRender();
   await wait(150,sig);
  }
  chk();
  S.offline=false;S.syncFails=fails;S.syncErr='';
  if(!fails){S.lastSync=Date.now();kvU('lastSync',S.lastSync)}/* com meses falhando, a sincronização não conta como concluída */
  if(fails){LAL.toast(`${fails} mês(es) não puderam ser baixados agora. Eles serão tentados de novo na próxima atualização.`);retryT=setTimeout(()=>sync(),5*6e4)}
  const parts=[];if(add)parts.push(add===1?'1 partida nova':`${add} partidas novas`);if(meta)parts.push(`${meta} atualizada${meta>1?'s':''} (rating ou precisão oficial)`);if(pgn)parts.push(`${pgn} com lances corrigidos, que ser${pgn>1?'ão':'á'} reanalisada${pgn>1?'s':''}`);
  if(parts.length)LAL.toast(parts.join(' · ')+'.');
  else if(manual&&!fails)LAL.toast('Tudo em dia. Nenhuma partida nova.');
  if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
 }catch(e){
  if(e.cancelled||!alive(gen))throw new Cancelled();
  console.warn(e);S.offline=!!e.offline;
  const ms=e.status===429?(e.retry!=null?Math.max(1e3,e.retry):6e4):e.status>=500?3e5:6e4;/* 429: exatamente o tempo pedido pela API */
  LAL.setStatus('err',e.offline?'Sem conexão com a API. Mostrando dados salvos; nova tentativa em 1 minuto.':e.timeout?'A API não respondeu a tempo. Nova tentativa em 1 minuto.':e.status===429?`A API limitou as consultas. Nova tentativa em ${ms<12e4?Math.round(ms/1000)+' s':ms<72e5?Math.round(ms/6e4)+' min':Math.round(ms/36e5)+' h'}.`:`A API respondeu ${e.status||'com erro'}. Nova tentativa em ${Math.round(ms/6e4)} min. Mostrando dados salvos.`);S.syncErr=S.sync.text;
  retryT=setTimeout(()=>sync(),ms);LAL.scheduleRender(true);runQueue();return;
 }
 LAL.scheduleRender(true);runQueue();if(!Q.running)LAL.idleStatus();
}
/* encerra tudo que pertence à sessão atual (usado na troca de usuário) */
function newSession(){S.gen++;S.syncFails=0;S.syncErr='';if(running)running.ctrl.abort();clearTimeout(retryT);stopQueue()}
LAL.sync=sync;LAL.isSyncing=()=>!!running&&running.gen===S.gen;LAL.recentMonth=recentMonth;LAL.monthDue=monthDue;LAL.newSession=newSession;
}
