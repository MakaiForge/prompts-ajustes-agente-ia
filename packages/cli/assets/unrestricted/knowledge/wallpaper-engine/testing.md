# Estratégias de Testes para Wallpaper Engine

## Objetivo
Documentar as estratégias de teste para o motor C++/OpenGL e a interface Electron (React + TypeScript), cobrindo testes unitários Catch2, testes de integração com `RenderHarness`, e testes visuais.

## Conceitos-chave
- **Testes Unitários (C++)**: Catch2 framework — `TEST_CASE` macros, `REQUIRE`/`CHECK` assertions
- **TestingOpenGLDriver**: driver de vídeo falso que cria contexto GLFW invisível (`GLFW_VISIBLE = GLFW_FALSE`) com GLEW, permite renderização headless com `glReadnPixels`/`glReadPixels` para captura de imagem
- **RenderHarness**: harness de teste que constrói `ApplicationContext` + `WallpaperApplication` + `TestingOpenGLDriver` — setup completo do ambiente de renderização
- **TestingMouseInput**: input de mouse falso para testar interação do wallpaper sem input real
- **Snapshot Tests**: comparação de saída OpenGL via `glReadPixels(0, 0, w, h, GL_BGRA, GL_UNSIGNED_BYTE, buffer)` entre builds para detectar regressões visuais
- **Testes Unitários (UI)**: Jest ou Vitest para funções puras e utilitários TypeScript
- **E2E Tests**: Playwright para flows de interação da UI Electron
- **TypeScript Strict Check**: `npx tsc --noEmit` para validação de tipos sem gerar output
- **Linting**: ESLint ou equivalente via `npm run lint`
- **CI**: rodar testes a cada PR com passos de C++ (CMake + Catch2), TypeScript e UI

## Como funciona
### C++ (MakaiCode Engine)
```bash
# Configurar e construir com testes
cmake -B build -DCMAKE_BUILD_TYPE=Debug
cmake --build build

# Rodar testes Catch2
cd build && ctest --output-on-failure

# Rodar teste específico
./build/tests "[render]"
```

### Estrutura de Testes
```
Testing/
├── Cases/
│   ├── Example.cpp          # Teste de exemplo Catch2
│   ├── MouseCoordinates.cpp # Testes de coordenadas de mouse
│   └── PropertyParser.cpp   # Testes de parser de propriedades
├── Harnesses/
│   └── RenderHarness.cpp    # Harness que monta contexto completo
├── Render/
│   └── TestingOpenGLDriver.cpp  # Driver OpenGL falso com GLFW invisível
└── Input/
    └── TestingMouseInput.cpp    # Mouse input falso
```

### TestingOpenGLDriver — driver de teste
```cpp
class TestingOpenGLDriver final : public VideoDriver {
    // Cria janela GLFW invisível com contexto OpenGL 3.3 core
    // Permite renderizar e capturar resultado com glReadPixels
    void dispatchEventQueue () override {
        glClear (GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
        for (const auto& [screen, viewport] : m_output->getViewports()) {
            getApp().update (viewport);
        }
        // captura o framebuffer para imagem
        if (GLEW_VERSION_4_5)
            glReadnPixels (0, 0, w, h, GL_BGRA, GL_UNSIGNED_BYTE, size, buffer);
        else
            glReadPixels (0, 0, w, h, GL_BGRA, GL_UNSIGNED_BYTE, buffer);
        glfwSwapBuffers (m_window);
    }
};
```

### RenderHarness — setup completo
```cpp
RenderHarness* RenderHarness::build (std::filesystem::path base) {
    auto context = new ApplicationContext (1, argv);
    return new RenderHarness (context, new WallpaperApplication (*context));
}
// RenderHarness contém: ApplicationContext + WallpaperApplication + TestingOpenGLDriver
```

### Tipos de Teste
| Tipo | Ferramenta | Propósito |
|---|---|---|
| Unit tests (C++) | Catch2 | Funções puras, parser, coordenadas |
| Unit tests (UI) | Jest/Vitest | Funções puras, utilitários |
| Integration tests | Playwright | Flows de interação da UI |
| Snapshot tests (C++) | Custom + glReadPixels | Comparação de output OpenGL |
| Visual regression | Playwright + pixel diff | Aparência do wallpaper |
| Performance tests | Custom | Benchmark de FPS |

### CI Pipeline (a cada PR)
```yaml
- cmake -B build && cmake --build build
- cd build && ctest --output-on-failure
- npx tsc --noEmit
- npm run lint
- npm test -- --coverage
```

## Ideias reutilizáveis para MakaiCode
- Testes de snapshot para output OpenGL: renderizar uma cena padrão, capturar com `glReadPixels`, comparar com golden file — detecta regressões visuais automaticamente.
- `TestingOpenGLDriver` como padrão para testes de renderização: substitui `GLFWOpenGLDriver` real por um driver falso que permite inspeção programática do framebuffer.
- `RenderHarness::build()` como factory para setup de teste: cria `ApplicationContext` com argumentos falsos + `WallpaperApplication` + driver de teste em uma linha.
- `TestingMouseInput` simula clique/arrasto para testar parallax e effects interativos sem input real.

## O que NÃO se aplica
- Não se aplica a testes de compatibilidade de hardware GPU que requerem configuração manual e dispositivos físicos específicos.
- Não se aplica a testes de crash de driver GPU — que são imprevisíveis e requerem ambiente de teste dedicado.
- E2E tests de UI com Playwright não testam o pipeline interno de renderização OpenGL — para isso, testes C++ com `RenderHarness` + `TestingOpenGLDriver`.
