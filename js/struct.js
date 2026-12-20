'use strict';
/* Lance a Lance · estruturas de peões e colunas (etapa 4 do núcleo de aprendizado).
   Leitura objetiva do tabuleiro, sem motor e sem dados do jogador:
   - por cor: peões isolados, dobrados, passados e ilhas;
   - colunas abertas (sem peões) e semiabertas (sem peão próprio, com peão adversário);
   - efeito de um lance na estrutura: avança ou cria peão passado, para o passado adversário,
     leva a torre para coluna aberta, ocupa posto avançado, mira um peão isolado adversário
     ou cria fraqueza na própria estrutura.
   Estas são regras de reconhecimento; se o lance é bom quem diz é a avaliação do motor. */
{
const FL='abcdefgh';
const sqn=(r,f)=>FL[f]+(8-r);
const rf=sq=>[8-+sq[1],FL.indexOf(sq[0])];
const grid=fen=>LAL.grid(fen);
const ok=(r,f)=>r>=0&&r<8&&f>=0&&f<8;
const other=c=>c==='w'?'b':'w';
/* fileiras de peões por coluna: P[c][f] = lista de linhas (0 = oitava fileira) */
function pawnMap(G){const P={w:[],b:[]};for(let f=0;f<8;f++){P.w.push([]);P.b.push([])}
 for(let r=0;r<8;r++)for(let f=0;f<8;f++){const p=G[r][f];if(p&&p.t==='p')P[p.c][f].push(r)}return P}
/* passado: nenhum peão adversário à frente na mesma coluna ou nas vizinhas */
function isPassed(P,c,r,f){const o=other(c);for(let x=f-1;x<=f+1;x++){if(x<0||x>7)continue;for(const y of P[o][x])if(c==='w'?y<r:y>r)return false}return true}
function side(P,c){
 const F=P[c];const iso=[],dbl=[],pas=[];let isl=0,inIsl=false;
 for(let f=0;f<8;f++){
  const n=F[f].length;if(n&&!inIsl)isl++;inIsl=!!n;if(!n)continue;
  if(n>=2)dbl.push(FL[f]);
  const nb=(f>0&&F[f-1].length)||(f<7&&F[f+1].length);
  for(const r of F[f]){if(!nb)iso.push(sqn(r,f));if(isPassed(P,c,r,f))pas.push(sqn(r,f))}
 }
 return {isolated:iso,doubled:dbl,passed:pas,islands:isl,count:F.reduce((s,a)=>s+a.length,0)};
}
function pawnStruct(fen){
 const G=grid(fen);const P=pawnMap(G);const open=[],semi={w:[],b:[]};
 for(let f=0;f<8;f++){const w=P.w[f].length,b=P.b[f].length;if(!w&&!b)open.push(FL[f]);else if(!w)semi.w.push(FL[f]);else if(!b)semi.b.push(FL[f])}
 return {w:side(P,'w'),b:side(P,'b'),open,semi,P,G};
}
/* peão isolado da coluna d (o clássico “isolado da dama”) */
const iqp=(S,c)=>S[c].isolated.some(sq=>sq[0]==='d');
/* fraquezas da própria estrutura: peões isolados + peões extras em colunas dobradas */
const weakN=(S,c)=>S[c].isolated.length+S[c].doubled.reduce((s,fl)=>s+S.P[c][FL.indexOf(fl)].length-1,0);
/* casa que nenhum peão adversário pode atacar, agora ou depois de avançar */
function safeFromPawns(P,c,r,f){const o=other(c);for(const x of [f-1,f+1]){if(x<0||x>7)continue;for(const y of P[o][x])if(c==='w'?y<r:y>r)return false}return true}
function pawnDefended(G,c,r,f){const d=c==='w'?1:-1;return [f-1,f+1].some(x=>ok(r+d,x)&&G[r+d][x]&&G[r+d][x].c===c&&G[r+d][x].t==='p')}
/* efeito do lance na estrutura; fen = antes, after = depois, m = lance do chess.js */
function structOf(fen,after,m){
 const me=m.color,op=other(me);const S0=pawnStruct(fen),S1=pawnStruct(after);
 const X={};
 const [tr,tf]=rf(m.to);
 /* peão passado próprio */
 if(m.piece==='p'&&S0[me].passed.includes(m.from))X.pushPassed=true;
 const made=S1[me].passed.filter(sq=>!S0[me].passed.includes(sq)&&!(X.pushPassed&&sq===m.to));
 if(made.length)X.newPassed=made[0];
 /* parar o passado adversário: captura ou bloqueio da casa à frente */
 const capSq=m.captured?(m.flags.includes('e')?m.to[0]+m.from[1]:m.to):null;
 if(capSq&&m.captured==='p'&&S0[op].passed.includes(capSq))X.capPassed=capSq;
 if(m.piece!=='p'){const d=op==='w'?-1:1;const fr=S1[op].passed.find(sq=>{const [r,f]=rf(sq);return r+d===tr&&f===tf});if(fr)X.blockPassed=fr}
 X.stopsPassed=!!(X.capPassed||X.blockPassed);
 /* torre para coluna aberta ou semiaberta */
 if(m.piece==='r'&&m.from[0]!==m.to[0]&&!/[kq]/.test(m.flags)){const fl=m.to[0];if(S1.open.includes(fl))X.rookOpen='aberta';else if(S1.semi[me].includes(fl))X.rookOpen='semiaberta'}
 /* posto avançado: cavalo na 4ª a 6ª fileira do seu lado, defendido por peão, fora do alcance dos peões adversários */
 if(m.piece==='n'){const rel=me==='w'?8-tr:tr+1;if(rel>=4&&rel<=6&&pawnDefended(S1.G,me,tr,tf)&&safeFromPawns(S1.P,me,tr,tf))X.outpost=m.to}
 /* peão isolado adversário como alvo: capturar, bloquear ou atacar com a peça que se moveu */
 /* só peões isolados que não são passados, numa estrutura com outros peões (o alvo clássico do meio-jogo) */
 const isoO=S0[op].count>=3?S0[op].isolated.filter(sq=>!S0[op].passed.includes(sq)):[];
 if(capSq&&m.captured==='p'&&isoO.includes(capSq))X.isoTarget={sq:capSq,how:'captura'};
 else if(m.piece!=='p'&&isoO.length){
  const d=op==='w'?-1:1;const bl=isoO.find(sq=>{const [r,f]=rf(sq);return r+d===tr&&f===tf});
  if(bl)X.isoTarget={sq:bl,how:'bloqueio'};
  else{const hit=isoO.find(sq=>LAL.attackers(S1.G,...rf(sq),me).some(a=>a.r===tr&&a.f===tf));
   const before=hit&&LAL.attackers(S0.G,...rf(hit),me).some(a=>sqn(a.r,a.f)===m.from);
   if(hit&&!before)X.isoTarget={sq:hit,how:'ataque'}}
 }
 /* fraquezas criadas na própria estrutura */
 const wi=S1[me].isolated.length-S0[me].isolated.length,wd=weakN(S1,me)-weakN(S0,me)-Math.max(0,wi);
 if(weakN(S1,me)>weakN(S0,me))X.weak={iso:wi>0,dbl:wd>0};
 return X;
}
function structMove(fen,u){
 try{const ch=new Chess(fen);const m=ch.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||undefined});if(!m)return null;return structOf(fen,ch.fen(),m)}catch(e){return null}
}
/* frases de estrutura para a ideia do melhor lance (explicação didática do app) */
const FEM={q:1,r:1};
function structIdea(F){
 const s=F.st;if(!s)return '';
 if(s.capPassed)return 'O peão passado adversário era perigoso: nenhum peão seu podia pará-lo. Capturá-lo elimina essa ameaça.';
 if(s.blockPassed)return 'A ideia era bloquear o peão passado adversário colocando uma peça na casa da frente dele. Peão parado não promove, e a peça que bloqueia fica difícil de expulsar.';
 if(s.pushPassed&&!F.promo)return 'O peão passado podia avançar: nenhum peão adversário consegue pará-lo, e cada passo obriga o adversário a usar peças para bloqueá-lo.';
 if(s.newPassed)return `Este lance cria um peão passado em ${s.newPassed}: um peão sem peões adversários à frente, que ameaça promover e prende as peças do adversário.`;
 if(s.isoTarget&&s.isoTarget.how!=='ataque')return s.isoTarget.how==='bloqueio'?'A ideia era bloquear o peão isolado adversário: a casa da frente dele não pode ser atacada por peões, e um peão isolado parado vira alvo fixo.':'O peão isolado adversário não tem peões vizinhos para defendê-lo; aqui dava para ganhá-lo.';
 if(s.outpost)return `O cavalo vai para ${s.outpost}, um posto avançado: a casa é defendida por um peão seu e nenhum peão adversário consegue expulsá-lo de lá.`;
 if(s.rookOpen)return s.rookOpen==='aberta'?'A torre vai para uma coluna aberta, sem peões: é por colunas assim que as torres entram no jogo e chegam às fileiras do adversário.':'A torre vai para uma coluna semiaberta, onde só há peão adversário: ela pressiona esse peão e fica pronta para quando a coluna abrir.';
 if(s.isoTarget)return 'A ideia era pressionar o peão isolado adversário: sem peões vizinhos, ele só pode ser defendido por peças, que ficam presas à defesa.';
 return '';
}
/* comentário sobre a fraqueza criada pelo lance jogado */
function structWeakText(F){
 const w=F&&F.st&&F.st.weak;if(!w)return '';
 if(w.iso&&w.dbl)return ' O lance também deixou peões isolados e dobrados na sua estrutura.';
 if(w.iso)return ' O lance também deixou um peão isolado: sem peões vizinhos, ele só pode ser defendido por peças.';
 return ' O lance também deixou peões dobrados na sua estrutura.';
}
/* resumo legível da estrutura de uma posição (para a tela de conceito e o modo explorar) */
function structText(fen,c){
 const S=pawnStruct(fen);const o=other(c);const L=[];
 const pl=(n,a,b)=>n===1?a:b;
 if(S[c].passed.length)L.push(`${pl(S[c].passed.length,'peão passado seu','peões passados seus')} em ${S[c].passed.join(', ')}`);
 if(S[o].passed.length)L.push(`${pl(S[o].passed.length,'peão passado adversário','peões passados adversários')} em ${S[o].passed.join(', ')}`);
 if(S[c].isolated.length)L.push(`${pl(S[c].isolated.length,'peão isolado seu','peões isolados seus')} em ${S[c].isolated.join(', ')}`);
 if(S[o].isolated.length)L.push(`${pl(S[o].isolated.length,'peão isolado adversário','peões isolados adversários')} em ${S[o].isolated.join(', ')}`);
 if(S.open.length)L.push(`${pl(S.open.length,'coluna aberta','colunas abertas')}: ${S.open.join(', ')}`);
 return L;
}
Object.assign(LAL,{pawnStruct,structOf,structMove,structIdea,structWeakText,structText,iqp});
}
