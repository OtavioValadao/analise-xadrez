// gera partidas fictícias variadas (lances aleatórios com viés de captura) para testes
const {Chess}=require('../../chess.js');
let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
const ECO=['Italian-Game-Two-Knights-Defense','Sicilian-Defense-Open','French-Defense-Advance-Variation','Queens-Gambit-Declined','Caro-Kann-Defense','Kings-Pawn-Opening','Scandinavian-Defense','London-System'];
const TC=[['180','blitz',180,0],['300+2','blitz',300,2],['600','rapid',600,0],['60','bullet',60,0]];
function game(k,ts,user){
 const ch=new Chess();const tc=TC[k%TC.length];let clk={w:tc[2],b:tc[2]};const toks=[];
 const n=30+Math.floor(rnd()*50);
 for(let i=0;i<n&&!ch.game_over();i++){
  const mv=ch.moves({verbose:true});
  const mate=mv.find(m=>{ch.move(m);const r=ch.in_checkmate();ch.undo();return r});
  let m=mate&&rnd()<.7?mate:null;
  if(!m){const caps=mv.filter(x=>x.captured);m=caps.length&&rnd()<.55?caps[Math.floor(rnd()*caps.length)]:mv[Math.floor(rnd()*mv.length)]}
  const c=ch.turn();ch.move(m);const spent=Math.min(clk[c]-1,rnd()*tc[2]/25);clk[c]=Math.max(1,clk[c]-spent+tc[3]);
  const t=clk[c];const hh=Math.floor(t/3600),mm=Math.floor(t%3600/60),ss=(t%60).toFixed(1);
  toks.push((c==='w'?(Math.floor(i/2)+1)+'. ':'')+m.san+` {[%clk ${hh}:${String(mm).padStart(2,'0')}:${ss.padStart(4,'0')}]}`);
 }
 const meW=k%2===0;const opp='Rival'+(k%7);
 let res;if(ch.in_checkmate())res=ch.turn()==='w'?'0-1':'1-0';else if(ch.game_over())res='1/2-1/2';else res=rnd()<.5?'1-0':'0-1';
 const W=meW?user:opp,B=meW?opp:user;const d=new Date(ts);
 const date=d.toISOString().slice(0,10).replace(/-/g,'.'),time=d.toISOString().slice(11,19);
 const url='https://www.chess.com/game/live/'+(1000000+k);
 const eco='https://www.chess.com/openings/'+ECO[k%ECO.length];
 const pgn=`[Event "Live Chess"]\n[Site "Chess.com"]\n[Date "${date}"]\n[White "${W}"]\n[Black "${B}"]\n[Result "${res}"]\n[WhiteElo "${1100+(k*7)%150}"]\n[BlackElo "${1120+(k*11)%160}"]\n[TimeControl "${tc[0]}"]\n[UTCDate "${date}"]\n[UTCTime "${time}"]\n[ECOUrl "${eco}"]\n[Link "${url}"]\n\n${toks.join(' ')} ${res}`;
 const wr=res==='1-0'?'win':res==='0-1'?(ch.in_checkmate()?'checkmated':rnd()<.3?'timeout':'resigned'):'agreed';
 const br=res==='0-1'?'win':res==='1-0'?(ch.in_checkmate()?'checkmated':rnd()<.3?'timeout':'resigned'):'agreed';
 const o={url,pgn,time_control:tc[0],end_time:Math.floor(ts/1000),rated:true,time_class:tc[1],rules:'chess',eco,white:{username:W,rating:1100+(k*7)%150,result:wr},black:{username:B,rating:1120+(k*11)%160,result:br}};
 if(k%3===0)o.accuracies={white:50+rnd()*40,black:50+rnd()*40};
 return o;
}
const now=Date.now();const months={};
for(let k=0;k<40;k++){const ts=now-k*1.6*864e5-3600e3;const d=new Date(ts);const ym=d.getUTCFullYear()+'/'+String(d.getUTCMonth()+1).padStart(2,'0');(months[ym]=months[ym]||[]).push(game(k,ts,'Tester'))}
// uma partida de variante (deve ser ignorada) e uma de outro jogador no mesmo arquivo
const ym0=Object.keys(months).sort().pop();months[ym0].push({...game(99,now-1e6,'Tester'),rules:'chess960'});
require('fs').writeFileSync(__dirname+'/games.json',JSON.stringify(months));
console.log(Object.entries(months).map(([k,v])=>k+':'+v.length).join(' '));
