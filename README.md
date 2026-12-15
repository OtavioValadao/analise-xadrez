# Lance a Lance

Aplicativo web que busca automaticamente as partidas de um usuário pela API pública de partidas,
analisa cada lance com o Stockfish no próprio navegador e transforma os erros em treino.

**Site:** https://otaviovaladao.github.io/analise-xadrez/ (também aceita `?u=usuario`)

## O que faz
- **Sincronização automática** ao abrir, a cada 10 minutos e quando a aba volta ao foco. Meses antigos
  são baixados uma vez; só o mês atual e o anterior são consultados de novo. Erros 429 e 5xx da API
  são repetidos com espera (respeitando `Retry-After`); um mês que falha não é marcado como sincronizado.
- **Análise em segundo plano** com Stockfish 18 lite (WebAssembly), vários motores em paralelo,
  tempo limite por posição e reinício automático do motor. Cada análise guarda versão do esquema,
  motor e profundidade; análises antigas são refeitas sozinhas.
- **Resumo pós-partida**: melhor momento, erro mais caro, o que poderia ter sido feito (com a linha do
  motor), padrão de erro, lição principal e exercícios da própria partida.
- **Treino adaptativo**: sessão diária de até 10 posições (10 a 15 min) priorizada pelos padrões que mais
  custam pontos; dicas progressivas; segunda tentativa; alternativas boas aceitas após conferência com o
  motor; explicação com a linha do motor; repetição espaçada (SM-2 simplificado); evolução por tema.
- **Academia de finais**: trilhas de mates básicos, finais de peões e de torre (Lucena e Philidor),
  jogando contra o motor. Cada posição foi conferida com o motor antes de entrar na trilha.
- **Evolução**: diagnóstico da semana, metas técnicas por faixa de rating, competências (cálculo tático,
  gestão do tempo, segurança do rei, conversão de vantagem), últimas 10 contra últimas 30 partidas,
  repertório por cor e recomendações. Nenhum diagnóstico aparece sem amostra mínima.
- **Celular**: tabuleiro central, botões grandes, lista de lances recolhível, tabelas viram cards,
  modo paisagem, instalação como app (PWA) e uso sem internet com os dados já salvos.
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

## Arquivos
- `index.html`: estrutura, estilos e peças
- `js/core.js`: armazenamento, migração, leitura de PGN, motor, análise e sincronização
- `js/ui.js`: componentes, navegação, painel, lista de partidas, visualizador e resumo
- `js/train.js`: treino adaptativo e academia de finais
- `js/dev.js`: análise, evolução, configurações, PWA e início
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
