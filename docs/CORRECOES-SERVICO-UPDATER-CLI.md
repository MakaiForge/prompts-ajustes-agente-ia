# Correções de serviço, updater e validação do CLI

Data: 2026-12-08. Escopo: `packages/cli` (testes e código) e consistência de caminhos de
instalação. Cada item traz sintoma, causa, correção e verificação.

## Convenção de instalação do binário

O instalador real (`install`, raiz do repo, linha 69) grava o binário em:

```
$HOME/.opencode/bin/opencode
```

e adiciona esse diretório ao PATH com o marcador `# opencode`. O mesmo layout é usado por
`packages/desktop` (`install-cli-machine`, `service/desktop-cli.ts`) e `packages/gui-plugins`
(`wsl/remote-cli.ts`, `ssh/remote-cli.ts`) e por `retained-image.ts`.

Dois pontos divergiam dessa convenção e foram alinhados:

### 1. `updater.ts` procurava o binário curl num diretório aninhado
- **Sintoma**: `method()` retornava `undefined` para uma instalação feita pelo `install`
  (teste "curl method detection resolves symlinked home directories" falhava).
- **Causa**: `curlPath` resolvia `$HOME/.makai/.opencode/bin/opencode`, mas o instalador grava em
  `$HOME/.opencode/bin/opencode`.
- **Correção** (`packages/cli/src/services/updater.ts`): `curlPath` = `$HOME/.opencode/bin/opencode[.exe]`.

### 2. `uninstall` limpava outra entrada de PATH
- **Sintoma**: `makai uninstall` não removia a linha do PATH do instalador.
- **Causa**: `cleanShellConfig` casava `.makai/bin` (condição duplicada) e o marcador `# makai`,
  mas o instalador escreve `.opencode/bin` com `# opencode`.
- **Correção** (`packages/cli/src/commands/handlers/uninstall.ts`): casa `.opencode/bin` e `# opencode`.

Verificação: `updater-install.test.ts` 38 pass / 0 fail (5 skip = testes Windows) com
`MAKAI_UPDATE_URL='https://updates.example/update/api'`; typecheck limpo.

## Porta configurada tratada como explícita

- **Sintoma**: dois testes falhavam.
  - `service-lifecycle.test.ts` "an unrelated process on the port gets an actionable error, then
    the service starts": `conflict` vinha `undefined` (o serviço subia em vez de reportar conflito).
  - `service.test.ts` "unresponsive managed port occupancy reports a bounded conflict": o
    processo não saía (exit esperado 1, recebido `undefined` após 30s).
- **Causa** (`packages/cli/src/server-process.ts`): `explicitPort` só era `true` quando a porta vinha
  de `options.port` (flag). Quando vinha do arquivo de config (`config.port`), o binário tratava como
  "não pedida" e fazia auto-fallback para uma porta livre, mascarando o conflito.
- **Correção**: `explicitPort = options.port !== undefined || config.port !== undefined`. Só o
  padrão do canal (sem porta pedida) pode cair para outra porta.
- **Verificação**: `service-lifecycle.test.ts` 7/7; `service.test.ts` 32/32; o teste de retry-bind
  na mesma porta continua passando.

## Marca antiga em expectativas de teste do ACP

- **Sintoma**: `acp/additional-directories.test.ts` (2 testes) e `acp/lifecycle.subprocess.test.ts`
  (1 teste) falhavam.
- **Causa**: expectativas com a marca antiga:
  - a chave de metadata era `opencode.acp.additionalDirectories` no teste, mas o código
    (`src/acp/directories.ts:12`) usa `makai.acp.additionalDirectories`;
  - a mensagem esperada era `opencode acp: server exited unexpectedly...`, mas o binário emite
    `makai acp: ...`.
- **Correção** (apenas testes): `test/acp/additional-directories.test.ts:6` e
  `test/acp/lifecycle.subprocess.test.ts:34` passam a usar `makai`.
- **Verificação**: os dois arquivos somam 8 pass / 0 fail.

## Ambiente de teste

O host exporta `MAKAICODE_CONFIG_DIR`/`MAKAICODE_DATA_DIR` e roda um daemon 2API real na 8080 que
escreve no stderr dos filhos. Para isolar:

```
env -u MAKAICODE_CONFIG_DIR -u MAKAICODE_DATA_DIR MAKAICODE_BOOTSTRAP_DISABLE=1 MAKAICODE_OPENCODE2API_DISABLE=1 bun test ...
```

`updater-install.test.ts` exige `MAKAI_UPDATE_URL` (o fork bloqueia update in-place sem ele).

## Testes vendorizados em `assets/mcps`

`packages/cli/assets/mcps/` é material de terceiros baixado em runtime e está no `.gitignore`
(linha 46), com milhares de arquivos de teste. Rodar `bun test` em `packages/cli` sem filtro os
inclui e trava em suítes longas (o `rea-mcp` consome minutos em loop de I/O). Para validar só o
fork, use `bun test test/`. As falhas desses assets (dependências ausentes, plataforma, cwd) não
são bugs do fork.
