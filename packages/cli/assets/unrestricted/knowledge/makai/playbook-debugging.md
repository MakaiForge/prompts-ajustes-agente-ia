# Playbook: Debugging do Motor C++ MakaiCode

## Objetivo
Consolidar técnicas e passos de debugging para o motor C++ do MakaiCode Wallpaper Engine, cobrindo crashes OpenGL, problemas de shader, memória, integração desktop e testes Catch2.

## Conceitos-chave
- GDB para debug interativo de crashes e sinais (SIGSEGV, SIGABRT)
- Valgrind memcheck para detectar vazamentos e acesso inválido a memória
- ASAN (AddressSanitizer) para detecção em tempo de compilação
- `glDebugMessageCallback` do OpenGL 4.x para mensagens de debug da GPU
- `glGetError()` pós-cada chamada OpenGL (modo debug)
- `sLog` (logger interno) com níveis: out, error, exception
- Testes Catch2 para validação isolada de parsers e componentes
- RenderHarness para testes de renderização headless

## Como funciona

### Debug de Crashes OpenGL
```bash
# Compilar com ASAN para detectar memory corruption
cd $HOME/Documentos/Makai_wallpaper_engine/motor
cmake -DCMAKE_BUILD_TYPE=Debug -DCMAKE_CXX_FLAGS="-fsanitize=address -fno-omit-frame-pointer" build
cmake --build build

# Rodar com GDB
gdb --args ./build/wallpaper_engine --scene-path /path/to/scene
(gdb) r
(gdb) bt  # backtrace completo quando crashar
(gdb) info registers
```

### Debug de Shaders
- O logger interno (`sLog`) imprime erros de compilação GLSL do glslang
- Verificar `GLSLContext::toGlsl()` output:
  - `vertexShader.parse()` e `fragmentShader.parse()` logs
  - `program.link()` logs
- Se o shader compila mas renderiza errado: verificar compatibilidade de varyings
  - `ShaderUnit::applyLinkedVaryingCompatibility()` — vertex vec2 vs fragment vec4
  - `ShaderUnit::applyFragmentTexCoordCompatibility()` — v_TexCoord .xy
- Habilitar OpenGL debug:
  ```cpp
  // Em WallpaperApplication::setupOpenGLDebugging()
  glEnable(GL_DEBUG_OUTPUT);
  glDebugMessageCallback(debugCallback, nullptr);
  ```

### Debug de Memória
```bash
# Valgrind para detectar leaks
valgrind --leak-check=full --show-leak-kinds=all ./build/wallpaper_engine --scene-path /path

# ASAN (via CMake flags acima) já detecta:
# - Buffer overflow (stack/heap/global)
# - Use-after-free
# - Double free
# - Memory leaks (via LSAN)
```

### Debug de Integração Desktop
- Verificar atoms X11:
  ```bash
  xprop -id $(xdotool getactivewindow) | grep NET_WM
  ```
- Verificar se ShapeInput está ativo:
  ```bash
  xshape -window $(xdotool getactivewindow)
  ```
- Log de fullscreen detection: `sLog.out` no `X11FullScreenDetector`
- Testar com `WINDOW_MODE = NORMAL_WINDOW` primeiro, depois `DESKTOP_BACKGROUND`

### Testes Catch2
```bash
# Compilar testes
cmake --build build --target wallpaper_engine_test

# Rodar todos os testes
./build/wallpaper_engine_test

# Rodar categoria específica
./build/wallpaper_engine_test "[parser]"
./build/wallpaper_engine_test "[shader]"
./build/wallpaper_engine_test "[render]"

# Rodar com verbosity
./build/wallpaper_engine_test --verbosity high

# RenderHarness (teste headless de render)
./build/wallpaper_engine_test "[render-harness]"
```

### Debug de QuickJS Scripting
- Logs do script: `Console.Log()` → `ScriptEngine::consoleObject`
- Verificar erros de parsing QuickJS: `ScriptEngine` loga `JS_Execute` exceptions
- Objetos expostos: `Console`, `Engine`, `Input`, `Scene`, `Properties`
- Debug de propriedades: `ScriptPropertiesObject` loga updates

### Comandos de Build para Diagnóstico
```bash
# Build Debug
cd $HOME/Documentos/Makai_wallpaper_engine/motor
cmake -DCMAKE_BUILD_TYPE=Debug build
cmake --build build -j$(nproc)

# Build Release
cmake -DCMAKE_BUILD_TYPE=Release build
cmake --build build -j$(nproc)

# Build com ASAN
cmake -DCMAKE_BUILD_TYPE=Debug \
  -DCMAKE_CXX_FLAGS="-fsanitize=address,undefined -fno-omit-frame-pointer" build
cmake --build build -j$(nproc)
```

## Ideias reutilizáveis para MakaiCode
- Sempre manter um build Debug + ASAN disponível para diagnóstico rápido de crashes.
- Usar `glDebugMessageCallback` durante desenvolvimento — o OpenGL fornece mensagens detalhadas sobre shaders inválidos, buffer overflow na GPU, etc.
- A combinação glslang log + SPIRV-Cross output é a melhor fonte de verdade para problemas de shader — verificar ambos.
- Testes Catch2 isolados para parsers (PropertyParser, TextureParser) evitam depender do runtime OpenGL completo.
- RenderHarness permite testar renderização sem janela — ideal para CI.
- O logger `sLog` com níveis (out, error, exception) permite ligar/desligar verbosidade sem modificar código.

## O que NÃO se aplica
- Não se aplica ao debugging da UI Electron (TypeScript/React) — use Chrome DevTools para isso.
- Não se aplica a profiling de performance (use `perf` ou `gperftools` para isso).
- Não se aplica a debugging de problemas de rede ou IPC com o frontend.
- Não se aplica a debugging de dependências externas (CEF, MPV, SDL2) — cada uma tem suas próprias ferramentas.
