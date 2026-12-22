'use strict';
/* Lance a Lance · planos estratégicos por posição e coleção de partidas-modelo (Academia de Aberturas, fase 4)
   Módulo puro (sem DOM nem armazenamento): window.LALPlans no navegador, require() no Node.
   1) Planos: cada "estação" (data/opening-plans.json) está presa a UMA posição (o caminho de lances até ela) e só vale
      para essa posição e as que vêm depois dela na mesma linha, até aparecer outra estação. A posição é identificada por
      LALTree.posKey (peças, lado, roque, en passant), então transposições recebem o mesmo plano. Cada estação é validada
      com o chess.js: as peças e colunas que o texto pressupõe têm de estar de fato no tabuleiro, as casas existem, o
      exemplo de execução ("demo") e as rupturas imediatas são lances legais. Estação que não confere é descartada.
   2) Partidas-modelo: data/model-games.json classifica partidas da biblioteca de js/models.js (por abertura, variante,
      jogador, época, tema e dificuldade) e marca os momentos de pausa. Os comentários são próprios do aplicativo; as
      partidas e cabeçalhos vêm da fonte CC0 registrada em data/models.json. A variante é calculada pela posição, na árvore. */
(function(root,factory){const m=factory();if(typeof module==='object'&&module.exports)module.exports=m;else{root.LALPlans=m;if(root.LAL)root.LAL.plans=m}})(typeof self!=='undefined'?self:this,function(){

const THEMES={'centro':'Controle do centro','ataque-ao-rei':'Ataque ao rei','roques-opostos':'Roques em lados opostos','peoes':'Estrutura de peões','gambito':'Gambito e iniciativa','ruptura':'Ruptura de peões','contrajogo':'Contrajogo','desenvolvimento':'Desenvolvimento e tempo'};
const DIFF={1:'Fácil de seguir',2:'Intermediária',3:'Avançada'};
const SQ=/^[a-h][1-8]$/;
const mv=(ch,x)=>typeof x==='string'&&/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(x)?ch.move({from:x.slice(0,2),to:x.slice(2,4),promotion:x[4]||undefined}):ch.move(x);
const uciOf=m=>m.from+m.to+(m.promotion||'');
const toks=s=>String(s||'').replace(/\d+\s*\.(?:\.\.)?/g,' ').replace(/…/g,' ').split(/\s+/).filter(Boolean).map(t=>t.replace(/[+#!?]/g,''));
const txtOk=(t,n=12)=>typeof t==='string'&&t.trim().length>=n;

/* ---------- planos ---------- */
function replay(Chess,tokens){const ch=new Chess();const u=[];for(const t of tokens){const m=ch.move(t);if(!m)return null;u.push(uciOf(m))}return {ch,u}}
function fileHas(ch,f,color){for(let r=1;r<=8;r++){const p=ch.get(f+r);if(p&&p.type==='p'&&(!color||p.color===color))return true}return false}
function problems(Chess,Tree,S){
 const P=[];const miss=k=>P.push('falta '+k);
 for(const k of['id','entry','title','when','path'])if(!S[k])miss(k);
 if(P.length)return P;
 const r=replay(Chess,toks(S.path));if(!r)return ['caminho ilegal: '+S.path];
 const ch=r.ch;const fen=ch.fen();S._ctx={ucis:r.u,fen,key:Tree.posKey(Chess,fen),turn:ch.turn()};
 const v=S.verify||{};
 for(const[sq,code]of Object.entries(v.pieces||{})){const p=ch.get(sq);if(!p||p.color+p.type!==code)P.push(`esperava ${code} em ${sq}`)}
 for(const sq of v.empty||[])if(ch.get(sq))P.push(`${sq} deveria estar vazia`);
 for(const f of v.fileOpen||[])if(fileHas(ch,f))P.push(`coluna ${f} deveria estar sem peões`);
 for(const c of['w','b'])for(const f of(v.semi||{})[c]||[]){const opp=c==='w'?'b':'w';if(fileHas(ch,f,c)||!fileHas(ch,f,opp))P.push(`coluna ${f} não é semiaberta para ${c}`)}
 if(!txtOk(S.when,20))P.push('when curto');
 if(!S.structure||!txtOk(S.structure.t))miss('structure.t');
 if(!Array.isArray(S.squares)||S.squares.length<2)miss('squares');
 for(const q of S.squares||[]){if(!SQ.test(q.sq||''))P.push('casa inválida '+q.sq);if(!txtOk(q.t))P.push('texto da casa '+q.sq)}
 if(!S.trades||!txtOk(S.trades.exchange)||!txtOk(S.trades.preserve))miss('trades');
 if(!txtOk(S.attacks))miss('attacks');if(!txtOk(S.transition))miss('transition');
 for(const b of S.breaks||[]){if(!txtOk(b.t))P.push('texto da ruptura');if(b.now){if(b.san&&!new Chess(fen).move(b.san))P.push('ruptura ilegal agora: '+b.san);if(!b.san)P.push('ruptura "now" sem lance')}}
 if(!(S.breaks||[]).length)miss('breaks');
 for(const c of['w','b']){const pl=S.plans&&S.plans[c];
  if(!pl){miss('plans.'+c);continue}
  for(const k of['goal','why','counter'])if(!txtOk(pl[k]))miss(`plans.${c}.${k}`);
  if(!Array.isArray(pl.help)||pl.help.length<2||pl.help.some(h=>!txtOk(h,6)))miss(`plans.${c}.help`);
  const d=toks(pl.demo&&pl.demo.join?pl.demo.join(' '):'');if(d.length<3)miss(`plans.${c}.demo`);
  else{const c2=new Chess(fen);const du=[];for(const t of d){const m=c2.move(t);if(!m){P.push(`demo ${c} ilegal em ${t}`);break}du.push(uciOf(m))}S._ctx['demo'+c]=du}}
 return P;
}
function build(json,opt){
 const {Chess,Tree}=opt;const errors=[],list=[],ids=new Set();
 for(const S of(json&&json.stations)||[]){
  let P;try{P=problems(Chess,Tree,S)}catch(e){P=['erro: '+e.message]}
  if(!P.length&&ids.has(S.id))P=['id repetido'];
  if(P.length){errors.push(`${S&&S.id||'?'}: ${P.join('; ')}`);continue}
  ids.add(S.id);const {_ctx,...rest}=S;list.push({...rest,ctx:_ctx});
 }
 const byKey=new Map();for(const s of list){const a=byKey.get(s.ctx.key)||[];a.push(s);byKey.set(s.ctx.key,a)}
 const byEntry=id=>list.filter(s=>s.entry===id).sort((a,b)=>a.ctx.ucis.length-b.ctx.ucis.length);
 /* estação que vale para uma sequência de lances: a mais recente cuja posição aparece no caminho (por posição, não por nome) */
 function forPath(entry,ucis){
  const keys=Tree.keysOf(Chess,ucis);
  for(let i=keys.length-1;i>=0;i--){const c=(byKey.get(keys[i])||[]).filter(s=>!entry||s.entry===entry);if(c.length)return {station:c[0],at:i,exact:i===keys.length-1}}
  return null;
 }
 return {meta:{rev:json&&json.rev,note:json&&json.note},list,errors,byKey,byEntry,forPath,get:id=>list.find(s=>s.id===id)||null};
}
/* o que mostrar em cada nível: iniciante vê o essencial; avançado vê tudo e o texto extra */
const LEVEL_SHOW={0:['structure','squares','goal','why'],1:['structure','squares','goal','why','help','counter','trades','breaks'],2:['structure','squares','goal','why','help','counter','trades','breaks','attacks','transition','adv']};

/* ---------- partidas-modelo ---------- */
function buildGames(json,opt){
 const {Chess,Tree,games,cat,trees}=opt;const errors=[],list=[];const byId=new Map(games.map(g=>[g.id,g]));const seen=new Set();
 for(const C of(json&&json.games)||[]){
  const P=[];const g=byId.get(C.id);
  if(!g)P.push('partida não existe na biblioteca');
  else{
   const tr=trees?trees.get(C.entry):null;if(!tr)P.push('abertura desconhecida: '+C.entry);
   if(seen.has(C.id))P.push('partida repetida');
   if(![1,2,3].includes(C.diff))P.push('dificuldade inválida');
   if(!Array.isArray(C.themes)||!C.themes.length||C.themes.some(t=>!THEMES[t]))P.push('tema inválido');
   if(!txtOk(C.summary,30))P.push('resumo curto');
   const ch=new Chess();const fens=[ch.fen()];for(const u of g.u){if(!mv(ch,u)){P.push('lance ilegal na partida');break}fens.push(ch.fen())}
   const ms=C.moments||[];if(ms.length<1)P.push('sem momentos de pausa');
   let last=-1;
   for(const M of ms){
    if(!Number.isInteger(M.ply)||M.ply<=last||M.ply>=g.u.length){P.push('ply inválido '+M.ply);continue}last=M.ply;
    const before=new Chess(fens[M.ply]);if(before.turn()!==g.side)P.push(`ply ${M.ply}: não é a vez de quem o estudo acompanha`);
    if(!txtOk(M.idea,40))P.push(`ply ${M.ply}: ideia curta`);
    if(M.hint&&!txtOk(M.hint,12))P.push(`ply ${M.ply}: dica curta`);
    for(const a of M.alts||[]){const m=new Chess(fens[M.ply]).move(a.san);if(!m)P.push(`ply ${M.ply}: alternativa ilegal ${a.san}`);else if(uciOf(m)===g.u[M.ply])P.push(`ply ${M.ply}: alternativa igual ao lance da partida`);if(!txtOk(a.why,20))P.push(`ply ${M.ply}: texto da alternativa`)}
    if(M.plan&&!txtOk(M.plan,20))P.push(`ply ${M.ply}: texto do plano`)}
   if(!P.length){
    /* variante pela posição: a linha do catálogo com mais posições iguais às da partida, na mesma altura do jogo */
    const keys=Tree.keysOf(Chess,g.u);const ks=new Set(keys.slice(0,40));let best=null;
    for(const l of cat.byId.get(C.entry).lines){const lk=Tree.keysOf(Chess,l.u);let n=0;for(let j=0;j<lk.length;j++)if(ks.has(lk[j]))n=j;/* mais fundo que a linha alcança: posição igual, mesmo por outra ordem */
     if(n>=6&&n>=l.u.length-2&&(!best||n>best.n))best={n,l}}
    let theory=0;const nodes=tr.nodes;while(theory<keys.length&&nodes.has(keys[theory]))theory++;
    seen.add(C.id);
    const year=g.year;const era=year?Math.floor(year/10)*10:null;
    const sn=n=>{const p=(n||'').trim().split(/\s+/);return p[p.length-1]};
    list.push({...C,g,variant:best?{id:best.l.id,name:best.l.name,plies:best.n}:null,theory:Math.max(0,theory-1),era,
     players:[sn(g.h.White),sn(g.h.Black)],master:g.B.short,fens,lineName:g.f.op||null});
   }
  }
  if(P.length)errors.push(`${C&&C.id||'?'}: ${P.join('; ')}`);
 }
 const facets=()=>{const c=(f)=>{const m=new Map();for(const x of list)for(const v of[].concat(f(x)))if(v!=null)m.set(v,(m.get(v)||0)+1);return m};
  return {entry:c(x=>x.entry),variant:c(x=>x.variant&&x.variant.name),player:c(x=>x.players),era:c(x=>x.era),theme:c(x=>x.themes),diff:c(x=>x.diff)}};
 function filter(f={}){
  const q=(f.q||'').toLowerCase();
  return list.filter(x=>(!f.entry||x.entry===f.entry)&&(!f.variant||(x.variant&&x.variant.name===f.variant))&&(!f.player||x.players.includes(f.player))&&(!f.era||x.era===+f.era)&&(!f.theme||x.themes.includes(f.theme))&&(!f.diff||x.diff===+f.diff)&&
   (!q||[x.g.h.White,x.g.h.Black,x.g.h.Event,x.lineName,x.variant&&x.variant.name].filter(Boolean).join(' ').toLowerCase().includes(q)))
  .sort((a,b)=>a.diff-b.diff||(a.g.year||0)-(b.g.year||0));
 }
 return {list,errors,facets,filter,get:id=>list.find(x=>x.id===id)||null,byEntry:id=>list.filter(x=>x.entry===id)};
}
return {THEMES,DIFF,LEVEL_SHOW,build,buildGames,problems,toks,uciOf};
});
