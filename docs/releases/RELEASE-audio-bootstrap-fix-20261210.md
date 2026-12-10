# Release note — audio/bootstrap fix (2026-12-10)

## Resumo
Correção do bootstrap de áudio (STT/TTS) para que o Whisper/Piper sejam instalados automaticamente no boot/instalação, sem intervenção manual, em layout instalado (`~/.local/share/makai`).

## Sintoma corrigido
```text
Whisper local não encontrado em /home/cas/.local/share/makai/stt/whisper-cli
```
STT/TTS ausentes mesmo com bootstrap "100% ok".

## Causa raiz
1. `state/bootstrap.json`/manifest não tinha componente de áudio (só 11 componentes; nenhum cobria STT/TTS).
2. Plugin `audio-bootstrap` existia no runtime do repo mas não era distribuído/registrado no config padrão para instalações novas; configs de usuário existentes não são sobrescritas por design.
3. `script/install-audio-tools.sh` defaultava `DATA=<repo>/runtime/data/makai`; quando instalado em `~/.local/share/makai/scripts/` isso apontava para `~/.local/share/makai/runtime/data/makai` (caminho errado). O launcher não exportava `MAKAICODE_DATA_DIR`.

## O que foi corrigido
- `script/install-audio-tools.sh` + `packages/cli/assets/scripts/install-audio-tools.sh`: default de `DATA` detecta layout instalado (`<data>/scripts/..` sem `package.json` => `DATA=<data>`) vs repo-dev (`<repo>/runtime/data/makai`); `MAKAICODE_DATA_DIR` explícito tem prioridade.
- `packages/cli/assets/manifest.json`: novo componente `audio` (`required:false`, `kind:audio-tools`).
- `packages/cli/src/bootstrap.ts`: handler `audio-tools` (verifica 5 artefatos; se faltar dispara `install-audio-tools.sh` em background com `MAKAICODE_DATA_DIR=dataHome()`, lock/pid, sem bloquear boot; verify reconhece instalação em andamento).
- `packages/cli/assets/opencode-defaults/plugins/audio-bootstrap/` + registro em `packages/cli/assets/opencode-defaults/opencode.jsonc`: plugin distribuído para instalações novas.
- `packages/cli/assets/scripts/local/abrir-novo-fork.sh`: exporta `MAKAICODE_DATA_DIR` por padrão.

## Artefatos esperados após fix
- `~/.local/share/makai/stt/whisper-cli`
- `~/.local/share/makai/stt/ggml-small.bin`
- `~/.local/share/makai/tts/piper/piper`
- `~/.local/share/makai/tts/pt_BR-faber-medium.onnx` (+ `.json`)

## Validação
- `bash -n` nos scripts alterados: OK.
- `python3 -m json.tool packages/cli/assets/manifest.json`: OK.
- `bun build packages/cli/src/bootstrap.ts --no-bundle --external='*'`: transpila OK.
- Lógica de DATA testada: layout instalado => `<data>`; repo-dev => `<repo>/runtime/data/makai`; env explícito vence.
- Confirmação local (máquina alvo): `MAKAICODE_DATA_DIR=$HOME/.local/share/makai bash ~/.local/share/makai/scripts/install-audio-tools.sh --check` => 5/5 OK.

## Limitações / notas
- Instalação de áudio é pesada (compila whisper.cpp + baixa ~500MB) e roda em background; primeiro boot pode levar minutos.
- Requer deps de build (`git cmake gcc g++ curl python3`) para whisper; se faltar, Piper/voz ainda podem instalar (conforme script) e o log fica em `~/.local/share/makai/log/audio-bootstrap.log`.
- Config JSONC existente do usuário não é sobrescrito pelo bootstrap (por design); o componente bootstrap cobre atualização de usuários existentes.
- Esta nota documenta a correção de áudio/bootstrap; o commit local pode incluir outras mudanças já presentes no working tree.

## Como testar
```sh
# checar
MAKAICODE_DATA_DIR="$HOME/.local/share/makai" bash ~/.local/share/makai/scripts/install-audio-tools.sh --check

# forçar instalação
MAKAICODE_DATA_DIR="$HOME/.local/share/makai" bash ~/.local/share/makai/scripts/install-audio-tools.sh
```
