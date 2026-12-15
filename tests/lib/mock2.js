// mock com estado mutável: permite alterar partidas entre sincronizações, atrasar respostas e simular falhas
const base=require('./mock.js');
exports.make=()=>({M:JSON.parse(JSON.stringify(base.M)),months:base.months.slice(),delay:0,offline:false,fail:{},log:[],small:null});
exports.install=async(ctx,st)=>{
 await ctx.route('https://fonts.googleapis.com/**',r=>r.fulfill({body:''}));
 const count={};
 await ctx.route('https://api.chess.com/**',async r=>{
  const u=r.request().url();st.log.push({u,t:Date.now()});count[u]=(count[u]||0)+1;
  const Hd={'access-control-allow-origin':'*','content-type':'application/json'};
  if(st.offline)return r.abort('internetdisconnected');
  if(st.delay)await new Promise(z=>setTimeout(z,st.delay));
  const f=st.fail[u.split('/pub/')[1]];
  if(f&&(f.times==null||f.times-->0))return r.fulfill({status:f.status,headers:{...Hd,...(f.retry?{'retry-after':String(f.retry),'access-control-expose-headers':'Retry-After'}:{})},body:'{}'}).catch(()=>{});
  const j=o=>r.fulfill({headers:Hd,body:JSON.stringify(o)}).catch(()=>{});
  const m=/\/player\/([^/]+)(.*)$/.exec(u);const user=m[1],rest=m[2];
  if(user==='outro'||user==='poucos'){const G=user==='poucos'?st.M[st.months[st.months.length-1]].slice(0,4).map(g=>JSON.parse(JSON.stringify(g).replace(/Tester/g,'Poucos'))):[];
   if(!rest)return j({username:user==='outro'?'Outro':'Poucos'});if(rest==='/stats')return j({});
   if(rest==='/games/archives')return j({archives:G.length?['https://api.chess.com/pub/player/poucos/games/'+st.months[st.months.length-1]]:[]});return j({games:G})}
  if(!rest)return j({username:'Tester',name:'Teste Silva',avatar:''});
  if(rest==='/stats')return j({chess_blitz:{last:{rating:1185}},chess_rapid:{last:{rating:1195}}});
  if(rest==='/games/archives')return j({archives:st.months.map(k=>'https://api.chess.com/pub/player/tester/games/'+k)});
  const ym=rest.replace('/games/','');if(st.M[ym])return j({games:st.M[ym]});
  r.fulfill({status:404,headers:Hd,body:'{}'}).catch(()=>{});
 });
};
