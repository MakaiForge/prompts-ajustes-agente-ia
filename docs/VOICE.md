# Voz / Áudio / Microfone (Experimental)

## Componentes

- **Core**: `packages/core/src/voice.ts` — seleção de modelos, credenciais, criação de sessão/transporte.
- **Server**: `packages/server/src/handlers/voice.ts` — endpoints experimentais:
  - `/api/experimental/voice/models`
  - `/api/experimental/voice/session`
- **App**: `packages/app/src/voice/` — UI, máquinas de estado, transporte WebRTC, captura de áudio.
- **TUI speech**: `packages/tui/src/speech.ts` (playback) e `packages/tui/src/transcribe.ts` (STT local whisper.cpp).
- **Desktop/Browser**: `packages/gui-plugins/src/browser/system-media.ts` — permissões de câmera/microfone no browser embutido.

## Estado atual

- Playback TUI tem fallback por OS:
  - Linux: `paplay`, `mpv`, `ffplay`, `aplay`
  - Windows: `ffplay`, `vlc`/`cvlc`, PowerShell `Media.SoundPlayer` (wav)
- `makai audio doctor` reporta ffmpeg/ffplay/modelo whisper.
- Manifesto inclui componentes de áudio (ffmpeg Linux/Windows, modelos whisper small/medium no bundle full).
- STT local depende de binário/modelo whisper.cpp (`MAKAICODE_WHISPER_CPP_BIN`, `MAKAICODE_WHISPER_CPP_MODEL` ou defaults em `<DATA_HOME>/models/whisper-cpp/`).

## Requisitos

- Provider/modelo de voz suportado configurado no servidor.
- Credencial/API key no servidor (OpenAI/xAI/Google conforme provider/modelo).
- Cliente com microfone funcional e permissão concedida.
- Ambiente com WebRTC/getUserMedia (browser/Electron compatível, contexto seguro quando exigido).
- ffmpeg/ffprobe para conversão/reprodução quando aplicável.

## Fluxo (alto nível)

1. UI solicita início de chamada de voz.
2. Plataforma pede/permite acesso ao microfone.
3. App negocia sessão com backend `/api/experimental/voice/*`.
4. Transporte WebRTC/data channel conecta ao provider realtime.
5. Eventos de áudio/transcrição/delegação atualizam estado da UI.

## Limitações conhecidas

- **Experimental**: comportamento e contratos podem mudar.
- **Não zero-config completo**: provider realtime ainda depende de credenciais/configuração.
- **STT local**: precisa binário whisper.cpp + modelo; download/instalação automática completa ainda não fechada para todos os alvos.
- **Windows**: playback fallback existe, mas captura/dispositivos precisam validação real por máquina.
- **Privacidade/segurança**: áudio e transcrições passam por serviços configurados.

## Troubleshooting

- **Sem modelos disponíveis**: conferir credenciais no servidor e provider suportado.
- **Mic bloqueado**: revisar permissão do browser/OS/Electron.
- **Conecta mas sem áudio**: verificar dispositivo de entrada/saída, WebRTC, mute, logs.
- **Falha em sessão**: inspecionar `/api/experimental/voice/session` e logs do server/core.
- **TTS sem som**: rode `makai audio doctor`; confirme ffplay/vlc/paplay/aplay no PATH.
- **STT não inicia**: confirme `MAKAICODE_WHISPER_CPP_BIN` e modelo `.bin/.gguf`.
