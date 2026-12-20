'use strict';
/* Lance a Lance · treinador: leitura da posição (ameaças, peças sem defesa, motivos táticos),
   explicações em linguagem de treinador humano e o mascote Galope. */
{
const {S,esc,fmt,TAGS,PH,playLine,lineText,wp}=LAL;

/* ================= leitura do tabuleiro ================= */
const FL='abcdefgh',V={p:1,n:3,b:3,r:5,q:9,k:100};
const NM={p:'peão',n:'cavalo',b:'bispo',r:'torre',q:'dama',k:'rei'};
const FEM={q:1,r:1};
const art=(t,up)=>{const a=FEM[t]?'a':'o';return (up?a.toUpperCase():a)+' '+NM[t]};
const sua=t=>(FEM[t]?'sua ':'seu ')+NM[t];
const dele=t=>(FEM[t]?'a ':'o ')+NM[t]+(FEM[t]?' adversária':' adversário');
const sqn=(r,f)=>FL[f]+(8-r);const rf=sq=>[8-+sq[1],FL.indexOf(sq[0])];
function grid(fen){const g=[];fen.split(' ')[0].split('/').forEach(row=>{const L=[];for(const c of row){if(/\d/.test(c))for(let i=0;i<+c;i++)L.push(null);else L.push({c:c===c.toUpperCase()?'w':'b',t:c.toLowerCase()})}g.push(L)});return g}
const KN=[[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]],KG=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
const DIRS={b:[[1,1],[1,-1],[-1,1],[-1,-1]],r:[[1,0],[-1,0],[0,1],[0,-1]]};DIRS.q=DIRS.b.concat(DIRS.r);
const ok=(r,f)=>r>=0&&r<8&&f>=0&&f<8;
/* casas atacadas pela peça em (r,f) */
function attacks(G,r,f){const p=G[r][f];if(!p)return[];const out=[];
 if(p.t==='p'){const d=p.c==='w'?-1:1;[-1,1].forEach(df=>{if(ok(r+d,f+df))out.push([r+d,f+df])})}
 else if(p.t==='n'||p.t==='k'){(p.t==='n'?KN:KG).forEach(([a,b])=>{if(ok(r+a,f+b))out.push([r+a,f+b])})}
 else for(const [a,b] of DIRS[p.t]){let y=r+a,x=f+b;while(ok(y,x)){out.push([y,x]);if(G[y][x])break;y+=a;x+=b}}
 return out}
function attackers(G,r,f,c){const L=[];for(let y=0;y<8;y++)for(let x=0;x<8;x++){const p=G[y][x];if(p&&p.c===c&&attacks(G,y,x).some(([a,b])=>a===r&&b===f))L.push({r:y,f:x,t:p.t})}return L}
/* peças de uma cor em perigo: atacadas sem defesa, ou atacadas por peça de menor valor */
function hanging(G,c){const o=c==='w'?'b':'w',L=[];
 for(let r=0;r<8;r++)for(let f=0;f<8;f++){const p=G[r][f];if(!p||p.c!==c||p.t==='k')continue;const A=attackers(G,r,f,o);if(!A.length)continue;const D=attackers(G,r,f,c);const minA=Math.min(...A.map(a=>V[a.t]));
  if(!D.length||minA<V[p.t])L.push({sq:sqn(r,f),t:p.t,v:V[p.t],free:!D.length})}
 return L.sort((a,b)=>b.v-a.v)}
function kingSq(G,c){for(let r=0;r<8;r++)for(let f=0;f<8;f++){const p=G[r][f];if(p&&p.c===c&&p.t==='k')return[r,f]}return null}
function nullFen(fen){const p=fen.split(' ');p[1]=p[1]==='w'?'b':'w';p[3]='-';return p.join(' ')}
/* o que o adversário ameaça se for a vez dele (mate em 1 ou ganho de material) */
function threats(fen){
 const ch0=new Chess(fen);if(ch0.in_check())return{check:true};
 let ch;try{ch=new Chess(nullFen(fen))}catch(e){return{}}if(!ch.fen||ch.in_check())return{};
 const me=fen.split(' ')[1];const G=grid(fen);const out={};
 for(const m of ch.moves({verbose:true})){const c2=new Chess(ch.fen());c2.move(m);if(c2.in_checkmate()){out.mate={from:m.from,to:m.to,t:m.piece};break}}
 const H=hanging(G,me);if(H.length)out.hang=H[0];
 return out}
/* características de um lance: o que ele faz no tabuleiro */
function features(fen,u){
 const ch=new Chess(fen);const m=ch.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||undefined});if(!m)return null;
 const me=m.color,op=me==='w'?'b':'w';const G0=grid(fen),G1=grid(ch.fen());const [tr,tf]=rf(m.to),[fr,ff]=rf(m.from);
 const F={m,t:m.piece,cap:m.captured||null,check:ch.in_check(),mate:ch.in_checkmate(),castle:/[kq]/.test(m.flags)?(m.flags.includes('k')?'curto':'longo'):null,promo:m.promotion||null,full:+fen.split(' ')[5]};
 const ek=kingSq(G1,op);F.nearKing=ek&&Math.max(Math.abs(ek[0]-tr),Math.abs(ek[1]-tf))<=2&&m.piece!=='k';
 F.center=['d4','e4','d5','e5'].includes(m.to);F.bigCenter=tr>=2&&tr<=5&&tf>=2&&tf<=5;
 F.develop=F.full<=12&&(m.piece==='n'||m.piece==='b')&&(me==='w'?fr===7:fr===0);
 F.earlyQueen=F.full<=8&&m.piece==='q';
 /* alvos atacados pela peça que se moveu */
 const tg=attacks(G1,tr,tf).map(([r,f])=>({r,f,p:G1[r][f]})).filter(x=>x.p&&x.p.c===op).map(x=>({sq:sqn(x.r,x.f),t:x.p.t,def:attackers(G1,x.r,x.f,op).length}));
 F.targets=tg.filter(x=>x.t==='k'||V[x.t]>V[m.piece]||!x.def);
 F.fork=F.targets.length>=2;
 /* peça cravada pela peça que se moveu */
 if(DIRS[m.piece])for(const [a,b] of DIRS[m.piece]){let y=tr+a,x=tf+b,first=null;while(ok(y,x)){const p=G1[y][x];if(p){if(p.c!==op)break;if(!first)first={p,sq:sqn(y,x)};else{if(V[p.t]>V[first.p.t])F.pin={t:first.p.t,sq:first.sq,behind:p.t};break}}y+=a;x+=b}}
 /* ataque descoberto: outra peça passa a atacar algo valioso */
 const valuable=G=>{const s=new Set();for(let r=0;r<8;r++)for(let f=0;f<8;f++){const p=G[r][f];if(!p||p.c!==me||(r===tr&&f===tf)||(r===fr&&f===ff))continue;for(const [y,x] of attacks(G,r,f)){const q=G[y][x];if(q&&q.c===op&&(q.t==='k'||V[q.t]>=V[p.t]||!attackers(G,y,x,op).length))s.add(sqn(y,x)+q.t)}}return s};
 if(m.piece!=='p'||true){const b0=valuable(G0),b1=valuable(G1);const nw=[...b1].filter(x=>!b0.has(x));if(nw.length&&!F.cap)F.disc={sq:nw[0].slice(0,2),t:nw[0][2]}}
 /* segurança da peça movida e das demais */
 const hb=hanging(G0,me),ha=hanging(G1,me);
 F.saves=hb.find(h=>h.sq===m.from)?'fugiu':hb.length&&!ha.find(h=>h.sq===hb[0].sq)?hb[0]:null;
 F.leaves=ha.filter(h=>!hb.find(x=>x.sq===h.sq));F.selfHang=ha.find(h=>h.sq===m.to)||null;
 if(F.cap){const A=attackers(G1,tr,tf,op);F.freeCap=!A.length||V[F.cap]>V[m.piece]}
 /* estrutura de peões */
 if(m.piece==='p'&&F.cap){let n=0;for(let r=0;r<8;r++){const p=G1[r][tf];if(p&&p.c===me&&p.t==='p')n++}F.doubled=n>=2}
 /* efeito na estrutura de peões e nas colunas (js/struct.js) */
 F.st=LAL.structOf?LAL.structOf(fen,ch.fen(),m):null;
 /* ameaça de mate depois do lance */
 if(!F.mate&&!F.check){try{const c2=new Chess(nullFen(ch.fen()));if(!c2.in_check())for(const x of c2.moves({verbose:true})){const c3=new Chess(c2.fen());c3.move(x);if(c3.in_checkmate()){F.mateThreat=true;break}}}catch(e){}}
 return F;
}
function motifs(fen,u){const F=features(fen,u);if(!F)return[];const L=[];
 if(F.mate)L.push('mate');if(F.fork)L.push('garfo');if(F.pin)L.push('cravada');if(F.disc)L.push('descoberto');if(F.cap&&F.freeCap)L.push('peca_solta');if(F.mateThreat)L.push('ameaca_mate');if(F.promo)L.push('promocao');if(F.saves)L.push('defesa');if(F.castle)L.push('roque');if(F.develop)L.push('desenvolvimento');
 const s=F.st;if(s){if(s.pushPassed||s.newPassed||s.stopsPassed)L.push('passado');if(s.rookOpen)L.push('coluna');if(s.outpost)L.push('posto');if(s.isoTarget)L.push('isolado')}
 return L}
const MOTIF={mate:'Xeque-mate',garfo:'Garfo',cravada:'Cravada',descoberto:'Ataque descoberto',peca_solta:'Peça indefesa',ameaca_mate:'Ameaça de mate',promocao:'Promoção',defesa:'Defesa de peça',roque:'Roque',desenvolvimento:'Desenvolvimento',passado:'Peão passado',coluna:'Coluna aberta',posto:'Posto avançado',isolado:'Peão isolado'};

/* ================= frases ================= */
const where=(F,me)=>{const [r]=rf(F.m.to);const rel=me==='w'?8-r:r+1;
 if((F.t==='r'||F.t==='q')&&rel===8)return 'para a última fileira';if(F.nearKing)return 'para perto do rei adversário';if(F.center)return 'para o centro';if(F.t==='r'&&rel===7)return 'para a sétima fileira, atrás dos peões adversários';if(F.bigCenter)return 'para uma casa mais central';return F.m.to[0]<='d'?'para a ala da dama':'para a ala do rei'};
function moveSentence(fen,u,who='Você'){/* descreve o lance sem notação */
 const F=features(fen,u);if(!F)return '';const me=F.m.color,t=F.t,you=who==='Você';
 if(!you&&who!=='O adversário'){/* terceira pessoa com nome (partidas de referência) */
  if(F.castle)return `${who} faz o roque ${F.castle}.`;if(F.promo)return `O peão de ${who} chega à última fileira e vira ${art(F.promo)}.`;
  let s=F.cap?`${who} captura ${art(F.cap)} com ${art(t)}`:`${who} leva ${art(t)} ${where(F,me)}`;if(F.mate)s+=' e dá xeque-mate';else if(F.check)s+=' com xeque';return s+'.'}
 const mine=x=>(FEM[x]?'a sua ':'o seu ')+NM[x];
 if(F.castle)return `${who} faz o roque ${F.castle}, protegendo o rei e ligando as torres.`;
 if(F.promo)return `${you?'Seu peão':'O peão adversário'} chega à última fileira e vira ${art(F.promo)}.`;
 let s=F.cap?(you?`Você captura ${dele(F.cap)} com ${mine(t)}`:`O adversário captura ${mine(F.cap)} com ${art(t)}`):(you?`Você leva ${mine(t)} ${where(F,me)}`:`O adversário leva ${art(t)} ${where(F,me)}`);
 if(F.mate)s+=' e dá xeque-mate';else if(F.check)s+=' com xeque';return s+'.';
}
function idea(F,me,level){/* a intenção do melhor lance, em linguagem de treinador */
 const t=F.t,pc=(FEM[t]?'a ':'o ')+NM[t];const L=[];
 if(F.mate)return `Havia xeque-mate imediato com ${pc}.`;
 if(F.castle)return `A ideia era fazer o roque ${F.castle}: o rei sai do centro e a torre entra no jogo.`;
 if(F.fork){const ts=F.targets.slice(0,2).map(x=>x.t==='k'?'o rei':art(x.t));return `A ideia era usar ${pc} para atacar ${ts.join(' e ')} ao mesmo tempo. O adversário só consegue salvar um deles${level>1?': é um garfo':''}.`}
 if(F.pin)return `A ideia era ${F.cap?'capturar e ':''}cravar ${art(F.pin.t)} adversári${FEM[F.pin.t]?'a':'o'}: se ${FEM[F.pin.t]?'ela':'ele'} sair, ${F.pin.behind==='k'?'o rei fica em xeque':art(F.pin.behind)+' fica exposta'}.`.replace('exposta',F.pin.behind&&FEM[F.pin.behind]?'exposta':'exposto');
 if(F.disc)return `Ao mover ${pc}, outra peça sua passa a atacar ${F.disc.t==='k'?'o rei':art(F.disc.t)} adversári${FEM[F.disc.t]?'a':'o'}. É um ataque descoberto: duas ameaças com um lance só.`;
 if(F.cap&&F.freeCap)return `${art(F.cap,true)} adversári${FEM[F.cap]?'a':'o'} estava sem proteção suficiente: era só capturar com ${pc} e ganhar material.`;
 if(F.mateThreat)return `${art(t,true)} ${where(F,me)} cria uma ameaça de mate que obriga o adversário a se defender.`;
 if(F.saves==='fugiu')return `${art(t,true)} estava sendo atacad${FEM[t]?'a':'o'}; o certo era tirá-l${FEM[t]?'a':'o'} do ataque para uma casa segura.`;
 if(F.saves)return `Era preciso proteger ${art(F.saves.t)}, que estava sem defesa suficiente.`;
 if(F.promo)return `O peão podia avançar e virar ${art(F.promo)}.`;
 {const si=LAL.structIdea?LAL.structIdea(F):'';if(si)return si}
 if(F.develop)return `Desenvolva ${pc} ${where(F,me)}. Ele passa a controlar casas importantes e ajuda a preparar o roque.`.replace('Ele',FEM[t]?'Ela':'Ele');
 if(F.check)return `Um xeque com ${pc} força a resposta do adversário e mantém a iniciativa.`;
 if(F.cap)return `Capturar ${art(F.cap)} com ${pc} era a forma mais precisa de manter a vantagem.`;
 if(F.t==='p')return `Um avanço de peão ${F.center?'no centro, ganhando espaço':'que melhora a estrutura e abre caminho para as peças'}.`;
 return `Melhorar ${pc}, levando-${FEM[t]?'a':'o'} ${where(F,me)}, onde ${FEM[t]?'ela':'ele'} fica mais ativ${FEM[t]?'a':'o'}.`;
}
const KIND={deixou_peca:'Peça desprotegida',tatica_perdida:'Erro tático',mate_permitido:'Rei vulnerável',mate_perdido:'Oportunidade de ataque',mate_lento:'Oportunidade de ataque',pressa:'Gerenciamento de tempo',apuro_tempo:'Gerenciamento de tempo',vitoria_escapou:'Conversão de vantagem',sem_roque:'Desenvolvimento insuficiente'};
const LESSON={
 deixou_peca:['Antes de soltar a peça, pergunte: o que fica sem defesa depois deste lance?','Antes de cada lance, faça o inventário das peças que ficam sem defesa ou defendidas só uma vez. Peças soltas são o motivo tático mais comum.'],
 tatica_perdida:['Comece olhando os xeques, as capturas e as ameaças. Muitas vezes a melhor jogada está aí.','Faça a varredura de lances forçantes (xeques, capturas, ameaças) antes dos lances calmos. Ela encontra a maioria das táticas.'],
 mate_permitido:['Depois de cada lance do adversário, veja quais xeques ele pode dar no seu rei.','Avalie a segurança do rei pelas linhas abertas e casas fracas ao redor dele; ameaças de mate costumam vir pelas diagonais e colunas abertas.'],
 mate_perdido:['Quando o rei adversário está exposto, procure xeques que tirem as casas de fuga dele.','Com o rei adversário exposto, calcule primeiro as sequências de xeques forçantes; elas reduzem as opções e deixam o cálculo mais curto.'],
 mate_lento:['Entre dois mates, escolha o mais curto: menos lances, menos chances de errar.','Prefira a linha de mate mais curta e forçada; ela elimina recursos defensivos e erros de cálculo.'],
 pressa:['Nos momentos tensos, gaste alguns segundos a mais para conferir as ameaças.','Reserve tempo para as posições críticas: capturas, xeques e mudanças de estrutura pedem cálculo.'],
 apuro_tempo:['Distribua o tempo: jogue a abertura mais rápido para ter tempo no meio-jogo.','Gerencie o relógio pelos momentos críticos; com pouco tempo, prefira lances seguros a complicações.'],
 vitoria_escapou:['Com vantagem, troque peças, proteja o rei e elimine o contra-jogo antes de atacar.','Na conversão, simplifique quando possível, neutralize o contra-jogo e reduza o risco antes de buscar o golpe final.'],
 sem_roque:['Tire o rei do centro cedo: desenvolva as peças menores e faça o roque.','Rei no centro com colunas se abrindo é convite a táticas; complete o desenvolvimento e coordene as torres.']};
function lvl(){const r=LAL.curRating&&LAL.mainClass?LAL.curRating(LAL.mainClass(LAL.myGames())):null;return !r||r<1200?0:r<1800?1:2}
function evalWords(cp){const a=Math.abs(cp);const s=cp>0?'as brancas':'as pretas';if(a<40)return 'A posição está equilibrada.';if(a<120)return `${s[0].toUpperCase()+s.slice(1)} estão um pouco melhores.`;if(a<300)return `${s[0].toUpperCase()+s.slice(1)} têm uma vantagem clara, perto de uma peça a mais.`;return `${s[0].toUpperCase()+s.slice(1)} estão ganhando.`}
/* explicação completa de um erro do jogador */
function explainMove(o){
 const level=lvl();const me=o.fen.split(' ')[1];const tag=(o.tags||[])[0];const X={kind:tag?KIND[tag]:o.drop>=20?'Erro estratégico':'Imprecisão',what:'',why:'',threat:'',idea:'',lesson:'',tech:''};
 const Fp=o.u?features(o.fen,o.u):null,Fb=o.bu?features(o.fen,o.bu):null;
 /* o que aconteceu */
 if(Fp){X.what=moveSentence(o.fen,o.u);
  if(o.rpv&&o.rpv.length){const ch=new Chess(o.fen);ch.move({from:o.u.slice(0,2),to:o.u.slice(2,4),promotion:o.u[4]||undefined});const L=playLine(ch.fen(),o.rpv);const r1=features(ch.fen(),o.rpv[0]);
   if(L.mate)X.why=`Isso abriu caminho para um xeque-mate do adversário em ${Math.ceil(L.len/2)} lance${L.len>2?'s':''}.`;
   else if(L.gain>=1&&r1)X.why=r1.cap?`Na resposta, o adversário captura ${art(r1.cap)} e fica com ${LAL.matName(L.gain)} a mais, sem compensação.`:`Na resposta, o adversário cria uma ameaça e acaba ganhando ${LAL.matName(L.gain)}.`;
   else if(r1&&r1.fork)X.why='Na resposta, o adversário ataca duas peças ao mesmo tempo.';
   else X.why=o.drop>=20?'Não perde material de imediato, mas a posição piora bastante: o adversário ganha atividade e as suas peças ficam mal colocadas.':'A posição piora um pouco: havia uma forma mais precisa de continuar.';}
  if(Fp.selfHang&&!X.why.includes('captura'))X.why+=` ${art(Fp.t,true)} ficou numa casa onde pode ser capturad${FEM[Fp.t]?'a':'o'}.`;
  if(Fp.doubled)X.why+=' Além disso, a captura deixou peões dobrados.';
  else if(LAL.structWeakText&&!(Fb&&Fb.st&&Fb.st.weak))X.why+=LAL.structWeakText(Fp);
  if(Fp.earlyQueen&&o.ph==='o')X.why+=' Sair com a dama tão cedo costuma custar tempo de desenvolvimento.';}
 if(o.kind==='chance'){X.kind='Erro do adversário para aproveitar';if(o.found){X.what='Na partida, você encontrou esta resposta. Aqui o objetivo é reconhecer a ideia de novo.';X.why=''}else if(X.what)X.what='Na partida: '+X.what[0].toLowerCase()+X.what.slice(1)}
 if(o.kind==='ideia'){X.kind='Princípio de abertura';if(X.what)X.what='Na partida: '+X.what[0].toLowerCase()+X.what.slice(1)}
 /* ameaça ignorada */
 const T=threats(o.fen);
 if(T.mate)X.threat=`O adversário ameaçava xeque-mate com ${dele(T.mate.t)}. Essa ameaça precisava ser resolvida primeiro.`;
 else if(T.hang&&o.u&&o.u.slice(0,2)!==T.hang.sq)X.threat=`${sua(T.hang.t)[0].toUpperCase()+sua(T.hang.t).slice(1)} já estava sob ataque e ${T.hang.free?'sem defesa':'mal defendid'+(FEM[T.hang.t]?'a':'o')}.`;
 /* ideia correta */
 if(Fb)X.idea=idea(Fb,me,level);
 if(o.n)X.idea=`Havia mate forçado em ${o.n} lance${o.n>1?'s':''}. ${X.idea}`;
 X.lesson=tag&&LESSON[tag]?LESSON[tag][level>=2?1:0]:o.ph==='e'?(level>=2?'No final, o rei é uma peça ativa: centralize-o e crie peões passados.':'No final, leve o rei para o centro: ele ajuda a defender e a atacar.'):(level>=2?'Antes do lance, compare dois ou três candidatos e escolha o que melhora a pior peça.':'Antes de mover, olhe as ameaças do adversário e pense em dois lances possíveis.');
 /* detalhes técnicos */
 const pl=o.pv&&o.pv.length?lineText(playLine(o.fen,o.pv).moves,6):'';
 X.tech=`Jogado: ${o.mv||o.san||'–'} · Melhor: ${o.best||'–'}${pl?` · Linha: ${pl}`:''}${o.drop!=null?` · Chance de vencer: −${o.drop} pontos`:''}`;
 X.motifs=o.bu?motifs(o.fen,o.bu):[];
 return X;
}
function explainHTML(X,o={}){
 const row=(h,t)=>t?`<div class="ex-r"><b>${h}</b><span>${esc(t)}</span></div>`:'';
 return `<div class="ex">${o.noKind?'':`<span class="ex-k">${esc(X.kind)}</span>`}${row('O que aconteceu',(X.what+' '+X.why).trim())}${row('A ameaça',X.threat)}${o.hideIdea?'':row('A ideia certa',X.idea)}${row('Para a próxima partida',X.lesson)}
 <details class="tech"><summary>Detalhes técnicos</summary><p>${esc(X.tech)}</p></details></div>`;
}
/* descrição de uma posição qualquer (modo explorar) */
function posText(fen,e,me){
 const tw=fen.split(' ')[1]==='w';const sg=tw?1:-1;const ch=new Chess(fen);
 let h;if(ch.in_checkmate())h='Xeque-mate.';else if(ch.in_stalemate())h='Afogamento: empate.';else if(e.mate!=null){const w=e.mate*sg>0?'as brancas':'as pretas';h=`Há mate forçado para ${w} em ${Math.abs(e.mate)} lance${Math.abs(e.mate)>1?'s':''}.`}else h=evalWords((e.cp||0)*sg);
 const G=grid(fen);const t=fen.split(' ')[1];const H=hanging(G,t),Ho=hanging(G,t==='w'?'b':'w');
 let extra='';if(H.length)extra+=` Cuidado: ${art(H[0].t)} d${t==='w'?'as brancas':'as pretas'} está ${H[0].free?'sem defesa':'mal defendid'+(FEM[H[0].t]?'a':'o')}.`;if(Ho.length)extra+=` ${art(Ho[0].t,true)} d${t==='w'?'as pretas':'as brancas'} pode ser atacad${FEM[Ho[0].t]?'a':'o'}.`;
 const best=e.best?features(fen,e.best):null;
 const sl=LAL.structText?LAL.structText(fen,me||t).slice(0,3):[];const stx=sl.length?sl.join('; ').replace(/^./,c=>c.toUpperCase())+'.':'';
 return `<div class="ex"><div class="ex-r"><b>Avaliação</b><span>${esc(h+extra)}</span></div>${stx?`<div class="ex-r"><b>Estrutura</b><span>${esc(stx)}</span></div>`:''}${best&&!ch.game_over()?`<div class="ex-r"><b>Sugestão</b><span>${esc(idea(best,t,lvl()))}</span></div>`:''}<details class="tech"><summary>Detalhes técnicos</summary><p>${e.mate!=null?'Mate em '+Math.abs(e.mate):'Avaliação '+((e.cp||0)*sg>0?'+':'')+fmt((e.cp||0)*sg/100,2)}${e.best?' · lance sugerido '+esc(LAL.uciSan(fen,e.best)||e.best):''}</p></details></div>`;
}
/* dicas progressivas sem coordenadas (as casas são destacadas no tabuleiro) */
function hint(o,level){
 const F=o.bu?features(o.fen,o.bu):null;if(!F)return 'Olhe as ameaças dos dois lados.';
 if(level===1){if(o.n)return o.n===1?'Existe xeque-mate em um lance.':`Existe mate forçado em ${o.n} lances. Comece pelos xeques.`;if(F.fork)return 'Procure um lance que ataque duas peças ao mesmo tempo.';if(F.pin)return 'Procure uma peça adversária que não pode sair do lugar sem expor outra mais valiosa.';if(F.disc)return 'Às vezes mover uma peça libera o caminho de outra. Procure um ataque descoberto.';if(F.cap&&F.freeCap)return 'Há uma peça adversária sem proteção suficiente.';if(F.saves)return 'Uma das suas peças está em perigo. Cuide dela primeiro.';if(F.check)return 'Comece pelos xeques.';if(F.castle)return 'Pense na segurança do seu rei.';if(F.develop)return 'Ainda há peças que não entraram no jogo.';if(F.st){if(F.st.stopsPassed)return 'Há um peão passado adversário avançando. O que pode pará-lo?';if(F.st.pushPassed)return 'Você tem um peão passado. Ele pode avançar?';if(F.st.rookOpen)return 'Procure uma coluna sem peões para a sua torre.';if(F.st.outpost)return 'Procure uma casa forte para o cavalo, onde nenhum peão adversário possa expulsá-lo.'}const t=(o.tags||[])[0];return t?TAGS[t].q:'Quais são as ameaças dos dois lados?'}
 if(level===2)return `Pense num lance com ${FEM[F.t]?'a':'o'} ${sua(F.t)}. A casa de onde ${FEM[F.t]?'ela':'ele'} sai está destacada.`;
 return idea(F,o.fen.split(' ')[1],lvl())+' A casa de destino está destacada.';
}
/* nota curta para um lance qualquer no visualizador */
function plyText(fen,u,mine,who){return moveSentence(fen,u,who||(mine?'Você':'O adversário'))}
Object.assign(LAL,{grid,attackers,hanging,threats,features,motifs,MOTIF,explainMove,explainHTML,posText,hint,plyText,NM,evalWords,coachLevel:lvl});

/* ================= mascote: Galope ================= */
/* Um cavalo de xadrez estilizado, de cachecol, com olhos e sobrancelhas expressivos.
   Humores: explica, comemora, alerta, incentiva, apresenta, pensa, orgulho. */
const MOODS={
 explica:{brow:'M45 28 L55 27',eye:'o',mouth:'M64 54 Q67.5 55.5 71 54',extra:''},
 comemora:{brow:'M44 26 L55 25',eye:'^',mouth:'M63 53 Q67.5 58.5 72 53',extra:'<path class="gx" d="M80 10l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/><path class="gx" d="M14 24l1.5 3.2 3.2 1.5-3.2 1.5-1.5 3.2-1.5-3.2-3.2-1.5 3.2-1.5z"/>'},
 alerta:{brow:'M45 25 L55 29',eye:'O',mouth:'M65 55 h6',extra:'<path class="ga" d="M83 10 v14 M83 30 v1" stroke-width="4.5" stroke-linecap="round"/>'},
 incentiva:{brow:'M45 28 Q50 25.5 55 28',eye:'u',mouth:'M63.5 53.5 Q67.5 57.5 71.5 53.5',extra:''},
 apresenta:{brow:'M44 26 L55 25',eye:'o',mouth:'M63 53 Q67.5 58 72 53',extra:'<path class="gl" d="M80 47 l7 -3 M81 53 h8 M80 59 l7 3" stroke-width="2.6" stroke-linecap="round"/>'},
 pensa:{brow:'M45 27 L55 29',eye:'-',mouth:'M65 55 q3 -1.5 6 0',extra:'<circle class="gt" cx="80" cy="22" r="3"/><circle class="gt" cx="86" cy="13" r="4.5"/>'},
 orgulho:{brow:'M44 27 L55 25',eye:'^',mouth:'M64 54 Q67.5 57.5 71 54',extra:'<path class="gx" d="M80 12l2 4.5 4.5 2-4.5 2-2 4.5-2-4.5-4.5-2 4.5-2z"/>'}};
function mascot(mood='explica',size=56,label){
 const M=MOODS[mood]||MOODS.explica;
 const eye=M.eye==='^'?'<path class="ge" d="M46 36 q4.5 -6 9 0" fill="none" stroke-width="3" stroke-linecap="round"/>':M.eye==='-'?'<path class="ge" d="M46 35 h9" stroke-width="3" stroke-linecap="round"/>':M.eye==='u'?'<path class="ge" d="M46 34 q4.5 5 9 0" fill="none" stroke-width="3" stroke-linecap="round"/>':`<circle class="gw" cx="50.5" cy="35" r="${M.eye==='O'?6.6:5.6}"/><circle class="gp" cx="${M.eye==='O'?50.5:52}" cy="35.5" r="${M.eye==='O'?3.1:2.9}"/><circle fill="#fff" cx="53" cy="33.6" r="1.1"/>`;
 return `<svg class="galope g-${mood}" viewBox="0 0 92 92" width="${size}" height="${size}" role="img" aria-label="${esc(label||'Galope, o treinador')}">
 <path class="gb" d="M16 88 H68 Q68 79 59 77 H25 Q16 79 16 88 Z"/>
 <path class="gc" d="M26 77 C19 59 21 41 29 31 L29 12 L38 22.5 L42.5 14.5 L48 24 C59 25 69 34 77 44 C81.5 49.5 79.5 57 72.5 58 L63 57.5 C58 57.5 55 60 55 65 L57 77 Z"/>
 <path class="gm" d="M26 77 C19 59 21 41 29 31 L29 12 L33.5 17 L33 33 C27 45 28 61 35 77 Z"/>
 <path class="gs" d="M25.5 66 Q41 73 56.5 66 L57.5 72.5 Q41 80 26.5 73 Z"/><path class="gs" d="M47 71 l5 12 l6.5 -3 l-4.5 -10.5 z"/>
 <path class="gk" d="M72.5 47.5 q2.5 0 2.5 2.5" fill="none" stroke-width="2.2" stroke-linecap="round"/>
 ${eye}<path class="gbr" d="${M.brow}" fill="none" stroke-width="3" stroke-linecap="round"/>
 <path class="gmo" d="${M.mouth}" fill="none" stroke-width="2.6" stroke-linecap="round"/>${M.extra}</svg>`;
}
/* balão do treinador: aparece nos momentos relevantes e pode ser desativado */
function coach(mood,text,o={}){
 /* mensagens desativadas: some o mascote; mensagens essenciais (force) continuam como texto simples */
 if(S.cfg.coach===false){if(!o.force&&o.fallback!=null)return o.fallback;return `<div class="coach-off" role="note">${o.title?`<b>${esc(o.title)}</b> `:''}${o.html?text:esc(text)}${o.actions||''}</div>`}
 return `<div class="coach${o.cls?' '+o.cls:''}" role="note"><div class="coach-a">${mascot(mood,o.size||52)}</div><div class="coach-b">${o.title?`<b>${esc(o.title)}</b>`:''}<p>${o.html?text:esc(text)}</p>${o.actions||''}</div></div>`;
}
const SAY={
 bom:['Boa! Você encontrou a ideia certa.','Isso! Era exatamente o que a posição pedia.','Muito bem: lance de quem olhou a posição inteira.'],
 erro:['Calma, esse erro é comum. Vamos entender o que ficou para trás.','Quase. Vamos olhar com mais calma o que o adversário pode fazer.','Não foi dessa vez, mas dá para aprender muito com essa posição.'],
 derrota:['Derrotas ensinam mais do que vitórias. Vamos ver o que decidiu esta partida.','Vamos revisar juntos. Em poucos minutos você vai entender o que mudou o jogo.'],
 oportunidade:['Olha só: aqui havia uma chance de ganhar material.','Percebe? Nesta posição existia um golpe tático.']};
const pick=k=>{const L=SAY[k];return L[Math.floor(Math.random()*L.length)]};
/* apresentação curta do treinador (uma vez por aparelho), com opção de pular ou desativar */
function coachIntro(){
 if(S.cfg.coachIntro||S.cfg.coach===false)return;const d=document.getElementById('dlg');if(!d||d.open)return;
 const steps=[['apresenta','Oi! Eu sou o Galope, o treinador do Lance a Lance.','Vou aparecer nos momentos importantes: quando um lance mudou a partida, quando há algo para treinar e quando você evoluir.'],
  ['explica','Eu explico em palavras, não em códigos.','Em vez de casas e números do motor, conto o que aconteceu, por que importou e qual era a ideia. Os detalhes técnicos ficam guardados para quem quiser.'],
  ['comemora','O treino nasce das suas partidas.','Escolho as posições pelo seu diagnóstico e digo, a cada dia, por que estamos treinando aquilo.']];
 let i=0;const done=off=>{S.cfg.coachIntro=1;if(off)S.cfg.coach=false;LAL.kv('cfg',S.cfg);d.close();if(off){LAL.toast('Mensagens do treinador desativadas. Dá para reativar nas configurações.');LAL.render()}};
 const draw=()=>{const [m,t,x]=steps[i];d.innerHTML=`<div class="in cintro"><div class="cintro-m">${mascot(m,88,'Galope, o treinador')}</div><h2>${esc(t)}</h2><p class="mut">${esc(x)}</p>
  <div class="cintro-dots" aria-hidden="true">${steps.map((_,k)=>`<i class="${k===i?'on':''}"></i>`).join('')}</div>
  <div class="cintro-b"><button class="btn ghost" data-ci="off">Não mostrar mensagens</button><span class="cintro-r"><button class="btn ghost" data-ci="skip">Pular</button><button class="btn pri" data-ci="next">${i<steps.length-1?'Próximo':'Começar'}</button></span></div></div>`;
  d.querySelector('[data-ci=next]').focus()};
 d.onclick=e=>{const b=e.target.closest('[data-ci]');if(!b)return;const k=b.dataset.ci;if(k==='next'){if(i<steps.length-1){i++;draw()}else done(false)}else done(k==='off')};
 d.onclose=()=>{d.onclick=null;if(!S.cfg.coachIntro){S.cfg.coachIntro=1;LAL.kv('cfg',S.cfg)}};
 draw();d.showModal();
}
/* balão da mesa: orientação curta ligada ao tabuleiro, com explicação completa recolhível ("Por quê?") */
function bubble(o){
 const on=S.cfg.coach!==false;
 const more=o.more?`<details class="cbub-more"${o.open?' open':''}><summary>${esc(o.moreLabel||'Por quê?')}</summary><div class="cbub-mx">${o.more}</div></details>`:'';
 return `<div class="cbub${on?'':' noav'}${o.cls?' '+o.cls:''}" role="note" data-mood="${o.mood||'explica'}">${on?`<div class="cbub-a">${mascot(o.mood||'explica',40)}</div>`:''}<div class="cbub-b">${o.title?`<b class="cbub-t">${esc(o.title)}</b>`:''}${o.text?`<p>${o.html?o.text:esc(o.text)}</p>`:''}${more}${o.actions?`<div class="cbub-x">${o.actions}</div>`:''}</div></div>`;
}
Object.assign(LAL,{mascot,coach,coachSay:pick,coachIntro,bubble});
}
