'use strict';
/* Lance a Lance · explicações pedagógicas das aberturas (Academia de Aberturas, fase 2)
   Módulo puro (sem DOM): navegador (window.LALLessons) e Node (require).
   Duas fontes, sempre separadas na tela:
   1) FATOS CALCULADOS da posição (facts): peça, casas atacadas, peças em alvo, desenvolvimento, roque, xeque. Saem do
      tabuleiro com o chess.js; não são texto escrito por ninguém e valem para qualquer lance de qualquer abertura.
   2) TEXTO EDITORIAL (data/opening-lessons.json), escrito por lance e por nível (iniciante, intermediário, avançado):
      objetivo, ideia estratégica, riscos, o que o adversário pretende e, quando há, ameaça ou preparação.
      A chave de cada texto é a posição ANTES do lance mais o próprio lance (fen4|uci), então vale para transposições
      e nunca é mostrado para outro lance. Antes de entrar no catálogo, cada texto é validado (verify): lances legais,
      afirmações sobre casas atacadas, desenvolvimento, roque e xeque conferem com a posição, e toda casa citada no
      texto tem relação real com a posição. Texto que não passa fica de fora ("explicação ainda não disponível"). */
(function(root,factory){const m=factory();if(typeof module==='object'&&module.exports)module.exports=m;else{root.LALLessons=m;if(root.LAL)root.LAL.lessons=m}})(typeof self!=='undefined'?self:this,function(){

const LEVELS=['i','m','a'];
const LEVEL_NAME={i:'Iniciante',m:'Intermediário',a:'Avançado'};
const FIELDS=['goal','idea','risk','reply'];           /* obrigatórios */
const OPTIONAL=['prep'];                                /* só quando há ameaça ou preparação real */
const FIELD_NAME={goal:'Objetivo do lance',prep:'Ameaça ou preparação',idea:'Ideia estratégica',risk:'Riscos deste lance',reply:'O que o adversário pretende'};
const PN={p:'Peão',n:'Cavalo',b:'Bispo',r:'Torre',q:'Dama',k:'Rei'};
const PNL={p:'peão',n:'cavalo',b:'bispo',r:'torre',q:'dama',k:'rei'};
const FILES='abcdefgh';
const CENTER=['d4','e4','d5','e5'];
const HOME={w:{n:['b1','g1'],b:['c1','f1']},b:{n:['b8','g8'],b:['c8','f8']}};
const lvKey=n=>LEVELS[Math.max(0,Math.min(2,n|0))];
/* a casa de en passant só conta quando há captura possível; senão 1.e4 e5 2.Nf3 Nc6 e 1.Nf3 Nc6 2.e4 e5 seriam posições “diferentes” */
function fen4(f){const a=f.split(' ');let ep=a[3];
 if(ep&&ep!=='-'){const rows=a[0].split('/');const white=a[1]==='w';const row=rows[white?3:4];const file=ep.charCodeAt(0)-97;
  const cells=[];for(const ch of row){if(/\d/.test(ch))for(let k=0;k<+ch;k++)cells.push('');else cells.push(ch)}
  const me=white?'P':'p';if(!((cells[file-1]===me)||(cells[file+1]===me)))ep='-'}
 return [a[0],a[1],a[2],ep].join(' ')}
const keyOf=(fenBefore,uci)=>fen4(fenBefore)+'|'+uci;
const sqOf=(r,c)=>FILES[c]+(8-r);
const rc=sq=>[8-+sq[1],FILES.indexOf(sq[0])];
const moveTokens=s=>String(s||'').replace(/\d+\s*\.(?:\.\.)?/g,' ').replace(/…/g,' ').split(/\s+/).filter(Boolean);

/* ---------- ataques (calculados do tabuleiro, sem depender de quem joga) ---------- */
const KN=[[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]],KG=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
const DIR={b:[[1,1],[1,-1],[-1,1],[-1,-1]],r:[[1,0],[-1,0],[0,1],[0,-1]]};DIR.q=DIR.b.concat(DIR.r);
const inb=(r,c)=>r>=0&&r<8&&c>=0&&c<8;
/* casas atacadas (ou defendidas) pela peça em (r,c): inclui casas com peça de qualquer cor */
function attacksFrom(B,r,c){
 const p=B[r][c];if(!p)return[];const out=[];
 if(p.type==='p'){const d=p.color==='w'?-1:1;for(const dc of[-1,1])if(inb(r+d,c+dc))out.push([r+d,c+dc])}
 else if(p.type==='n'||p.type==='k'){for(const[a,b]of p.type==='n'?KN:KG)if(inb(r+a,c+b))out.push([r+a,c+b])}
 else for(const[a,b]of DIR[p.type]){let y=r+a,x=c+b;while(inb(y,x)){out.push([y,x]);if(B[y][x])break;y+=a;x+=b}}
 return out;
}
function attackersOf(B,sq,color){const[r,c]=rc(sq);const L=[];for(let y=0;y<8;y++)for(let x=0;x<8;x++){const p=B[y][x];if(p&&p.color===color&&attacksFrom(B,y,x).some(([a,b])=>a===r&&b===c))L.push({sq:sqOf(y,x),type:p.type})}return L}
function anyAttacked(B,sq){return attackersOf(B,sq,'w').length+attackersOf(B,sq,'b').length>0}

/* ---------- fatos de um lance ---------- */
function developed(B,color){let n=0;for(const t of['n','b']){for(const sq of HOME[color][t]){const[r,c]=rc(sq);const p=B[r][c];if(!(p&&p.color===color&&p.type===t))n++}}return n}
/* fenBefore + uci → fatos; null se o lance for ilegal */
function facts(Chess,fenBefore,uci){
 const ch=new Chess(fenBefore);const m=ch.move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]||undefined});if(!m)return null;
 const B=ch.board();const me=m.color,op=me==='w'?'b':'w';const[r,c]=rc(m.to);
 const att=attacksFrom(B,r,c).map(([y,x])=>{const sq=sqOf(y,x),p=B[y][x];
  return {sq,kind:!p?'vazia':p.color===op?'inimiga':'propria',piece:p?p.type:null,
   defenders:p&&p.color===op?attackersOf(B,sq,op).length:null,attackers:p&&p.color===op?attackersOf(B,sq,me).length:null}});
 const castle=m.flags.includes('k')?'curto':m.flags.includes('q')?'longo':null;
 const home=HOME[me][m.piece];const dev=!!home&&home.includes(m.from);
 return {san:m.san,uci,from:m.from,to:m.to,piece:m.piece,color:me,capture:m.captured||null,castle,check:/[+#]/.test(m.san),mate:/#/.test(m.san),
  develops:dev?m.piece:null,devCount:developed(B,me),att,fenAfter:ch.fen(),board:B};
}
/* casas que vale destacar: peças inimigas atacadas, centro, depois as demais */
function notable(f,max=6){
 const rank=a=>a.kind==='inimiga'?0:CENTER.includes(a.sq)?1:a.kind==='vazia'?2:3;
 return f.att.filter(a=>a.kind!=='propria'||CENTER.includes(a.sq)).sort((a,b)=>rank(a)-rank(b)).slice(0,max);
}

/* ---------- validação de uma lição ---------- */
const SQ=/\b([a-h][1-8])\b/g;
function textsOf(L){const t=[];for(const k of[...FIELDS,...OPTIONAL])if(L[k])for(const l of LEVELS)t.push(L[k][l]||'');return t}
function problems(Chess,L){
 const P=[];const toks=moveTokens(L.path);if(!toks.length)return['sem lances'];
 const ch=new Chess();let before=null,uci=null;
 for(const t of toks){before=ch.fen();const m=ch.move(t);if(!m)return['lance ilegal: '+t];uci=m.from+m.to+(m.promotion||'')}
 for(const k of FIELDS)for(const l of LEVELS)if(!L[k]||typeof L[k][l]!=='string'||L[k][l].trim().length<12)P.push(`falta ${k}.${l}`);
 for(const k of OPTIONAL)if(L[k])for(const l of LEVELS)if(typeof L[k][l]!=='string'||L[k][l].trim().length<12)P.push(`falta ${k}.${l}`);
 for(const k of[...FIELDS,...OPTIONAL])if(L[k]&&L[k].i&&L[k].i===L[k].a)P.push(`${k}: iniciante e avançado iguais`);
 if(P.length)return P;
 const f=facts(Chess,before,uci);const v=L.verify||{};
 for(const sq of v.att||[])if(!f.att.some(a=>a.sq===sq))P.push(`afirma que ${f.piece} ataca ${sq}, mas não ataca`);
 for(const sq of v.enemy||[])if(!f.att.some(a=>a.sq===sq&&a.kind==='inimiga'))P.push(`afirma que ataca peça inimiga em ${sq}, mas não há`);
 for(const[sq,n]of Object.entries(v.defenders||{})){const x=f.att.find(a=>a.sq===sq);if(!x||x.defenders!==n)P.push(`afirma ${n} defensor(es) em ${sq}, mas há ${x?x.defenders:'nenhum alvo'}`)}
 if(v.dev&&f.develops!==v.dev)P.push(`afirma que desenvolve ${v.dev}, mas ${f.develops||'não desenvolve'}`);
 if(v.castle&&f.castle!==v.castle)P.push(`afirma roque ${v.castle}`);
 if(v.check!=null&&f.check!==!!v.check)P.push('xeque não confere');
 if(v.capture!=null&&!!f.capture!==!!v.capture)P.push('captura não confere');
 /* toda casa citada no texto precisa ter relação com a posição: origem, destino, atacada por alguma peça ou ocupada */
 /* também valem as casas para onde algum lance legal pode ir na posição (os planos e as respostas citam essas casas), dos dois lados */
 const B=f.board;const rel=new Set([f.from,f.to,...f.att.map(a=>a.sq),...(v.extra||[])]);
 {const fl=f.fenAfter.split(' ');const flipped=[fl[0],fl[1]==='w'?'b':'w',fl[2],'-',fl[4],fl[5]].join(' ');
  for(const fen of[f.fenAfter,flipped])try{for(const m of new Chess(fen).moves({verbose:true}))rel.add(m.to)}catch(e){}}
 for(const t of textsOf(L))for(const m of t.matchAll(SQ)){const sq=m[1];if(rel.has(sq))continue;const[r,c]=rc(sq);if(B[r][c]||anyAttacked(B,sq))continue;P.push(`cita ${sq}, sem relação com a posição`)}
 L._ctx={before,uci};
 return P;
}

/* ---------- montagem ---------- */
function build(json,opt){
 const Chess=opt.Chess;const errors=[],byKey=new Map(),list=[];
 for(const L of(json&&json.lessons)||[]){
  const P=problems(Chess,L);
  if(P.length){errors.push(`${L&&L.path||'?'}: ${P.join('; ')}`);continue}
  const k=keyOf(L._ctx.before,L._ctx.uci);
  if(byKey.has(k)){errors.push(`${L.path}: lição repetida para a mesma posição e lance`);continue}
  const {_ctx,...rest}=L;byKey.set(k,rest);list.push(rest);
 }
 const entries=new Map();for(const[id,e]of Object.entries((json&&json.entries)||{})){
  const bad=[];for(const l of LEVELS)if(!e.overview||!e.overview[l])bad.push('overview.'+l);
  for(const p of e.plans||[])for(const l of LEVELS)if(!p[l])bad.push('plano '+p.t+'.'+l);
  if(bad.length)errors.push(`${id}: ${bad.join(', ')}`);else entries.set(id,e)}
 return {meta:{rev:json&&json.rev,note:json&&json.note},byKey,list,entries,errors,find:(fenBefore,uci)=>byKey.get(keyOf(fenBefore,uci))||null};
}
const pick=(field,level)=>field?field[lvKey(typeof level==='number'?level:LEVELS.indexOf(level))]||field.i:null;

return {LEVELS,LEVEL_NAME,FIELDS,FIELD_NAME,PN,PNL,CENTER,lvKey,keyOf,fen4,attacksFrom,attackersOf,facts,notable,problems,build,pick,moveTokens};
});
