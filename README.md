# Lance a Lance

Aplicativo web que busca automaticamente as partidas de um usuário pela API pública de partidas,
analisa cada lance com o Stockfish no próprio navegador e transforma os erros em treino.

**Site:** https://otaviovaladao.github.io/analise-xadrez/ (também aceita `?u=usuario`)

## O que faz
- **Sincronização automática** ao abrir, a cada 10 minutos e quando a aba volta ao foco. O mês atual e o
  anterior são consultados de novo conforme o `Cache-Control` da API (entre 10 min e 12 h); meses fechados
  são revalidados raramente (7 a 30 dias, no máximo 2 por vez). Partidas já salvas são atualizadas
  (rating, resultado, precisão oficial) sem nova análise; se o PGN mudar, a partida é reanalisada.
  Erros 429 e 5xx são repetidos com espera (respeitando `Retry-After`), cada consulta tem tempo limite
  de 20 s e um mês que falha não é marcado como sincronizado.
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
- A revalidação HTTP usa `cache: 'no-cache'` (o navegador envia `If-None-Match`/`If-Modified-Since`
  quando a API fornece `ETag`/`Last-Modified`). Cabeçalhos condicionais próprios não são enviados,
  porque obrigariam uma consulta CORS prévia que a API pode não aceitar.

## Limitações conhecidas
- O `ETag` não é legível pelo JavaScript em respostas CORS; o app usa a revalidação do próprio navegador,
  o `Cache-Control` (max-age) e o `Last-Modified`, além de um resumo do conteúdo para saber se o mês mudou.
- Os testes automáticos usam uma API simulada com dados fictícios e um navegador headless (Chromium).
  A API real e aparelhos reais não foram testados neste ambiente; a instalação do PWA foi verificada
  apenas pelo manifesto, pelo service worker e pelo aviso de nova versão.
- O tabuleiro não é operável por teclado casa a casa; quem usa teclado ou leitor de tela pode digitar o lance.

## Arquivos
- `index.html`: estrutura, estilos e peças
- `js/core.js`: armazenamento, migração, leitura de PGN, motor, análise e sincronização
- `js/ui.js`: componentes, navegação, painel, lista de partidas, visualizador e resumo
- `js/train.js`: treino adaptativo, domínio por tema, revisão de derrotas e academia de finais
- `js/dev.js`: análise, evolução, diagnóstico, diário, configurações, PWA e início
- `sw.js`, `manifest.webmanifest`, `icons/`: instalação e uso sem internet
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
