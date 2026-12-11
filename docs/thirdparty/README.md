# Pacotes de terceiros (Downloader)

Documentação operacional dos pacotes que o MakaiCode baixa de terceiros.
Atualizado: 2026-12-11.

## O sistema "Downloader" já existe

- **Download**: `runThirdPartyDownloader` — `packages/cli/src/bootstrap.ts:533`.
- **Instalação**: `installThirdPartyPackage` — `packages/cli/src/bootstrap.ts:552`.
- **Downloaders**:
  - Linux: `packages/cli/assets/scripts/download-thirdparty.sh` (bash + `python3` + `curl`).
  - Windows: `packages/cli/assets/scripts/download-thirdparty.cmd` (PowerShell).
- **Catálogos**:
  - Embutidos no build: `packages/cli/assets/thirdparty/{linux-x64,windows-x64}.json`.
  - Publicação de release: `manifests/thirdparty/{linux-x64,windows-x64}.json`.
- **Base de release**: `thirdparty.release_base` no manifest →
  `https://github.com/MakaiForge/prompts-ajustes-agente-ia/releases/download`.
- **Destino do download**: `DATA/downloads/thirdparty/<id>/`.

## Arquivos desta pasta

- `INVENTARIO.md` — pacotes, versões e estado de cada um.
- `DISTROS.md` — dependências de sistema por distribuição.
- `RELEASE-V2.md` — verificação da release, correção do que faltar e publicação V2.
- Plano completo (contexto e histórico): `../BOOTSTRAP-THIRDPARTY-PACKAGES-PLAN.md`.

## Regra

- Pacotes de terceiros = binários/scripts baixados de fora. **MCPs embutidos do fork NÃO vão aqui**
  (eles só precisam de `bun`).
- Na release valem URLs + `sha256` reais; `TODO_*` só em draft local.
- `required: false` em tudo hoje: o sistema funciona sem; os pacotes habilitam áudio, VLC, venv MCP
  pré-pronto etc.
