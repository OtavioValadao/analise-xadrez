# Lance a Lance

Aplicativo web que busca automaticamente as partidas de um usuário pela API pública de partidas,
analisa cada lance com o Stockfish no próprio navegador e transforma os erros em treino.

**Site:** https://otaviovaladao.github.io/analise-xadrez/ (também aceita `?u=usuario`)

## O que faz
- Sincroniza sozinho: ao abrir, a cada 10 minutos e quando a aba volta ao foco.
- Analisa em segundo plano com vários motores em paralelo (WebAssembly).
- Painel com rating, precisão, erros graves, mates e foco da semana.
- Visualizador de partidas com gráfico de avaliação, lances classificados e melhor lance.
- Análise de padrões de erro, fases do jogo, mates perdidos ou mais lentos e aberturas.
- Treino com as posições dos seus próprios erros, com repetição espaçada.
- Plano por faixa de rating, com metas que se atualizam sozinhas e rotina semanal.

Os dados ficam salvos no navegador (IndexedDB); nada é enviado a servidores.

## Arquivos
- `index.html`, `app.js`: o aplicativo
- `chess.js`: chess.js 0.10.3 (BSD-2)
- `stockfish.wasm.js`, `stockfish.wasm`, `stockfish.js`: Stockfish 10 (GPLv3), WebAssembly com alternativa em JavaScript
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

O GitHub Pages publica de novo em 1 a 2 minutos.
