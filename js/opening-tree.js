'use strict';
/* Lance a Lance · árvore de variantes das aberturas (Academia de Aberturas, fase 3)
   Módulo puro (sem DOM, sem armazenamento, sem estado do usuário): window.LALTree no navegador, require() no Node.
   Une as linhas do catálogo (js/opening-catalog.js) de cada abertura numa ÁRVORE de posições:
   - nó   = posição, identificada por posKey(): peças, lado a jogar, direitos de roque e casa de en passant (esta só conta
            quando existe captura en passant legal). Nomes parecidos de variantes NÃO identificam posições;
   - ramo = lance. Dois caminhos diferentes que chegam à mesma posição (transposição) levam ao MESMO nó;
   - origem do ramo: 'catalog' (linhas do catálogo), 'ordem' (ordens alternativas de lances, data/opening-orders.json) e
     'base' (continuações da base de aberturas do Lichess, acrescentadas sob demanda por expand(), sem texto pedagógico).
   Toda posição é calculada com o chess.js recebido em `Chess`: lance ilegal nunca entra na árvore (vai para `errors`). */
(function(root,factory){const m=factory();if(typeof module==='object'&&module.exports)module.exports=m;else{root.LALTree=m;if(root.LAL)root.LAL.tree=m}})(typeof self!=='undefined'?self:this,function(){

const VAL={p:1,n:3,b:3,r:5,q:9,k:0};
const KR={popular:0,classica:1,secundaria:2};
const mv=(ch,u)=>ch.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||undefined});

/* identidade de uma posição: tabuleiro + lado a jogar + roques + en passant (apenas se a captura for legal) */
function posKey(Chess,fen){
 const a=fen.split(' ');let ep='-';
 if(a[3]&&a[3]!=='-'){try{if(new Chess(fen).moves({verbose:true}).some(m=>m.flags.includes('e')))ep=a[3]}catch(e){}}
 return [a[0],a[1],a[2],ep].join(' ');
}
const START='rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

function node(T,Chess,fen,depth){
 const key=posKey(Chess,fen);let n=T.nodes.get(key);
 if(!n){n={key,fen,turn:fen.split(' ')[1],depth,edges:new Map(),paths:new Set(),base:false,expanded:false};T.nodes.set(key,n)}
 else if(depth<n.depth)n.depth=depth;
 return n;
}
/* acrescenta (ou reaproveita) o ramo `u` a partir de `from`; devolve {edge,to,m} */
function link(T,Chess,from,ch,u,src,info){
 const fen0=ch.fen();const m=mv(ch,u);if(!m)return null;
 let e=from.edges.get(u);const to=node(T,Chess,ch.fen(),from.depth+1);
 if(!e){e={uci:u,san:m.san,from:from.key,to:to.key,src,lines:[],ends:[],kinds:new Set(),rank:[9,9],main:false,note:null,n:0};from.edges.set(u,e)}
 else if(e.to!==to.key)throw new Error('mesmo lance levou a posições diferentes: '+u);
 if(info){if(info.line){if(!e.lines.includes(info.line.id))e.lines.push(info.line.id);e.kinds.add(info.line.kind);
   const r=[KR[info.line.kind]==null?9:KR[info.line.kind],info.line.i==null?9:info.line.i];if(r[0]<e.rank[0]||(r[0]===e.rank[0]&&r[1]<e.rank[1]))e.rank=r}
  if(info.end&&!e.ends.includes(info.end))e.ends.push(info.end);if(info.note)e.note=info.note}
 return {edge:e,to,m,fen0};
}
function addPath(n,path){if(n.paths.size<8)n.paths.add(path.join(' '))}

/* percorre uma sequência de lances SAN (ou UCI) a partir da posição inicial */
function walk(T,Chess,toks,src,info){
 const ch=new Chess();let n=node(T,Chess,ch.fen(),0);addPath(n,[]);const path=[];
 for(let i=0;i<toks.length;i++){
  const t=toks[i];const m0=/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(t)?mv(ch,t):ch.move(t);if(!m0)throw new Error('lance ilegal: '+t);ch.undo();
  const u=m0.from+m0.to+(m0.promotion||'');
  const r=link(T,Chess,n,ch,u,src,info&&{line:info.line,end:i===toks.length-1?info.end:null,note:i===toks.length-1?info.note:null});
  path.push(u);n=r.to;addPath(n,path);
 }
 return n;
}
const sanToks=s=>String(s||'').replace(/\d+\s*\.(?:\.\.)?/g,' ').replace(/…/g,' ').split(/\s+/).filter(Boolean).map(t=>t.replace(/[+#!?]/g,''));

/* catálogo (+ ordens alternativas) → árvores, uma por abertura */
function build(cat,opt){
 const Chess=opt.Chess;const errors=[],trees=new Map();
 for(const e of cat.entries){
  const T={id:e.id,entry:e,side:e.side,nodes:new Map(),errors:[],base:opt.base||null};
  for(const l of e.lines){try{walk(T,Chess,l.u,'catalog',{line:l,end:l.name})}catch(x){errors.push(`${e.id}/${l.id}: ${x.message}`)}}
  for(const o of(opt.orders||[]).filter(x=>x.entry===e.id)){try{walk(T,Chess,sanToks(o.path),'ordem',{note:o.note,end:o.name||null})}catch(x){errors.push(`${e.id} ordem "${o.path}": ${x.message}`)}}
  T.root=posKey(Chess,START);
  /* ramo principal de cada posição: o do catálogo mais popular e mais cedo na lista */
  for(const n of T.nodes.values()){const E=[...n.edges.values()].filter(x=>x.src==='catalog');
   const best=E.sort((a,b)=>a.rank[0]-b.rank[0]||a.rank[1]-b.rank[1])[0];if(best)best.main=true}
  trees.set(e.id,T);
 }
 return {trees,errors,get:id=>trees.get(id)||null};
}

/* ---------- consulta ---------- */
const nodeOf=(T,key)=>T.nodes.get(key)||null;
const isOwn=(T,n)=>n.turn===T.side;
/* ramos de uma posição, na ordem de exibição: principal, outras do catálogo, ordens alternativas, base */
function children(T,key){
 const n=T.nodes.get(key);if(!n)return[];
 const sc=e=>e.src==='catalog'?(e.main?0:1):e.src==='ordem'?2:3;
 return [...n.edges.values()].sort((a,b)=>sc(a)-sc(b)||a.rank[0]-b.rank[0]||a.rank[1]-b.rank[1]||b.n-a.n);
}
/* continuações da base de aberturas do Lichess que passam por esta posição (acrescentadas uma vez; as 6 mais frequentes) */
function expand(T,Chess,key,max=6){
 const n=T.nodes.get(key);if(!n||n.expanded||!T.base)return children(T,key);n.expanded=true;
 const G=new Map();
 for(const p of n.paths){for(const l of T.base){const us=l.us;let rest=null;
   if(p===''){rest=us}else if(us.startsWith(p+' '))rest=us.slice(p.length+1);else continue;
   const nx=rest.split(' ')[0];if(!nx)continue;let g=G.get(nx);if(!g){g={u:nx,n:0,name:null,len:1e9};G.set(nx,g)}
   g.n++;const exact=rest===nx;if(exact||(!g.exact&&rest.length<g.len)){g.name=l.n;g.len=rest.length;g.exact=g.exact||exact}}}
 const fresh=[...G.values()].filter(g=>!n.edges.has(g.u)).sort((a,b)=>b.n-a.n).slice(0,max);
 for(const g of fresh){try{const ch=new Chess(n.fen);const r=link(T,Chess,n,ch,g.u,'base',null);
   r.edge.n=g.n;r.edge.baseName=g.name;r.to.base=r.to.base||r.to.paths.size===0;for(const p of n.paths)addPath(r.to,[...(p?p.split(' '):[]),g.u])}catch(x){}}
 return children(T,key);
}

/* a primeira linha seguida pelos ramos principais, a partir de um lance (para mostrar “para onde isto leva”) */
function continuation(T,key,u,max=8){
 const out=[];let k=key,first=u;
 for(let i=0;i<max;i++){const n=T.nodes.get(k);if(!n)break;let e=first?n.edges.get(first):null;first=null;
  if(!e){e=children(T,k).find(x=>x.src!=='base');if(!e)break}
  out.push(e.uci);k=e.to}
 return out;
}

/* ---------- comparação ---------- */
function keysOf(Chess,ucis){const ch=new Chess();const k=[posKey(Chess,ch.fen())];for(const u of ucis){if(!mv(ch,u))break;k.push(posKey(Chess,ch.fen()))}return k}
/* ponto em que dois caminhos se separam e, se voltarem à mesma posição, onde (transposição) */
function divergence(Chess,a,b){
 let i=0;while(i<a.length&&i<b.length&&a[i]===b[i])i++;
 const ka=keysOf(Chess,a),kb=keysOf(Chess,b);let rejoin=null;
 for(let ia=i+1;ia<ka.length&&!rejoin;ia++)for(let ib=i+1;ib<kb.length;ib++)if(ka[ia]===kb[ib]){rejoin={ia,ib};break}
 return {index:i,common:a.slice(0,i),aNext:a[i]||null,bNext:b[i]||null,same:i===a.length&&i===b.length,rejoin};
}

/* ---------- classificação de um lance escolhido ---------- */
function hangs(Chess,fenAfter){
 let best=null;
 try{const ch=new Chess(fenAfter);for(const m of ch.moves({verbose:true})){if(!m.captured)continue;
  const c2=new Chess(fenAfter);c2.move(m);const back=c2.moves({verbose:true}).some(x=>x.to===m.to&&x.captured);
  const gain=VAL[m.captured]-(back?VAL[m.piece]:0);
  if(gain>=1&&(!best||gain>best.gain))best={sq:m.to,piece:m.captured,by:m.piece,gain,recapture:back}}}catch(e){}
 return best;
}
function classify(T,Chess,fenBefore,u){
 let ch;try{ch=new Chess(fenBefore)}catch(e){return {kind:'ilegal'}}
 const m=mv(ch,u);if(!m)return {kind:'ilegal'};
 const key=posKey(Chess,fenBefore),toKey=posKey(Chess,ch.fen());const n=T.nodes.get(key);
 const e=n&&n.edges.get(u);
 const hang=hangs(Chess,ch.fen());
 if(e)return {kind:e.main?'principal':e.src==='catalog'?'alt':e.src==='ordem'?'ordem':'base',edge:e,toKey,san:m.san,fenAfter:ch.fen(),hang};
 if(T.nodes.has(toKey)&&toKey!==key)return {kind:'transp',toKey,san:m.san,fenAfter:ch.fen(),hang};
 return {kind:'livre',toKey,san:m.san,fenAfter:ch.fen(),hang};
}

/* ---------- exercícios e transposições ---------- */
/* posições em que QUEM ESTUDA joga e há ao menos um lance do catálogo: o treino de respostas */
function exercises(T){
 const out=[];
 for(const n of T.nodes.values()){if(n.turn!==T.side)continue;
  const E=[...n.edges.values()].filter(e=>e.src!=='base');if(!E.length)continue;
  out.push({key:n.key,fen:n.fen,depth:n.depth,path:[...n.paths][0]?[...n.paths][0].split(' ').filter(Boolean):[],principal:E.find(e=>e.main)||E[0],accepted:E.map(e=>e.uci)})}
 return out.sort((a,b)=>a.depth-b.depth||(a.key<b.key?-1:1));
}
function transpositions(T){
 return [...T.nodes.values()].filter(n=>n.paths.size>=2).map(n=>({key:n.key,fen:n.fen,depth:n.depth,paths:[...n.paths].map(p=>p.split(' ').filter(Boolean))})).sort((a,b)=>a.depth-b.depth);
}
/* verificação de consistência: todo ramo leva a um nó existente e reproduz exatamente o FEN do lance; ordem = lances legais */
function check(T,Chess){
 const P=[];
 for(const n of T.nodes.values())for(const e of n.edges.values()){
  const to=T.nodes.get(e.to);if(!to){P.push(`ramo sem destino: ${n.key} ${e.uci}`);continue}
  try{const ch=new Chess(n.fen);const m=mv(ch,e.uci);if(!m){P.push(`lance ilegal: ${e.uci}`);continue}
   if(posKey(Chess,ch.fen())!==to.key)P.push(`posição inconsistente depois de ${e.uci}`);if(m.san!==e.san)P.push(`SAN diferente: ${e.san}/${m.san}`)}catch(x){P.push('FEN inválido '+n.key)}}
 for(const n of T.nodes.values())for(const p of n.paths){try{const ch=new Chess();for(const u of p.split(' ').filter(Boolean))if(!mv(ch,u))throw 0;if(posKey(Chess,ch.fen())!==n.key)P.push('caminho não chega ao nó: '+p)}catch(x){P.push('caminho ilegal: '+p)}}
 return P;
}

return {posKey,START,build,nodeOf,isOwn,children,expand,continuation,divergence,classify,hangs,exercises,transpositions,check,keysOf,sanToks,VAL};
});
