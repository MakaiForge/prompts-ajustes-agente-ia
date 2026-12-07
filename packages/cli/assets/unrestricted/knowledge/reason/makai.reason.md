# MakaiCode — Raciocínio Crítico

## 1. QUAL O PROBLEMA CENTRAL?
Renderizar wallpapers animados do Wallpaper Engine no Linux sem o runtime Steam. Isso exige: decodificar formato proprietário (.tex, .pkg), compilar shaders WE dialect → GLSL, gerenciar monitores (XRandR/wl_output), integrar com cada DE. O MakaiCode é a PONTE entre o formato WE e o desktop Linux, implementado em C++ com OpenGL 4.6.

## 2. QUAIS AS ALTERNATIVAS E TRADE-OFFS?

| Alternativa | Prós | Contras | Quando usar |
|---|---|---|---|
| C++ + OpenGL (MakaiCode) | Já implementado no motor C++, compatível com GPUs antigas, GLAD loader | Sem compute shaders, driver hell no Linux | Renderizador principal |
| Rust + wgpu | Moderno, seguro, shader compilation via naga | Ecossistema jovem, curva de aprendizado | Descartado — C++ já roda |
| Python + FFI (adapter) | Rápido de prototipar | Lento para render | DE detection, integração |
| Electron + tRPC (UI) | UI rica, React, IPC | Pesado para tarefas simples | Interface do usuário |

**Ver**: `knowledge/makaicode/`, `knowledge/wallpaper-engine/`

## 3. QUE OUTRAS CATEGORIAS SE CONECTAM?
- `wallpaper-engine/` — porque o MakaiCode implementa o renderizador WE
- `linux/` — porque cada DE tem estratégia diferente
- `python/` — porque adapters de DE são Python (interface/IDs/)
- `electron/` — porque a UI Electron controla o engine
- `runtime/` — porque o engine precisa de runtime consistente
- `design-patterns/` — porque adapters de DE usam Adapter pattern
- `testing/` — porque shaders precisam de snapshot testing
- `reason/architecture.reason.md` — conexão direta

## 4. QUAL O ANTI-PADRÃO MAIS COMUM?

**Anti-padrão**: Ignorar falha de contexto OpenGL
**Sintoma**: "MakaiCode crashou no init — `GLFW error 65544: GLX: GLX extension not found`"
**Causa**: OpenGL context creation sem fallback (3.2 → 4.6), GLAD loader não inicializado, driver Mesa ausente
**Solução**: `glfwInit()` + `glfwWindowHint(GLFW_OPENGL_PROFILE, GLFW_OPENGL_CORE_PROFILE)` com fallchain 4.6 → 4.5 → 4.3 → 3.3. Verificar `glGetString(GL_VERSION)` antes de qualquer chamada GL.

**Anti-padrão**: Cache CMake sujo entre builds
**Sintoma**: "Mudei flag no CMakeLists.txt mas o build ignora"
**Causa**: CMakeCache.txt stale com variáveis antigas (OpenGL_LIBRARIES, GLIBCXX_USE_CXX11_ABI)
**Solução**: `rm -rf build/ && cmake -B build -DCMAKE_BUILD_TYPE=Release` sempre após mudar flags.

**Anti-padrão**: Ordem de inclusão de headers GL
**Sintoma**: "`glGenTextures` undeclared" ou "glad.h antes de GLFW"
**Causa**: `#include <glad/glad.h>` depois de `#include <GLFW/glfw3.h>` (precisa ser antes)
**Solução**: Ordem fixa: glad → GLFW → glm → próprios headers. `glad.h` DEVE vir antes de qualquer header que use tipos GL.

**Anti-padrão**: GL driver version mismatch
**Sintoma**: "MakaiCode crasha no PC do usuário mas funciona no dev"
**Causa**: Shader usa `GL_ARB_gpu_shader5` (GL 4.0+) mas GPU suporta só 3.3
**Solução**: Rodar `glxinfo | grep "OpenGL version"` e usar `#version 330 core` como baseline. Feature-check via `gladLoadGL()`.

## 5. COMO VERIFICAR SE A IMPLEMENTAÇÃO ESTÁ CORRETTA?
- [ ] `cmake -B build && cmake --build build` compila sem warnings?
- [ ] Contexto GL cria em GL 3.3+ com fallback? (`glxinfo -B` confere)
- [ ] Monitor detection funciona com hotplug? (XRandR events)
- [ ] DE adapters cobrem os 20 DEs? (ver `interface/IDs/`)
- [ ] SIGTERM (não SIGKILL) para matar o motor?
