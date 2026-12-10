# makai --help pendura no binario de dist

- Sintoma: dist/cli-linux-x64/bin/makai --help nao retorna e precisa de SIGKILL; --version responde na hora.
- Repro: packages/cli/dist/cli-linux-x64/bin/makai --help (com timeout de 30s).
- Causa: desconhecida; suspeita no carregamento de assets/bootstrap antes do parsing de flags.
- Corrigido em: (pendente)
- Teste de regressao: (pendente)
- Status: aberto
