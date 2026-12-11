# Inventário de pacotes de terceiros

Fonte: `packages/cli/assets/thirdparty/{linux-x64,windows-x64}.json` e
`manifests/thirdparty/{linux-x64,windows-x64}.json` (release).
Atualizado: 2026-12-11. Sem pendências.

## Tabela

| id | kind | Linux | Windows | required | Versão / fonte | Estado |
|---|---|---|---|---|---|---|
| `ffmpeg` | `archive` | `tar.xz` BtbN GPL | `zip` BtbN GPL | não | `ffmpeg-N-129635-g8f9c584491` (autobuild 2026-12-07) | URL + SHA256 reais |
| `audio-tools` | `script` (Linux) / `file-list` (Win) | build local via `install-audio-tools.sh` | piper + whisper embutidos como `file-list` no catálogo | não | Piper 2023.11.14-2, whisper.cpp v1.9.2, `ggml-small.bin` (~488 MB) | ok |
| `python-venv-mcp` | `uv-bootstrap` (Linux) / `archive` (Win) | `uv` + `mcp-python-setup.sh` | `python310-venv-mcp-windows-x64.zip` (runtime venv) | não | CPython 3.10.11 (embed oficial) | ok (sha `7c78702a…`) |
| `vlc` | `installer` | opcional (`ffplay` cobre) | instalador VLC | não | VLC `3.0.21` win64 | ok (sha `9742689a…`) |
| `system-deps` | `system-deps` | apt/dnf/pacman/zypper | winget | não | — | ok |
| `uv` | `user-deps` | `curl astral.sh/uv` | `irm astral.sh/uv` | não | latest | ok |
| `lean` / `elan` | `user-deps` | script elan | winget `Lean.Elan` | não | — | opcional |
| `opencode2api` | `managed-http` | binário embutido | `.exe` embutido | **sim** | embutido por plataforma | ok |

## Campos aceitos por pacote

`id`, `kind`, `url`, `sha256`, `archive` (zip/tar.xz), `target`, `bins`, `required`,
`description`, e quando aplicável `linux_script` / `install` / `detect`.

## Observações

- Todos os pacotes têm URL + SHA256 reais; nenhum `TODO_*`/`RELEASE_FILL_REQUIRED` restante.
- `python-venv-mcp` no Windows é um runtime Python 3.10.11 (layout `venv/Scripts`) montado do
  embed oficial, testado com wine; o zip acompanha o pack.
- `audio-windows-x64.json` não existe separado: piper/whisper estão como `file-list` no catálogo.
- `whisper.cpp` usa `v1.9.2` (v1.7.4 dava 404); `piper-windows` promove `piper.exe` via `bins`.
