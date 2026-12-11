## Objetivo
Documentar o sistema de build do motor C++ (CMake), incluindo dependências, targets, variáveis de compilação e integração com CEF, para adicionar/modularizar o build com segurança.

## Conceitos-chave
- **CMake 3.12+**, C++20, 19 dependências obrigatórias via `find_package`
- **CEF 135** baixado automaticamente via `DownloadCEF` (standard para debug, minimal para release)
- **3 targets**: `makai-lib` (shared lib), `tests` (Catch2), `makai-wallpaperengine` (executable thin wrapper)
- **2 drivers compilados condicionalmente**: GLFW (sempre) + Wayland (se `pkg-config` achar) + X11 (se `find_package` achar)
- **Builtins.js** embutido como header gerado em tempo de configure (`Builtins.generated.h`)
- **Protocolos Wayland** gerados via `wayland-scanner` em tempo de build (layer-shell, xdg-shell, xdg-output, foreign-toplevel)

## Como funciona

### Dependências Obrigatórias
```
X11, OpenGL, GLEW, GLUT, ZLIB, SDL2, MPV, LZ4, FFMPEG,
PulseAudio, Freetype, DBus, GLFW, argparse, kissfft,
glslang, SPIRV-Cross, QuickJS, Catch2 (se BUILD_TESTING)
```

### Targets
| Target | Tipo | Descrição |
|---|---|---|
| `makai-lib` | SHARED | Toda a lógica do motor (~250 sources) |
| `tests` | EXECUTABLE | Catch2 tests (só se `BUILD_TESTING=ON`) |
| `makai-wallpaperengine` | EXECUTABLE | `main.cpp` apenas — linked com makai-lib |

### Variáveis de Compilação
| Variável | Default | Efeito |
|---|---|---|
| `DEMOMODE` | 0 | Grava 5s de webm e sai |
| `ERRORONLY` | 0 | Só mostra erros no shader output |
| `BUILD_TESTING` | OFF | Compila target tests |
| `CMAKE_BUILD_TYPE` | — | Debug → CEF standard, Release → CEF minimal |

### Fluxo CEF
1. `DownloadCEF()` baixa CEF para `${CMAKE_CURRENT_BINARY_DIR}/cef`
2. `find_package(CEF)` carrega flags e libs
3. Flags CEF modificadas: `-fno-exceptions` removido, `-fno-rtti` removido, `-std=c++17` trocado para `c++20`, `-fvisibility-hidden` removido, `-rdynamic` adicionado
4. `libcef.so` importado como `ceflib` (SHARED IMPORTED)
5. `COPY_FILES` copia binários e resources CEF para `TARGET_OUTPUT_DIRECTORY`
6. `libvulkan.so.1` removido dos binários (chromium embarca versão quebrada)

### Geração de Código em Build
1. **Builtins.js**: `Builtins.generated.h.in` → `Builtins.generated.h` (via `configure_file`, re-executa se .js mudar)
2. **Protocolos Wayland**: 4 pares `.c/.h` gerados de XMLs via `wayland-scanner client-header` e `private-code`

### Output Structure
```
build/
├── output/
│   ├── makai-wallpaperengine   (executable)
│   ├── libmakai-lib.so         (shared library)
│   ├── libcef.so               (from CEF download)
│   ├── chrome-sandbox          (CEF helper)
│   ├── *.pak, *.bin            (CEF resources)
│   └── locales/                (CEF i18n)
├── lib/                        (intermediary libs)
└── generated/                  (Builtins.generated.h, wayland protocols)
```

## Ideias reutilizáveis para MakaiCode
- **CEF version lock**: Versão fixa + download automático evita "funciona na minha máquina"
- **Builtins como header**: JS do scene scripting vira header C++ em tempo de configure — editável no .js original com syntax highlighting
- **Driver detection por pkg-config**: Wayland só compila se `pkg-config` achar; fallback silencioso para GLFW-only
- **DEFINE por feature**: `ENABLE_X11`, `ENABLE_WAYLAND`, `DEMOMODE`, `ERRORONLY` como compile definitions
- **Separate lib + thin exe**: Toda lógica em shared lib permite linkeditar tests com o mesmo código sem recompilar o executável principal

## O que NÃO se aplica
- **Cross-compilação**: CMakeLists.txt só cobre Linux (x86_64, arm64), Windows e macOS — não há suporte a cross toolchain
- **Vcpkg/Conan**: Dependências são found via system `find_package`, não via gerenciador de pacotes C++
- **LTO/LTO Thin**: Não habilitado no CMakeLists.txt
- **Sanitizers**: Não configurados (ASAN/UBSan/TSan) — debug se baseia em `ERRORONLY` e RenderDoc
