'use strict';
/* Lance a Lance · plano personalizado a partir do diagnóstico
   - cada área do diagnóstico vira exercícios concretos (temas das suas partidas + motivos táticos detectados na posição);
   - o ciclo (3 áreas prioritárias) é distribuído na semana: um foco por dia, domingo é revisão geral;
   - a dificuldade se ajusta pelo acerto de primeira na área;
   - uma área sai do ciclo só com melhora comprovada: treino ≥ 80% de primeira em ≥ 15 tentativas
     e gravidade menor no diagnóstico das partidas novas. */
{
const {S,TAGS,BANDS,analysed,myGames,mainClass,curRating,fmt,kvU,day,esc,ico,fdate}=LAL;

/* ---------- motivos táticos por posição (cache: a posição de um exercício não muda) ---------- */
const MC=new Map();
function mot(p){let m=MC.get(p.id);if(!m){try{m=LAL.motifs(p.o.fen,p.o.bu)||[]}catch(e){m=[]}MC.set(p.id,m)}return m}
const has=(p,...t)=>p.o.tags.some(x=>t.includes(x));
const hm=(p,...t)=>mot(p).some(x=>t.includes(x));

/* ---------- exercícios por área ---------- */
const DRILLS={
 rei:[
  {k:'rei_ameaca',n:'Enxergar ameaças ao seu rei',t:p=>has(p,'mate_permitido'),q:'Antes de cada lance, procure xeques e capturas do adversário perto do seu rei.'},
  {k:'rei_roque',n:'Roque e rei no centro',t:p=>has(p,'sem_roque')||hm(p,'roque'),q:'Rei no centro com o jogo aberto vira alvo. Roque cedo e mantenha os peões na frente dele.'},
  {k:'rei_ataque',n:'Atacar o rei adversário',t:p=>hm(p,'mate','ameaca_mate')&&!has(p,'mate_permitido'),q:'Colunas e diagonais abertas na direção do rei adversário pedem peças apontadas para lá.'}],
 tat:[
  {k:'garfo',n:'Garfos',t:p=>hm(p,'garfo'),q:'Procure uma casa de onde uma peça ataca duas ao mesmo tempo.'},
  {k:'cravada',n:'Cravadas',t:p=>hm(p,'cravada'),q:'Peça na mesma linha do rei ou da dama não pode sair sem perder algo maior.'},
  {k:'descoberto',n:'Ataques descobertos',t:p=>hm(p,'descoberto'),q:'Ao mover uma peça, veja que linha ela abre para outra peça sua.'},
  {k:'indefesa',n:'Peças indefesas do adversário',t:p=>hm(p,'peca_solta')&&has(p,'tatica_perdida'),q:'Antes de planejar, conte: alguma peça adversária está sem defesa?'},
  {k:'mate',n:'Combinações de mate',t:p=>!!p.o.n||hm(p,'mate'),q:'Xeques e capturas primeiro: é assim que se encontra um mate.'},
  {k:'tat_geral',n:'Táticas das suas partidas',t:p=>has(p,'tatica_perdida','mate_perdido','mate_lento'),q:'Xeques, capturas e ameaças: verifique os três antes de cada lance.'}],
 pec:[
  {k:'pec_solta',n:'Peças que ficaram sem defesa',t:p=>has(p,'deixou_peca'),q:'Depois de escolher o lance, pergunte: o que fica sem defesa?'},
  {k:'pec_defesa',n:'Defender antes de atacar',t:p=>hm(p,'defesa'),q:'Uma peça atacada precisa de resposta antes de qualquer plano.'}],
 cnv:[
  {k:'cnv',n:'Converter posições ganhas',t:p=>has(p,'vitoria_escapou'),q:'Com vantagem, troque peças, não peões, e elimine o contra-jogo antes de atacar.',acad:true},
  {k:'cnv_fin',n:'Finais com vantagem',t:p=>p.o.ph==='e'&&p.o.drop>=15,q:'No final, o rei vira peça de ataque: leve-o para o centro.',acad:true}],
 tmp:[
  {k:'tmp_crit',n:'Decisões críticas com relógio',t:p=>has(p,'pressa','apuro_tempo'),q:'Nos momentos críticos, gaste tempo; nos lances óbvios, economize.',timed:true},
  {k:'tmp_cand',n:'Escolha rápida de candidatos',t:p=>p.o.cls==='b'||p.o.cls==='m',q:'Liste dois ou três lances candidatos e escolha entre eles, sem calcular tudo.',timed:true}],
 abe:[
  {k:'abe_dev',n:'Desenvolvimento e roque',t:p=>p.o.ph==='o'&&hm(p,'desenvolvimento','roque'),q:'Cavalos e bispos para fora, roque, depois os planos.'},
  {k:'abe',n:'Erros da abertura',t:p=>p.o.ph==='o',q:'Nos primeiros lances, cada tempo perdido conta.'}],
 mei:[
  {k:'mei_tat',n:'Táticas do meio-jogo',t:p=>p.o.ph==='m'&&has(p,'tatica_perdida','deixou_peca','mate_perdido'),q:'No meio-jogo, a maioria das partidas se decide por uma tática.'},
  {k:'mei_estr',n:'Estrutura de peões e colunas',t:p=>p.o.ph==='m'&&hm(p,'passado','coluna','posto','isolado'),q:'Peões passados avançam, torres buscam colunas abertas, cavalos procuram casas fortes.'},
  {k:'mei',n:'Decisões do meio-jogo',t:p=>p.o.ph==='m',q:'Qual é a sua pior peça? Melhorá-la costuma ser um bom plano.'}],
 fin:[
  {k:'fin',n:'Finais das suas partidas',t:p=>p.o.ph==='e',q:'Rei ativo, peões passados e oposição: os três pilares do final.',acad:true}]
};
const areaTest=k=>p=>(DRILLS[k]||[]).some(d=>d.t(p));
const AREA_TXT={rei:'segurança do rei',tat:'cálculo tático',pec:'peças desprotegidas',cnv:'conversão de vantagem',tmp:'gestão do tempo',abe:'aberturas',mei:'meio-jogo',fin:'finais'};
const AREA_NAME={rei:'Segurança do rei',tat:'Cálculo tático',pec:'Peças desprotegidas',cnv:'Conversão de vantagem',tmp:'Gestão do tempo',abe:'Aberturas',mei:'Meio-jogo',fin:'Finais'};

/* ---------- estatísticas do treino na área ---------- */
function trainIn(k,since,until=Date.now()){
 const ids=new Set(LAL.puzzles().filter(areaTest(k)).map(p=>p.id));
 const E=S.tlog.filter(e=>e.t>=since&&e.t<until&&e.q!=null&&ids.has(e.id));
 return{n:E.length,first:E.length?E.filter(e=>e.k==='first').length/E.length:null};
}
/* nível de dificuldade: 0 = base, 1 = normal, 2 = avançado (acerto de primeira dos últimos 30 dias, mínimo 8 tentativas) */
function level(k){const t=trainIn(k,Date.now()-30*864e5);if(t.n<8)return{lv:1,t};return{lv:t.first>=.75?2:t.first<.4?0:1,t}}
const LVN=['base','intermediário','avançado'];
function complexity(p){return (p.o.n?Math.min(p.o.n,4)*.5:0)+(hm(p,'garfo','cravada','descoberto')?1:0)+((p.o.pv||[]).length>4?.5:0)+(LAL.difficult(p)?1:0)}

/* ---------- contexto do diagnóstico ---------- */
function band(){const mc=mainClass(myGames());return BANDS.find(b=>(curRating(mc)||1000)<b.max)||BANDS[BANDS.length-1]}
function state(){
 const A=analysed();if(!A.length||!LAL.cycle)return null;
 const C=LAL.cycle(A,band());const L=C.L;const byK=k=>L.find(a=>a.k===k);
 const ids=C.ids.filter(k=>DRILLS[k]);
 const dow=(new Date().getDay()+6)%7;/* segunda = 0 */
 const pat=[0,1,2,0,1,2,-1];const fi=pat[dow];
 const focus=ids.length?(fi<0?null:ids[fi%ids.length]):null;
 return{A,L,ids,byK,focus,dow,pat};
}
function reason(a){
 if(!a||!a.ok)return 'é uma das áreas do seu ciclo';
 const v=a.v,ref=`a referência da sua faixa é ${a.ref}`;let t;
 if(['rei','tat','pec'].includes(a.k))t=`nas últimas ${a.games} partidas aconteceram, em média, ${fmt(v,2).replace(/^0$/,'0')} erros desse tipo por partida (${ref})`;
 else if(a.k==='cnv')t=`você converteu ${fmt(v)}% das partidas em que chegou a ficar ganhando (${ref})`;
 else if(a.k==='tmp')t=`nas suas partidas com relógio registrado: ${a.fmt(v)} (${ref})`;
 else if(a.k==='abe')t=`a avaliação média ao sair da abertura ficou em ${(v>0?'+':'')+fmt(v/100,2)} (${ref})`;
 else t=`a sua precisão nessa fase está em ${fmt(v,1)}% (${ref})`;
 return a.pos?`${t}. ${a.pos} posiç${a.pos===1?'ão':'ões'} das suas partidas mostram isso`:t;
}
/* exercício do dia dentro da área: o de menor acerto de primeira entre os que têm posições */
function drillOf(k){
 const P=LAL.puzzles();const since=Date.now()-30*864e5;
 const D=(DRILLS[k]||[]).map(d=>{const ps=P.filter(d.t);const ids=new Set(ps.map(p=>p.id));const E=S.tlog.filter(e=>e.t>since&&e.q!=null&&ids.has(e.id));return{...d,ps,cnt:ps.length,first:E.length>=4?E.filter(e=>e.k==='first').length/E.length:.5}}).filter(d=>d.cnt>=2);
 D.sort((a,b)=>a.first-b.first||b.cnt-a.cnt);return D[0]||null;
}

/* ---------- composição da sessão do dia ----------
   ~60% área de foco (exercício do dia + resto da área), ~20% demais áreas do ciclo, ~20% revisões vencidas. */
LAL.planSession=function(prio){
 const st=state();if(!st||!st.ids.length)return null;
 const now=Date.now();const P=LAL.puzzles();const isDue=p=>{const s=S.train[p.id];return !s||s.due<=now};
 const focus=st.focus;const pick=[],why={},perG={};
 const add=(p,w)=>{if(!p||why[p.id]||(perG[p.g.key]||0)>=2)return false;perG[p.g.key]=(perG[p.g.key]||0)+1;pick.push(p);why[p.id]=w;return true};
 const order=(L,lv)=>L.sort((a,b)=>{const pa=prio(a),pb=prio(b);const ca=complexity(a),cb=complexity(b);return lv===0?(ca-cb)||(pb-pa):lv===2?(cb-ca)||(pb-pa):pb-pa});
 let lv=1,drill=null,timed=false;
 if(focus){
  const L=level(focus);lv=L.lv;drill=drillOf(focus);timed=!!(drill&&drill.timed);
  const dset=drill?order(drill.ps.filter(isDue),lv):[];
  for(const p of dset){if(pick.length>=4)break;add(p,'f')}
  for(const p of order(P.filter(areaTest(focus)).filter(isDue),lv)){if(pick.length>=6)break;add(p,'f')}
 }
 for(const k of st.ids.filter(k=>k!==focus)){let c=0;for(const p of order(P.filter(areaTest(k)).filter(isDue),level(k).lv)){if(c>=(focus?1:3))break;if(add(p,'c:'+k))c++}}
 const due=P.filter(p=>{const s=S.train[p.id];return s&&s.due<=now}).sort((a,b)=>prio(b)-prio(a));
 for(const p of due){if(pick.length>=(focus?10:8))break;add(p,'r')}
 for(const p of P.filter(isDue).sort((a,b)=>prio(b)-prio(a))){if(pick.length>=10)break;add(p,'o')}
 for(let i=1;i<pick.length;i++)if(pick[i].g.key===pick[i-1].g.key){const j=pick.findIndex((x,k)=>k>i&&x.g.key!==pick[i].g.key);if(j>0)[pick[i],pick[j]]=[pick[j],pick[i]]}
 return{ids:pick.map(p=>p.id),why,focus,drill:drill&&drill.k,lv,timed};
};
/* frase curta "por que esta posição" para o cabeçalho do exercício */
LAL.planWhy=function(id){
 const s=S.sess;if(!s||!s.why||!s.why[id])return '';const w=s.why[id];
 if(w==='f'){const d=s.drill&&Object.values(DRILLS).flat().find(x=>x.k===s.drill);return `Foco de hoje: ${AREA_TXT[s.focus]}${d?' · '+d.n.toLowerCase():''}`}
 if(w.startsWith('c:'))return `Do seu ciclo: ${AREA_TXT[w.slice(2)]}`;
 if(w==='r')return 'Revisão programada';return '';
};
LAL.planTimed=id=>{const s=S.sess;return !!(s&&s.timed&&s.why&&s.why[id]==='f')};
LAL.planLevel=()=>S.sess&&S.sess.lv!=null?S.sess.lv:1;

/* ---------- melhora comprovada: troca de prioridade ---------- */
LAL.graduation=function(L,cyc){
 /* chamado pelo ciclo: devolve as áreas que saem por melhora comprovada */
 if(!cyc||!cyc.sev)return [];const out=[];
 for(const k of cyc.ids){const a=L.find(x=>x.k===k);if(!a||!a.ok)continue;const t=trainIn(k,cyc.at);const s0=cyc.sev[k];
  if(t.n>=15&&t.first>=.8&&s0!=null&&(a.sev<=s0-.1||a.sev<.15)&&(cyc.n0==null||analysed().length-cyc.n0>=5))out.push({k,at:Date.now(),from:s0,to:a.sev,n:t.n,first:t.first})}
 return out;
};

/* ---------- textos do coach ---------- */
LAL.planIntro=function(){
 const st=state();if(!st)return null;
 if(!st.ids.length)return{mood:'orgulho',t:st.A.length<10?`Com ${st.A.length} partidas analisadas ainda não dá para apontar prioridades com segurança. Hoje o treino mistura as posições mais recentes.`:'Nenhuma área está fora da referência da sua faixa. O treino de hoje mantém o que você já faz bem.'};
 if(!st.focus)return{mood:'apresenta',short:'Hoje: revisão geral',t:'Domingo é dia de revisão: as posições que voltam hoje são das três áreas do seu ciclo e as que você errou na semana.'};
 const a=st.byK(st.focus);const d=drillOf(st.focus);const L=level(st.focus);
 return{mood:'apresenta',short:`Foco de hoje: ${AREA_TXT[st.focus]}`,t:`Hoje vamos trabalhar ${AREA_TXT[st.focus]} porque ${reason(a)}.${d?` Exercício principal: ${d.n.toLowerCase()}.`:''}${L.t.n>=8?` Nível ${LVN[L.lv]}, pelo seu acerto de primeira na área (${fmt(L.t.first*100)}%).`:''}`,tip:d&&d.q};
};

/* ---------- painel de progresso ---------- */
const WK=['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'];
const wk0=t=>{const d=new Date(t);d.setHours(0,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7));return d.getTime()};
function recurring(k,A){/* erros da área nas partidas dos últimos 14 dias contra os 14 anteriores */
 const now=Date.now();const T=LAL.AREA_TAGS[k]||[],ph=LAL.AREA_PH[k];
 const c=(a,b)=>A.filter(x=>now-x.g.ts>=a&&now-x.g.ts<b).reduce((s,x)=>s+x.a.sum.errs.filter(o=>ph?o.ph===ph&&(o.cls==='b'||o.cls==='m'):o.tags.some(t=>T.includes(t))).length,0);
 return{now:c(0,14*864e5),prev:c(14*864e5,28*864e5)};
}
LAL.planPanel=function(){
 const st=state();if(!st)return '';const now=Date.now();const w0=wk0(now);
 const week=WK.map((d,i)=>{const t=w0+i*864e5;const k=st.pat[i]<0?null:st.ids[st.pat[i]%Math.max(1,st.ids.length)];const L=S.log[day(t)];
  return `<div role="listitem" class="pw-d${i===st.dow?' on':''}${L&&L.n?' done':''}"><span class="sm">${d}</span><b>${k?esc(AREA_NAME[k].split(' ')[0]):'Revisão'}</b><i role="img" aria-label="${L&&L.n?L.n+' exercícios':'sem treino'}">${L&&L.n?ico('check','',12):''}</i></div>`}).join('');
 const cards=st.ids.map((k,i)=>{const a=st.byK(k);const m=LAL.mastery(areaTest(k));const tw=trainIn(k,w0),tp=trainIn(k,w0-7*864e5,w0);const r=recurring(k,st.A);const d=drillOf(k);const s0=S.cycle&&S.cycle.sev&&S.cycle.sev[k];
  const evo=tw.first!=null&&tp.first!=null?Math.round((tw.first-tp.first)*100):null;
  return `<div class="pca${k===st.focus?' focus':''}"><div class="pca-h"><span class="st">${i+1}</span><b>${esc(AREA_NAME[k])}</b>${k===st.focus?'<span class="lvl b">foco de hoje</span>':''}</div>
  <div class="pca-m"><span class="num">${a&&a.ok?esc(a.fmt(a.v)):'–'}</span><span class="sm faint">${a?'referência: '+esc(a.ref):''}</span></div>
  <dl class="pca-l"><div><dt>Domínio</dt><dd>${m.level?`<span class="lvl ${m.lc}">${m.level}</span>`:`<span class="faint">${m.att} de 5 tentativas</span>`}</dd></div>
  <div><dt>Nesta semana</dt><dd>${tw.n} exercício${tw.n===1?'':'s'}${tw.first!=null?` · ${fmt(tw.first*100)}% de primeira`:''}${evo!=null?` <span class="${evo>=0?'win':'loss'}">${evo>=0?'+':''}${evo}</span>`:''}</dd></div>
  <div><dt>Erros nas partidas</dt><dd>${r.now} nos últimos 14 dias${r.prev||r.now?` <span class="faint">(${r.prev} antes)</span>`:''}</dd></div>
  ${s0!=null&&a&&a.ok?`<div><dt>Gravidade</dt><dd>${fmt(s0*100)} → ${fmt(a.sev*100)} <span class="faint">desde ${fdate(S.cycle.at)}</span></dd></div>`:''}
  <div><dt>Próximo</dt><dd>${d?esc(d.n):'Finais na academia'}</dd></div></dl></div>`}).join('');
 const strong=st.L.filter(a=>a.ok&&a.sev<.15).map(a=>a.n);const low=st.L.filter(a=>!a.ok).map(a=>`${a.n} (${a.n0} de ${a.min} ${a.unit})`);
 const grad=(S.cycle&&S.cycle.grad||[]).slice(-3);
 const intro=LAL.planIntro();
 return `<section class="plan" aria-label="Seu plano de treino">
 ${intro?LAL.coach(intro.mood,intro.t,{title:'Plano da semana',size:44}):''}
 ${st.ids.length?`<div class="pw" role="list" aria-label="Foco de cada dia">${week}</div><div class="pcards">${cards}</div>`:''}
 <div class="pnote sm">${strong.length?`<p><b>Pontos fortes:</b> ${strong.map(esc).join(', ')}.</p>`:''}${low.length?`<p class="mut"><b>Ainda sem dados suficientes:</b> ${low.map(esc).join(', ')}. Amostra pequena não vira prioridade.</p>`:''}${grad.length?`<p><b>Melhora comprovada:</b> ${grad.map(g=>`${esc(AREA_NAME[g.k])} (${fdate(g.at)})`).join(', ')}. A área deu lugar à próxima prioridade.</p>`:''}
 <p class="faint">O foco muda a cada dia entre as três áreas do ciclo. Uma área só sai do ciclo com melhora comprovada: 80% de primeira em 15 tentativas e menos erros nas partidas novas.</p></div>
 <a class="btn pri" href="#treino" data-tsub="sessao">${ico('target')}Treino de hoje</a></section>`;
};
Object.assign(LAL,{DRILLS,areaTest,motifOf:mot});
}
