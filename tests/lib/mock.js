const fs=require('fs');const M=JSON.parse(fs.readFileSync(__dirname+'/../fixtures/games.json','utf8'));
const promoPGN=`[Event "Live Chess"]\n[Site "Chess.com"]\n[Date "2026.12.14"]\n[White "Tester"]\n[Black "Promo"]\n[Result "1/2-1/2"]\n[SetUp "1"]\n[FEN "k7/4P3/8/8/8/8/r7/4K3 w - - 0 1"]\n[WhiteElo "1150"]\n[BlackElo "1160"]\n[TimeControl "600"]\n[UTCDate "2026.12.14"]\n[UTCTime "20:00:00"]\n[Link "https://www.chess.com/game/live/777"]\n\n1. Kd1 Re2 2. Kc1 Rxe7 1/2-1/2`;
const promo={url:'https://www.chess.com/game/live/777',pgn:promoPGN,time_control:'600',end_time:Math.floor(Date.now()/1000)-600,rated:true,time_class:'rapid',rules:'chess',eco:'https://www.chess.com/openings/Undefined',white:{username:'Tester',rating:1150,result:'agreed'},black:{username:'Promo',rating:1160,result:'agreed'}};
const months=Object.keys(M).sort();M[months[months.length-1]].push(promo);
exports.M=M;exports.months=months;
exports.install=async(ctx,opt={})=>{
 const log=[];const fail=opt.fail||{};const count={};
 await ctx.route('https://fonts.googleapis.com/**',r=>r.fulfill({body:''}));
 await ctx.route('https://api.chess.com/**',r=>{
  const u=r.request().url();log.push(u);count[u]=(count[u]||0)+1;
  const Hd={'access-control-allow-origin':'*','content-type':'application/json'};
  if(opt.offline)return r.abort('internetdisconnected');
  const f=fail[u.split('/pub/')[1]];
  if(f&&(f.times==null||count[u]<=f.times))return r.fulfill({status:f.status,headers:{...Hd,...(f.retry?{'retry-after':String(f.retry),'access-control-expose-headers':'Retry-After'}:{})},body:'{}'});
  const j=o=>r.fulfill({headers:Hd,body:JSON.stringify(o)});
  const m=/\/player\/([^/]+)(.*)$/.exec(u);const user=m[1],rest=m[2];
  if(user==='naoexiste')return r.fulfill({status:404,headers:Hd,body:'{}'});
  if(user==='outro'){if(!rest)return j({username:'Outro',name:'Outra Pessoa'});if(rest==='/stats')return j({});if(rest==='/games/archives')return j({archives:[]});}
  if(!rest)return j({username:'Tester',name:'Teste Silva',avatar:''});
  if(rest==='/stats')return j({chess_blitz:{last:{rating:1185}},chess_rapid:{last:{rating:1195}},chess_bullet:{last:{rating:1010}}});
  if(rest==='/games/archives')return j({archives:months.map(k=>'https://api.chess.com/pub/player/tester/games/'+k)});
  const ym=rest.replace('/games/','');if(M[ym])return j({games:M[ym]});
  r.fulfill({status:404,headers:Hd,body:'{}'});
 });
 return log;
};
