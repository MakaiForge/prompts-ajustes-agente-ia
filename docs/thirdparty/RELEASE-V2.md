# Verificação da release e publicação V2

Alvo: repo `MakaiForge/prompts-ajustes-agente-ia` (branch `main`).
Base de assets: `https://github.com/MakaiForge/prompts-ajustes-agente-ia/releases/download`.

## O que a release precisa conter

Da documentação do repo (`manifests/thirdparty/README.md`):

- `windows-x64.json` / `linux-x64.json` (flat) e `windows-x64/catalog.json` / `linux-x64/catalog.json`
  (por distro), com URL + SHA256 reais.
- `python310-venv-mcp-windows-x64.zip` (runtime Python 3.10.11, layout venv; zip do pack,
  sha `7c78702a…3eb713`).
- Piper/whisper já embutidos como `file-list` no catálogo (sem `audio-windows-x64.json` separado).
- (opcional) pacotes por distro Linux.

## Procedimento (quando a release aparecer)

1. **Detectar** (o watch `aut_264f12b4b001GLub3tKSRc2iST` avisa a cada 10 min; ou manual):
   ```bash
   gh release list -R MakaiForge/prompts-ajustes-agente-ia
   gh release view <tag> -R MakaiForge/prompts-ajustes-agente-ia --json tagName,assets
   ```
2. **Baixar os assets** para uma pasta de trabalho:
   ```bash
   gh release download <tag> -R MakaiForge/prompts-ajustes-agente-ia -D /tmp/makai-release
   ```
3. **Conferir os JSONs** — cada pacote precisa de `id`, `kind`, `url`, `sha256` real (sem `TODO_*`),
   `archive`/`target` coerentes. Comparar com o conjunto exigido:
   `ffmpeg`, `audio-tools`, `python-venv-mcp`, `vlc` (Windows), e os de sistema (`system-deps`, `uv`).
4. **Completar o que faltar** a partir do fork:
   - Catálogo: `packages/cli/assets/thirdparty/{linux-x64,windows-x64}.json`.
   - Scripts: `packages/cli/assets/scripts/{download-thirdparty.sh,download-thirdparty.cmd,install-audio-tools.sh,mcp-python-setup.sh}`.
   - Se faltar um pacote/binário que existe no fork, empacotar (zip) e incluir na release.
5. **Re-empacotar como V2**:
   - Montar a pasta da release com catálogos corrigidos + assets referenciados.
   - Zipar e gerar `sha256` dos arquivos novos.
   - Publicar como nova tag, ex.: `thirdparty-windows-x64-v2` / `thirdparty-linux-x64-v2`.
   ```bash
   gh release create <tag-v2> -R MakaiForge/prompts-ajustes-agente-ia /caminho/*.json /caminho/*.zip \
     --title "<tag-v2>" --notes "V2: catálogos completos + sha256"
   ```
6. **Documentar e comentar**:
   - Atualizar `manifests/thirdparty/*.json` e `docs/releases/<data>.md` no repo.
   - Comentar no commit/PR/release do repo com o resumo do que foi corrigido.
   - Atualizar `docs/thirdparty/` e `docs/BOOTSTRAP-THIRDPARTY-PACKAGES-PLAN.md` no fork.

## Regra de segurança

- Não subir segredos. Não sobrescrever release publicada sem necessidade; preferir nova tag V2.
- Validar `sha256` após baixar (`sha256sum`) antes de redistribuir.
