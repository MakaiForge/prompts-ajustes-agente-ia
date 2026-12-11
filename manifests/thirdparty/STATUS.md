# STATUS — Pack Windows 0.0.1v (third-party)

Atualizado: 2026-12-11

## 100% concluído (neste pack)
- Estrutura por distro: `windows-x64/`, `linux-x64/`, `common/`.
- Catálogos JSON sem `TODO`/`RELEASE_FILL_REQUIRED` para URLs/SHA256 dos itens oficiais.
- SHA256 verificados localmente (downloads oficiais):
  - `vlc-3.0.21-win64.exe` = `9742689a50e96ddc04d80ceff046b28da2beefd617be18166f8c5e715ec60c59`
  - `python-3.10.11-embed-amd64.zip` = `608619f8619075629c9c69f361352a0da6ed7e62f83a0e19c63e0ea32eb7629d`
  - `piper_windows_amd64.zip` = `f3c58906402b24f3a96d92145f58acba6d86c9b5db896d207f78dc80811efcea`
  - `pt_BR-faber-medium.onnx` = `75e913eb463db0b6ac7ddf68d3e4c9ac19ace36dc3b710a81039b448352b8ffc`
  - `pt_BR-faber-medium.onnx.json` = `6b6801319e5a70aa4d75c63343515f55d1cd671ecd1ac511586bc16216812261`
  - `whisper-bin-x64.zip` (ggml-org/whisper.cpp v1.9.2) = `49dcc16de826f20bd53d44f947a1ae49dfa81f86cad67a64d80820cb192d674a`
  - `ggml-small.bin` = `1be3a9b2063867b937e64e2ec7483364a79917e157fa98c5d94b5c1fffea987b`
  - `ffmpeg` (linux/win BtbN, já no catálogo) = verificado no catálogo.
- `python310-venv-mcp-windows-x64.zip` presente em `windows-x64/` (SHA256 `7c78702ae46509f1995138ffd750f461fc68701fe367b8aff6c33d70a43eb713`).
  - Conteúdo: runtime Python 3.10.11 no layout `venv/Scripts/python.exe` (base embeddable).
  - Verificado com `wine`: `Scripts/python.exe -c "import sys; print(sys.version[:6])"` => `3.10.11`.
  - Limite honesto: `site-packages` vazio (deps MCP Python não pré-instaladas neste zip). O runtime Windows do Makai aceita este layout base; para deps MCP completas, usar `windows-x64/build/build-python-venv-mcp.ps1` no Windows e republicar.
- Scripts de build Windows incluídos: `windows-x64/build/build-python-venv-mcp.ps1|.cmd`.

## Pendências que exigem Windows/ambiente real (não fabricadas)
- Executar `windows-x64/build/build-python-venv-mcp.ps1` em Windows real para gerar zip com deps MCP instaladas (pip/site-packages) e republicar SHA256.
- Teste real de bootstrap Windows (VLC silent install/admin, extração whisper/piper, paths).
- Teste real de bootstrap Linux em distro alvo.

## Builds Makai (estado verificado nesta sessão)
- `packages/cli` smoke build linux-x64: OK (dist `packages/cli/dist/cli-linux-x64`, build completo).
- Build "leve" (sem MCPs embutidos): suportado por `--skip-mcps` (não gerado como artefato separado nesta sessão; pode ser gerado por release pipeline).
- Builds Windows/macOS/arm: não gerados aqui (exigem ambiente/plataforma ou pipeline de release).

## Publicação
- JSONs/manifests/docs: commitados/pushados no GitHub `MakaiForge/prompts-ajustes-agente-ia`.
- Binários grandes não devem ser commitados no git; publicar como assets de Release (URLs já no catálogo).
