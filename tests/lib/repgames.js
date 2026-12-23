// partidas sintéticas (fictícias) para testar o repertório pessoal: lances UCI → PGN do Chess.com simulado
const path=require('path');const {Chess}=require(path.resolve(__dirname,'../../chess.js'));
const filler=(u,n,seed=3)=>{const ch=new Chess();for(const x of u)ch.move({from:x.slice(0,2),to:x.slice(2,4),promotion:x[4]||undefined});const out=u.slice();
 for(let i=0;i<n;i++){const m=ch.moves({verbose:true});if(!m.length)break;const k=m[(i*7+seed)%m.length];ch.move(k);out.push(k.from+k.to+(k.promotion||''))}return out};
const pgn=(ucis,{me,res,id,ts,opp='Rival'})=>{const ch=new Chess();const sans=[];for(const x of ucis){const m=ch.move({from:x.slice(0,2),to:x.slice(2,4),promotion:x[4]||undefined});if(!m)break;sans.push(m.san)}
 const d=new Date(ts*1000);const R=res==='win'?(me==='w'?'1-0':'0-1'):res==='loss'?(me==='w'?'0-1':'1-0'):'1/2-1/2';
 const body=sans.map((s,i)=>(i%2===0?(i/2+1)+'. ':'')+s).join(' ')+' '+R;
 const W=me==='w'?'Tester':opp,B=me==='b'?'Tester':opp;
 return `[Event "Live Chess"]\n[Site "Chess.com"]\n[Date "${d.getUTCFullYear()}.${String(d.getUTCMonth()+1).padStart(2,'0')}.${String(d.getUTCDate()).padStart(2,'0')}"]\n[White "${W}"]\n[Black "${B}"]\n[Result "${R}"]\n[WhiteElo "${me==='w'?1200:1210}"]\n[BlackElo "${me==='b'?1200:1210}"]\n[TimeControl "600"]\n[UTCDate "2026.12.01"]\n[UTCTime "10:00:00"]\n[Link "https://www.chess.com/game/live/${id}"]\n\n${body}\n`};
/* objeto no formato da API do Chess.com */
const apiGame=(ucis,{me,res,id,ts,opp='Rival'})=>{const r=res==='win'?['win','resigned']:res==='loss'?['resigned','win']:['agreed','agreed'];const mine=me==='w'?r[0]:r[1],theirs=me==='w'?r[1]:r[0];
 const res_w=me==='w'?(res==='win'?'win':res==='loss'?'resigned':'agreed'):(res==='win'?'resigned':res==='loss'?'win':'agreed');const res_b=me==='b'?(res==='win'?'win':res==='loss'?'resigned':'agreed'):(res==='win'?'resigned':res==='loss'?'win':'agreed');
 return {url:`https://www.chess.com/game/live/${id}`,pgn:pgn(ucis,{me,res,id,ts,opp}),time_control:'600',end_time:ts,rated:true,time_class:'rapid',rules:'chess',eco:'https://www.chess.com/openings/Undefined',
  white:{username:me==='w'?'Tester':opp,rating:me==='w'?1200:1210,result:res_w},black:{username:me==='b'?'Tester':opp,rating:me==='b'?1200:1210,result:res_b}}};
module.exports={filler,pgn,apiGame};
