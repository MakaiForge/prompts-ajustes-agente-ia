# Build / Bootstrap de áudio local (Piper + Whisper)

## Objetivo
Garantir que toda instalação/boot deixe STT+TTS prontos sem intervenção manual.

## Artefatos obrigatórios (data dir do Makai)
Data dir: `${XDG_DATA_HOME:-~/.local/share}/makai` (neste ambiente: `~/.local/share/makai`).

- `stt/whisper-cli` (whisper.cpp)
- `stt/ggml-small.bin`
- `tts/piper/piper` (wrapper)
- `tts/pt_BR-faber-medium.onnx` + `.json`

## Build/instalação (idempotente)

```sh
MAKAICODE_DATA_DIR="$HOME/.local/share/makai" \
  bash ~/.local/share/makai/scripts/install-audio-tools.sh
```

Verificação:

```sh
MAKAICODE_DATA_DIR="$HOME/.local/share/makai" \
  bash ~/.local/share/makai/scripts/install-audio-tools.sh --check
```

Requisitos de build: `bash python3 curl git cmake gcc g++` (+ gravador/player: `pw-record|parecord|arecord`, `paplay|mpv|ffplay|aplay`).

## Bootstrap no boot (estado desejado)

O boot deve garantir áudio pronto para todo usuário:
- checar os 5 artefatos (`--check`);
- se faltar, instalar em background e logar em `.../log/audio-bootstrap.log`;
- não bloquear a subida do app;
- respeitar `MAKAICODE_DATA_DIR` / `XDG_DATA_HOME` do layout real.

Mecanismos possíveis (camadas):
1. Componente `audio` no bootstrap (`~/.local/share/makai/state/bootstrap.json`).
2. Plugin `audio-bootstrap` do runtime registrado no config (`./plugins/audio-bootstrap`).

## Gap conhecido (2026-12-10)

Nenhuma das camadas acima cobriu áudio neste ambiente: bootstrap 11/11 "ok" sem componente de áudio e sem plugin `audio-bootstrap` presente. Sintoma: `Whisper local não encontrado em .../stt/whisper-cli`.

- Diagnóstico/fix/causa raiz: `errors/whisper-stt-ausente-no-boot/README.md`
- Setup detalhado: `audio-offline.md`
- Troubleshooting: `troubleshooting.md` (item 8)
