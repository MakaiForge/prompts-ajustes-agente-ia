# Correções do CLI: serviço e instalação

Registro das correções feitas na verificação do `packages/cli` (2026-12-08). Cada item traz
sintoma, causa, correção e verificação.

## 1. Porta configurada era tratada como "livre para fallback"

- **Sintoma**: com a porta ocupada por outro processo, `makai service start` subia o serviço em
  outra porta em vez de reportar o conflito. Dois testes falhavam por isso:
  - `test/service.test.ts` → "unresponsive managed port occupancy reports a bounded conflict";
  - `test/service-lifecycle.test.ts` → "an unrelated process on the port gets an actionable
    error, then the service starts" (a asserção recebia `undefined` em vez da mensagem de erro).
- **Causa** (`packages/cli/src/server-process.ts`): `explicitPort` só era verdadeiro quando a
  porta vinha do argumento (`options.port`). Quando vinha do arquivo de configuração
  (`config.port`), o código caía no auto-fallback (escolhe a próxima porta livre), mesmo que o
  usuário tenha pedido aquela porta explicitamente.
- **Correção**: `explicitPort = options.port !== undefined || config.port !== undefined`. Só a
  porta padrão do canal continua sujeita a fallback; uma porta escolhida pelo usuário (flag ou
  config) é respeitada e o conflito é reportado com a mensagem acionável.
- **Verificação**: os dois testes acima passam; o teste "contender binds when the occupied port
  is released" (que depende de retentar na mesma porta) continua passando; `service-lifecycle`
  7/7.

## 2. Caminho do binário instalado inconsistente entre componentes

- **Sintoma**: o método de atualização `curl` não reconhecia uma instalação feita pelo próprio
  script `install` do repositório, e o `uninstall` limpava a entrada de PATH errada.
- **Causa**: o script `install` (raiz do repo) grava o binário em `$HOME/.opencode/bin` e
  adiciona esse diretório ao PATH com o marcador `# opencode`. `retained-image.ts`,
  `desktop` e `gui-plugins` também usam `$HOME/.opencode/bin`. Mas:
  - `updater.ts` (`curlPath`) procurava em `$HOME/.makai/.opencode/bin` (aninhamento duplo);
  - `uninstall.ts` (`cleanShellConfig`) limpava linhas com `.makai/bin` (e tinha a condição
    `.makai/bin || .makai/bin` duplicada) e o marcador `# makai`.
- **Correção**:
  - `updater.ts`: `curlPath` passa a apontar para `$HOME/.opencode/bin/opencode[.exe]`.
  - `uninstall.ts`: remove entradas de PATH com `.opencode/bin` e marcador `# opencode`.
  - `test/updater-install.test.ts`: fixture volta ao layout real (`$HOME/.opencode/bin`).
- **Verificação**: `updater-install` 38/0 (5 skip = testes Windows no Linux); `typecheck` do
  `packages/cli` 0 erros em 2.273 arquivos.

### Pendências conhecidas (mesma família de marca)
- `packages/gui-plugins/src/{wsl,ssh}/remote-cli.ts` e
  `packages/desktop/src/main/native/install-cli-machine.ts` ainda referenciam
  `$HOME/.opencode/bin` e o binário `opencode`, coerente com o `install` atual, mas não com a
  marca `makai` da fonte do CLI. Unificar exigiria mudar o script `install` e o layout de todos
  esses componentes de uma vez; não foi feito aqui para não quebrar quem já tem binário instalado
  em `~/.opencode/bin`.

## Como rodar os testes isolados nesta máquina

```bash
cd packages/cli
env -u MAKAICODE_CONFIG_DIR -u MAKAICODE_DATA_DIR \
    MAKAICODE_BOOTSTRAP_DISABLE=1 MAKAICODE_OPENCODE2API_DISABLE=1 \
    MAKAI_UPDATE_URL='https://updates.example/update/api' \
    bun test --timeout 60000 test/<arquivo>.test.ts
```

- `env -u MAKAICODE_CONFIG_DIR -u MAKAICODE_DATA_DIR`: o host exporta esses dois e eles
  vazariam para os processos filhos dos testes.
- `MAKAICODE_BOOTSTRAP_DISABLE=1` / `MAKAICODE_OPENCODE2API_DISABLE=1`: evitam que cada spawn
  do CLI suba bootstrap e o daemon do 2API (que escreve no stderr dos filhos e quebra testes que
  exigem stderr vazio).
- `MAKAI_UPDATE_URL`: o fork bloqueia update in-place sem ele; os testes do updater o exigem.
