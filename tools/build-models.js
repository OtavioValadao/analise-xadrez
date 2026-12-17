// Gera data/models.json (partidas de referência) a partir de arquivos PGN de fonte com licença clara.
// Uso: node tools/build-models.js <pasta da fonte> <data da coleta AAAA-MM-DD> <commit da fonte>
// Fonte atual: brianerdelyi/ChessPGN (CC0 1.0). Só lances e cabeçalhos: os comentários do PGN são descartados.
// Para cada partida guarda os cabeçalhos presentes (nada é completado), os lances em UCI e fatos calculados a
// partir dos próprios lances: variante da base de aberturas, lance em que sai da base, roques, troca de damas,
// início do final (mesma regra de fases do app) e mate no tabuleiro.
const fs=require('fs'),path=require('path');const {Chess}=require('../chess.js');
const [dir,fetched,rev]=process.argv.slice(2);if(!dir){console.error('uso: node tools/build-models.js <pasta> <data> <commit>');process.exit(1)}
const BOOKS=[
 {id:'fis60',file:'My Memorable 60.pgn',player:'Robert James Fischer',short:'Fischer',title:'My 60 Memorable Games',author:'Bobby Fischer',pub:'Simon & Schuster, 1969'},
 {id:'tal',file:'Life and Games of Mikhail Tal.pgn',player:'Mikhail Tal',short:'Tal',title:'The Life and Games of Mikhail Tal',author:'Mikhail Tal',pub:'RHM, 1976'}];
/* mesmas regras de js/core.js (valor das peças e fases) e de js/openings.js (hash da posição) */
const NPV={p:1,n:3,b:3,r:5,q:9,k:0};
function material(ch){let m=0,q=0;for(const row of ch.board())for(const p of row)if(p){m+=NPV[p.type];if(p.type==='q')q++}return{m,q}}
const phaseOf=(ch,full)=>{const {m,q}=material(ch);if(m<=26||(q===0&&m<=34))return 'e';if(full<=12)return 'o';return 'm'};
const posKey=fen=>fen.split(' ').slice(0,4).join(' ');
function h32(s,seed){let h=seed>>>0;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)>>>0}return h}
const hkey=fen=>{const k=posKey(fen);return h32(k,2166136261).toString(36)+'.'+h32(k,0x9747b28c).toString(36)};
const OPN=JSON.parse(fs.readFileSync(path.join(__dirname,'..','data','openings.json'),'utf8'));
const byK=new Map(OPN.lines.map(l=>[l[3],l]));
const T={m:new Map()};for(const l of OPN.lines){let n=T;for(const u of l[2].split(' ')){let x=n.m.get(u);if(!x){x={m:new Map()};n.m.set(u,x)}n=x}}
function split(txt){const G=[];let cur=null,inMoves=false;
 for(const line of txt.replace(/\r/g,'').split('\n')){const t=line.trim();
  /* cabeçalho danificado na fonte (ex.: 'vent "…"]' sem o '[E'): abre a partida seguinte e o campo é descartado */
  const broken=!t.startsWith('[')&&/^[A-Za-z]+ ".*"\]$/.test(t);if(broken)damaged.push(t);
  if(t.startsWith('[')||broken){if(!cur||inMoves){cur={h:[],b:[]};G.push(cur);inMoves=false}if(!broken)cur.h.push(t)}
  else if(t){if(!cur){cur={h:[],b:[]};G.push(cur)}inMoves=true;cur.b.push(t)}}
 return G}
const out=[];const rej=[];const ids=new Set();const damaged=[];
for(const B of BOOKS){
 const G=split(fs.readFileSync(path.join(dir,B.file),'utf8'));
 G.forEach((g,ix)=>{const H={};g.h.forEach(l=>{const m=/^\[(\w+)\s+"(.*)"\]$/.exec(l);if(m)H[m[1]]=m[2]});
  const body=g.b.join(' ').replace(/\{[^}]*\}/g,' ').replace(/\([^()]*\)/g,' ').replace(/;[^\n]*/g,' ');
  const toks=body.split(/\s+/).map(x=>x.replace(/^\d+\.+/,'').replace(/[!?]+$/,'')).filter(x=>x&&!/^(1-0|0-1|1\/2-1\/2|\*)$/.test(x)&&!/^\$\d+$/.test(x));
  const ch=new Chess();const u=[];let bad=null;
  for(const t of toks){const m=ch.move(t,{sloppy:true});if(!m){bad=t;break}u.push(m.from+m.to+(m.promotion||''))}
  if(bad||!u.length){rej.push(`${B.id} #${ix+1} ${H.White} - ${H.Black}: lance inválido ${bad}`);return}
  const side=H.White===B.player?'w':H.Black===B.player?'b':null;if(!side){rej.push(`${B.id} #${ix+1}: ${B.player} não está na partida`);return}
  /* fatos a partir dos lances */
  const c=new Chess();let op=null,opPly=0,cas={},qOff=null,endAt=null;
  u.forEach((x,i)=>{const mv=c.move({from:x.slice(0,2),to:x.slice(2,4),promotion:x[4]||undefined});
   if(mv.flags.includes('k')||mv.flags.includes('q'))cas[mv.color]=mv.flags.includes('k')?'curto':'longo';
   const full=Math.floor(i/2)+1;const mt=material(c);
   if(qOff==null&&mt.q===0)qOff=full;if(endAt==null&&phaseOf(c,full)==='e')endAt=full;
   if(i<40){const l=byK.get(hkey(c.fen()));if(l){op=l;opPly=i+1}}});
  let n=T,d=0;while(d<u.length&&n.m.has(u[d])){n=n.m.get(u[d]);d++}
  if(op){let n2=T;for(const x of op[2].split(' '))n2=n2.m.get(x);let d2=opPly;while(d2<u.length&&n2.m.has(u[d2])){n2=n2.m.get(u[d2]);d2++}d=Math.max(d,d2)}
  const id=B.id+'-'+h32([H.White,H.Black,H.Date,H.Round,H.Event].join('|'),2166136261).toString(36);
  if(ids.has(id)){rej.push(`${B.id} #${ix+1}: repetida`);return}ids.add(id);
  const hd={};['Event','Site','Date','Round','White','Black','Result','ECO','EventDate'].forEach(k=>{if(H[k]&&H[k]!=='?'&&!/^\?+(\.\?+)*$/.test(H[k]))hd[k]=H[k]});
  out.push({id,bk:B.id,ix:ix+1,h:hd,u:u.join(' '),side,
   f:{op:op?op[1]:null,opk:op?op[3]:null,opPly,out:d,cas,opp:!!(cas.w&&cas.b&&cas.w!==cas.b),qOff,endAt,mate:c.in_checkmate(),moves:Math.ceil(u.length/2)}})});
}
const res={source:'brianerdelyi/ChessPGN',url:'https://github.com/brianerdelyi/ChessPGN',license:'CC0 1.0 (domínio público)',fetched,rev:rev||null,
 note:'Lances e cabeçalhos transcritos dos livros citados; os comentários dos livros não fazem parte da fonte nem deste arquivo.',
 books:BOOKS.map(({file,...b})=>b),count:out.length,games:out};
fs.writeFileSync(path.join(__dirname,'..','data','models.json'),JSON.stringify(res));
console.log(`partidas: ${out.length} · rejeitadas: ${rej.length} · cabeçalhos danificados descartados: ${damaged.length}`);damaged.forEach(d=>console.log('  descartado: '+d));rej.forEach(r=>console.log('  '+r));
