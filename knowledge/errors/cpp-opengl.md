## Objetivo
Catalogar erros comuns de C++/OpenGL/CMake encontrados no desenvolvimento do motor MakaiCode, com causa raiz e solução.

## Conceitos-chave
- Motor C++20 com OpenGL 3.3 Core Profile
- Dependências complexas: CEF baixado em build, 19 pacotes via find_package
- Debug via RenderDoc recomendado (ERRORONLY=0 + RenderDoc > ERRORONLY=1)

## Erros Comuns

### 1. GLFW Init Failure
| Campo | Valor |
|---|---|
| Sintoma | `Failed to initialize glfw` — sLog.exception, abort |
| Causa | `glfwInit()` retorna GLFW_FALSE |
| Diagnóstico | Verificar se libglfw está instalada: `pkg-config --modversion glfw3` |
| Solução | `sudo apt install libglfw3-dev` |
| Prevenção | `find_package(GLFW)` no CMakeLists.txt falha cedo |

### 2. GLEW Init Failure
| Sintoma | `Failed to initialize GLEW: Missing GL version` |
|---|---|
| Causa | GLEW precisa de contexto OpenGL ativo; `glewInit()` é chamado antes de `glfwMakeContextCurrent` em alguns code paths |
| Solução | Garantir `glfwMakeContextCurrent(window)` antes de `glewInit()` |
| Prevenção | A ordem no GLFWOpenGLDriver já está correta: `glfwMakeContextCurrent()` antes de `glewInit()` |

### 3. Texture Format Mismatch
| Sintoma | Tela preta ou artefatos em wallpapers de cena |
|---|---|
| Causa | DXT1/5 comprimido carregado como GL_RGBA8, ou canal alpha esperado mas não presente |
| Solução | CTexture detecta formato DXT via header .tex e chama `glCompressedTexImage2D` |
| Verificação | Usar `glGetError()` após cada `glTexImage2D`/`glCompressedTexImage2D` |

### 4. FBO Incomplete
| Sintoma | Tela preta ou erro `GL_FRAMEBUFFER_INCOMPLETE_ATTACHMENT` |
|---|---|
| Causa | Resolução 0 ou mismatch de formatos entre color attachments |
| Solução | `CFBO::startRender()` verifica status via `glCheckFramebufferStatus()` |
| Prevenção | FBOProvider valida resolução antes de criar/reusar FBO |

### 5. CMake Cache Stale
| Sintoma | `undefined reference to` ou link errado após trocar dependência |
|---|---|
| Causa | CMake cache antigo não detecta mudanças em FindXXX.cmake |
| Solução | `rm -rf build/ && cmake -S . -B build` |
| Prevenção | Usar `cmake --fresh` quando disponível |

### 6. CEF Download Failure
| Sintoma | `FATAL: Cannot download CEF` |
|---|---|
| Causa | Sem internet, proxy bloqueando, ou versão não encontrada no cache do CEF |
| Solução | Verificar conexão, ou baixar manualmente e colocar em `~/.cache/cef/` |
| Prevenção | `DownloadCEF.cmake` usa cache — se falhar, limpar cache: `rm -rf build/cef` |

### 7. Wayland Protocol Generation
| Sintoma | `fatal error: wlr-layer-shell-unstable-v1-protocol.h: No such file or directory` |
|---|---|
| Causa | Build sem Wayland (pkg-config falhou) ou `wayland-scanner` não instalado |
| Solução | `sudo apt install wayland-protocols libwayland-dev wayland-scanner` |
| Alternativa | Build cai para GLFW-only automaticamente |

### 8. SPIRV-Cross / glslang Build Error
| Sintoma | Erro de compilação em `External/glslang-WallpaperEngine/` ou `External/SPIRV-Cross-WallpaperEngine/` |
|---|---|
| Causa | Dependências C++17 faltando ou flags conflitantes |
| Solução | MakaiCode modifica flags CEF e usa C++20; verificar se `-std=c++17` foi removido corretamente |
| Prevenção | `cmake --fresh` + rebuild completo |

### 9. libcef.so not found
| Sintoma | `error while loading shared libraries: libcef.so: cannot open shared object file` |
|---|---|
| Causa | RPATH não configurado ou CEF resources não copiados para `build/output/` |
| Solução | `COPY_FILES` no CMakeLists.txt copia CEF binaries; executar de `build/output/` |
| Prevenção | Sempre rodar `./build/output/makai-wallpaperengine` (não de outra pasta) |

### 10. Desktop Atoms no X11
| Sintoma | Janela do wallpaper aparece na barra de tarefas ou captura foco do mouse |
|---|---|
| Causa | `setupX11DesktopWindow()` não foi chamado ou atoms falharam |
| Solução | Verificar se `ENABLE_X11` está definido e X11Output.cpp aplica atoms corretamente |
| Prevenção | test com `xprop` para verificar `_NET_WM_WINDOW_TYPE_DESKTOP` |

## Ideias reutilizáveis para MakaiCode
- **CEF cached download**: `DownloadCEF.cmake` baixa uma vez e cacheia — útil para CI
- **RenderDoc > ERRORONLY**: Mantra oficial — debug de shader com ERRORONLY=1 é limitado, RenderDoc dá visibilidade completa

## O que NÃO se aplica
- **Erros de Vulkan**: Motor usa OpenGL 3.3, não Vulkan — CEF inclui libvulkan.so.1 quebrada que é removida propositalmente
- **Erros de WebGPU**: Não há WebGPU no motor
- **Erros de CUDA/OptiX**: Motor não usa GPU compute
