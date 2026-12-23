# Testes do Lance a Lance

Testes de ponta a ponta com Playwright (Chromium). Cada suíte sobe um servidor estático próprio com os
arquivos do app e responde às chamadas da API de partidas com **dados fictícios** (`fixtures/games.json`,
gerado por `fixtures/gen.js`). Nenhuma chamada vai para a API real.

## Como rodar

Requisitos: Node 18 ou mais novo e o Chromium do Playwright.

```bash
cd tests
```

```bash
npm install
```

```bash
npx playwright install chromium
```

```bash
npm test
```

Para uma suíte só: `node board.js`, `node sync.js`, `node training.js`, `node academy.js`, `node ui.js` ou `node upgrade.js`
(ou `node run.js board ui`). Cada suíte grava `results/<suíte>.json`; a de interface também grava capturas
em `results/shots/` e o relatório do axe-core em `results/axe.json`. As suítes que analisam partidas levam de
1 a 4 minutos cada (o Stockfish roda de verdade, em profundidade baixa para acelerar).

`upgrade.js` usa a tag `v3.1.0` do git (`git fetch origin tag v3.1.0` se ela não existir no clone).

## O que cada suíte cobre

| Suíte | Cenários |
|---|---|
| `board.js` | lance por clique; a peça desliza (mesmo elemento); destinos; captura com saída discreta e sem duplicadas; roque curto e longo (rei e torre no mesmo quadro); en passant; promoção com seletor no tabuleiro, cancelamento e subpromoção; arrastar e soltar (e soltar na origem); toque (tela sensível emulada); desfazer/refazer; 60 posições em sequência rápida; navegação ida e volta; duração da animação e quadros sem travar; movimento reduzido; opção sem animação; teclado e anúncio para leitor de tela; tempo de atualização com CPU 4x mais lenta; memória |
| `sync.js` | troca de usuário durante sincronização, análise e treino; precisão oficial sem reanálise; duplicadas; PGN alterado; API fora do ar; 429 curto, 429 longo (para tudo e respeita o prazo inteiro), 429 sem `Retry-After`; 503 persistente; 503 no perfil e 429 nas estatísticas; dados locais preservados |
| `training.js` | sessão montada pelo diagnóstico e motivo de cada exercício; pergunta de observação; acerto de primeira, com dica e na segunda tentativa; explicação sem notação; consequências; explorar com desfazer/refazer; falha do motor; sessão retomada após recarregar; domínio; promoção digitada; dificuldade adaptativa; troca de área por melhora comprovada (e não sem ela); painel de progresso; review guiado com exercícios parecidos; mensagens do treinador desligadas; mesa de aprendizado: etapa marcada, objetivo, ✓/✕ no tabuleiro, ajuda em sequência (Pista → Outra pista → Ver solução), “Digitar o lance” no menu |
| `learn.js` | banco além dos erros (chances e princípios, com lance válido); currículo com fase, nível, pré-requisitos e prática; uma prioridade e até duas secundárias com quê, por quê e como; perfis simulados iniciante (500) e avançado (2100); nível diferente por fase com o mesmo rating; abertura boa e final fraco; fase sem dados com diagnóstico inicial; domínio não dado por um acerto; melhora tira o tema das recomendações; esquecimento volta para revisão; falha do motor fora do domínio; lições de final em dias diferentes; sessão de um conceito na mesa com registro do conceito; posição de chance aceita e explicada como erro do adversário; isolamento entre usuários; poucos dados sem conclusões |
| `openings.js` | base indisponível cai no resumo antigo com aviso e nova tentativa; base carregada com fonte, licença, data e versão, citadas na tela; transposição reconhecida como a mesma variante; posição nomeada mais profunda; saída da base pelos lances intermediários, com lado e continuações; repertório por cor com amostra pequena e aviso contra conclusão causal; lance ruim ao sair da linha contado; estudo com tabuleiro, base e motor identificados; profundidade por nível; treino: acerto com resposta automática, erro com volta ao ponto de decisão, seta depois de dois erros; experimentar e voltar sem recomeçar; falha do motor com aviso e fora do registro; execução com ajuda não conta; domínio em dias diferentes; exercícios das suas partidas na abertura; ligação com a trilha; 360 px sem rolagem lateral; isolamento entre usuários |
| `academy.js` | Academia de Aberturas: catálogo válido (lances legais, ligação com a base do Lichess, ECO), busca por nome/ECO/lances, filtros, separação brancas × pretas, extensibilidade (parte Node); entrada pelo Treino sem nova área, uso sem partidas, navegação até o estudo da linha, filtros na tela, celular, isolamento do progresso entre usuários, persistência e falha de carga (parte Chromium) |
| `lessons.js` | Fase 2, explicação pedagógica: lições validadas com o chess.js (lances legais, afirmações conferidas na posição, três níveis distintos, sem notação algébrica), lição só vale para a posição e o lance certos (inclui transposição), lição inválida excluída; tela: painel por lance, níveis, reproduzir/pausar, rever, comparar, “ainda não disponível”, celular, isolamento por usuário e falha de carga. |
| `tree.js` | Fase 3, árvore de variantes: estrutura validada com o chess.js, identidade da posição (lado, roque, en passant legal), transposições, divergência entre linhas, classificação de respostas (principal, alternativa, outra ordem, transposição, base, fora do repertório, ilegal), alerta tático calculado; tela: navegar, voltar, alternar ramos, comparar, transposição, lance fora do banco, treino com feedback, histórico por usuário, celular. |
| `plans.js` | Fase 4, planos por posição e partidas-modelo: estações validadas com o chess.js (peças, colunas, demo, rupturas), cobertura por abertura e cor, plano muda com a posição e na transposição, estação inválida descartada, níveis; curadoria (partidas na biblioteca CC0, momentos legais e ordenados, alternativas, facetas e filtros, só texto próprio); tela: painel na árvore, demo, coleção com 6 filtros, estudo guiado com pausa e pergunta, resposta igual/diferente, progresso por usuário, celular, falha de carga. |
| `adaptive.js` | Fase 5, treinamento adaptativo: os 8 tipos de exercício validados com o chess.js, perfil (rating + indicadores, nunca só o rating), profundidade por faixa (~500, ~1200, ~2000), dificuldade dinâmica (dificuldade × domínio com alunos simulados), revisão espaçada e retenção, memória × compreensão, domínio exigente (duas respostas certas não bastam), métricas por abertura; tela: perfil, sessão, dica, feedback, revisão vencida, adaptação visível, exercício no tabuleiro, celular, isolamento por usuário, falha de carga. |
| `repertoire.js` (+ `repertoire-ui.js`, `lib/repgames.js`) | Fase 6, repertório pessoal: escolhas (brancas, pretas, variantes, respostas, linhas a evitar) e persistência; leitura das partidas pela árvore (transposição, lado, variante, saída da teoria, perda de vantagem); recomendações fundamentadas nos dados (limiares, dispensa, atualização com novas partidas); estados estudada × memorizada × compreendida × aplicada; peso no treino adaptativo; telas, importação de novas partidas (partidas fictícias), painel, evolução, análise de partida, troca de usuário, isolamento, celular. O motor é bloqueado de propósito: as avaliações usadas são fictícias. |
| `models.js` | arquivo com fonte, licença, data, versão e livros; só cabeçalhos presentes na fonte, sem rating nem comentários; cabeçalho danificado descartado; lances legais e fatos conferidos ao refazer cada partida; jogador do livro em cada partida; arquivo indisponível com aviso e nova tentativa; relação real com o repertório (mesma variante, mesmo lado); sugestão que diz a relação; filtros; estudo com fonte do livro; lances narrados com o nome do jogador; adivinhar depois da teoria e quantidade por nível; acerto com resposta automática; diferença mostra o lance da partida sem chamar o seu de errado; falha do motor sem registro; sessão salva; iniciante com segunda tentativa; ligação com o estudo da variante e com a trilha de finais; 360 px em modo estudo sem rolagem lateral; isolamento entre usuários |
| `accuracy.js` | partida sem erros não muda; derrota com erro grave: lances com a partida decidida fora da média e precisão menor; imprecisões pesam mais que na média simples; análises novas no método novo; análises antigas recalculadas das avaliações guardadas, sem motor e sem reanálise; texto da lista e etiqueta da partida explicam o método |
| `ui.js` | 320, 360, 390, 430, 768 px, desktop e paisagem, claro e escuro, sem rolagem lateral; barra inferior não cobre o tabuleiro; tabuleiro e navegação visíveis sem rolar no celular; mesa com casas quadradas, tabuleiro inteiro e controles alcançáveis sem rolar em 320 a 430 px e deitado; modos Melhor linha e Análise livre do visualizador; cabeçalho compacto; explicação recolhível; áreas seguras; teclado virtual (aproximado); axe-core WCAG A/AA; rótulos para leitor de tela; navegação por teclado; movimento reduzido; resposta ao toque com CPU 4x mais lenta |
| `upgrade.js` | instala a v3.1.0, usa o app, troca para a versão atual na mesma origem e confere que partidas, análises, treino, ciclo e configurações continuam lá, sem reanálise |

## Tipos de teste e o que foi feito

| Tipo | Situação |
|---|---|
| Automatizados (estas suítes) | executados a cada versão; resultado em `results/` |
| Navegador | Chromium headless com tamanhos, toque, tema e CPU **emulados** |
| API real de partidas | **não executado**: o ambiente de teste não acessa a API; respostas simuladas em `lib/mock*.js` |
| Aparelhos físicos (celular, tablet, Safari, Firefox, leitor de tela) | **não executado** |

## Limites (o que estes testes não provam)

- Tudo roda em Chromium headless. Tamanhos de tela, toque, tema escuro, movimento reduzido e CPU lenta são
  **emulações**; não houve teste em celular, tablet, Safari, Firefox ou leitor de tela reais.
- O teclado virtual é aproximado reduzindo a altura da janela com o campo de lance focado.
- Os tempos medidos dependem da máquina que roda o teste; os limites usados (16 ms por atualização com CPU
  4x mais lenta, 100 ms do toque até o quadro pintado) servem para pegar regressões, não como garantia em
  aparelhos reais.
- A API real não é chamada: formatos e cabeçalhos seguem a documentação pública da API, simulados em
  `lib/mock.js` e `lib/mock2.js`.
