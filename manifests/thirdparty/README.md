# Third-party packages (release assets)

JSONs com URLs/SHA256 de pacotes de terceiros por plataforma. MCPs do projeto **não** vão aqui.

## Arquivos
- `windows-x64.json` — catálogo Windows x64
- `linux-x64.json` — catálogo Linux x64

## Publicação (release GitHub)
Publicar como assets de release (ex.: `thirdparty-windows-x64`):
- `windows-x64.json` / `linux-x64.json`
- `python310-venv-mcp-windows-x64.zip` (venv Python 3.10 pré-pronto, construído em Windows)
- `audio-windows-x64.json` + arquivos referenciados (piper/whisper/modelos)
- (opcional) pacotes por distro Linux

## venv Windows (Python 3.10)
Construir em máquina Windows x64 com Python 3.10:
```powershell
py -3.10 -m venv venv
.\venv\Scripts\python -m pip install --upgrade pip
.\venv\Scripts\python -m pip install -r <requirements-mcp-python.txt>
Compress-Archive -Path venv\* -DestinationPath python310-venv-mcp-windows-x64.zip
```
Depois preencher `sha256` no `windows-x64.json`.

## Regra
- URLs + sha256 reais (sem placeholder em release). `TODO_*` só em draft local.
- Bootstrap baixa JSON, confere hash, instala/configura (sudo/admin pelo bootstrap).
