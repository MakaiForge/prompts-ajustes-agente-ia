# Dependências por distribuição

O downloader em si precisa de `curl` + `python3` (Linux) ou PowerShell (Windows).
O pacote **áudio** compila `whisper.cpp` → precisa de toolchain C/C++ e CMake.
O venv MCP é criado por `uv` + `mcp-python-setup.sh`.

## Base (system-deps) + extras

| Distro (gerenciador) | Base (system-deps) | Extra p/ áudio (compilar) | Extra p/ venv MCP |
|---|---|---|---|
| Debian/Ubuntu (`apt`) | `git python3 curl unzip ripgrep` | `build-essential cmake python3-venv` | `uv` (gerenciado) |
| Fedora (`dnf`) | `git python3 curl unzip ripgrep` | `gcc gcc-c++ make cmake` | `uv` |
| Arch (`pacman`) | `git python curl unzip ripgrep` | `base-devel cmake` | `uv` |
| openSUSE (`zypper`) | `git python3 curl unzip ripgrep` | `gcc gcc-c++ make cmake` | `uv` |
| Gentoo (`emerge`) | **não coberto** no `system-deps` | `gcc make cmake` (manual) | `uv` |
| Windows (`winget`) | `Git.Git`, `Python.Python.3.12` | pacote pré-pronto (sem compilar) | zip venv pré-pronto |
| VLC (todas) | `vlc` via apt/dnf/pacman/zypper ou winget `VideoLAN.VLC` | — | — |

## Notas

- **Gentoo não está no `system-deps`**: instalação manual (ou adicionar suporte no `bootstrap.ts`).
- Em Windows o áudio não compila: usa `audio-windows-x64.json` (arquivos prontos).
- `vlc` é opcional no Linux (`ffplay` do ffmpeg cobre); útil no Windows.
- `uv` é baixado do site oficial (não é pacote do gerenciador da distro).
