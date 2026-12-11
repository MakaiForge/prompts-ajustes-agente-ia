# LINKS SIMBÓLICOS em vez de caminhos fixos

> Regra do projeto: **nenhum caminho absoluto de máquina** em config, bootstrap ou script.
> Todo caminho que depende da máquina é **simbólico** (variável de ambiente / XDG), resolvido
> no momento do uso.

## Por que isso é regra

Um caminho fixo como `/run/media/cas/.../Makai_coder/runtime/tools` só funciona na máquina
onde foi escrito, com o disco montado naquele ponto. Quando o fork passou a rodar em `/mnt/...`,
todos os MCPs apontando para `/run/media` ficaram quebrados (43 ocorrências só em
`.opencode/opencode.jsonc`). O mesmo vale para `/home/cas` em um fork compilado e distribuído
para outros usuários, e para `C:\Users\...` no Windows.

O fork é compilado e distribuído pelo git: o config precisa funcionar em qualquer máquina,
Linux ou Windows.

## Como funciona (já suportado no loader)

`packages/core/src/config/variable.ts` aplica substituição no texto de todo config carregado:

- `{env:VAR}` é trocado pelo valor de `VAR` (do env do processo ou do env passado ao loader).
- `{file:caminho}` é trocado pelo conteúdo do arquivo (segredos, chaves).
- Se a variável não existir, substitui por **string vazia** (não quebra o parse do config).
- Quando o valor bruto quebraria o JSON (ex.: paths do Windows com `\`), o loader escapa.

Funciona em JSONC/JSON de config, inclusive em `command` (array) e `environment` (objetos).

## Variáveis garantidas

`packages/cli/src/index.ts` exporta no startup (se ainda não vier do ambiente):

| Variável | Valor | Windows |
|---|---|---|
| `MAKAICODE_DATA_DIR` | `$XDG_DATA_HOME/makai` ou `~/.local/share/makai` | `%USERPROFILE%\.local\share\makai` |
| `MAKAICODE_CONFIG_DIR` | `$XDG_CONFIG_HOME/makai` ou `~/.config/makai` | `%USERPROFILE%\.config\makai` |
| `HOME` | já existe no processo | `%USERPROFILE%` (também existe no bash do Windows) |

Mesmos defaults de `Global` (`packages/util/src/global-roots.ts`), então o valor exportado e o
que o servidor usa internamente coincidem.

## Como escrever

1. **Config (JSONC/JSON)**: use `{env:MAKAICODE_DATA_DIR}/mcps/...`,
   `{env:MAKAICODE_CONFIG_DIR}/...`, `{env:HOME}/...`. Nunca `/home/...`, `/run/media/...`,
   `/mnt/...` ou `C:\...`.
2. **Código**: resolva via `Global`/`Path` (`Global.Path.data`, `.config`, `.state`, `.cache`),
   nunca `os.homedir()` concatenado à mão. Se um valor precisa chegar ao filho, exporte no env.
3. **Bootstrap** (`packages/cli/src/bootstrap.ts`): gere entradas simbólicas
   (`{env:MAKAICODE_DATA_DIR}/mcps/<id>/bin/<exe>`). O path real pode ficar só como metadado
   (`_managed.bin`), nunca no `command`.
4. **Scripts shell**: derive a raiz de `\${BASH_SOURCE[0]}` ou de variável
   (`MAKAICODE_PORTABLE_ROOT`, `MAKAICODE_DATA_DIR`); nunca fixe o caminho.
5. **Paths relativos ao repositório** (docs, fixtures) podem ser relativos ao projeto; o que não
   pode é fixar o diretório onde o projeto está montado.
6. **Segredos**: `{file:~/.config/makai/secrets/...}` em vez de valor inline.

## Como verificar

```bash
# 1) procura caminhos fixos em configs versionados
grep -rnE '"/(home|run/media|mnt)/[^"]*"|"[A-Z]:\\\\' --include='*.jsonc' --include='*.json' \
  .opencode runtime/config packages/cli/assets | grep -v node_modules

# 2) simula o loader e confere que todo path resolvido existe
python3 - <<'EOF'
import json, re, os
env = {'MAKAICODE_DATA_DIR': os.path.expanduser('~/.local/share/makai'),
       'MAKAICODE_CONFIG_DIR': os.path.expanduser('~/.config/makai'), 'HOME': os.path.expanduser('~')}
s = re.sub(r'^\s*//.*$', '', open('.opencode/opencode.jsonc').read(), flags=re.M)
s = re.sub(r'\{env:([^}]+)\}', lambda m: env.get(m.group(1), ''), s)
for name, cfg in json.loads(s, strict=False)['mcp']['servers'].items():
    for c in cfg.get('command') or []:
        if isinstance(c, str) and c.startswith('/') and not os.path.exists(c):
            print('QUEBRADO', name, c)
EOF
```

## Estado atual (2026-12-07)

- 38 paths reescritos em `.opencode/opencode.jsonc` e `runtime/config/makai_coder/makai.jsonc`
  para a forma simbólica (`{env:...}`).
- `bootstrap.ts` passou a gerar `command`/`environment` simbólicos; `_managed` guarda o path real
  só para diagnóstico do `makai mcp doctor`.
- `packages/cli/src/index.ts` exporta `MAKAICODE_DATA_DIR`/`MAKAICODE_CONFIG_DIR` no startup.
- `packageManager` alinhado a `bun@1.4.5`.
- Browsers do Playwright instalados em `{env:MAKAICODE_DATA_DIR}/.local/opt/makai_coder-external/`
  (Chromium + CLI playwright), resolvidos por variável, sem caminho fixo.
- Pendências conhecidas: `extras` não existe no data dir atual (aleph/gsd desabilitados); o modelo
  `Q4_K_M` apontava para disco não montado e foi removido do `local-ai.json`. Ver
  `docs/OTIMIZACOES.md` item 14.

## Correção 2026-12-07: links simbólicos no config portátil

Regra aplicada: o projeto é compartilhado entre máquinas/pessoas, então nada de caminho absoluto
fixo; tudo resolve por variável de ambiente (`{env:...}` no config, `${VAR:-derive}` nos scripts).

### O que foi corrigido

1. **`runtime/config/makai/{opencode.jsonc,makai.jsonc}` e `runtime/config/makai_coder/makai.jsonc`**
   tinham dezenas de caminhos fixos `/mnt/...` (incl. um disco de dados de outro mount).
   Reescritos para a forma simbólica:
   - `.../tools/.local/share/makai_coder/X` -> `{env:MAKAICODE_DATA_DIR}/mcps/X`
   - `.../config/makai_coder` -> `{env:MAKAICODE_CONFIG_DIR}`
   - `.../dist/makai_coder` -> `{env:MAKAICODE_DATA_DIR}/bin`
   - `Makai_coder/mcp-bin/*.sh` -> `{env:MAKAICODE_DATA_DIR}/scripts/local/mcp-bin/*.sh`
2. **`runtime/config/makai_coder/tools/{aleph,gsd}-mcp.sh`**: tinham a raiz fixa em
   `/run/media/cas/...`. Agora derivam do próprio script (`$SELF/../../..`) ou de
   `MAKAICODE_PORTABLE_ROOT`.
3. **`runtime/config/makai_coder/service-local.json`**: `THATCH_OPENCODE_STATE_ROOT` apontava
   para `runtime/state` deste repo; agora usa o state dir portátil
   (`~/.config/ai.opencode.desktop.dev/makai_coder`, que é `$XDG_STATE_HOME/makai_coder`).
4. **`runtime/config/makai_coder/local-ai.json`**: `llama` apontava para `/run/media/...`;
   agora `~/.local/share/makai/tools/bin/llama-server-dual`. Os `folders`/`path` de modelos
   continuam sendo mounts externos de modelos (dados do usuário, fora do escopo de link simbólico).
5. **`runtime/config/makai_coder/research`**: era symlink para um disco não montado (quebrado).
   Recriado como symlink para `~/.local/share/makai/research`.

### Wrappers de MCP auto-localizáveis (bug real)

`mcp-bin/{aleph,gsd}-mcp.sh` eram copiados para três diretórios diferentes do data dir
(`mcp-bin/`, `scripts/local/mcp-bin/`, `.../local/mcp-bin/`) pela `bootstrap.ts`, mas assumiam
estar sempre em `mcp-bin/` (raiz do repo). Em `scripts/local/mcp-bin/` calculavam
`ROOT=.../scripts` e chamavam `.../scripts/script/local/mcp-bin/...` (inexistente). Agora os
wrappers são auto-localizáveis: sem aritmética de profundidade, usam
`MAKAICODE_PORTABLE_ROOT`/`MAKAICODE_TOOLS_DIR`/`MAKAICODE_DATA_DIR` com fallback XDG, igual ao
`gf-mcp.sh`. Corrigido nas 4 cópias versionadas (repo + assets).

### mcp-health: paths simbólicos e env do servidor

- `script/mcp-health.ts` comparava `existsSync` com o texto literal `{env:...}`; agora expande
  `{env:VAR}` com o mesmo mapa do loader antes de checar existência.
- O handshake não passava o `environment` do servidor ao filho; agora passa (era por isso que o
  `rea` parecia quebrado: o wrapper usa `MAKAICODE_REA_ROOT`).
- `MAKAICODE_REA_ROOT` no config runtime apontava para `.../opt/rea-mcp`; o payload real fica em
  `.../mcps/rea-mcp`. Corrigido.
- O fallback `/home/cas` foi trocado por `XDG_CONFIG_HOME`/`HOME`/`os.homedir()`.

### Verificação

- `node -e JSON.parse` dos três `.jsonc` reescritos: válidos.
- `grep -n '/mnt/\|/run/media\|/home/cas'` nos três `.jsonc`: nenhuma ocorrência restante.
- `bash -n` nas 4 cópias dos wrappers: ok.
- `bun -e "import ./script/mcp-health.ts" --dry-run` com o data dir real: `rea`, `computer`,
  `fork-tools`, `traducao`, `web-tools`, `electron-tools`, `gf-tools` sobem (`initialize ok`).
  `aleph`/`gsd` seguem OFF porque o `extras` de fato não existe no data dir atual (pendência de
  instalação, não de link); `gdb`/`linux`/`ghidra` dependem do venv do `mcp-python`.
- `oxlint` exit 0; `bun build` do `mcp-health.ts` ok.

### Porta do OAuth do GitLab (tests)

O callback do GitLab usava a porta fixa 8080, ocupada pelo `opencode2api` nesta máquina.
`packages/core/src/plugin/provider/gitlab.ts` agora lê `GITLAB_OAUTH_CALLBACK_PORT` (default 8080
preservado para o app real); o teste usa 18080. `provider-gitlab-oauth.test.ts`: 18/0.


### `verificar-antiloop.sh`: caminho do launcher

O script procurava o launcher em `$ROOT/abrir-novo-fork.sh` e checava as exportações
`LOOPWATCH_MODE`/`THATCH_*` ali. No layout instalado o launcher fica em
`scripts/local/abrir-novo-fork.sh` (a raiz só tem um wrapper fino que faz `exec`). Agora a
verificação escolhe o arquivo que de fato contém as variáveis: raiz (dev) -> `script/local/`
(repo) -> `scripts/local/` (instalado). Resultado: `verificar-antiloop.sh` volta a passar
(`RESULTADO: anti-loop e anti-pausa configurados`). Corrigido nas duas cópias (repo + assets).

### Raízes gerenciadas resolvem sem env (2026-12-11)

O loader de config (`packages/core/src/config/variable.ts`) agora resolve
`{env:MAKAICODE_DATA_DIR}`, `{env:MAKAICODE_CONFIG_DIR}` e `{env:HOME}` para o default XDG
canônico quando a variável não está em `process.env`. Isso cobre lançadores que não exportam
as variáveis (ex.: o binário `opencode` upstream do bundle opencode2api) e evita que o path
simbólico vire `/mcps/...`. Detalhes em `docs/CORRECOES-MCP-ENV-2026-12-11.md`.

