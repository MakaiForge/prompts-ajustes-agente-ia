# Testes C++ — Catch2, RenderHarness, Mocks

## Objetivo
Documentar o sistema de testes do motor C++: Catch2 3.11.0, RenderHarness, TestingOpenGLDriver, TestingMouseInput, e os casos de teste existentes. Cobre como compilar, executar e estender os testes.

## Conceitos-chave
- **Catch2 3.11.0**: header-only + biblioteca compilada (`Catch2WithMain` — fornece `main()`)
- **Target `tests`**: compila COMMON_SOURCES (~250+ arquivos) + arquivos de teste
- **RenderHarness**: fixture procedural que cria `ApplicationContext` + `WallpaperApplication` + `TestingOpenGLDriver`
- **TestingOpenGLDriver**: driver OpenGL real com janela invisível GLFW (640x480, core 3.3)
- **TestingMouseInput**: mock passivo — sempre posição (0,0), sem cliques
- **3 casos de teste**: Example (smoke), PropertyParser (bool/directory), MouseCoordinates (6 conversões)
- **Sem cobertura**: sem `--coverage`, gcov, lcov, ou codecov.io
- **BUILD_TESTING**: variável CMake que ativa subdiretório Catch2 e target tests

## Como funciona

### Configuração CMake
```cmake
# CMakeLists.txt raiz
if(BUILD_TESTING)
    add_subdirectory(src/External/Catch2)      # Catch2 3.11.0
endif()

# Target tests
add_executable(tests
    ${COMMON_SOURCES}                           # ~250+ arquivos do motor
    src/WallpaperEngine/Testing/Cases/Example.cpp
    src/WallpaperEngine/Testing/Cases/PropertyParser.cpp
    src/WallpaperEngine/Testing/Cases/MouseCoordinates.cpp
    src/WallpaperEngine/Testing/Render/TestingOpenGLDriver.cpp
    src/WallpaperEngine/Testing/Render/TestingOpenGLDriver.h
    src/WallpaperEngine/Testing/Input/TestingMouseInput.cpp
    src/WallpaperEngine/Testing/Input/TestingMouseInput.h
    src/WallpaperEngine/Testing/Harnesses/RenderHarness.cpp
    src/WallpaperEngine/Testing/Harnesses/RenderHarness.h
)

target_link_libraries(tests PRIVATE
    Catch2::Catch2WithMain                      # main() incluso
    ${COMMON_LIBRARIES}
)
```

### RenderHarness (fixture principal)
```cpp
class RenderHarness {
    TestingOpenGLDriver m_driver;
    ApplicationContext* m_context;
    WallpaperApplication* m_app;

    static RenderHarness* build(path) {
        auto context = new ApplicationContext(1, argv);
        return new RenderHarness(context, new WallpaperApplication(*context));
    }

    ~RenderHarness() {
        delete m_app;
        delete m_context;
    }
};
```
⚠️ **Aviso**: substitui algumas `gl*` por shims para rastreamento — mas atualmente não faz shim de nenhuma função (usa OpenGL real).

### TestingOpenGLDriver
```cpp
class TestingOpenGLDriver final : public VideoDriver {
    TestingMouseInput m_mouseInput;
    GLFWWindowOutput* m_output;
    int m_frameCounter = 0;

    // Construtor:
    // 1. glfwInit() + error handler customizado
    // 2. glfwWindowHint: GLFW_VISIBLE=GLFW_FALSE, OPENGL_CORE_PROFILE=3.3, DEBUG_CONTEXT
    // 3. glfwCreateWindow(640, 480, "Test", NULL, NULL) — janela invisível
    // 4. glfwMakeContextCurrent()
    // 5. glewInit()
    // 6. m_output = new GLFWWindowOutput(context, *this)

    void dispatchEventQueue() override {
        // Renderiza frame completo:
        //   glClear() → for viewport: getApp().update(vp) → glReadPixels() →
        //   updateRender() → glfwSwapBuffers() → glfwPollEvents() → m_frameCounter++
    }
};
```

### TestingMouseInput
```cpp
class TestingMouseInput final : public MouseInput {
    void update() override {}                    // no-op
    glm::dvec2 position() const override { return {0.0, 0.0}; }    // sempre zero
    MouseClickStatus leftClick() const override { return Released; }  // sempre Released
    MouseClickStatus rightClick() const override { return Released; }
};
```

### Casos de teste existentes

#### Example.cpp (smoke test)
```cpp
TEST_CASE("Example test") { REQUIRE(true); }
```

#### PropertyParser.cpp (33 linhas, 2 testes)
| Test Case | O que testa |
|---|---|
| `"Bool properties without a value default to false"` | PropertyParser cria bool sem valor → tipo Boolean, valor false |
| `"Directory properties are parsed as file-like properties"` | PropertyParser cria directory → dump contém "folder - file" |

#### MouseCoordinates.cpp (156 linhas, 6 testes)
| Test Case | O que testa |
|---|---|
| `"GLFW to OpenGL coordinate conversion"` | GLFW Y=0 topo → OpenGL Y=height topo |
| `"Wayland to OpenGL coordinate conversion"` | Wayland → OpenGL |
| `"OpenGL to normalized coordinate conversion"` | OpenGL → 0.0-1.0 com glm::clamp |
| `"OpenGL to CEF coordinate conversion"` | OpenGL Y → CEF Y (inversão) |
| `"Complete coordinate flow: GLFW to normalized"` | Pipeline completo |
| `"Coordinate conversion with different viewport sizes"` | 1080p, 1440p, 800x600 |

### Compilar e executar
```bash
# Compilar (Debug para output máximo)
cmake -DCMAKE_BUILD_TYPE=Debug -DBUILD_TESTING=ON -S . -B build
make -j$(nproc) -C build

# Executar
./build/output/tests

# Filtrar por nome
./build/output/tests "GLFW to OpenGL"

# Listar testes
./build/output/tests --list-tests

# Verboso
./build/output/tests -v success

# Formato JUnit (para CI)
./build/output/tests -r junit
```

### Macros Catch2 usadas
| Macro | Uso |
|---|---|
| `TEST_CASE("name")` | Define caso de teste |
| `REQUIRE(expr)` | Assert fatal (falha interrompe o teste) |
| `CHECK(expr)` | Assert não-fatal (continua mesmo se falhar) |
| `CHECK_FALSE(expr)` | Assert não-fatal negado |
| `std::abs(a - b) < 0.001` | Comparação de floats (Catch2 3.x tem `Approx` mas não usado aqui) |

### Arquivos chave
| Caminho | Descrição |
|---|---|
| `Testing/Cases/Example.cpp` | Smoke test (3 linhas) |
| `Testing/Cases/PropertyParser.cpp` | Testa parser de propriedades |
| `Testing/Cases/MouseCoordinates.cpp` | 6 testes de conversão de coordenadas (156 linhas) |
| `Testing/Harnesses/RenderHarness.h/.cpp` | Fixture: contexto + app + driver |
| `Testing/Input/TestingMouseInput.h/.cpp` | Mock de MouseInput (passivo) |
| `Testing/Render/TestingOpenGLDriver.h/.cpp` | Driver OpenGL para testes (janela invisível) |
| `External/Catch2/` | Catch2 3.11.0 (submódulo) |
| `CMakeLists.txt` (raiz) | Build target + Catch2 subdirectory |

## Ideias reutilizáveis para MakaiCode

- **RenderHarness::build() pattern**: factory que cria contexto+app+driver — fixture reutilizável que pode ser estendida com parâmetros (ex: resolução personalizada)
- **TestingOpenGLDriver com janela invisível**: `GLFW_VISIBLE=GLFW_FALSE` permite testar pipeline OpenGL sem poluir a tela — essencial para CI sem display
- **TestingMouseInput**: Strategy Pattern para mock — implementações reais (GLFW/Wayland) e de teste intercambiáveis sem mudar código
- **COMMON_SOURCES separado**: lista de fontes compartilhada entre target principal e testes — garante que testes compilam contra o código real

## O que NÃO se aplica
- **Depende de GLFW real**: TestingOpenGLDriver precisa de `glfwInit()` que requer um servidor X (ou Wayland) — não funciona em CI sem `xvfb-run`
- **Apenas 3 casos de teste**: cobertura mínima — `RenderHarness` existe mas não é usado por nenhum teste ainda
- **Sem mocks de OpenGL**: ao contrário do aviso no header, `TestingOpenGLDriver` não faz shim de `gl*` — usa OpenGL real com GPU (ou software rendering)
- **Sem mocks de FFmpeg/SDL/PulseAudio**: tests linkam com bibliotecas reais — não há isolamento para testar componentes de áudio sem hardware de áudio
- **Sem cobertura de código**: `CATCH_ENABLE_COVERAGE=OFF`, sem `--coverage`, gcov, ou lcov configurados
- **Sem SECTION ou GENERATOR**: testes atuais não usam sub-casos ou geração de dados parametrizados
