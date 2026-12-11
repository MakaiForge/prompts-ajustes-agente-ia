# Áudio offline — Piper (TTS) + whisper.cpp (STT)

Esta instalação usa áudio 100% local. Dois binários sob `runtime/data/makai`
(o `Global.Path.data` desta build):

| Recurso | Caminho esperado | Origem |
|---|---|---|
| TTS (Piper) | `tts/piper/piper` (wrapper) | piper_tts 1.8.0 (wheel manylinux) |
| Voz pt-BR | `tts/pt_BR-faber-medium.onnx` + `.json` | rhasspy/piper-voices (HuggingFace) |
| STT | `stt/whisper-cli` | whisper.cpp compilado (1.9.6) |
| Modelo STT | `stt/ggml-small.bin` | ggerganov/whisper.cpp (HuggingFace) |

## Por que Piper 1.8 e não o tarball 2023

O binário C++ do release `2023.11.14-2` rejeita vozes cujo `phoneme_id_map`
tem chaves multi-codepoint (dígrafos como `aɪ`, `aʊ`, `eɪ`). As vozes
pt-BR `faber`/`cadu` usam esses dígrafos e falham com:

```
"aɪ" is not a single codepoint (phoneme id map)
```

Solução: `piper_tts` 1.8.0 (OHF-Voice/piper1-gpl), instalado num venv em
`tts/piper-venv`, exposto por um wrapper `tts/piper/piper`. O app só precisa
que `tts/piper/piper` exista e aceite `--model`/`--output_file` lendo stdin.

## Microfone

O erro `Nenhum som chegou ao microfone` (peak < 32 em `transcribe.ts`)
ocorre quando a fonte padrão do PipeWire é silenciosa. Conferir:

```sh
pactl get-default-source
pw-record --rate 16000 --channels 1 --format s16 /tmp/x.wav   # Ctrl+C e medir peak
```

Se a padrão for um mixer sem mic, apontar para o mic real:

```sh
wpctl status                      # ver id/fonte
wpctl set-default 59              # id da fonte do headset
pactl set-default-source <nome>   # alternativa (persistido em ~/.local/state/wireplumber)
```

Ou forçar uma fonte só para o app com `MAKAICODE_AUDIO_SOURCE=<nome>`.

## Reinstalar

```sh
./script/install-audio-tools.sh --check     # status
./script/install-audio-tools.sh             # baixa/compila o que faltar
./script/install-audio-tools.sh --mic 59    # + define microfone padrão
```

Requisitos: `python3`, `git`, `cmake`, `gcc/g++`, `curl`, e um gravador
(`pw-record`/`parecord`/`arecord`) + player (`paplay`/`mpv`/`ffplay`/`aplay`).


## Auto-instalação (plugin `audio-bootstrap`)

O plugin `runtime/config/makai_coder/plugins/audio-bootstrap` roda no boot do
servidor e, **sem bloquear** a inicialização:

1. Verifica os 5 artefatos (piper, voz, json, whisper-cli, modelo).
2. Se faltar algo, executa `script/install-audio-tools.sh` em segundo plano
   (log em `runtime/data/makai/log/audio-bootstrap.log`).
3. Depois, checa o microfone padrão: se estiver **mudo** (peak < 3) e houver
   outra fonte de entrada viva, troca o default via `pactl`/`wpctl`
   (persistido no WirePlumber). Cache de 12h em `state/audio-mic.json`.

Desligar: `MAKAICODE_AUDIO_AUTOINSTALL=0` (instalação) e/ou
`MAKAICODE_AUDIO_AUTOMIC=0` (microfone). Aponta para outro instalador com
`MAKAICODE_AUDIO_INSTALLER=/caminho/script.sh`.


## Portabilidade

O plugin foi feito para não depender de caminho absoluto nem do usuário:

- **Registro relativo**: `makai.jsonc` lista `./plugins/audio-bootstrap`; o loader
  resolve relativo ao próprio `makai.jsonc` (`config/plugin/source.ts`).
- **Repo e instalador**: `resolveRepo(import.meta.dirname)` sobe da pasta do plugin;
  o instalador é procurado subindo a árvore (e via `MAKAICODE_AUDIO_INSTALLER`).
- **Dados**: `resolveData` espelha `Global.Path.data` =
  `${XDG_DATA_HOME || ~/.local/share}/makai`. Com o launcher portátil,
  `XDG_DATA_HOME=$ROOT/runtime/data`, então instala em `runtime/data/makai`.
- **Launcher**: `abrir-novo-fork.sh` deriva `ROOT` do próprio caminho e exporta
  `XDG_*`; o env legado `MAKAICODE_TTS_DIR/STT_DIR` só é usado se o diretório
  portátil não existir.

Matriz realista:

| Ambiente | TTS/STT auto-install | Mic auto-heal |
|---|---|---|
| Linux + PipeWire/Pulse (este fork) | sim (x86_64 e aarch64) | sim |
| Linux ALSA puro (sem pactl) | sim | não (usa default do arecord) |
| macOS | TTS sim (wheel arm64/x64); STT só com gravador instalado | não |
| Windows | não (instalador é bash; sem pactl) | não |

Requisitos do install: `bash`, `python3`, `curl`, `git`, `cmake`, `gcc/g++`.
Se faltar build tool, o Whisper não compila mas Piper/voz seguem; o motivo fica em
`data/log/audio-bootstrap.log`.

Importante: copie a árvore inteira (`runtime/config/makai_coder/plugins` **e**
`script/install-audio-tools.sh`). Copiar só o `makai.jsonc` sem a pasta
`plugins/` faz o plugin não carregar.


## Dock global de áudio (correção de UX)

- `packages/tui/src/component/audio-dock.tsx` é montado no rodapé do app
  (`app.tsx`), fora do transcript. Mostra **⏹ Parar áudio** enquanto qualquer
  TTS toca/gera e **⏹ Parar gravação** enquanto qualquer sessão grava,
  independente de scroll, abas ou janela minimizada.
- Gravação passou a ser finalizável de qualquer aba:
  `transcribe.ts` expõe `finishRecording(sessionID)` +
  `setPendingTranscript/getPendingTranscript/clearPendingTranscript`.
  O texto fica pendente e o `Session` da sessão correta consome no prompt.
- Arquivos TTS vão para a pasta temporária do sistema (`/tmp/makai_coder/audio`;
  `MAKAICODE_AUDIO_TMP` sobrescreve; `os.tmpdir()` no Windows). Ao reiniciar,
  o sistema limpa; arquivos com mais de 24h são podados.
