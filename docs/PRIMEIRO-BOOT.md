# PRIMEIRO BOOT

> Fluxo da primeira execução do Makai: o que o binário instala e sobe sozinho, e o que a
> pessoa precisa configurar uma vez (senha do WebUI e conta/modelo). Complementa
> `docs/REFERENCIA-COMPLETA.md` (seção 6, opencode2api) e `docs/MCP-SISTEMA.md`.

> **Nota para IAs/devs (obrigatório antes de mexer em boot/build/release):** ler `docs/BUILD-RELEASE-RULES.md` e o contexto do Build Lab (`../Makai-Build-Lab/knowledge/RELEASE_INDEX.md`, `KNOWN_PROBLEMS.md`, `FIX_HISTORY.md`, últimos `reports/releases/`). Cada build/correção precisa de nota MD + índice atualizado.

## 1. O que é automático

O Makai é distribuído como **binário único** (AppImage, deb, pacman ou o bundle de release); o
mesmo executável vale em qualquer pacote.

1. **Bootstrap** (`packages/cli/src/bootstrap.ts`, chamado por `index.ts`):
   extrai os assets embutidos e instala os componentes do `manifest.json` em
   `{env:MAKAICODE_DATA_DIR}` (por padrão `~/.local/share/makai`). Mostra tela/progresso no terminal.
   O componente `opencode2api` é `kind: managed-service` e o binário é copiado para
   `{env:MAKAICODE_DATA_DIR}/bin/opencode2api` (Windows: `opencode2api.exe`).
2. **opencode2api em background** (`packages/cli/src/opencode2api.ts`,
   `ensureOpenCode2ApiForChat()`/`ensureOpenCode2ApiBackground()`): encontra o binário, garante o `config.json`, sobe o
   serviço destacado se ele não estiver escutando e sincroniza o provider no config do Makai. No TUI/`run`, o 2API é iniciado ao abrir, mas **não é parado** ao fechar o Makai (parada manual: `makai opencode2api stop`).
3. **Configuração inicial gerada** (`ensureConfig`), na primeira execução:
   - `listen: 127.0.0.1:9090` (API OpenAI-compatible local)
   - `webui.listen: 127.0.0.1:9091`, usuário `admin`
   - senha padrão inicial `1234567890` se não houver senha/hash (deve ser trocada no setup)
   - `server_keys: ["makai-..."]` (chave local do gateway, gerada pelo Makai)
   - `warp.enabled: true` por padrão no bootstrap/config nova (rotação/saída, quando suportado pelo binário/host)
4. **Setup interativo 2API** (`makai opencode2api setup --force`, ou automático no TUI/bootstrap quando TTY e falta upstream/senha padrão): abre navegador para pegar chave OpenCode (Zen/Go), coleta chave + usuário/senha WebUI, desliga `anonymous`, salva config, reinicia 2API e sincroniza provider do Makai.
5. **Onboarding** (`packages/app/src/shell/makai-onboarding.tsx`): mostra o status (binário,
   config, conexão, se o serviço está rodando, quantos modelos) fazendo probe em
   `http://127.0.0.1:9090/v1/models`.

## 2. O que a pessoa configura (normal, uma vez)

- **Chave upstream OpenCode (Zen/Go) + senha/usuário do WebUI**: use `makai opencode2api setup --force` (ou o fluxo automático no primeiro boot TTY). Isso configura a chave upstream, define usuário/senha do WebUI e sincroniza o config do Makai. A senha fica em `{env:MAKAICODE_DATA_DIR}/opencode2api/connection.json` (`webui_password`, quando conhecida). Também há `makai opencode2api password --set`.
- **Conta/modelo no WebUI** (`http://127.0.0.1:9091`): painel local do 2API. Sem chave upstream válida/modelos disponíveis, o chat pode não ter modelo utilizável.
- **Server keys locais**: geradas automaticamente pelo Makai (`server_keys` no config do 2API). São chaves de acesso local ao gateway, não aumentam limite upstream.

## 3. Onde ficam os arquivos

Em `{env:MAKAICODE_DATA_DIR}/opencode2api/`:

| Arquivo | Conteúdo |
|---|---|
| `config.json` | listen, webui (usuário/senha/hash), server_keys, upstream |
| `connection.json` | api, listen, webui, usuário, senha, server key (chmod 600) |
| `provider-snippet.json` | snippet do provider para o config do Makai |
| `status.json` | status simples para diagnóstico |
| `opencode2api.pid` | PID do serviço |
| `opencode2api.out.log` / `.err.log` | logs do serviço |

No config do Makai (`{env:MAKAICODE_CONFIG_DIR}`, padrão `~/.config/makai`):
`opencode2api.provider.json` (provider `opencode2api` com `baseURL` local) e o merge no
`opencode.jsonc`/`opencode.json`.

Nenhum desses caminhos é fixo no código: tudo sai de `MAKAICODE_DATA_DIR`/`MAKAICODE_CONFIG_DIR`
(ou XDG). Ver `docs/LINKS-SIMBOLICOS.md`.

## 4. Sequência do boot (resumo)

```
makai
 └─ bootstrapMakai()            -> instala componentes em <DATA_HOME> (inclui bin/opencode2api)
 └─ ensureOpenCode2ApiBackground()
      ├─ findBin()               -> <DATA_HOME>/bin/opencode2api (ou candidatos relativos)
      ├─ ensureConfig()          -> cria/normaliza <DATA_HOME>/opencode2api/config.json
      ├─ listening(8080)?        -> se não: spawn("opencode2api -config config.json")
      ├─ waitForListen()         -> espera a porta abrir
      └─ sync provider/models    -> opencode2api.provider.json + connection.json + status.json
 └─ servidor Makai             -> <DATA_HOME>/makai.db (SQLite WAL)
 └─ UI/onboarding              -> probe /v1/models e pede senha se necessário
```

## 5. Problemas comuns

- **"não detectado" no onboarding**: o serviço não escutou. Ver `opencode2api.err.log`, se a
  porta 9090/9091 está ocupada (`ss -ltnp | grep -E ':9090|:9091'`) e se
  `<DATA_HOME>/bin/opencode2api` existe.
- **0 modelos / 429 / cooling down**: pode faltar chave upstream ou a chave estar em cooldown/rate-limit. Ver WebUI (`http://127.0.0.1:9091`) e logs; configurar chave com `makai opencode2api setup --force`.
- **Porta ocupada**: o `listen` do opencode2api é fixo no `config.json` (padrão 9090); diferente do
  servidor Makai, ele não faz fallback de porta. Edite `config.json` ou libere a porta.
- **Senha esquecida**: `makai opencode2api password --set` ou refaça setup.
- **Diagnóstico**: `makai opencode2api diagnose` / `makai opencode2api status` / `makai doctor`.

## 6. Para quem compila

- `packages/cli/script/build.ts` embute `opencode2api` de cada plataforma
  (`assets/opencode2api/<plataforma>/opencode2api[.exe]`) no archive de bootstrap que vai dentro
  do executável.
- `packages/cli/assets/manifest.json` declara o componente `opencode2api`; o bootstrap o
  instala no primeiro boot.
- `packages/cli/script/bundle-release.ts` inclui manifest/inventory no bundle de release.
