# Audio System — MakaiCode Wallpaper Engine

## Objetivo
Documentar o sistema de áudio do motor C++: playback via SDL2, captura/FFT via PulseAudio, detecção de reprodução de terceiros para automute, e integração com shaders (`g_AudioSpectrum*`). Cobre `AudioContext`, `SDLAudioDriver`, `AudioStream`, `PulseAudioPlaybackRecorder`, `PulseAudioPlayingDetector`, e o modelo de threads.

## Conceitos-chave
- **SDLAudioDriver**: único driver de playback concreto — usa `SDL_OpenAudioDevice` com 48000 Hz, `AUDIO_F32`, 2 canais, buffer 4096
- **AudioStream**: stream de áudio individual — usa FFmpeg para decode, `PacketQueue` (FIFO) para buffer, `SDL_Thread` para leitura assíncrona
- **PulseAudioPlaybackRecorder**: captura o stereo mix do sistema (sink monitor) e faz FFT via KISS FFT — alimenta shaders com `g_AudioSpectrum{16,32,64}{Left,Right}`
- **PulseAudioPlayingDetector**: detecta se outros aplicativos estão reproduzindo áudio — usado para automute
- **Thread model**: 3 threads — main loop (driver.update por frame), SDL audio callback (~44.1kHz), FFmpeg read thread (por stream)
- **Volume**: range 0-128, aplicado via `SDL_MixAudioFormat()` no callback de áudio
- **Automute**: quando outro app começa a tocar, wallpaper silencia (via `CVideo::setMuted()`)

## Como funciona

### Inicialização (WallpaperApplication::setupAudio())
```
1. Recorder:
   - Se suporteAudioProcessamento && habilitado → PulseAudioPlaybackRecorder
   - Senão → PlaybackRecorder (no-op)

2. Detector:
   - Se settings.audio.automute → PulseAudioPlayingDetector(detectorFullscreen)
   - Senão → AudioPlayingDetector (no-op)

3. Driver:
   - SDLAudioDriver(context, detector, recorder)
   - Construtor: SDL_InitSubSystem(SDL_INIT_AUDIO)
                → SDL_OpenAudioDevice(48000, AUDIO_F32, 2, 4096)
                → SDL_PauseAudioDevice(..., 0)  // inicia playback

4. AudioContext(driver) → facade thin
```

### AudioStream (decodificação FFmpeg + threading)

**Criação** (3 construtores):
1. `AudioStream(filename)` → FFmpeg `avformat_open_input` direto
2. `AudioStream(ReadStreamSharedPtr)` → custom AVIO context com callbacks
3. `AudioStream(AVCodecContext*)` → contexto pré-decodificado

**Fluxo de decodificação**:
```
Leitura (SDL_Thread) → PacketQueue (FIFO) → decodeFrame() → resample → audio_callback

Read Thread:
  av_read_frame() → queuePacket() → SDL_CondSignal(cond) → loop
  (se fila > 5MB ou >25 frames com >1s → wait 10ms)

Decode (chamado pelo callback):
  dequeuePacket() → avcodec_send_packet() → avcodec_receive_frame() → resampleAudio()

Resample:
  SwrContext → converte para formato/config do driver SDL
```

**Destruição segura**:
```
~AudioStream() → stop() (flags m_initialized=false)
  → SDL_WaitThread(read_thread)
  → SDL_CondWait(queue->wait)  (garante que callback terminou)
  → Free: SwrContext, packet, frame, FIFO, format, codec
```

### SDL Audio Callback (mixing)
```cpp
void audio_callback(void* userdata, Uint8* stream, int len) {
    SDL_memset(stream, 0, len);  // silêncio inicial
    SDL_LockMutex(driver->m_streamListMutex);
    for (auto& [id, buf] : driver->m_streams) {
        if (detector->anythingPlaying()) continue;  // automute
        int len1 = /* calculado */;
        SDL_MixAudioFormat(stream, buf->data, driver->spec.format,
                           len1, driver->app.state.audio.volume);
        // volume 0-128, 0=silêncio, 128=volume máximo
    }
    SDL_UnlockMutex(driver->m_streamListMutex);
}
```

### PulseAudioPlaybackRecorder (captura + FFT)

**Conexão PulseAudio**:
```
pa_mainloop → pa_context("wallpaperengine-audioprocessing")
  → PA_CONTEXT_READY → subscribe(PA_SUBSCRIPTION_MASK_SINK | SOURCE)
  → pa_context_get_server_info → default_sink_name + ".monitor"
  → pa_stream_connect_record(fragment_size=10ms, maxlength=750ms)
```

**Processamento por frame** (chamado de `AudioDriver::update()`):
```
pa_mainloop_iterate(mainloop, 0)  → non-blocking PA tick
  → pa_stream_peek() → dados PCM → double buffer (1024 samples)
  → quando buffer cheio:
    1. Converte PCM: (sample - 128) / 128.0
    2. kiss_fftr() → FFT
    3. Reduz para 64/32/16 bandas (escala log + falloff exponencial)
    4. Smoothing: movetowards() com maxDelta=0.3
```

**Output**: `audio16[16]`, `audio32[32]`, `audio64[64]` — consumido como uniforms:
- `g_AudioSpectrum16Left/Right`
- `g_AudioSpectrum32Left/Right`
- `g_AudioSpectrum64Left/Right`

### PulseAudioPlayingDetector (automute)

**Lógica de detecção** (chamado por frame):
```
Se !settings.audio.automute → isPlaying = false
Se fullscreenDetector.anythingFullscreen() → isPlaying = true
Senão:
  pa_context_get_server_info → defaultSinkInfoCallback
    → pa_context_get_sink_input_info_list → sinkInputInfoCallback
      → Para cada sink input:
        Se PID != getpid() && volume != PA_VOLUME_MUTED → isPlaying = true
```

**Aplicação do mute** (em CVideo.cpp):
```cpp
CVideo::renderFrame() {
    if (detector->anythingPlaying() != m_lastPlayingState) {
        if (detector->anythingPlaying())
            m_player->setMuted();       // outro app toca → silencia
        else
            m_player->clearMuted();     // ninguém tocando → restaura
    }
}
```

### Volume
- **Armazenamento**: `ApplicationContext::settings.audio.volume` (int 0-128, default 15)
- **CLI**: `-v 0-128`, `--silent` (disables), `--noautomute`
- **Aplicação**: SDL mixing multiplica samples pelo volume
- **Para vídeo**: `volume * 100.0 / 128.0` → range 0-100 do mpv

### Configurações padrão
```cpp
settings.audio = {
    .enabled = true,
    .volume = 15,
    .automute = true,
    .audioprocessing = true,
};
```

### Arquivos chave
| Caminho | Descrição |
|---|---|
| `Audio/AudioContext.h/.cpp` | Facade thin (delega ao driver) |
| `Audio/AudioStream.h/.cpp` | Stream FFmpeg + packet queue + thread (624 linhas) |
| `Audio/Drivers/AudioDriver.h/.cpp` | Driver abstrato (addStream, removeStream, update) |
| `Audio/Drivers/SDLAudioDriver.h/.cpp` | SDL2 playback + audio_callback mixing |
| `Audio/Drivers/Recorders/PlaybackRecorder.h/.cpp` | Base (no-op) + arrays audio16/32/64 |
| `Audio/Drivers/Recorders/PulseAudioPlaybackRecorder.h/.cpp` | Captura PulseAudio + KISS FFT (266 linhas) |
| `Audio/Drivers/Detectors/AudioPlayingDetector.h/.cpp` | Base (isPlaying bool) |
| `Audio/Drivers/Detectors/PulseAudioPlayingDetector.h/.cpp` | Detecção via sink input + PID |
| `Application/WallpaperApplication.cpp` | setupAudio() (linhas 689-719) |
| `Application/ApplicationContext.h` | Audio settings struct |
| `Render/Wallpapers/CVideo.cpp` | Automute + volume mpv |
| `Render/Objects/CSound.cpp` | Scene sound → AudioStream |
| `Render/Objects/Effects/CPass.cpp` | Shader uniforms (g_AudioSpectrum*) |

## Ideias reutilizáveis para MakaiCode

- **PacketQueue com flow control**: `AVFifo` com limite de 5MB ou 25 frames — padrão para qualquer stream de dados com produtor/consumidor em threads separadas
- **Double buffer + smoothing para FFT**: buffer duplo (escrita/leitura) + `movetowards()` com `maxDelta` — evita flickering nos shaders
- **Automute via detecção de PID**: `pa_context_get_sink_input_info_list` + comparação de PID — detecta se outro app está usando áudio
- **Recorder/Detector Strategy pattern**: classes abstratas com implementação real (PulseAudio) e no-op fallback — permite desligar funcionalidade sem ifs espalhados

## O que NÃO se aplica
- **PulseAudio é específico Linux**: captura de áudio não funciona no Windows/macOS (SDL playback funciona, mas sem FFT ou automute)
- **KISS FFT**: biblioteca simples mas limitada — sem janelamento avançado, sem overlap-add
- **Volume range 0-128**: escala arbitrária do SDL, diferente de dB ou 0.0-1.0
- **Apenas um driver (SDL)**: diferente do VideoDriver que tem GLFW/Wayland/X11, AudioDriver só tem SDL (PulseAudio é só para captura/detecção)
- **Automute não cobre scene wallpapers**: `CVideo` implementa mute, mas scene wallpapers com `CSound` não têm automute
