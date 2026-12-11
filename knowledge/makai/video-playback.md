## Objetivo
Documentar a integração do MPV (libmpv) no motor MakaiCode para playback de vídeos como wallpaper, incluindo renderização OpenGL e streaming de memória.

## Conceitos-chave
- **GLPlayer**: wrapper C++ do libmpv que renderiza em textura OpenGL
- **Duas fontes**: arquivo real (disco) ou `MemoryStreamProtocol` (stream de dentro de .pkg)
- **Renderização OpenGL**: `mpv_opengl_fbo` + `mpv_render_context_render()` com callback `get_proc_address`
- **Lifecycle via usage count**: `incrementUsageCount()` inicia playback, `decrementUsageCount()` para
- **Untimed mode**: para wallpapers que precisam de renderização contínua (não apenas quando há mudança de frame)
- **HW Decode**: `hwdec=auto` para aceleração por hardware

## Como funciona

### Criação do player
```cpp
m_player = std::make_unique<GLPlayer>(
    context, textureID,
    std::make_unique<MemoryStreamProtocol>(data, size),
    width, height
);
```
Ou com arquivo:
```cpp
m_player = std::make_unique<GLPlayer>(
    context, textureID, filepath, width, height
);
```

### Inicialização MPV
1. `mpv_create()` — cria instância MPV
2. Configura opções: `vo=libmpv`, `hwdec=auto`, `loop=inf`, `profile=fast`, `fbo-format=rgba8`
3. `mpv_initialize()` — inicia o player
4. `mpv_render_context_create()` — contexto de renderização com callback OpenGL
5. `loadfile` (ou `loadfile buffer://` para stream)

### Renderização (a cada frame)
```
render():
  mpv_render_context_update() → se mudou algo:
    mpv_render_context_render() com mpv_opengl_fbo
  processa eventos:
    MPV_EVENT_VIDEO_RECONFIG → redimensiona textura
```

### MemoryStreamProtocol
Implementa `mpv_stream_cb` para que MPV leia de buffers em memória:
```c
mpv_stream_cb_open_fn → abre stream
mpv_stream_cb_read_fn → lê chunks
mpv_stream_cb_seek_fn → seek
mpv_stream_cb_close_fn → fecha
```
Usado quando o video está dentro de um arquivo `.pkg` (não acessível por path real).

### Lifecycle
```
incrementUsageCount():
  se primeira vez → play() → init() → loadfile

decrementUsageCount():
  se último → stop() → mpv_render_context_free() → mpv_terminate_destroy()
```

### Código relevante
- `VideoPlayback/MPV/GLPlayer.cpp/.h` — player completo
- `VideoPlayback/MPV/MemoryStreamProtocol.cpp/.h` — stream de memória
- `Render/CTexture.cpp:30-42` — criação de GLPlayer para video textures
- `Render/CTexture.h:49-56` — incrementUsageCount / decrementUsageCount

## Ideias reutilizáveis para MakaiCode
- **Usage count lifecycle**: evita iniciar/parar MPV desnecessariamente — só toca quando alguém está usando a textura.
- **MemoryStreamProtocol**: essencial para videos dentro de .pkg — sem ele, vídeos em pacotes não funcionariam.
- **mpv_opengl_fbo**: renderiza diretamente em uma textura OpenGL, sem cópia de pixels.
- **HW decode**: `hwdec=auto` tenta aceleração GPU, com fallback para software.
- **Untimed mode**: wallpapers podem escolher entre renderização contínua ou por evento.
- **Muted/volume**: `setMuted()` e `setVolume()` são independentes do mute do sistema.

## O que NÃO se aplica
- **Audio do MPV**: wallpapers de vídeo usam `--audio` desabilitado — áudio é tratado pelo sistema SDL2 separado
- **CEF sobreposição**: wallpapers web (CEF) não usam MPV — têm pipeline próprio
- **MPV em loop infinito**: `loop=inf` significa que wallpapers de vídeo nunca param de tocar, diferente de players tradicionais
- **dimensão fixa**: video pode reconfigurar resolução a qualquer momento (MPV_EVENT_VIDEO_RECONFIG) — motor precisa lidar com dinamicamente
