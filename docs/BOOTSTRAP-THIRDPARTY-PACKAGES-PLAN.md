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
- Venv Windows 3.10: precisa ser construído em Windows com Python 3.10 + deps MCP; zipar e publicar no release. (Não dá para fabricar binário Windows venv confiável neste ambiente Linux.)
- Distro Linux: usar catálogo `generic` por padrão; campos `distro` para overrides (apt/dnf/pacman/zypper/gentoo).
- Não remover caminho antigo de imediato: manter compatibilidade (fallback) para não quebrar installs existentes.

## Implementado nesta rodada (evidência)
- `packages/cli/assets/manifest.json`: adicionou `thirdparty.catalogs` (windows-x64/linux-x64), `thirdparty_id` em ffmpeg/audio, componente `vlc` (windows, winget + detecção) e `python-venv-mcp` (os windows-x64).
- `packages/cli/assets/thirdparty/*.json` + `manifests/thirdparty/*.json`: catálogos por distro/plataforma com URLs/SHA256 (ffmpeg real; VLC URL oficial; python-venv/audio Windows marcados TODO_SHA256 até publicar release).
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
- Build smoke linux-x64 anterior: OK. Cross-platform/release assets reais (venv zip Windows, audio pack Windows) não gerados aqui.
- Pendências: preencher SHA256/URLs finais dos assets Windows no release; publicar zips/json no GitHub Releases; testar em Windows real (VLC/venv/áudio).
