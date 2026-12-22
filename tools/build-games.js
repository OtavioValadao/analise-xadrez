// Gera data/model-games.json: curadoria das partidas-modelo (fase 4 da Academia de Aberturas).
// As partidas (lances e cabeçalhos) vêm da biblioteca data/models.json (fonte CC0, ver README). Aqui só ficam
// as classificações (abertura, tema, dificuldade) e os comentários PRÓPRIOS do aplicativo nos momentos de pausa.
// Nenhum comentário é de livro nem de jogador. js/opening-plans.js valida tudo (lances legais, vez de quem joga, etc.).
const fs=require('fs'),path=require('path');
const G=[];const g=o=>G.push(o);

g({id:'fis60-ua8tte',entry:'italiana',themes:['gambito','desenvolvimento','ataque-ao-rei'],diff:1,
 summary:'Gambito Evans curto: as brancas usam a vantagem de desenvolvimento para atacar com a dama e abrir linhas antes de as pretas rocarem. A partida tem apenas 17 lances.',
 moments:[
 {ply:14,idea:'A dama vai para b3 e ganha vários objetivos de uma vez: ataca o peão de c3 (que as brancas querem recuperar), mira b7 e, atrás do bispo de c4, reforça a pressão sobre f7. É um lance que desenvolve e ameaça ao mesmo tempo.',hint:'Procure um lance que recupere material e ainda crie uma ameaça.',alts:[{san:'Nxc3',why:'Recupera o peão de imediato e desenvolve o cavalo, mas não cria nenhuma ameaça nova: as pretas ganham um tempo para se organizar.'}]},
 {ply:18,idea:'O cavalo salta para d5 e ataca ao mesmo tempo a dama de e7 e o cavalo de f6. Como o cavalo de c3 já está desenvolvido e o peão preto de c não existe mais para o expulsar, a casa d5 é muito forte.',hint:'Uma peça sua pode atacar duas peças pretas de uma vez.'},
 {ply:26,idea:'O peão de h4 ataca a dama preta em g5 e ganha um tempo. Se a dama captura em h4, o bispo de b2 captura em g7 e ataca a torre de h8, aproveitando a grande diagonal aberta.',hint:'A dama preta está em g5: veja o que ataca um peão.'}]});

g({id:'fis60-ajq50k',entry:'italiana',themes:['gambito','ataque-ao-rei','centro'],diff:2,
 summary:'Gambito Evans aceito, com o bispo recuando para e7: o centro se abre cedo, as damas entram no jogo e as brancas mantêm as pretas com o rei no centro.',
 moments:[
 {ply:16,idea:'A dama sai para h5 e ataca três peões de uma vez (f7, h7 e e5). Depois de …g6 ela captura em e5 com ameaças sobre c7, e7 e a torre de h8, ganhando material com tempo.',hint:'Existe um lance de dama que ataca vários peões.'},
 {ply:20,idea:'O bispo vai para a3 e desafia o único bispo preto, em e7. Se as pretas trocarem em a3, o cavalo de b1 retoma e entra em jogo com tempo; se não trocarem, o bispo de e7 fica sob pressão.',hint:'Pense no bispo de casas escuras: onde ele pode apontar para o bispo de e7?'}]});

g({id:'fis60-1w6mpgj',entry:'italiana',themes:['desenvolvimento','peoes'],diff:2,
 summary:'Dois Cavalos com …Na5: as brancas ficam com um peão a mais, retiram o bispo do ataque e reposicionam o cavalo de g5. O estudo mostra como consolidar uma vantagem material pequena.',
 moments:[
 {ply:10,idea:'O cavalo de a5 ameaça capturar o bispo de c4. Bb5+ escapa dando xeque, obriga as pretas a responder e mantém o bispo (e o peão a mais).',hint:'Seu bispo está sob ataque: existe uma saída com xeque?',alts:[{san:'d3',why:'Protege o bispo com um peão, mas as pretas ainda podem trocar o cavalo de a5 pelo bispo, e as brancas ficam com peões dobrados na coluna c.'}]},
 {ply:14,idea:'O peão de c6 ataca o bispo de b5. Be2 recua para uma casa segura, mantém o bispo ativo e preserva o peão extra, sem aceitar complicações.',hint:'Seu bispo está atacado por um peão: onde ele fica seguro?'}]});

g({id:'fis60-esd7te',entry:'siciliana',themes:['roques-opostos','ataque-ao-rei','ruptura'],diff:3,
 summary:'Dragão, Ataque Iugoslavo: as brancas rocam longo e avançam os peões do flanco de rei, enquanto as pretas atacam no flanco de dama. Cada lance é uma corrida.',
 moments:[
 {ply:18,idea:'As brancas retomam em d4 com o bispo, que passa a controlar a grande diagonal e ataca o cavalo de f6 e o peão de a7. É a retomada que mais atividade dá ao bispo.',hint:'Retome com a peça que fica mais ativa na grande diagonal.'},
 {ply:22,idea:'O roque longo põe o rei branco no flanco de dama, enquanto as pretas já rocaram curto: são roques em lados opostos. Cada lado agora pode avançar peões contra o rei do outro sem expor o seu próprio, e quem for mais rápido na corrida ganha.',hint:'Pense no que o roque curto faria com o plano de avançar peões no flanco do rei.'},
 {ply:32,idea:'O peão de h4 abre o caminho para h5 e a coluna h contra o rei preto. Com roques em lados opostos, avançar peões contra o rei adversário é o plano natural, e cada lance deve criar uma ameaça.',hint:'Que peão abre uma coluna contra o rei adversário?'}]});

g({id:'fis60-q21hzs',entry:'siciliana',themes:['peoes','gambito','centro'],diff:3,
 summary:'Najdorf com 6.h3 e …b5: as brancas usam a casa d5 e o ataque ao peão de e4 para criar uma estrutura de peões pretos dobrados e jogar contra ela.',
 moments:[
 {ply:12,idea:'O cavalo vai a d5 sem que um peão preto o controle (não há mais peão preto em c e o peão de e ainda está em e7) e ataca o cavalo de f6 e o peão de e7. A troca em f6 dobra os peões das pretas.',hint:'Existe uma casa central que nenhum peão preto controla.'},
 {ply:16,idea:'O peão de c4 ataca o peão de b5 e abre a posição do bispo. Depois de …bxc4 e Bxc4, as brancas oferecem o peão de e4 em troca de desenvolvimento e iniciativa, contra uma estrutura preta já fragilizada.',hint:'Como atacar o peão que as pretas avançaram em b5?'}]});

g({id:'fis60-emu45i',entry:'siciliana',themes:['contrajogo','peoes'],diff:3,
 summary:'Najdorf com …e5 e …Be6, visto do lado das pretas: Fischer cobre d5 com o bispo e depois o leva a c4 para trocar o bispo branco que defende o rei.',
 moments:[
 {ply:13,idea:'O bispo vai para e6 e cobre a casa d5, o grande ponto fraco da estrutura com …e5 e …d6. Ao mesmo tempo, prepara o roque curto e as trocas na casa d5.',hint:'Qual peça ajuda a cobrir a casa d5?'},
 {ply:19,idea:'Com o peão de f5 atacando o bispo de e6, as pretas o levam a c4, de onde ele ataca o bispo de e2 e o cavalo de b3. Trocar o bispo branco que defende o flanco de rei é uma forma de enfraquecer o ataque das brancas.',hint:'Seu bispo está atacado por um peão: existe uma casa onde ele ataca duas peças?'}]});

g({id:'fis60-r0pjo0',entry:'siciliana',themes:['ataque-ao-rei','centro'],diff:2,
 summary:'Dragão Acelerado em versão aguda: em vez de manter o bloqueio, as brancas avançam f4 e g4 e usam a vantagem de espaço no flanco do rei.',
 moments:[
 {ply:14,idea:'O peão de f4 ganha espaço no flanco de rei e prepara o avanço do peão de g. Fazer isso antes do roque longo mostra a intenção de atacar com peões no lado em que as pretas já estão rocadas.',hint:'Qual peão abre espaço no flanco de rei das pretas?'},
 {ply:18,idea:'O peão de g4 continua o avanço de peões: ganha espaço, prepara f5 e g5 e limita as peças pretas no flanco de rei. Na partida, as pretas respondem com o contra-ataque central …d5.',hint:'Que peão continua o avanço no flanco de rei?'}]});

g({id:'fis60-1dp218t',entry:'india-do-rei',themes:['ruptura','contrajogo'],diff:3,
 summary:'Índia do Rei, variante Petrosian, vista pelas pretas: Fischer pergunta ao bispo com …h6 e depois ganha espaço no flanco de rei com …f5.',
 moments:[
 {ply:15,idea:'O peão de h6 pergunta ao bispo de g5 onde ele quer ficar. Se ele recuar para h4, fica exposto à ruptura …g5; se trocar em f6, as pretas ficam com o par de bispos.',hint:'Que lance faz o bispo de g5 decidir?'},
 {ply:41,idea:'O avanço …f5 é a ruptura característica das pretas: abre a coluna f e a posição no flanco de rei, onde as pretas têm mais peças, e questiona o peão de e4 e o de g4.',hint:'Qual é a ruptura típica das pretas nesta estrutura?'}]});

g({id:'tal-1mk3uw',entry:'india-do-rei',themes:['ruptura','peoes'],diff:3,
 summary:'Mesma variante Petrosian, agora vista pelas brancas (Tal): em vez de atacar o rei, as brancas jogam no flanco de dama com b4 e c5 enquanto as pretas atacam com …f5.',
 moments:[
 {ply:22,idea:'O peão de b4 inicia o plano das brancas no flanco de dama: ganha espaço e prepara c5 para abrir colunas. É a resposta natural à estrutura fechada de peões no centro.',hint:'Em qual flanco as brancas têm espaço quando o centro está fechado?'},
 {ply:30,idea:'O peão de c5 é a ruptura que as brancas prepararam: ataca o peão de d6 e abre linhas no flanco de dama. Se as pretas aceitarem, o jogo se abre onde as brancas estão mais fortes.',hint:'Qual é a ruptura das brancas no flanco de dama?'}]});

g({id:'fis60-mnldt7',entry:'india-do-rei',themes:['centro','ruptura'],diff:2,
 summary:'Ataque dos Quatro Peões (por outra ordem de lances), visto pelas pretas: Fischer ataca o centro branco com …c5 e depois abre o jogo com …e4.',
 moments:[
 {ply:13,idea:'O peão de c5 ataca o centro branco logo em seguida. Quando as brancas têm um centro avançado (peões e5, f4, d4), esperar só deixa que ele cresça: a resposta é atacá-lo na base.',hint:'O centro branco está avançado: onde atacá-lo?'},
 {ply:27,idea:'O peão de e4 ataca o cavalo de f3 e abre a diagonal do bispo de g7 e a coluna e. Com o centro das brancas fragilizado, abrir a posição favorece quem tem as peças melhor colocadas.',hint:'Que peão pode atacar uma peça e abrir a posição ao mesmo tempo?'}]});

g({id:'tal-1b3c4v2',entry:'india-do-rei',themes:['ataque-ao-rei','peoes'],diff:2,
 summary:'Sämisch com roque longo (Tal): com o centro fechado por d5 e c5, as brancas avançam g4 e h4 e levam o bispo para h6 para trocar o defensor do rei.',
 moments:[
 {ply:18,idea:'Com o centro fechado (d5 contra c5 e e5), o espaço disponível está nos flancos. O avanço g4 ganha espaço no flanco de rei e prepara h4–h5 contra o rei preto, rocado exatamente no flanco em que o ataque de peões chega.',hint:'O centro está fechado: onde as brancas têm espaço para avançar?'},
 {ply:24,idea:'O bispo vai para h6 para trocar o bispo de g7, o melhor defensor do rei preto. Sem o bispo, as casas escuras ao redor do rei ficam com menos defesa.',hint:'Qual peça defende as casas escuras ao redor do rei preto?'}]});

fs.writeFileSync(path.join(__dirname,'..','data','model-games.json'),JSON.stringify({schema:1,rev:'2026-12-fase4',
 note:'Curadoria das partidas-modelo. Partidas e cabeçalhos: data/models.json (fonte CC0). Comentários próprios do aplicativo; não são de livros nem dos jogadores.',games:G}));
console.log('partidas:',G.length,'momentos:',G.reduce((s,x)=>s+x.moments.length,0));
