# Bootstrap / Release / Update — Makai

## Objetivo

O Bootstrap do Makai é um pacote **leve (Categoria A)** com payload próprio e mecanismos para descobrir, baixar, verificar, instalar e atualizar ferramentas/dependências externas (Categoria B).

O pacote Bootstrap **não** embute payloads externos pesados (modelos, binários de terceiros, MCPs vendorizados, `node_modules`, caches).

## Separação de categorias

### Categoria A — payload próprio (vai no ZIP bootstrap)
- `manifest.json` — manifesto de componentes do bootstrap.
- `release.json` — metadados da release (versão, alvo, OS/distro/arch, hashes/tamanhos dos arquivos).
- `bootstrap/` — helpers Python auditáveis (`bootstrap.py`, `verifier.py`, `python_runtime.py`, `dependency_manager.py`, `installer.py`).
- `scripts/` — instalação/atualização/verificação (shell no Linux, PowerShell no Windows).
- `runtimes/python-runtime.json` — metadado do runtime Python MCP.
- `tools/registry.json` — catálogo/registro MCP.
- `external-deps/` — índice e manifestos de dependências externas (somente metadados/URLs/hashes).
- `release/` — índice/targets de release.
- `config/` — referências de configuração (`mcp-index.json`, `CONFIG-MAP.md`).

### Categoria B — dependências externas (não vão no ZIP bootstrap)
Instaladas seletivamente por manifesto: FFmpeg, áudio Piper/Whisper, runtimes Python/uv, pacotes de sistema, etc.
Fonte de verdade: `packages/cli/assets/external-deps/*.json` e `targets/*.json`.

## Artefatos gerados (local)

Gerador: `packages/cli/script/package-bootstrap-release.ts`

Exemplo (Ubuntu x64 v0.0.1):

```bash
bun packages/cli/script/package-bootstrap-release.ts --target ubuntu-x64 --version 0.0.1 --out dist/releases --repo MakaiForge/prompts-ajustes-agente-ia
```

Saídas:
- `dist/releases/makai-bootstrap-ubuntu-x64-0.0.1.zip`
- `dist/releases/makai-bootstrap-ubuntu-x64-0.0.1.report.json`
- `dist/releases/SHA256SUMS.bootstrap-v0.0.1.txt` (quando gerado)

O ZIP contém raiz `makai-bootstrap-<target>-<version>/` e **apenas** scripts da plataforma alvo.

## Release Ubuntu x64 0.0.1 (prioridade)

- Target: `ubuntu-x64` (compatíveis: ubuntu/linuxmint/pop/elementary/zorin)
- Versão: `0.0.1`
- Pacote: `makai-bootstrap-ubuntu-x64-0.0.1.zip`
- SHA-256: ver `packages/cli/assets/release/index.json` e `dist/releases/SHA256SUMS.bootstrap-v0.0.1.txt`
- URL esperada (GitHub Release): definida em `packages/cli/assets/release/index.json` (`releaseTag` por alvo)

Validação local realizada (nesta máquina):
- empacotamento ZIP real;
- `release.json` interno com inventário de arquivos + SHA-256/tamanho por arquivo;
- `bootstrap/bootstrap.py verify-package --path <pacote-extraído>` => ok;
- `scripts/bootstrap-verify.sh` no pacote extraído => ok;
- hash/tamanho do ZIP conferem com o índice.

Não houve publicação GitHub nesta execução: repositório remoto/destino não estava configurado no fork (`git remote -v` vazio). A publicação deve usar destino/credencial confirmados.

## Instalação

### Ubuntu/Linux (shell)
```bash
unzip makai-bootstrap-ubuntu-x64-0.0.1.zip
cd makai-bootstrap-ubuntu-x64-0.0.1
bash ./scripts/bootstrap-install.sh
bash ./scripts/bootstrap-verify.sh
```

O instalador:
- detecta gerenciador (`apt/dnf/pacman/zypper`);
- lista pacotes de sistema faltantes e o motivo;
- pede confirmação antes de usar `sudo`;
- usa **sudo nativo** (nunca formulário próprio, nunca captura/salva senha);
- cria venv Python isolado em `${MAKAICODE_DATA_DIR:-~/.local/share/makai}/bootstrap/venv`;
- não usa `sudo pip` / não instala pip global.

### Windows (PowerShell)
```powershell
Expand-Archive .\makai-bootstrap-windows-x64-0.0.1.zip
cd .\makai-bootstrap-windows-x64-0.0.1
.\scripts\bootstrap-install.ps1
.\scripts\bootstrap-verify.ps1
```

Windows:
- detecta Python via `py -3` / `python`;
- cria venv em `%LOCALAPPDATA%\makai\bootstrap\venv` (ou `MAKAICODE_DATA_DIR`);
- elevação/UAC apenas quando necessária para pacotes de sistema (fluxo de deps externas); instalação do venv não pede admin;
- sem Bash/sudo/pacman/apt.

## Python venv

- Bootstrap helper venv: `${MAKAICODE_DATA_DIR}/bootstrap/venv` (Linux) ou `%LOCALAPPDATA%\makai\bootstrap\venv` (Windows).
- MCP Python setup: `scripts/mcp-python-setup.sh` / `scripts/mcp-python-setup.ps1` (usa uv/CPython gerenciado quando disponível; sem pip global).
- Metadado: `runtimes/python-runtime.json`.

## Dependências externas (Categoria B)

```bash
makai bootstrap external --action plan --json
makai bootstrap external --action install --dry-run=false
```

Princípios:
- download seletivo por manifesto/plataforma;
- HTTPS + verificação SHA-256 + tamanho;
- staging/part + validação antes de aplicar;
- estado em `${MAKAICODE_DATA_DIR}/bootstrap/`;
- falhas registradas; sem reinstalar o que já está ok.

## Atualização / rollback

- Updater do Makai: `packages/cli/src/services/update-service.ts` (download com resume, SHA-256, staging, apply atômico, backup, rollback, lock).
- `packages/cli/src/services/updater.ts` permanece bloqueado para auto-update Makai sem `MAKAI_UPDATE_URL`.
- Scripts de pacote: `bootstrap-update.sh/.ps1` aplicam pacote já baixado/verificado de forma atômica (backup + staging).
- Rollback de release Makai (CLI): `makai update rollback --confirm` (mecanismo existente em `update-service.ts`).

## Publicação GitHub (segura)

Comando (dry-run por padrão):

```bash
makai bootstrap release --action publish-plan --source packages/cli/assets/release/index.json --package-file dist/releases/makai-bootstrap-ubuntu-x64-0.0.1.zip --json
```

Publicação real (somente com destino/credencial confirmados):

```bash
makai bootstrap release --action publish --allow-publish --repo <owner/repo> --tag bootstrap-v0.0.1-ubuntu-x64 --package-file dist/releases/makai-bootstrap-ubuntu-x64-0.0.1.zip --json
```

Regras:
- usa `gh` autenticado ou ambiente já autenticado; **nunca** imprime token/segredo;
- bloqueia sem `--allow-publish`;
- verifica release após envio (`gh release view`).

## Interface (TUI/Electron)

- TUI: `makai bootstrap ui` (fallback normal se TUI não carregar).
- Electron: painel Bootstrap lê `bootstrap.json` / `bootstrap-progress.json` via IPC (`AppGetBootstrapStatus`).
- Ambos devem refletir estado real do runtime (sem progresso falso).

## Compatibilidade de releases (matriz)

- Prioridade validada localmente: Ubuntu x64 0.0.1.
- Preparados/template: Arch, Debian, Fedora, openSUSE, Windows x64 (manifestos/targets/scripts; validar por plataforma antes de declarar compatibilidade real).
- Sem ARM.

## Como adicionar nova ferramenta externa

1. Adicionar entrada em `packages/cli/assets/external-deps/manifest.<plataforma>.json` (id, versão, url, sha256, size, install/verify, deps).
2. Atualizar `targets/<plataforma>.json` se necessário.
3. Validar com `makai bootstrap external --action plan --json`.
4. Não embutir payload pesado no ZIP bootstrap.

## Como criar nova release bootstrap

1. Atualizar versão/artefatos.
2. Gerar ZIP: `bun packages/cli/script/package-bootstrap-release.ts --target <alvo> --version <versão> --out dist/releases --repo <owner/repo>`.
3. Conferir `*.report.json` e `release.json` interno.
4. Gerar SHA256SUMS.
5. Atualizar `packages/cli/assets/release/index.json` e `targets/<alvo>.json` com sha256/size/url/tag reais.
6. Rodar `makai bootstrap release --action publish-plan ...`.
7. Publicar somente com destino/credencial confirmados.
8. Confirmar com `gh release view`/download/hash.