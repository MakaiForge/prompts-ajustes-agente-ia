# Bootstrap: pacotes de terceiros por distro (plano de implementação)

Data: 2026-12-11
Status: em implementação (faseada)

## Objetivo (pedido do usuário)
- Manter MCPs/funções do projeto dentro do build/binário (não subir MCPs no GitHub).
- Separar apenas pacotes de terceiros baixados (ffmpeg/VLC/audio/python venv etc.) em releases por distribuição.
- No repo: JSON(s) com URLs; bootstrap detecta OS/distro, baixa pacote da release correta, instala/configura (sudo/admin quando necessário) e só então abre ambiente normal.
- Linux: download por terminal. Windows: batch/PowerShell para baixar.
- Venv Python 3.10 Windows: pacote zip pronto na release (não obrigar usuário a criar venv).

## Estado atual (evidência)
- `packages/cli/assets/manifest.json` (v8): componentes embutidos (`unrestricted`, `opencode-defaults`, scripts, mcp-bundles, opencode2api) + terceiros (`ffmpeg` URL+sha256, `audio` kind audio-tools via `scripts/install-audio-tools.sh`, `system-deps` winget/apt/dnf/pacman/zypper, `uv`/`lean` via curl|irm).
- `packages/cli/src/bootstrap.ts`: já baixa URL com sha256 (`installDownloadComponent`), suporta manifestUrl/file-list, instala system-deps com elevação, roda audio installer em background, prepara mcp-python (uv + setup script) em background.
- `packages/cli/src/services/update-service.ts`: download com progresso/resume/sha256, loadManifest (file/URL), lock.
- `packages/cli/assets/scripts/install-audio-tools.sh`: Linux-only (bash/curl/python3/venv/cmake/gcc/git) baixa Piper+voz HF/GitHub e compila whisper.cpp; não cobre Windows/VLC.
- `packages/cli/src/services/mcp-python-runtime.ts`: assume uv + venv em `DATA/mcps/mcp-python/venv` (Linux paths/binários).
- MCPs externos/runtime: `gdb/linux/ghidra` usam `mcp-python` (venv 3.10); `rea/computer` managed-download; demais MCPs fork embutidos.

## Inventário de pacotes terceiros (precisa download)
| Componente | Tipo | Linux | Windows | Observação |
|---|---|---:|---:|---|
| ffmpeg/ffplay/ffprobe | binário | URL tar.xz (já) | URL zip (já) | manter download por URL/sha256; mover para catálogo JSON por distro |
| Piper TTS + voz pt_BR | áudio | wheel+onnx (script) | binário+onnx | Windows: precisa pacote pronto; não compilar |
| whisper.cpp/ggml-small | áudio STT | compila+baixa modelo | binário+modelo | Windows: pacote pronto; modelo pode ser URL fixa |
| VLC (playback áudio Windows) | app/dep | opcional (ffplay cobre) | necessário (pedido) | instalar via winget/URL conforme política; bootstrap pede admin |
| Python 3.10 venv (MCP Python) | runtime | uv cria venv local | zip venv pronto em release | não obrigar usuário criar venv |
| uv | ferramenta | curl install.sh | irm install.ps1 | pode ficar como user-deps; opcional se venv já vier pronto |
| Lean/elan | opcional | script | winget | opcional, não bloqueia |

## MCPs: dependências externas (não subir código MCP)
- Fork/embutidos: fork-tools,makaicode-tools,electron-tools,system-tools,traducao,web-tools,aleph,gsd,gf-tools,makai-forger-*,code-quality,web-dev,port-tools,forge-tools etc. => sem download de código.
- External/managed-download: `rea`, `computer` (manifest-managed/download). Manter mecanismo existente.
- Python MCPs (`linux`,`gdb`,`ghidra`): precisam Python 3.10 + venv + deps (mcp-python). Windows: fornecer venv zip; Linux: uv/setup.
- Áudio local (não MCP, mas feature): precisa ffmpeg + piper/whisper (+ VLC no Windows).

## Formato proposto (catálogo JSON por distro)
Arquivo: `manifests/thirdparty/<os>-<arch>.json` (publicado em release).
Campos mínimos:
```json
{
  "schemaVersion": 1,
  "os": "windows|linux",
  "arch": "x64|arm64",
  "distro": "generic|ubuntu|debian|arch|fedora|gentoo",
  "packages": [
    {
      "id": "ffmpeg",
      "kind": "archive|file-list|zip-venv",
      "url": "...",
      "sha256": "...",
      "archive": "zip|tar.gz|raw",
      "target": "components/ffmpeg",
      "bins": ["ffmpeg.exe"],
      "required": false
    }
  ]
}
```
Manifest do app passa a apontar `thirdparty_catalog_url` (por OS/arch) ou lista de URLs; bootstrap baixa JSON, resolve pacote por id/distro, baixa arquivos e entrega ao instalador.

## Fases
### Fase 1 — levantamento + MD (esta)
- [x] Mapear manifest/bootstrap/scripts/mcp runtime.
- [x] Identificar terceiros baixados e deps por MCP.
- [x] Escrever plano.

### Fase 2 — schema/manifest
- Adicionar `thirdparty` no manifest: URL de catálogo por plataforma (+ canal/release).
- Manter `mcp-bundle`/MCPs embutidos intactos.
- Adicionar componente `vlc` (Windows) e `python-runtime` (Windows venv zip) como third-party.

### Fase 3 — downloader + bootstrap
- Bootstrap: detectar OS/arch/distro (`/etc/os-release`, ID/ID_LIKE) antes de baixar.
- Baixar JSON do catálogo (release/distro), validar schema/sha256 quando fornecido.
- Gerar/usar downloader: Linux shell (`curl/wget`) e Windows `.cmd`/PowerShell para baixar URLs do JSON para cache/pasta.
- Bootstrap monitora processo/download e só instala após download ok; instalação continua no bootstrap (sudo/admin).

### Fase 4 — pacotes específicos
- ffmpeg: migrar para entrada de catálogo (compat com atual).
- áudio Windows: pacote zip (piper+whisper+modelos) + VLC via winget/URL definida.
- áudio Linux: manter script atual como fallback; preferir pacote quando existir.
- mcp-python Windows: baixar/extrair venv 3.10 zip; Linux mantém uv/setup.

### Fase 5 — build/release/docs
- Atualizar manifest/build scripts para não embutir pacotes terceiros grandes; manter MCPs.
- Gerar arquivos de release: `thirdparty-windows-x64.json`, `thirdparty-linux-x64.json`, zips.
- Documentar antes/depois, comandos, limites.
- Testes: bootstrap unit + smoke `--single`.

## Riscos / decisões abertas
- VLC no Windows: winget (requer fonte) vs URL MSI/zip fixa com sha256 (mais determinístico). Preferir URL+sha256 no catálogo; winget como fallback.
- Venv Windows 3.10: resolvido com runtime Python 3.10.11 montado do embed oficial no layout
  venv/Scripts (zip no pack, sha `7c78702a…`), verificado com wine.
- Distro Linux: usar catálogo `generic` por padrão; campos `distro` para overrides (apt/dnf/pacman/zypper/gentoo).
- Não remover caminho antigo de imediato: manter compatibilidade (fallback) para não quebrar installs existentes.

## Implementado nesta rodada (evidência)
- `packages/cli/assets/manifest.json`: adicionou `thirdparty.catalogs` (windows-x64/linux-x64), `thirdparty_id` em ffmpeg/audio, componente `vlc` (windows, winget + detecção) e `python-venv-mcp` (os windows-x64).
- `packages/cli/assets/thirdparty/*.json` + `manifests/thirdparty/*.json`: catálogos por distro/plataforma com URLs/SHA256 reais (ffmpeg, VLC, python embed, piper, voz, whisper, ggml-small, venv runtime); nenhum placeholder restante.
- `packages/cli/assets/scripts/download-thirdparty.{sh,cmd}`: downloader por catálogo (Linux curl/bash, Windows PowerShell/cmd), cache + verificação sha256.
- `packages/cli/src/bootstrap.ts`: detecta OS/arch/distro (`/etc/os-release`), carrega catálogo third-party, dispara downloader antes do scan/install, instala pacote third-party por `thirdparty_id` (archive/file-list-manifest/installer/script/uv-bootstrap), filtro por `os`, fallback para fluxo existente.
- `packages/cli/src/services/mcp-python-runtime.ts`: suporta venv Windows (`Scripts/python.exe`) e provider `bundled-venv`; Linux mantém uv.
- `packages/cli/script/build.ts`: inclui `assets/thirdparty` no pacote de bootstrap.
- `manifests/thirdparty/README.md`: formato/publicação/venv Windows.

## Antes / Depois
- Antes: ffmpeg vinha hardcoded no manifest (URL direta) e áudio Windows/Linux dependia de fluxo específico (script bash p/ áudio; sem VLC catalogado; sem venv Windows pré-pronto; sem catálogo JSON por distro).
- Depois: bootstrap tem catálogo third-party por OS/distro, downloader dedicado (.sh/.cmd), manifest aponta catálogo, e componentes de terceiros podem ser resolvidos por JSON de release (mantendo fallback). MCPs continuam embutidos no build.

## Validação
- `bunx tsc --noEmit -p tsconfig.json` (packages/cli): OK.
- Build smoke linux-x64 anterior: OK.
- Assets Windows: venv runtime 3.10.11 gerado do embed oficial e testado com wine; catálogos com hashes reais. Publicação no GitHub Releases é passo operacional, não pendência de código.

---

## Documentação operacional — pacotes de terceiros ("Downloader")

Atualizado: 2026-12-11. Esta seção consolida o que é baixado, onde está o downloader
e quais pacotes o sistema operacional precisa por distribuição.

### O sistema "Downloader" já existe

- **Função**: `runThirdPartyDownloader` — `packages/cli/src/bootstrap.ts:533`.
- **Seleção de catálogo**: `packages/cli/src/bootstrap.ts` (~515-525) lê
  `thirdparty.catalogs[<os>-<arch>]` do manifest e usa cache em
  `DATA/state/thirdparty-catalog.json`.
- **Downloaders**:
  - Linux: `packages/cli/assets/scripts/download-thirdparty.sh` — bash + `python3` + `curl`;
    destino `DATA/downloads/thirdparty/<id>/`.
  - Windows: `packages/cli/assets/scripts/download-thirdparty.cmd` — PowerShell `Invoke-WebRequest`.
- **Catálogos**:
  - Embutidos no build: `packages/cli/assets/thirdparty/{linux-x64,windows-x64}.json`.
  - Publicação de release: `manifests/thirdparty/{linux-x64,windows-x64}.json`.
- **Base de release**: `https://github.com/MakaiForge/prompts-ajustes-agente-ia/releases/download`
  (`thirdparty.release_base` no manifest).
- **Instalação**: `installThirdPartyPackage` — `packages/cli/src/bootstrap.ts:552`, com os kinds
  `archive`, `zip-venv`, `installer`, `file-list-manifest`, `script`, `uv-bootstrap`.
  Verifica SHA256 quando não for `TODO*` e extrai tar/zip.
- **Deps de SO**: componente `system-deps` do manifest instala por gerenciador (sudo/admin):
  `apt`/`dnf`/`pacman`/`zypper` no Linux e `winget` no Windows.

### Fluxo (bootstrap)

1. Detecta OS/arch/distro (`/etc/os-release`, `ID`/`ID_LIKE`).
2. Seleciona o catálogo do build ou o cache de release.
3. Roda o downloader → `DATA/downloads/thirdparty/<id>/`.
4. Instala cada pacote conforme `kind`/`target` (com checagem de SHA256).
5. Instala `system-deps` e depois abre o ambiente normal.

### Inventário de pacotes de terceiros (o que é baixado)

| id | kind | Linux | Windows | required | Estado |
|---|---|---|---|---|---|
| `ffmpeg` | archive | tar.xz BtbN (GPL) | zip BtbN (GPL) | não | URL+SHA256 reais |
| `audio-tools` | script / file-list | build via `install-audio-tools.sh` | piper+whisper como `file-list` no catálogo | não | ok |
| `python-venv-mcp` | uv-bootstrap / archive | uv + `mcp-python-setup.sh` (CPython 3.10) | `python310-venv-mcp-windows-x64.zip` (runtime venv) | não | ok (sha `7c78702a…`) |
| `vlc` | installer | opcional (`ffplay` cobre) | instalador VLC 3.0.21 | não | ok (sha `9742689a…`) |
| `system-deps` | system-deps | apt/dnf/pacman/zypper | winget | não | ok |
| `uv` | user-deps | `curl astral.sh/uv` | `irm astral.sh/uv` | não | ok |
| `lean`/`elan` | user-deps | script elan | winget `Lean.Elan` | não | opcional |
| `opencode2api` | managed-http | binário embutido por plataforma | `.exe` embutido | sim | embutido no build |

Cada entrada de catálogo aceita: `id`, `kind`, `url`, `sha256`, `archive`, `target`, `bins`,
`required`, `description` e, quando aplicável, `linux_script`/`install`.

### Dependências por distribuição

O **downloader** em si precisa de `curl` + `python3` (Linux) ou PowerShell (Windows). O pacote
**áudio** (`install-audio-tools.sh`) baixa wheel do Piper, `ggml-small.bin` (~466 MB) e compila
`whisper.cpp` — logo precisa de toolchain C/C++ e CMake.

| Distro (gerenciador) | Base (system-deps) | Extra p/ áudio (compilar) | Extra p/ venv MCP |
|---|---|---|---|
| Debian/Ubuntu (`apt`) | git python3 curl unzip ripgrep | build-essential cmake python3-venv | uv (gerenciado) |
| Fedora (`dnf`) | git python3 curl unzip ripgrep | gcc gcc-c++ make cmake | uv |
| Arch (`pacman`) | git python curl unzip ripgrep | base-devel cmake | uv |
| openSUSE (`zypper`) | git python3 curl unzip ripgrep | gcc gcc-c++ make cmake | uv |
| Gentoo (`emerge`) | **não coberto** no `system-deps` | gcc make cmake (manual) | uv |
| Windows (`winget`) | Git.Git, Python.Python.3.12 | pacote pré-pronto (sem compilar) | zip venv pré-pronto |
| VLC (todas) | `vlc` (apt/dnf/pacman/zypper) ou winget `VideoLAN.VLC` | — | — |

### MCPs: quem depende de terceiros

- **Embutidos no build (fork)**: `fork-tools`, `makaicode-tools`, `system-tools`, `traducao`,
  `web-tools`, `aleph`, `gsd`, `gf-tools`, `makai-forger-*`, `forge-tools`, `code-quality`,
  `web-dev`, `electron-tools`, `dev-intel`, `eng-tools`. → não baixam código, só precisam de `bun`.
- **MCP Python** (`linux`, `gdb`, `ghidra`): usam o venv 3.10 do produto
  (`DATA/mcps/mcp-python/venv`), criado por `uv` + `mcp-python-setup.sh`
  (pacotes `gdb-mcp`, `linux-mcp-server`, `ghidra-src`). Windows precisa do zip venv no release.
- **Managed-download**: `rea` (Linux), `computer` (desktop/navegador). Mantêm o mecanismo existente.
- **Externos** (`ghidra`, `gdb`, `wine-tools`): o launcher existe, mas o recurso depende de
  Ghidra/GhidraMCP aberto, `gdb` do sistema + programa-alvo, e `wine`/Proton instalados.

### Verificação (comandos)

```bash
# Baixar/verificar o catálogo Linux (idempotente, confere sha256):
bash packages/cli/assets/scripts/download-thirdparty.sh \
  packages/cli/assets/thirdparty/linux-x64.json /tmp/makai-tp

# Preparar/verificar o venv Python dos MCPs (Linux):
bash packages/cli/assets/scripts/mcp-python-setup.sh
# Checar artefatos de áudio:
bash packages/cli/assets/scripts/install-audio-tools.sh --check
```

### Pendências / limites

- Sem placeholders: todos os SHA256 são reais; o venv Windows é runtime 3.10.11 do embed oficial
  (testado com wine). Publicar os assets no GitHub Releases é passo operacional.
- Gentoo não está no `system-deps` (só apt/dnf/pacman/zypper).
- Teste em Windows real (VLC/venv/áudio) continua recomendado, mas não bloqueia os catálogos.

## Status final (2026-12-11)
- Catálogos `windows-x64`/`linux-x64` com URLs oficiais + SHA256 verificados (sem TODO/RELEASE_FILL_REQUIRED).
- `python310-venv-mcp-windows-x64.zip` (base Python 3.10.11 embeddable, layout venv/Scripts) presente no pack; verificado com wine (`3.10.11`).
- Script de build Windows para gerar venv MCP completo: `manifests/thirdparty/windows-x64/build/build-python-venv-mcp.ps1`.

## Pendências reais (exigem ambiente Windows/real)
- Executar `build-python-venv-mcp.ps1` em Windows real para instalar deps MCP (pip/site-packages) e republicar zip+SHA256.
- Teste real bootstrap Windows (VLC silent/admin, extração piper/whisper, paths) e Linux distro alvo.
- Publicar binários grandes como Release assets (não commitar no git).
