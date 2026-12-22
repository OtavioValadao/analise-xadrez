# Lance a Lance

Aplicativo web que busca automaticamente as partidas de um usuário pela API pública de partidas,
analisa cada lance com o Stockfish no próprio navegador e transforma os erros em treino.

**Site:** https://otaviovaladao.github.io/analise-xadrez/ (também aceita `?u=usuario`)

## V3.9.0: Academia de Aberturas (fase 4: planos estratégicos e partidas-modelo)

- **Planos por posição** (`data/opening-plans.json`, 17 “estações”, gerado por `tools/build-plans.js`, validado em `js/opening-plans.js`): cada estação está presa a uma posição-âncora e vale para ela e para as seguintes na mesma linha, **inclusive quando se chega por outra ordem de lances** (transposição). Traz estrutura de peões, casas importantes (destacáveis no tabuleiro), peças a trocar ou preservar, rupturas de peões, ataques típicos, transição para o meio-jogo e, **para as brancas e para as pretas**: o que querem alcançar, por que faz sentido, movimentos que ajudam, o que o adversário faz para dificultar e um **exemplo de execução** (a árvore percorre os lances de exemplo). O painel aparece na árvore de variantes (Treino › Aberturas) e no estudo das partidas. O nível Iniciante/Intermediário/Avançado muda a profundidade (iniciante: estrutura, casas, objetivo e motivo; intermediário: + movimentos, resposta do adversário, trocas e rupturas; avançado: + ataques, transição e notas).
- **Validação das estações**: o app só carrega uma estação se, no chess.js, o caminho é legal, as peças e colunas citadas estão na posição, cada ruptura marcada “agora” é um lance legal, os lances de exemplo são legais e todos os textos obrigatórios existem; uma estação inválida é descartada e listada em `errors` (testado).
- **Partidas-modelo** (`data/model-games.json`, gerado por `tools/build-games.js`): curadoria de 11 partidas **da biblioteca que já existia** (`data/models.json`), com abertura, variante (calculada pelas posições da partida, não escrita à mão), jogadores, época, tema estratégico, dificuldade (Fácil de seguir / Intermediária / Avançada), resumo e 2 a 3 **momentos de pausa** por partida. Coleção em Treino › Aberturas › “Partidas-modelo”, com filtros por abertura, variante, jogador, época, tema e dificuldade; cada entrada de abertura lista também as suas partidas.
- **Estudo guiado**: em “Acompanhar” a partida avança lance a lance, com o lance por extenso, o plano da posição e o anúncio do próximo momento importante. Em “Estudo guiado” a partida **para** nos momentos importantes e pergunta “O que você jogaria?” (dica opcional; o plano não é mostrado antes da resposta). Depois da sua jogada o app diz se foi **igual ao lance da partida**, **uma alternativa que consideramos** ou **diferente** (diferente não é chamado de erro), mostra a ideia do lance da partida, o que ele faz no tabuleiro (calculado), as alternativas relevantes, o plano e a posição depois do seu lance, e oferece a comparação opcional com o motor (a mesma de Treino › Mestres). O progresso (pausas e acertos por partida) fica **por usuário** (`S.acab.gm`).
- **Origem, atribuição e direitos**: lances e cabeçalhos vêm de `brianerdelyi/ChessPGN` (CC0 1.0, revisão `d5931a52bb67`, coletada em 2026-12-17), dos livros *My 60 Memorable Games* (Fischer) e *The Life and Games of Mikhail Tal*; a fonte, a licença, a revisão e o livro aparecem na coleção e em cada partida. **Nenhum comentário de livro é usado.** Todos os textos de plano e todas as ideias dos momentos são **comentários próprios do aplicativo**, rotulados assim na tela; não são de grandes mestres, nem de livros, nem dos jogadores, e as afirmações sobre o tabuleiro (ataques, casas, colunas) foram conferidas por cálculo. Há um teste que garante que o JSON da curadoria não contém lances nem cabeçalhos.

**Cobertura de conteúdo (documentada):**

| Abertura | Estações de plano (brancas e pretas em todas) | Partidas-modelo | Momentos de pausa |
|---|---|---|---|
| Italiana | 5: Giuoco Piano, Pianissimo, Ataque Central, Gambito Evans, Dois Cavalos/Polerio | 3 | 7 |
| Siciliana | 6: Aberta (posição de partida), Najdorf …e5, Dragão Iugoslavo, Sveshnikov, Maróczy, Dragão Acelerado sem bloqueio | 4 | 9 |
| Índia do Rei | 6: centro clássico, Mar del Plata (antes e depois de …f5), Sämisch, fianchetto, Quatro Peões | 4 | 8 |
| **Total** | **17 estações · 34 planos (17 × 2 cores)** | **11** | **24** |

Por posição, cada abertura tem estações cobrindo desde os primeiros lances até estruturas de meio-jogo (do 3º ao 10º lance, 6 a 20 meios-lances); depois da última estação o painel informa a distância até ela, em vez de inventar um plano novo.

**Limitações da fase 4 (honestas):**
- **Nenhuma fonte de PGN nova**: o único repositório CC0 encontrado só contém os dois livros já usados, então as partidas-modelo são uma **curadoria das 151 partidas existentes**, não uma biblioteca ampliada. A Italiana tem só 3 partidas (a biblioteca não tem mais).
- As 17 estações cobrem posições-chave, não todas as variantes: fora delas o painel diz que não há plano cadastrado. Alguns ramos (por exemplo, Siciliana Scheveningen, Índia do Rei Fianchetto com …c5) não têm plano próprio.
- Os planos são texto editorial de apoio ao estudo: não são avaliações de motor nem a opinião de um grande mestre. Nas pausas **não há motor**; a comparação com o motor é opcional e só depois da resposta.
- Em cada pausa o app compara o seu lance só com o lance da partida e com as alternativas da curadoria: outro lance pode ser igualmente bom, e o app avisa isso.
- Nenhuma tela de partidas-modelo foi testada em leitor de tela real; só os rótulos e a ausência de rolagem horizontal no celular.

## V3.8.0: Academia de Aberturas (fase 3: árvore de variantes e treino de respostas)

Em Treino › Aberturas › (abertura) › **Árvore de variantes**, a abertura deixa de ser uma sequência única e vira um conjunto de ramificações.

- **Árvore**: as linhas do catálogo são unidas por **posição**. A identidade de uma posição (`posKey`) inclui peças, lado a jogar, direitos de roque e casa de en passant (esta só conta se a captura for legal). Nome parecido de variante não vale. Tudo é calculado e validado com o chess.js; lance ilegal fica fora da árvore e vira erro de montagem.
- **Explorar**: escolher um ramo, ver no tabuleiro, voltar a qualquer posição do caminho (os pontos de bifurcação ficam marcados), alternar ramos, jogar um lance livre no tabuleiro (fora do banco aparece um aviso, não um erro) e virar o tabuleiro. A explicação da fase 2 aparece para cada lance que a tem.
- **Comparar**: duas respostas lado a lado (ideia, o que o adversário pretende, como continuam), com o **ponto em que se separam** e se voltam à mesma posição; também duas linhas quaisquer do catálogo.
- **Transposições**: `data/opening-orders.json` lista ordens alternativas de lances (validadas); além disso, qualquer lance que chegue a uma posição já conhecida por outro caminho é reconhecido como transposição.
- **Treinar respostas**: o app mostra uma posição em que você joga e você escolhe o lance. São aceitos o principal, as **alternativas** do repertório, **outras ordens de lances**, **transposições** e lances conhecidos da base do Lichess. Um lance legal fora disso **não é tratado como erro**: o feedback explica que é válido, mostra a ideia do lance principal, lista o que o seu lance faz no tabuleiro e avisa de ameaças táticas calculadas (peça que pode ser capturada sem recaptura). Dá para continuar estudando a linha escolhida na árvore. O histórico fica por usuário e por abertura (`S.acab.dr`).

**Limitações do banco de variantes** (documentadas também na tela):
- Cobre só as linhas do catálogo (3 aberturas) e 6 ordens alternativas; a teoria completa não está aqui.
- As continuações da base do Lichess entram por prefixo de lances (até 6 por posição) e **não** reconhecem transposições dentro da própria base; não têm explicação pedagógica nem frequência de jogo (a ordem é pelo número de linhas na base) e os nomes estão em inglês.
- O ramo principal é uma escolha editorial (linha popular mais antiga do catálogo), não uma avaliação.
- Não há motor no treino: a única checagem tática é a captura imediata de uma peça sem recaptura equivalente. Um lance fora do repertório pode ser bom ou ruim; o app só diz que não o conhece.
- “Alternativas equivalentes” são as que estão no catálogo, nas ordens cadastradas ou na base; não é feita uma busca de equivalência estratégica.

## V3.7.0: Academia de Aberturas (fase 2: fundamentos e explicação pedagógica)

Cada lance das linhas principais da Italiana, da Siciliana (até a Najdorf e o Ataque Inglês) e da Índia do Rei tem uma explicação **lance a lance**, em três níveis (Iniciante, Intermediário, Avançado). O nível é gravado por usuário e começa pelo nível de aberturas dele.

- **Painel do lance** (Treino › Aberturas › estudo da linha): *Objetivo* sempre visível; *Ideia estratégica*, *Ameaça ou preparação*, *Riscos*, *O que o adversário pretende* e *Comparar com a resposta do adversário* ficam recolhidos para não carregar a tela. Setas extras mostram as peças adversárias atacadas.
- **Fatos calculados** (casas controladas, peças atacadas e defensores, desenvolvimento, roque, xeque) saem do tabuleiro, não do texto, e aparecem separados do texto editorial.
- **Reproduzir/Pausar a linha**, **Rever este lance**, avançar e voltar. Na entrada da abertura, a seção “Entenda a abertura” traz a visão geral e os planos de cada lado.
- **Qualidade**: `data/opening-lessons.json` é gerado por `tools/build-lessons.js`; `js/opening-lessons.js` valida cada lição com o chess.js e **descarta** a que tiver lance ilegal, nível repetido ou afirmação que não confere (casa atacada, defensores, desenvolvimento, roque, xeque, captura). A chave é posição + lance, então vale para transposições e não é exibida em posição diferente. Sem lição: “A explicação pedagógica deste lance ainda não está disponível.”
- Cobertura atual: linhas principais (40 lições). Variantes laterais mostram a explicação só nos lances que coincidem com as linhas principais.

## V3.6.0: Academia de Aberturas (fase 1: estrutura)
- **Treino › Aberturas**: catálogo global de aberturas e defesas, para estudar mesmo sem nunca ter jogado a linha e
  sem partidas importadas. Não há nova área na navegação principal.
- **Dois lados, sem confusão**: *Jogando de brancas* (aberturas e sistemas que você joga, com as respostas das pretas)
  e *Jogando de pretas* (defesas contra 1.e4, contra 1.d4 e outras estruturas, com as respostas das brancas).
  Aprender uma abertura com um lado e enfrentá-la com o outro são entradas diferentes.
- **Busca e filtros**: nome (português ou inglês, sem acento), código ECO (exato, prefixo ou faixa), lances
  (`e4`, `1.e4 c5`), lado, tipo de ataque e categoria; dentro de cada entrada, linhas populares ou clássicas.
- **Coleção inicial**: Abertura Italiana, Defesa Siciliana e Defesa Índia do Rei, com variantes e subvariantes.
  Acrescentar outras é só editar `data/opening-curriculum.json`; nenhum código muda.
- **Reaproveitamento**: cada linha se liga à posição nomeada da base do Lichess (`data/openings.json`) e abre o estudo
  e o treino de linha que já existiam em `js/openings.js`.
- **Dados separados**: catálogo (`data/opening-curriculum.json`, igual para todos); repertório pessoal (calculado das
  partidas); progresso da Academia (`acab:<usuário>`); histórico de treino de linha (`rep:<usuário>`). Nada do
  catálogo é gravado por usuário, e o progresso de um usuário não aparece para outro.
- Arquivos novos: `js/opening-catalog.js` (catálogo, busca e filtros, sem tela), `js/academy.js` (tela),
  `data/opening-curriculum.json`, `tests/academy.js`.

## V3.5.1: precisão mais fiel nas derrotas
- A precisão estimada fazia uma média simples dos lances. Depois de um erro grave, com a partida já perdida, quase
  todo lance tem queda zero e vale 100%, então a média ficava alta mesmo na derrota.
- Agora: erros graves pesam mais (média ponderada pela volatilidade da posição e média harmônica, como no método
  público do Lichess), e lances com a partida já decidida (chance de vencer até 5% ou a partir de 95%, antes e depois
  do lance) ficam fora da média. Partidas sem erros não mudam.
- As análises salvas são recalculadas ao abrir o app, a partir das avaliações já guardadas: sem motor e sem
  reanálise. O número continua diferente da precisão oficial do site de partidas, cujo método não é público.

## Novidades da V3.5: partidas de referência (núcleo de aprendizado, etapa 3)
- **Treino › Mestres**: 151 partidas de Fischer e Tal, dos livros *My 60 Memorable Games* e *The Life and Games of
  Mikhail Tal*, a partir de uma transcrição em domínio público (brianerdelyi/ChessPGN, CC0). Só lances e cabeçalhos:
  os comentários dos livros não estão no app, e nada é completado (sem ratings ou dados que a fonte não traz).
- **Por que esta partida para você**: mesma variante ou família que você joga (e de que lado), ou chegada ao final
  quando o diagnóstico pede atenção a ele. Sem relação, o app diz isso. Fatos da partida calculados dos lances.
- **Acompanhar e adivinhar**: siga lance a lance, ou tente adivinhar os lances do mestre depois da teoria;
  nas diferenças, compare os dois lances com o motor. Ligado ao estudo da variante e à trilha de finais.

## Novidades da V3.4: aberturas e variantes (núcleo de aprendizado, etapa 2)
- **Repertório por variante** (Análise › Repertório): a variante é reconhecida pela posição alcançada, inclusive
  por transposição, usando a base de aberturas do Lichess (domínio público, CC0). Por cor: partidas, pontos,
  adversários, avaliação ao sair da abertura e onde você saiu da linha. Amostra pequena é sinalizada.
- **Estudo da variante**: a linha no tabuleiro, continuações conhecidas, onde suas partidas saíram da linha (com
  o lance da base e o do motor) e posições das suas partidas nesta abertura para resolver.
- **Treino da linha**: você joga o seu lado, o adversário responde sozinho. Erro volta ao ponto de decisão; depois
  de dois erros, a seta mostra o lance. “Experimentar” testa uma alternativa com o motor e volta ao mesmo ponto.
  Profundidade pelo seu nível de abertura; linha dominada com duas execuções sem erro em dias diferentes.
- Planos típicos por variante ainda não existem: a base tem nomes e lances, e o app não inventa teoria.

## Novidades da V3.3: núcleo de aprendizado (etapa 1)
- **Trilha** (Evolução › Trilha e cartão no Painel): uma prioridade de estudo por vez, com por quê (só com dados
  das suas partidas, ou “fundamento ainda não estudado”), o que muda nas partidas e como praticar; até duas
  prioridades seguintes.
- **Currículo próprio**: 18 conceitos de abertura, meio-jogo e final, com nível indicado, pré-requisitos e
  critério de domínio. Cada conceito em três momentos: Entender, Praticar, Aplicar.
- **Além dos erros**: posições em que o adversário errou e você podia aproveitar, e princípios de abertura
  (desenvolver, rocar), tirados das análises já salvas, sem reanálise.
- **Nível por fase**: o rating é o ponto de partida; precisão na fase e acerto nos exercícios ajustam. Com poucos
  dados numa fase, o app diz isso e oferece um diagnóstico inicial por exercícios.
- **Domínio de verdade**: várias posições, em dias diferentes, com revisão; erros recentes devolvem o tema para
  revisão. Falha do motor não conta. Plano das próximas etapas em `docs/v3.3-nucleo-de-aprendizado.md`.

## Novidades da V3.2.1: Mesa de Aprendizado
- **Tabuleiro, treinador e explicação num só ambiente.** No treino, de cima para baixo: atividade e
  progresso, etapa atual (Observar · Jogar · Entender), objetivo curto, tabuleiro, controles da etapa logo
  abaixo do tabuleiro e o balão do Galope com a orientação. A explicação completa abre em “Por quê?”.
- **Ajuda em sequência**: Pista → Outra pista → Ver solução, com três pontos mostrando em que passo você
  está, no lugar de botões soltos. Pular e “Digitar o lance” ficam no menu “⋯”; Explorar é um modo do
  tabuleiro. Se o motor falhar, “Ver solução” aparece direto.
- **Retorno no próprio tabuleiro**: ✓ na casa certa, ✕ no lance errado, ? na resposta revelada.
  Setas mais finas e translúcidas, para não esconder as peças.
- **Etapa Entender**: avançar a linha (seu lance × melhor ideia) e “Próxima” na mesma linha de controles;
  o treinador diz qual ponto você está treinando, e no review guiado oferece exercícios do mesmo tema.
- **Partida**: cabeçalho compacto e três modos sem misturar: Revisão guiada (você responde nos momentos
  decisivos), Análise livre (como antes) e Melhor linha (a sugestão do motor a partir da posição, lance a
  lance, explicada em palavras).
- **Celular**: a barra superior some enquanto há um exercício ou partida aberta, as abas rolam na
  horizontal, o tabuleiro é limitado pela largura e pela altura da tela, e nada fica fixo sobre o
  conteúdo. Nenhum dado salvo muda de formato e nada é reanalisado.

## Novidades da V3.2
- **Tabuleiro novo**: as peças deslizam (o mesmo elemento vai da casa de origem à de destino), capturas
  esmaecem, roque move rei e torre juntos, promoção com seletor dentro do tabuleiro; toque, arrastar e
  clique, teclado (setas + Enter) e anúncio do lance para leitor de tela. Só muda o que mudou na posição.
  Respeita “reduzir movimento” do sistema e tem opção para desligar animações; três paletas de cores.
- **Explicações em linguagem humana**: o que aconteceu, por que importou, a ameaça, a ideia certa e a lição,
  sem casas nem números do motor no texto principal (ficam em “Detalhes técnicos”). Distingue erro tático,
  peça desprotegida, rei vulnerável, desenvolvimento, oportunidade de ataque, conversão, tempo e outros,
  com frases ajustadas ao rating.
- **Galope, o treinador**: mascote próprio (cabeça de cavalo de xadrez com cachecol), com expressões para
  explicar, comemorar, alertar, incentivar, apresentar e mostrar progresso. Aparece só nos momentos
  importantes; apresentação curta na primeira visita, com “Pular” e “Não mostrar mensagens”.
- **Treino interativo**: contexto da partida → pergunta de observação tocando no tabuleiro (peça em perigo,
  ameaça do adversário, peça indefesa, garfo, cravada, qual peça desenvolver) → lance → avaliação →
  explicação → consequência no tabuleiro (seu lance contra a melhor ideia, lance a lance) → explorar
  livremente com desfazer/refazer → próxima. Opção “Com relógio”.
- **Plano por métrica**: as três áreas do ciclo do diagnóstico viram exercícios concretos (garfos, cravadas,
  ataques descobertos, peças indefesas, mates, roque, defesa, decisões com relógio, finais…), detectados nas
  posições das suas partidas. Um foco por dia (domingo é revisão), cerca de 60% da sessão na área do dia,
  20% nas outras áreas e 20% em revisões. A dificuldade sobe ou desce pelo acerto de primeira na área.
  Uma área sai do ciclo só com melhora comprovada: 80% de primeira em 15 tentativas **e** menos gravidade
  no diagnóstico das partidas novas. O treinador diz por que cada área foi escolhida, e cada exercício
  mostra o seu motivo. Painel em Evolução › Plano.
- **Review guiado**: a partir de qualquer partida analisada ou da lista de derrotas. O treinador apresenta
  os momentos decisivos, pergunta o que você faria antes de mostrar a resposta, compara, explica, aponta o
  padrão, mostra se ele voltou depois e cria exercícios parecidos de outras partidas. A análise livre continua.
- **Interface mais limpa**: no visualizador vêm primeiro tabuleiro, navegação, avaliação e a explicação do
  lance; resumo, lista de lances, gráfico e momentos críticos ficam abaixo, recolhíveis. No celular a
  explicação começa resumida e abre com um toque. Cores revistas para contraste WCAG AA.
- **Correções da auditoria**: 429 longo interrompe tudo e respeita o prazo inteiro; 429 sem `Retry-After`
  não é repetido na hora; erros de perfil e estatísticas propagam; falha do motor no treino não conta como
  erro, deixa avançar e não mexe no domínio nem na repetição espaçada; tarefas de uma sessão de usuário
  antiga conferem a sessão antes de gravar.

## O que faz
- **Sincronização automática** ao abrir, a cada 10 minutos e quando a aba volta ao foco. O mês atual e o
  anterior são consultados de novo conforme o `Cache-Control` da API (entre 10 min e 12 h); meses fechados
  são revalidados raramente (7 a 30 dias, no máximo 2 por vez). Partidas já salvas são atualizadas
  (rating, resultado, precisão oficial) sem nova análise; se o PGN mudar, a partida é reanalisada.
  Erros 5xx são repetidos com espera; um 429 com `Retry-After` curto (até 10 s) é esperado ali mesmo, e um
  mais longo interrompe a sincronização inteira e só tenta de novo no prazo pedido, sem teto artificial
  (sem `Retry-After`, a pausa padrão é de 60 s). Erros do perfil e das estatísticas também interrompem.
  Cada consulta tem tempo limite de 20 s; um mês que falha não é marcado como sincronizado e a
  sincronização com meses pendentes não conta como completa.
- **Troca de usuário segura**: cada troca abre uma nova sessão lógica; consultas, gravações e análises da
  sessão anterior são canceladas e não alteram a tela nem os dados do novo perfil.
- **Análise em segundo plano** com Stockfish 18 lite (WebAssembly), vários motores em paralelo,
  tempo limite por posição e reinício automático do motor. Cada análise guarda versão do esquema,
  motor e profundidade; análises antigas são refeitas sozinhas.
- **Resumo pós-partida**: melhor momento, erro mais caro, o que poderia ter sido feito (com a linha do
  motor), padrão de erro, lição principal e exercícios da própria partida.
- **Treino adaptativo**: sessão diária de até 10 posições (10 a 15 min) priorizada pelo diagnóstico, com
  variedade (no máximo 2 posições por partida, posições repetidas viram um exercício só). Registra acerto
  de primeira, com dica, na segunda tentativa, erro e solução vista, além do tempo de resolução; a
  repetição espaçada usa esse resultado. Falhas do motor não contam como erro do jogador.
  Lance digitado (Cf3, Nf3 ou g1f3), promoção por teclado (D/T/B/C ou q/r/b/n) e cancelável.
- **Critério para lances alternativos**: o motor avalia, na mesma profundidade (14), a posição depois do
  melhor lance e depois do lance jogado. O lance é aceito se a chance de vencer fica a até 5 pontos e o
  resultado esperado não muda (ganhando ≥ 65%, equilibrada, perdendo ≤ 35%). Em exercícios de mate,
  vale qualquer mate forçado no mesmo número de lances. O app mostra os números de cada decisão.
- **Domínio por tema** (Iniciante, Em progresso, Consolidado, Dominado; mínimo de 5 tentativas) e filtro
  de posições difíceis.
- **Revisão de derrotas**: momentos decisivos para resolver antes da solução, motivo da derrota, padrões
  recorrentes (mínimo de 5 derrotas) e se o mesmo erro voltou nas partidas seguintes.
- **Academia de finais**: trilhas de mates básicos, finais de peões e de torre (Lucena e Philidor),
  jogando contra o motor. Cada posição foi conferida com o motor antes de entrar na trilha.
- **Evolução**: próxima atividade recomendada, diagnóstico da semana, metas técnicas por faixa de rating,
  treino semana a semana, plano e recomendações.
- **Diagnóstico inteligente**: oito áreas (segurança do rei, cálculo tático, peças desprotegidas,
  conversão, gestão do tempo, aberturas, meio-jogo, finais), cada uma com métrica, referência da faixa,
  gravidade, confiança e número de partidas e posições usadas. Prioridade = gravidade × confiança; as três
  primeiras formam o ciclo de treino (revisto a cada 7 dias ou 15 partidas). Sem amostra mínima, a área
  aparece como insuficiente e não entra na prioridade.
- **Diário de evolução**: exercícios, acerto de primeira, acerto depois de dica, tempo médio, temas que
  melhoraram e erros que ainda se repetem, por semana e por mês. São indicadores internos do treino,
  não rating oficial.
- **Celular**: tabuleiro central, barra de avaliação com valor, navegação por toque e deslize, botões
  fixos acima do menu, treino em tela focada, lista de lances recolhível, tabelas viram cards, modo paisagem, instalação como app (PWA) e uso sem internet com os dados já salvos.
- Tema claro, escuro ou automático.

Os dados ficam salvos no navegador (IndexedDB), separados por usuário; nada é enviado a servidores do app.

## Dependências externas
- **API pública de partidas** (`api.chess.com/pub`): única fonte das partidas, perfil e rating. Sem ela,
  o app mostra apenas os dados já salvos. A precisão “oficial” só aparece quando a API a informa;
  a precisão “estimada” é calculada pelo Stockfish neste aparelho.
- **GitHub Pages**: hospedagem dos arquivos estáticos.
- **Google Fonts** (Inter): opcional; sem acesso, o navegador usa a fonte do sistema.
- **Base de aberturas** (`data/openings.json`): gerada de [lichess-org/chess-openings](https://github.com/lichess-org/chess-openings)
  (CC0) por `tools/build-openings.js`; é um arquivo do próprio app, sem consulta externa em uso. Se não carregar, o
  repertório aparece resumido por família, como antes, com opção de tentar de novo.
- **Partidas de referência** (`data/models.json`): geradas de [brianerdelyi/ChessPGN](https://github.com/brianerdelyi/ChessPGN)
  (CC0) por `tools/build-models.js`; arquivo do próprio app, sem consulta externa em uso.
- A revalidação HTTP usa `cache: 'no-cache'` (o navegador envia `If-None-Match`/`If-Modified-Since`
  quando a API fornece `ETag`/`Last-Modified`). Cabeçalhos condicionais próprios não são enviados,
  porque obrigariam uma consulta CORS prévia que a API pode não aceitar.

## Limitações conhecidas
- A precisão estimada segue o método público do Lichess com uma regra própria (lances com a partida decidida fora da
  média). Não reproduz a precisão oficial do site de partidas, cujo método não é público; as metas de precisão das
  faixas de rating foram mantidas.
- O `ETag` não é legível pelo JavaScript em respostas CORS; o app usa a revalidação do próprio navegador,
  o `Cache-Control` (max-age) e o `Last-Modified`, além de um resumo do conteúdo para saber se o mês mudou.
- Os testes automáticos usam uma API simulada com dados fictícios e um navegador headless (Chromium).
  A API real e aparelhos reais não foram testados neste ambiente; a instalação do PWA foi verificada
  apenas pelo manifesto, pelo service worker e pelo aviso de nova versão.
- Os testes automáticos (pasta `tests/`) rodam em Chromium headless com API simulada e dados fictícios.
  Celulares, tablets e leitores de tela reais **não** foram testados: larguras, toque, tema escuro,
  movimento reduzido e CPU lenta são emulações do Chromium; o teclado virtual é aproximado reduzindo a
  altura da janela. A acessibilidade foi verificada com axe-core (WCAG A/AA) e por inspeção dos rótulos.
- O cabeçalho `Retry-After` só é legível se a API o expuser via CORS; quando não estiver disponível, o
  app usa a pausa padrão de 60 s depois de um 429.
- Os motivos táticos (garfo, cravada, descoberto, peça indefesa) são detectados por regras simples sobre a
  posição e o melhor lance; sobrecarga de peças, casas fracas e estrutura de peões ainda não são detectadas
  automaticamente, então o plano não cria exercícios específicos desses temas.

## Arquivos
- `index.html`: estrutura, estilos e peças
- `js/core.js`: armazenamento, migração, leitura de PGN, motor, análise e sincronização
- `js/ui.js`: componentes, navegação, painel, lista de partidas, visualizador e resumo
- `js/coach.js`: leitura da posição (ameaças, motivos táticos), frases em linguagem humana e o mascote
- `js/train.js`: treinador interativo, sessão diária, domínio por tema, review guiado e academia de finais
- `js/plan.js`: plano personalizado a partir do diagnóstico e painel de progresso
- `js/learn.js`: núcleo de aprendizado: currículo, nível por fase, domínio por conceito e recomendação
- `js/openings.js`: aberturas e variantes: reconhecimento pela posição, repertório, estudo e treino da linha
- `data/openings.json`, `tools/build-openings.js`: base de aberturas (lichess-org/chess-openings, CC0) e o conversor
- `js/models.js`, `data/models.json`, `tools/build-models.js`: partidas de referência (brianerdelyi/ChessPGN, CC0), tela e conversor
- `js/opening-plans.js`, `js/academy-games.js`, `data/opening-plans.json`, `data/model-games.json`, `tools/build-plans.js`, `tools/build-games.js`: planos por posição e partidas-modelo (fase 4)
- `js/dev.js`: análise, evolução, diagnóstico, diário, configurações, PWA e início
- `sw.js`, `manifest.webmanifest`, `icons/`: instalação e uso sem internet
- `tests/`: testes reproduzíveis (veja `tests/README.md`)
- `chess.js`: chess.js 0.10.3 (BSD-2)
- `stockfish-18-lite-single.js`, `.wasm`: Stockfish 18 lite (GPLv3)
- `stockfish.js`: Stockfish 10 em JavaScript (GPLv3), usado só em navegadores sem WebAssembly
- Peças: Cburnett, Wikimedia Commons, CC BY-SA 3.0

Não tem ligação com o Chess.com.

## Versões e rollback
Cada versão publicada tem uma tag (`v1.0.0`, `v2.0.0`, ...). As tags são criadas automaticamente
pelo GitHub Actions a partir do arquivo `VERSIONS`: para registrar uma versão nova, adicione uma linha
`vX.Y.Z <commit> <descrição>` e envie para a `main`.

Para voltar o site a uma versão anterior:

```bash
git checkout main
git revert --no-commit vX.Y.Z..HEAD
git commit -m "Volta para vX.Y.Z"
git push origin main
```

O GitHub Pages publica de novo em 1 a 2 minutos. A versão 3 migra os dados salvos no navegador para
chaves por usuário. Ao voltar para a versão 2, use “Apagar dados e sair” nas configurações daquele
navegador, para que a versão 2 sincronize e analise do zero (sem isso, as partidas podem aparecer duplicadas).
