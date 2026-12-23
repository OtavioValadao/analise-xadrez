// Gera data/opening-errors.json: um erro estratégico típico por estação de plano e por cor (fase 5, exercício “reconhecer um erro estratégico”).
// Texto próprio do aplicativo, no mesmo estilo curto das ideias que ajudam o plano; cada erro é o oposto de algo que a própria estação já ensina.
// js/opening-adaptive.js (checkErrors) confere que toda estação existe e que os textos estão completos.
const fs=require('fs'),path=require('path');
const E={
 'it-giuoco':{w:['Atacar f7 com dama e cavalo antes de terminar o desenvolvimento','Sem as outras peças em jogo o ataque é repelido com …d6 e …Nf6, e a dama perde tempo.'],
  b:['Demorar para rocar com o bispo de c4 apontando para f7','Com o rei no centro, o ataque a f7 e a ruptura d4 ficam muito mais perigosos.']},
 'it-pianissimo':{w:['Avançar d4 antes do roque e de Re1 e Nbd2','Sem preparação a ruptura apenas troca peões e deixa o centro branco sem apoio.'],
  b:['Avançar …d5 antes de terminar o desenvolvimento e rocar','Abrir o centro com o rei ainda em e8 favorece quem está mais bem desenvolvido.']},
 'it-central':{w:['Responder ao xeque com Kf1 e perder o direito de rocar','O rei em f1 atrasa o desenvolvimento e desperdiça o centro; Bd2 ou Nc3 mantêm o roque.'],
  b:['Perder tempo capturando peões em vez de contestar o centro com …d5','O centro branco só é perigoso se as pretas demorarem a atacá-lo.']},
 'it-evans':{w:['Aceitar trocas de damas cedo e abandonar a iniciativa','O gambito só se justifica enquanto as brancas mantêm o ataque; sem iniciativa, o peão a menos pesa.'],
  b:['Guardar o peão a qualquer custo e atrasar o desenvolvimento','Com um peão a mais, devolver material no momento certo vale mais do que ficar atrasado.']},
 'it-polerio':{w:['Perseguir f7 de novo sem consolidar o peão extra','As pretas ganham tempos com …h6 e …e4; consolidar vem antes de atacar.'],
  b:['Aceitar trocas simplificadoras e ficar apenas com um peão a menos','A compensação das pretas é atividade e o par de bispos; trocas dissolvem essa compensação.']},
 'si-aberta':{w:['Atacar o rei sem terminar o desenvolvimento e sem rocar','Sem base, o ataque é parado por …d5 e pelo contrajogo na coluna c.'],
  b:['Ignorar a coluna c e jogar só na defesa','O contrajogo na coluna c e no flanco de dama é a principal arma das pretas.']},
 'si-najdorf-e5':{w:['Avançar g4–g5 sem preparar f3, Qd2 e o roque longo','A ruptura de peões só funciona com o rei seguro e as peças já em suas casas.'],
  b:['Deixar d5 sem cobertura enquanto joga no outro flanco','Um cavalo branco em d5 fica forte e prende as peças pretas.']},
 'si-dragao-iugoslavo':{w:['Rocar curto e jogar passivamente com roques opostos','Quem hesita perde a corrida: o plano é abrir a coluna h com h4–h5.'],
  b:['Defender passivamente em vez de abrir a coluna c e contra-atacar','Com roques opostos, a defesa pura costuma chegar tarde; o contrajogo tem de ser rápido.']},
 'si-sveshnikov':{w:['Esquecer a casa d5 e não levar um cavalo para lá','O buraco só rende se as brancas ocuparem d5 e trocarem o defensor de f6.'],
  b:['Aceitar um cavalo em d5 sem trocá-lo nem criar contrajogo','A fraqueza de d5 só é compensada pela atividade de …f5 e …b5.']},
 'si-maroczy':{w:['Desfazer o bloqueio c4–e4 sem necessidade','Sem o bloqueio, d5 e b5 deixam de ser controladas e as pretas se libertam.'],
  b:['Avançar …d5 ou …b5 sem preparação','Com c4 e e4 controlando as casas, a ruptura precipitada deixa peças pretas sem apoio.']},
 'si-acelerado-aberto':{w:['Avançar f4 e g4 sem atender à ruptura central …d5','Se o centro se abre antes do fim do avanço, os peões avançados viram alvos.'],
  b:['Evitar …d5 e ficar sem espaço enquanto os peões brancos avançam','A ruptura central é a resposta natural ao avanço de peões no flanco do rei.']},
 'ki-centro':{w:['Trocar o peão central em e5 sem objetivo','Entregar o espaço no centro sem receber nada em troca desfaz a vantagem do centro amplo.'],
  b:['Esperar passivamente sem atacar o centro com …e5 ou …c5','O centro branco é forte e precisa ser contestado; esperar deixa só o espaço para as brancas.']},
 'ki-mdp-d5':{w:['Atrasar c5 e b4 para defender passivamente','Com o centro fechado, a velocidade do plano no flanco de dama decide a corrida.'],
  b:['Atrasar …f5 e jogar no flanco de dama, onde as brancas têm mais espaço','O plano das pretas é o ataque de peões no flanco do rei; jogar no outro lado dá a iniciativa às brancas.']},
 'ki-mdp-f5':{w:['Ignorar …f4 e …g5 e jogar só no flanco de dama sem defesa','O ataque de peões preto chega antes; é preciso decidir entre f3 e a ruptura c5.'],
  b:['Parar o ataque de peões depois de …f4, sem …g5 e …Ng6','O avanço só rende se for sustentado; sem apoio, o peão de f4 vira alvo.']},
 'ki-samisch':{w:['Avançar g4 e h4 antes de colocar o bispo em e3 e a dama em d2','O ataque precisa das peças em suas casas; peões sozinhos enfraquecem o próprio rei.'],
  b:['Demorar a contestar o centro com …e5 ou …c5','O ataque branco é lento mas forte; sem contrajogo a tempo, as brancas completam o plano.']},
 'ki-fianchetto':{w:['Trocar o bispo de g2 e abrir mão do fianchetto sem necessidade','O bispo na grande diagonal é a base da estratégia; trocá-lo sem motivo enfraquece a posição.'],
  b:['Jogar …exd4 cedo, sem apoio, entregando o centro','Manter a tensão é parte do plano; resolver o centro cedo dá espaço às brancas.']},
 'ki-quatro-peoes-e5':{w:['Avançar mais peões sem terminar o desenvolvimento nem proteger d4','O centro avançado só vale se for protegido; peças atrasadas o transformam em alvo.'],
  b:['Não atacar a base do centro com …c5','Se as pretas demoram, as brancas completam o desenvolvimento e o centro fica difícil de atacar.']}
};
const out={};for(const [id,v] of Object.entries(E))out[id]={w:{t:v.w[0],why:v.w[1]},b:{t:v.b[0],why:v.b[1]}};
fs.writeFileSync(path.join(__dirname,'..','data','opening-errors.json'),JSON.stringify({schema:1,rev:'2026-12-fase5',note:'Erros estratégicos típicos por estação de plano e cor. Texto próprio do aplicativo; não é de livro nem de jogador.',stations:out}));
console.log('estações com erros:',Object.keys(out).length);
