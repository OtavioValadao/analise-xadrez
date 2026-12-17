// Gera data/openings.json a partir da base de aberturas do Lichess (lichess-org/chess-openings, CC0).
// Uso: node tools/build-openings.js <pasta com a.tsv … e.tsv> <data da coleta AAAA-MM-DD> <commit da fonte>
// Cada linha nomeada vira: ECO, nome, lances em UCI e a chave da posição final (para reconhecer transposições).
const fs=require('fs'),path=require('path');const {Chess}=require('../chess.js');
const [dir,fetched,rev]=process.argv.slice(2);if(!dir){console.error('uso: node tools/build-openings.js <pasta> <data> <commit>');process.exit(1)}
const posKey=fen=>fen.split(' ').slice(0,4).join(' ');
/* mesma função de hash usada em js/openings.js */
function h32(s,seed){let h=seed>>>0;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)>>>0}return h}
const hkey=fen=>{const k=posKey(fen);return h32(k,2166136261).toString(36)+'.'+h32(k,0x9747b28c).toString(36)};
const L=[];const seen=new Map();let bad=0;
for(const f of ['a','b','c','d','e']){
 const rows=fs.readFileSync(path.join(dir,f+'.tsv'),'utf8').trim().split('\n').slice(1);
 for(const r of rows){const [eco,name,pgn]=r.split('\t');const ch=new Chess();const toks=pgn.replace(/\d+\.(\.\.)?/g,' ').trim().split(/\s+/);const u=[];let ok=true;
  for(const t of toks){const m=ch.move(t,{sloppy:true});if(!m){ok=false;break}u.push(m.from+m.to+(m.promotion||''))}
  if(!ok){bad++;continue}const k=hkey(ch.fen());
  if(seen.has(k)){const prev=L[seen.get(k)];if(u.length<prev.u.split(' ').length)L[seen.get(k)]={e:eco,n:name,u:u.join(' '),k};continue}
  seen.set(k,L.length);L.push({e:eco,n:name,u:u.join(' '),k})}
}
const out={source:'lichess-org/chess-openings',url:'https://github.com/lichess-org/chess-openings',license:'CC0 1.0 (domínio público)',fetched,rev:rev||null,count:L.length,
 lines:L.map(x=>[x.e,x.n,x.u,x.k])};
fs.writeFileSync(path.join(__dirname,'..','data','openings.json'),JSON.stringify(out));
console.log(`linhas: ${L.length} · descartadas: ${bad} · posições repetidas unificadas: ${3865-L.length-bad}`);
