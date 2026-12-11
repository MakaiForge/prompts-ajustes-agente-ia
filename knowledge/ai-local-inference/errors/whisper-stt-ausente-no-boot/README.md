# Erro: Whisper local não encontrado no boot (STT ausente)

## Sintoma

Ao usar STT (transcrição de áudio/microfone) no MakaiCode, o app reporta:

```text
Whisper local não encontrado em /home/cas/.local/share/makai/stt/whisper-cli
```

Na prática o diretório `~/.local/share/makai/stt/` nem existe (nem `tts/`).

## Impacto

- STT (voz -> texto) indisponível.
- TTS (texto -> voz, Piper) também ausente no mesmo ambiente, porque os dois são instalados pelo mesmo fluxo.
- O usuário perde o áudio local "bonitinho configurado" logo no primeiro uso, sem auto-reparo.

## Evidência (caso real, 2026-12-10)

- `MAKAICODE_DATA_DIR=/home/cas/.local/share/makai bash ~/.local/share/makai/scripts/install-audio-tools.sh --check`:
  - `MISS .../tts/piper/piper`
  - `MISS .../tts/pt_BR-faber-medium.onnx`
  - `MISS .../tts/pt_BR-faber-medium.onnx.json`
  - `MISS .../stt/whisper-cli`
  - `MISS .../stt/ggml-small.bin`
- `~/.local/share/makai/state/bootstrap.json` (v7, `updatedAt 2026-12-10T23:04:34.887Z`) lista 11 componentes, todos `ok`: `unrestricted`, `opencode-defaults`, `scripts`, `opencode2api`, `ffmpeg`, `extras`, `code-quality`, `web-dev`, `system-deps`, `uv`, `lean`. **Nenhum componente de áudio/STT/TTS.**
- Não existe plugin `audio-bootstrap` instalado em `~/.config/makai/plugins/` nem em `~/.local/share/makai/` (busca por `audio-bootstrap*` vazia).
- O instalador existe: `~/.local/share/makai/scripts/install-audio-tools.sh` (também copiado em `bootstrap-assets/*/scripts/`).
- O lançador `~/.local/share/makai/scripts/local/abrir-novo-fork.sh` exporta `MAKAICODE_TTS_DIR/MAKAICODE_STT_DIR`, mas **não** chama o instalador e **não** exporta `MAKAICODE_DATA_DIR`.

## Causa raiz (por que o bootstrap não preparou no boot)

Há dois mecanismos esperados na doc, e os dois falharam em cobrir este ambiente:

1. **Bootstrap de componentes do Makai (`state/bootstrap.json`) não inclui áudio.**
   O bootstrap de boot verifica/instala apenas os 11 componentes listados acima. Áudio (Piper + whisper.cpp + modelos) não faz parte do conjunto, então o bootstrap marca "verificado" (100%) mesmo sem STT/TTS.

2. **Plugin `audio-bootstrap` (runtime MakaiCode) não está presente/registrado.**
   A doc (`ai-local-inference/audio-offline.md`) descreve um plugin `runtime/config/makai_coder/plugins/audio-bootstrap` que, no boot do servidor, verifica os 5 artefatos e dispara `scripts/install-audio-tools.sh` em background. Neste ambiente esse plugin não existe e não há registro equivalente no config ativo. Logo, nada dispara a instalação automática.

Resultado: ambiente "bootstrapped" mas sem áudio.

## Causa raiz secundária (armadilha de portabilidade do instalador)

O `install-audio-tools.sh` calcula o destino por padrão como:

```sh
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DATA="${MAKAICODE_DATA_DIR:-$ROOT/runtime/data/makai}"   # => $DATA/stt, $DATA/tts
```

Quando o script está em `~/.local/share/makai/scripts/install-audio-tools.sh`, o default vira `~/.local/share/makai/runtime/data/makai/{stt,tts}` — **caminho errado** para este layout, que espera `~/.local/share/makai/{stt,tts}` (ou seja, `DATA=~/.local/share/makai`).

- Correto neste layout: `MAKAICODE_DATA_DIR=/home/cas/.local/share/makai ./install-audio-tools.sh`
- O `abrir-novo-fork.sh` seta `MAKAICODE_STT_DIR/MAKAICODE_TTS_DIR` para o caminho portátil (`$XDG_DATA_HOME/makai/stt`), mas não seta `MAKAICODE_DATA_DIR`. O instalador e o launcher discordam sobre o destino padrão.

Isso faz um "install manual" ingênuo (sem a env) instalar no lugar errado, mascarando o problema.

## Fix aplicado (manual, validado)

```sh
MAKAICODE_DATA_DIR=/home/cas/.local/share/makai \
  bash /home/cas/.local/share/makai/scripts/install-audio-tools.sh
```

Validação:

```sh
MAKAICODE_DATA_DIR=/home/cas/.local/share/makai \
  bash /home/cas/.local/share/makai/scripts/install-audio-tools.sh --check
# => 5/5 OK
```

Artefatos finais (confirmados):
- `~/.local/share/makai/stt/whisper-cli` (3,4M, whisper.cpp 1.9.6-dev)
- `~/.local/share/makai/stt/ggml-small.bin` (466M)
- `~/.local/share/makai/tts/piper/piper` (wrapper -> venv piper 1.8.0)
- `~/.local/share/makai/tts/pt_BR-faber-medium.onnx` (+ `.json`)

## O que precisa entrar no bootstrap/build (prevenção definitiva)

Para "preparar o ambiente para receber tudo que precisa para todos os usuários ter o áudio bonitinho configurado" no boot, fechar o gap em **uma** (ou ambas) das camadas:

1. **Bootstrap de componentes** (`state/bootstrap.json` / gerador do bootstrap): adicionar componente `audio` (ou `stt-tts`) que rode `install-audio-tools.sh --check` e, se faltar, execute a instalação (com `MAKAICODE_DATA_DIR` correto para o layout). Marcar falha como warning não-fatal se build deps faltarem, mas registrar em log visível.
2. **Plugin `audio-bootstrap` do runtime** (conforme doc): empacotar/registrar o plugin no config padrão (`./plugins/audio-bootstrap`) e garantir que o diretório do plugin viaje junto com o config (a própria doc já alerta: "Copiar só o makai.jsonc sem a pasta plugins/ faz o plugin não carregar").
3. **Alinhar o default de `DATA` no instalador** com o layout real: quando o script vive sob `<data>/scripts/` (ou quando `XDG_DATA_HOME`/layout makai é detectado), defaultar `DATA` para o data dir makai (`~/.local/share/makai`), não para `<repo>/runtime/data/makai`. Ou fazer o launcher exportar `MAKAICODE_DATA_DIR`.
4. **Launcher/boot**: `abrir-novo-fork.sh` (e qualquer entrypoint de boot) deve garantir áudio pronto (chamar `--check` rápido; se faltar, disparar install em background) antes/depois de subir o app.

Critério de aceite: numa instalação limpa, após o boot/bootstrap, `install-audio-tools.sh --check` com o `DATA` do layout retorna 5/5 OK sem intervenção manual.

## Referências

- `knowledge/ai-local-inference/audio-offline.md` (setup, plugin audio-bootstrap, portabilidade)
- `scripts/install-audio-tools.sh` (instalador real)
- `~/.local/share/makai/state/bootstrap.json` (componentes efetivamente bootstrapped)
- `scripts/local/abrir-novo-fork.sh` (envs de TTS/STT exportadas pelo launcher)
