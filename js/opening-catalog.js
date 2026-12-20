'use strict';
/* Lance a Lance · catálogo global de aberturas (Academia de Aberturas)
   Módulo puro, sem DOM, sem acesso ao armazenamento e sem estado do usuário: funciona no navegador (window.LALCatalog)
   e no Node (require), o que permite testá-lo sem abrir o aplicativo.
   O conteúdo vem de data/opening-curriculum.json (igual para todos os usuários). Progresso e histórico de treino ficam
   fora daqui (S.acab e S.rep, por usuário). Cada entrada do catálogo é uma abertura ou defesa estudada por UM lado:
   - side 'w' = você joga de brancas; side 'b' = você joga de pretas (defesas);
   - lines com grp 'own' = sistemas e variantes escolhidos por quem estuda; grp 'reply' = respostas possíveis do adversário.
   Aprender uma abertura com um lado e aprender a enfrentá-la com o outro são entradas diferentes. */
(function(root,factory){const m=factory();if(typeof module==='object'&&module.exports)module.exports=m;else{root.LALCatalog=m;if(root.LAL)root.LAL.catalog=m}})(typeof self!=='undefined'?self:this,function(){

/* ---------- texto ---------- */
const fold=s=>String(s==null?'':s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const MOVE=/^(?:O-O(?:-O)?|[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?)[+#]?[!?]*$/;
/* "1.e4 c5 2.Nf3", "1. e4 c5", "e4" → ['e4','c5','Nf3'] (sem números de lance, sinais de xeque nem anotações) */
function moveTokens(s){return String(s||'').replace(/\d+\s*\.(?:\.\.)?/g,' ').replace(/…/g,' ').split(/\s+/).filter(Boolean).map(t=>t.replace(/[+#!?]/g,''))}
const isMoveText=s=>{const t=String(s||'').replace(/\d+\s*\.(?:\.\.)?/g,' ').replace(/…/g,' ').split(/\s+/).filter(Boolean);return t.length>0&&t.every(x=>MOVE.test(x))};
const isEco=s=>/^[a-e](?:\d{2}|[09])$/i.test(String(s).trim());

/* ---------- construção ---------- */
const SIDES={w:'Jogando de brancas',b:'Jogando de pretas'};
const VS={e4:'Contra 1.e4',d4:'Contra 1.d4',outras:'Outras estruturas'};
const CATS={abertura:'Aberturas',defesa:'Defesas',sistema:'Sistemas'};
const KINDS={popular:'Popular',classica:'Clássica',secundaria:'Menos comum'};
const OWN_TITLE={w:'Seus sistemas e variantes',b:'Seus sistemas e variantes de defesa'};
const REPLY_TITLE={w:'Respostas possíveis das pretas',b:'Respostas possíveis das brancas'};

/* json → catálogo. Com `Chess` (chess.js), valida cada lance e calcula os lances em UCI de cada linha; sem ele só estrutura.
   Nada é completado: o que está errado vai para `errors` e a linha com erro fica fora do catálogo. */
function build(json,opt){
 const Chess=opt&&opt.Chess;const errors=[];const entries=[];const ids=new Set();
 for(const e of (json&&json.entries)||[]){
  const bad=m=>errors.push(`${e&&e.id||'?'}: ${m}`);
  if(!e||!e.id||ids.has(e.id)){bad('id ausente ou repetido');continue}
  if(e.side!=='w'&&e.side!=='b'){bad('lado inválido');continue}
  if(!CATS[e.cat]){bad('categoria inválida');continue}
  if(e.side==='b'&&!VS[e.vs]){bad('pretas precisam de “vs” (e4, d4 ou outras)');continue}
  ids.add(e.id);
  const lines=[];const lid=new Set();
  for(const l of e.lines||[]){
   const lb=m=>errors.push(`${e.id}/${l&&l.id||'?'}: ${m}`);
   if(!l||!l.id||lid.has(l.id)){lb('id ausente ou repetido');continue}
   if(l.grp!=='own'&&l.grp!=='reply'){lb('grupo inválido');continue}
   const sans=moveTokens(l.san);if(!sans.length){lb('sem lances');continue}
   let u=null;
   if(Chess){try{const ch=new Chess();u=sans.map(s=>{const m=ch.move(s);if(!m)throw new Error('lance ilegal '+s);return m.from+m.to+(m.promotion||'')})}catch(x){lb(x.message);continue}}
   lid.add(l.id);lines.push({...l,kind:KINDS[l.kind]?l.kind:'secundaria',sans,u,entry:e.id,i:lines.length});
  }
  /* pai = a linha do catálogo mais longa cujos lances são o começo desta */
  for(const l of lines){let best=null;for(const p of lines){if(p===l||p.sans.length>=l.sans.length)continue;if(p.sans.every((s,i)=>s===l.sans[i])&&(!best||p.sans.length>best.sans.length))best=p}l.parent=best?best.id:null}
  const byId=new Map(lines.map(l=>[l.id,l]));
  for(const l of lines){let d=0;for(let p=l.parent&&byId.get(l.parent);p;p=p.parent&&byId.get(p.parent))if(p.grp===l.grp)d++;l.depth=d}
  const moves=moveTokens(e.moves);
  entries.push({...e,vs:e.side==='b'?e.vs:null,moves,movesText:e.moves,lines,lineById:byId,eco:Array.isArray(e.eco)?e.eco:[],alt:e.alt||[]});
 }
 return {meta:{rev:json&&json.rev,source:json&&json.source,note:json&&json.note},entries,byId:new Map(entries.map(e=>[e.id,e])),errors};
}

/* ---------- busca e filtros ---------- */
const ecoKey=c=>{const m=/^([A-E])(\d{2})/i.exec(c||'');return m?m[1].toUpperCase()+m[2]:''};
function ecoMatch(q,codes){q=q.toUpperCase();return codes.some(c=>c&&c.toUpperCase().startsWith(q))}
function ecoInRange(q,r){if(!r||r.length<2||q.length<3)return false;const k=ecoKey(q);return !!k&&k>=ecoKey(r[0])&&k<=ecoKey(r[1])}
function parseQuery(q){
 const raw=String(q||'').trim();if(!raw)return {raw,kind:'none'};
 if(isEco(raw))return {raw,kind:'eco',eco:raw.toUpperCase()};
 if(isMoveText(raw))return {raw,kind:'moves',moves:moveTokens(raw)};
 const words=fold(raw).split(/[^a-z0-9']+/).filter(Boolean);
 return {raw,kind:'text',words};
}
const startsWith=(arr,pre,off=0)=>pre.length+off<=arr.length&&pre.every((m,i)=>arr[i+off]===m);
function hay(e,l){return fold([l?l.name:e.name,...(l?l.alt||[]:[e.name,...e.alt]),l?l.eco:e.eco.join(' ')].join(' '))}
const hasWords=(h,ws)=>ws.every(w=>h.includes(w));

/* devolve [{entry, hits:[{line,why}], why}] na ordem do catálogo. why: 'nome' | 'eco' | 'lances' | 'sem busca'. */
function search(cat,f){
 f=f||{};const Q=parseQuery(f.q);const out=[];
 for(const e of cat.entries){
  if(f.side&&f.side!=='all'&&e.side!==f.side)continue;
  if(f.vs&&f.vs!=='all'&&e.vs!==f.vs)continue;
  if(f.cat&&f.cat!=='all'&&e.cat!==f.cat)continue;
  const L=f.kind&&f.kind!=='all'?e.lines.filter(l=>l.kind===f.kind):e.lines;
  if(f.kind&&f.kind!=='all'&&!L.length)continue;
  if(Q.kind==='none'){out.push({entry:e,hits:[],why:'sem busca'});continue}
  let why=null;const hits=[];
  if(Q.kind==='text'){
   if(hasWords(hay(e),Q.words))why='nome';
   /* linha achada pelo próprio nome; se a entrada não casou sozinha, vale também o nome da entrada somado ao da linha ("siciliana najdorf") */
   const lineHit=l=>hasWords(hay(e,l),Q.words)||(!why&&hasWords(hay(e)+' '+hay(e,l),Q.words));
   for(const l of e.lines)if(lineHit(l))hits.push({line:l,why:'nome'});
   if(!why&&hits.length)why='nome';
  }else if(Q.kind==='eco'){
   if(ecoMatch(Q.eco,e.eco)||e.eco.length>=2&&ecoInRange(Q.eco,e.eco))why='eco';
   for(const l of e.lines)if(l.eco&&ecoMatch(Q.eco,[l.eco]))hits.push({line:l,why:'eco'});
   if(!why&&hits.length)why='eco';
  }else{
   const m=Q.moves;
   if(startsWith(e.moves,m)||(m.length===1&&e.moves.length>1&&e.moves[1]===m[0]))why='lances';
   for(const l of e.lines)if(startsWith(l.sans,m))hits.push({line:l,why:'lances'});
   if(!why&&hits.length)why='lances';
  }
  if(why)out.push({entry:e,hits:hits.filter(h=>!f.kind||f.kind==='all'||h.line.kind===f.kind),why});
 }
 return out;
}

/* contagens para os filtros (cada uma ignora o próprio filtro, para o usuário ver o que ainda existe) */
function facets(cat,f){
 f=f||{};const n=g=>search(cat,{...f,...g}).length;
 return {
  side:{all:n({side:'all'}),w:n({side:'w'}),b:n({side:'b'})},
  vs:Object.fromEntries(['all',...Object.keys(VS)].map(k=>[k,n({vs:k,side:f.side==='w'?'all':f.side})])),
  cat:Object.fromEntries(['all',...Object.keys(CATS)].map(k=>[k,n({cat:k})]))
 };
}

/* resultados → seções para a tela: brancas e pretas separadas; pretas ainda por tipo de ataque; brancas por categoria */
function sections(results){
 const S=[];
 const w=results.filter(r=>r.entry.side==='w'),b=results.filter(r=>r.entry.side==='b');
 if(w.length){const g=new Map();for(const r of w){const k=r.entry.cat;(g.get(k)||g.set(k,[]).get(k)).push(r)}
  S.push({key:'w',title:SIDES.w,note:'Aberturas que você joga, sistemas de desenvolvimento e as respostas que as pretas podem dar.',groups:[...g].map(([k,items])=>({key:k,title:CATS[k],items}))})}
 if(b.length){const g=new Map();for(const k of Object.keys(VS)){const items=b.filter(r=>r.entry.vs===k);if(items.length)g.set(k,items)}
  S.push({key:'b',title:SIDES.b,note:'Defesas que você joga e as respostas que as brancas podem dar.',groups:[...g].map(([k,items])=>({key:k,title:VS[k],items}))})}
 return S;
}

/* linhas de uma entrada, nos dois grupos (com filtro opcional de tipo) */
function entryLines(e,kind){
 const ok=l=>!kind||kind==='all'||l.kind===kind;
 return {own:{title:OWN_TITLE[e.side],lines:e.lines.filter(l=>l.grp==='own'&&ok(l))},reply:{title:REPLY_TITLE[e.side],lines:e.lines.filter(l=>l.grp==='reply'&&ok(l))}};
}

/* progresso de uma entrada a partir de uma função que diz o estado de cada linha: 'novo' | 'estudo' | 'desenv' | 'dominado' */
function progress(e,stateOf){
 const c={novo:0,estudo:0,desenv:0,dominado:0};for(const l of e.lines){const s=stateOf(l)||'novo';c[s]=(c[s]||0)+1}
 const n=e.lines.length;return {n,...c,trained:n-c.novo,pct:n?Math.round(100*c.dominado/n):0};
}

return {SIDES,VS,CATS,KINDS,fold,moveTokens,isMoveText,isEco,build,parseQuery,search,facets,sections,entryLines,progress};
});
