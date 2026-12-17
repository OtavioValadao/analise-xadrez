// Interface: larguras 320/360/390/430/768 e desktop, claro/escuro, paisagem, teclado virtual (aproximado
// reduzindo a altura da janela), rolagem, áreas seguras (CSS), acessibilidade (axe-core), movimento reduzido
// e tempo de resposta com CPU desacelerada. Tudo em Chromium emulado: não substitui teste em aparelho real.
const {setup,reporter,sleep,onboard}=require('./lib/common.js');const fs=require('fs'),path=require('path');
const ok=reporter('ui');
const SHOTS=path.join(__dirname,'results','shots');fs.mkdirSync(SHOTS,{recursive:true});
(async()=>{
 const E=await setup({port:8794});const {p}=E;
 await onboard(p,E.url,{depth:8});
 const k=await p.evaluate(()=>{const g=LAL.myGames().find(g=>{const a=LAL.S.ana.get(g.key);return a&&a.sum.errs.length>2});return LAL.keyOf(g.key)+'/'+LAL.S.ana.get(g.key).sum.errs[1].i});
 const go=(v,sub)=>p.evaluate(([v,s])=>{if(s){if(v==='treino'){LAL.S.ui.tsub=s;LAL.resetTrainer()}else LAL.S.ui.psub=s}location.hash=v;LAL.render()},[v,sub]);
 const VIEWS=[['painel'],['partidas'],['analise'],['treino','sessao'],['treino','livre'],['treino','derrotas'],['treino','revisao'],['treino','finais'],['treino','mestres'],['plano','resumo'],['plano','diagnostico'],['plano','diario'],['plano','plano'],['partida/'+k]];
 const SIZES=[[320,640],[360,740],[390,844],[430,932],[768,1024],[1366,900],[844,390],[740,360]];
 let over=[],overlap=[],mesa=[];
 for(const [w,h] of SIZES){await p.setViewportSize({width:w,height:h});
  for(const th of (w===390||w===1366)?['light','dark']:['light']){await p.evaluate(t=>LAL.setTheme(t),th);
   for(const [v,s] of VIEWS){await go(v,s);await sleep(220);
    const o=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);if(o>0){const who=await p.evaluate(()=>{let w=null,m=innerWidth;for(const e of document.querySelectorAll('body *')){const r=e.getBoundingClientRect();if(r.right>m+.5&&r.width>0){m=r.right;w=e.tagName+'.'+[...e.classList].join('.')+'#'+e.id}}return w});over.push(`${w}x${h} ${v}/${s||''}: +${o}px (${who})`)}
    if(v.startsWith('partida')||(v==='treino'&&s==='sessao')){
     /* controles fixos não podem cobrir o tabuleiro: a barra inferior começa abaixo do tabuleiro quando a página está no topo */
     const ov=await p.evaluate(()=>{const b=document.querySelector('#bd .cb,#tbd .cb');const n=document.querySelector('.bnav');if(!b||!n||getComputedStyle(n).display==='none')return 0;window.scrollTo(0,0);const B=b.getBoundingClientRect(),N=n.getBoundingClientRect();return Math.max(0,B.bottom-N.top)});
     if(ov>0)overlap.push(`${w}x${h} ${v}: ${Math.round(ov)}px`);
     /* mesa: casas quadradas, tabuleiro inteiro na tela e controles da etapa alcançáveis sem rolar (retrato) */
     const ms=await p.evaluate(()=>{const b=document.querySelector('#bd .cb,#tbd .cb');if(!b)return null;window.scrollTo(0,0);/* deitado: o app rola até a área de estudo ao abrir */if(innerWidth>innerHeight&&innerHeight<=520)document.querySelector('.vw,.mesa').scrollIntoView({block:'start'});const B=b.getBoundingClientRect();const q=b.querySelector('.cb-sq');const Q=q&&q.getBoundingClientRect();
      const n=document.querySelector('.bnav');const lim=n&&getComputedStyle(n).display!=='none'?n.getBoundingClientRect().top:innerHeight;
      const c=document.querySelector('#tctl:not(:empty),.navbar');const C=c&&c.getBoundingClientRect();
      return {sq:Q?Math.abs(Q.width-Q.height):9,in:B.left>=-.5&&B.right<=innerWidth+.5&&B.top>=-.5&&B.bottom<=lim+.5,ctl:C?C.bottom<=lim+.5:true,top:getComputedStyle(document.querySelector('.top')).display}});
     if(ms&&(ms.sq>1||!ms.in||(h>w&&!ms.ctl)))mesa.push(`${w}x${h} ${v}: ${JSON.stringify(ms)}`);
     await p.screenshot({path:path.join(SHOTS,`${w}x${h}_${th}_${v.split('/')[0]}.png`)})}
   }}}
 await p.evaluate(()=>LAL.setTheme('light'));
 ok('sem rolagem horizontal em 320/360/390/430/768/desktop e deitado, claro e escuro',!over.length,over.slice(0,6).join('; '));
 ok('barra inferior não cobre o tabuleiro (página no topo)',!overlap.length,overlap.slice(0,6).join('; '));
 ok('mesa: casas quadradas, tabuleiro inteiro visível e controles alcançáveis sem rolar (320 a 430, deitado)',!mesa.length,mesa.slice(0,6).join('; '));

 /* celular: tabuleiro grande e navegação alcançável sem rolar */
 await p.setViewportSize({width:390,height:844});await go('partida/'+k);await sleep(500);
 const m=await p.evaluate(()=>{const b=document.querySelector('#bd .cb').getBoundingClientRect();const n=document.querySelector('.navbar').getBoundingClientRect();return {bw:b.width,nb:n.bottom,vh:innerHeight}});
 ok('390 px: tabuleiro ocupa quase toda a largura',m.bw>=340,`${Math.round(m.bw)} px`);
 ok('390 px: navegação visível sem rolar',m.nb<=m.vh,`fim da navegação em ${Math.round(m.nb)} de ${m.vh}`);
 const cl=await p.evaluate(()=>{const n=document.querySelector('#mvnote');return {clamp:n.classList.contains('clamp'),btn:!document.querySelector('#mvmore').hidden}});
 if(cl.btn){await p.click('#mvmore');await sleep(100)}
 ok('390 px: explicação começa resumida e abre com um toque',!cl.btn||await p.evaluate(()=>document.querySelector('#mvnote').classList.contains('open')),JSON.stringify(cl));
 /* modos do visualizador: análise livre, melhor linha (motor) e volta */
 await p.click('[data-vmode=line]');await p.waitForFunction(()=>LAL.S.view.bl&&(LAL.S.view.bl.line.length||LAL.S.view.bl.err),null,{timeout:40000});
 const bl0=await p.evaluate(()=>({n:LAL.S.view.bl.line.length,i:LAL.S.view.bl.i,sel:document.querySelector('[data-vmode=line]').getAttribute('aria-selected')}));
 await p.click('[data-nv=next]');await sleep(200);const bl1=await p.evaluate(()=>({i:LAL.S.view.bl.i,note:document.querySelector('#mvnote').textContent}));
 const ply1=await p.evaluate(()=>LAL.S.view.ply);await p.click('[data-vmode=free]');await sleep(200);
 const fr=await p.evaluate(()=>({bl:LAL.S.view.bl,ply:LAL.S.view.ply,sel:document.querySelector('[data-vmode=free]').getAttribute('aria-selected')}));
 ok('visualizador: "Melhor linha" percorre a sugestão do motor lance a lance e "Análise livre" volta à partida no mesmo ponto',bl0.n>0&&bl0.i===0&&bl0.sel==='true'&&bl1.i===1&&/Melhor linha/.test(bl1.note)&&!fr.bl&&fr.ply===ply1&&fr.sel==='true',JSON.stringify({bl0,bl1:bl1.i,fr:fr.sel}));
 ok('visualizador: barra superior recolhida e cabeçalho compacto no celular',await p.evaluate(()=>getComputedStyle(document.querySelector('.top')).display==='none'&&document.querySelector('.vhd').getBoundingClientRect().height<70));
 /* áreas seguras declaradas */
 const css=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
 ok('áreas seguras: viewport-fit=cover e env(safe-area-inset-*) no CSS',/viewport-fit=cover/.test(css)&&(css.match(/safe-area-inset/g)||[]).length>=3);

 /* teclado virtual aberto (aproximação: altura da janela reduzida para 390x450 com o campo focado) */
 await go('treino','sessao');await sleep(400);const sk=await p.$('[data-tr=skipq]');if(sk){await sk.click();await sleep(100)}
 await p.setViewportSize({width:390,height:450});await p.focus('#tmvI').catch(()=>{});await sleep(200);
 const kb=await p.evaluate(()=>{const i=document.querySelector('#tmvI');if(!i)return null;i.scrollIntoView({block:'center'});const r=i.getBoundingClientRect();return {top:r.top,bottom:r.bottom,vh:innerHeight,ov:document.documentElement.scrollWidth-innerWidth}});
 ok('teclado virtual (aproximado): campo de lance continua visível e sem rolagem lateral',kb&&kb.bottom<=kb.vh&&kb.top>=0&&kb.ov<=0,JSON.stringify(kb));
 await p.screenshot({path:path.join(SHOTS,'teclado_390x450.png')});

 /* acessibilidade com axe-core (regras WCAG A/AA) nas telas principais */
 await p.setViewportSize({width:1280,height:860});const axe=fs.readFileSync(require.resolve('axe-core/axe.min.js'),'utf8');
 const viol={};for(const [v,s] of [['painel'],['partida/'+k],['treino','sessao'],['plano','plano'],['treino','derrotas']]){await go(v,s);await sleep(400);await p.evaluate(axe);
  const r=await p.evaluate(async()=>{const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa']},resultTypes:['violations']});return r.violations.map(x=>({id:x.id,impact:x.impact,n:x.nodes.length,ex:x.nodes[0]&&x.nodes[0].target.join(' '),nodes:x.nodes.slice(0,40).map(n=>n.target.join(' ')+' :: '+(n.any[0]&&n.any[0].message||''))}))});
  viol[v+(s?'/'+s:'')]=r}
 const serious=Object.entries(viol).flatMap(([v,L])=>L.filter(x=>x.impact==='critical'||x.impact==='serious').map(x=>`${v}: ${x.id} (${x.n}) ${x.ex}`));
 fs.writeFileSync(path.join(__dirname,'results','axe.json'),JSON.stringify(viol,null,1));
 ok('acessibilidade (axe-core, WCAG A/AA): sem violações críticas ou sérias',!serious.length,serious.slice(0,5).join(' | '));
 /* leitor de tela: regiões e rótulos essenciais */
 await go('partida/'+k);await sleep(400);
 const sr=await p.evaluate(()=>({live:!!document.querySelector('#mvnote[aria-live]'),nav:!!document.querySelector('.navbar[aria-label]'),btn:[...document.querySelectorAll('.navbar button')].every(b=>b.getAttribute('aria-label')),board:!!document.querySelector('#bd .cb[aria-label]')}));
 ok('leitor de tela: explicação em região viva, navegação e tabuleiro rotulados',Object.values(sr).every(Boolean),JSON.stringify(sr));
 /* navegação só com teclado no visualizador */
 const ply0=await p.evaluate(()=>LAL.S.view.ply);await p.focus('[data-nv=next]');await p.keyboard.press('ArrowRight');await p.keyboard.press('ArrowRight');await sleep(150);
 ok('teclado: setas avançam os lances no visualizador',await p.evaluate(()=>LAL.S.view.ply)===ply0+2);

 /* movimento reduzido */
 await p.emulateMedia({reducedMotion:'reduce'});await go('partida/'+k);await sleep(300);await p.click('[data-nv=next]');await sleep(50);
 ok('movimento reduzido: tabuleiro sem transição',await p.evaluate(()=>{const e=document.querySelector('#bd .pc');return getComputedStyle(e).transitionDuration.split(',').every(x=>parseFloat(x)===0)}));
 await p.emulateMedia({reducedMotion:'no-preference'});

 /* tempo de resposta da navegação com CPU 4x mais lenta (emulação) */
 const cdp=await p.context().newCDPSession(p);await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
 await p.setViewportSize({width:390,height:844});await go('partida/'+k);await sleep(600);
 /* medido dentro da página: do clique até o próximo quadro pintado, sem a ida e volta do Playwright */
 const t=await p.evaluate(async()=>{const b=document.querySelector('[data-nv=next]');const r=[];for(let i=0;i<15;i++){const a=performance.now();b.click();await new Promise(z=>requestAnimationFrame(()=>requestAnimationFrame(z)));r.push(performance.now()-a);await new Promise(z=>setTimeout(z,60))}return r.sort((a,b)=>a-b)});
 const med=t[7];
 ok('CPU 4x mais lenta: toque em "próximo lance" até o quadro pintado em menos de 100 ms (mediana)',med<100,`mediana ${med.toFixed(0)} ms · pior ${t[14].toFixed(0)} ms (emulação do Chrome, não é aparelho real)`);
 await cdp.send('Emulation.setCPUThrottlingRate',{rate:1});
 ok('sem erros de console',!E.errs.length,E.errs.slice(0,3).join(' | '));
 const f=ok.done();await E.close();process.exit(f?1:0);
})().catch(e=>{console.log('ERRO',e);process.exit(1)});
