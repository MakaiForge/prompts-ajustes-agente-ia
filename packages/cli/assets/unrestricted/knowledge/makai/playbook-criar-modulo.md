# Playbook: Criar Novo Módulo no MakaiCode (C++)

## Objetivo
Fornecer um passo a passo para criar um novo módulo no motor C++ do MakaiCode Wallpaper Engine, seguindo os padrões de header/source, namespace, CMake, e registro no ApplicationContext.

## Conceitos-chave
- Cada módulo = diretório com header `.h` + source `.cpp` emparelhados
- Namespace segue diretório: `WallpaperEngine::NovoSubsistema::Classe`
- Header com `#pragma once`, membros privados prefixados `m_`
- Classe deve ser registrada no `WallpaperApplication` ou no driver correspondente
- Adicionar ao `CMakeLists.txt` da pasta correspondente
- Factory methods estáticos para construção complexa
- `[[nodiscard]]` em todos os getters
- Testes Catch2 em `Testing/Cases/` ou inline no mesmo `.cpp`

## Como funciona
Passos para criar um novo módulo:

1. **Definir responsabilidade única** — o que este módulo faz? Ex: um novo tipo de wallpaper, um novo driver, um novo efeito.

2. **Criar diretório + arquivos**:
   ```
   src/WallpaperEngine/NovoModulo/
   ├── NovoModulo.h
   └── NovoModulo.cpp
   ```

3. **Header** (`NovoModulo.h`):
   ```cpp
   #pragma once
   #include <memory>
   #include "WallpaperEngine/Render/RenderContext.h"

   namespace WallpaperEngine::NovoModulo {
   class NovoModulo {
   public:
       explicit NovoModulo (Render::RenderContext& context);
       [[nodiscard]] int getValor () const;
       void processar ();
   private:
       Render::RenderContext& m_context;
       int m_valor = 0;
   };
   } // namespace WallpaperEngine::NovoModulo
   ```

4. **Source** (`NovoModulo.cpp`):
   ```cpp
   #include "NovoModulo.h"
   using namespace WallpaperEngine::NovoModulo;

   NovoModulo::NovoModulo (Render::RenderContext& context) :
       m_context (context) {}

   int NovoModulo::getValor () const { return this->m_valor; }

   void NovoModulo::processar () { /* implementação */ }
   ```

5. **Adicionar ao CMakeLists.txt** da pasta ou do diretório `src/`:
   ```cmake
   target_sources(WallpaperEngine PRIVATE
       ${CMAKE_CURRENT_SOURCE_DIR}/WallpaperEngine/NovoModulo/NovoModulo.cpp
   )
   ```

6. **Registrar no ApplicationContext** ou `WallpaperApplication`:
   - Se for um contexto novo: adicionar como `std::unique_ptr<>` membro em `WallpaperApplication.h`
   - Inicializar em `WallpaperApplication::initializeSubsystems()` ou método `setup*()` dedicado
   - Se for extensão de wallpaper: adicionar factory em `CWallpaper::fromWallpaper()`

7. **Criar testes Catch2** em `Testing/Cases/`:
   ```cpp
   #include <catch2/catch_test_macros.hpp>
   #include "WallpaperEngine/NovoModulo/NovoModulo.h"

   TEST_CASE ("NovoModulo processa corretamente", "[novo-modulo]") {
       // setup + assert
   }
   ```

8. **Verificar build**:
   ```bash
   cd $HOME/Documentos/Makai_wallpaper_engine/motor
   cmake --build build
   ```

9. **Verificar testes**:
   ```bash
   ./build/wallpaper_engine_test --verbosity high
   ```

### Exemplo real: criação de um novo wallpaper type
1. Criar `Render/Wallpapers/CustomWallpaper.h/.cpp` herdando `CWallpaper`
2. Implementar `renderFrame()` virtual
3. Adicionar factory em `CWallpaper::fromWallpaper()` para o novo tipo
4. Adicionar ao CMakeLists.txt
5. Criar testes em `Testing/Cases/CustomWallpaper.cpp`

## Ideias reutilizáveis para MakaiCode
- Sempre começar pela interface (header) antes da implementação (source).
- Usar referências (`&`) para dependências obrigatórias no construtor, não ponteiros.
- Factory methods estáticos permitem validação antes da construção e evitam construtores públicos complexos.
- Adicionar o source ao CMakeLists.txt imediatamente após criar o arquivo — esquecer disso é o erro mais comum.
- Testes Catch2 devem ser criados junto com o módulo, não depois.
- Manter headers enxutos: apenas declarações, sem includes desnecessários (forward declare quando possível).

## O que NÃO se aplica
- Não se aplica à criação de componentes na UI Electron — este playbook é específico para o motor C++.
- Não se aplica a refatoração de módulos existentes sem necessidade de novo diretório.
- Não se aplica a configuração de dependências externas (CEF, LZ4, FFMPEG) — isso é gerenciado pelo CMake global.
- Não se aplica a projetos que não usam CMake ou que seguem estrutura mono-header.
