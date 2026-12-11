## Objetivo
Documentar os padrões C++ utilizados no motor MakaiCode para que novos contribuidores entendam o estilo e as abstrações do código.

## Conceitos-chave
- **C++20** com `-Wno-narrowing` — sem exceptions desligadas (CEF tenta desligar, mas MakaiCode re-liga)
- **Variadic Logging**: `sLog` aceita número variável de argumentos via template
- **ContextAware (CRTP)**: Classe base template que toda classe do render herdda para acessar ApplicationContext + demais singletons
- **Factory via constructor attribute**: `__attribute__((constructor))` para registrar parsers automaticamente
- **JSON-driven data model**: Parsing hierárquico com `JSON::parse()`, DynamicValue com listeners
- **Ponteiros raw ownership**: `new`/`delete` explícito, sem shared_ptr — lifecycle gerenciado manualmente

## Como funciona

### sLog (Log.h)
```cpp
// Variadic template que aceita qualquer número de argumentos
// Cada argumento é convertido via operator<<
sLog.info ("FPS: ", fps, " | Screen: ", screenName);
sLog.error ("Failed to load texture ", texturePath, ": ", glGetError ());
sLog.exception ("Cannot create window");  // [[noreturn]] — throw runtime_error

// Internamente: template<typename... Args> void info(Args... args)
// Cada args é escrito em um stringstream via fold expression ou recursão
```

### ContextAware (ContextAware.h)
```cpp
// CRTP: toda classe de render herda ContextAware<R>
class CImage : public ContextAware<CImage> {
    // Tem acesso a:
    //   CApplicationContext& context — deste render context
    //   getRenderContext() — contexto de render atual
    //   getApp() — WallpaperApplication
};

// Internamente: mantém thread-local RenderContext*
// Fornece métodos que acessam context, app, etc.
```
Usado em: CImage, CParticle, CSound, CText, CPass, CScene, CVideo, CWeb

### Factory Registration (Parsers)
```cpp
// Cada parser se registra automaticamente no startup
// via __attribute__((constructor))
// Exemplo em ObjectParser.cpp, MaterialParser.cpp, EffectParser.cpp

// Efeito: o parsing de project.json descobre automaticamente
// novos tipos de objeto/material/efeito sem modificar código central

// Pattern geral:
// 1. ParserFactory tem um map<string, CreatorFunction>
// 2. Cada parser .cpp tem um static bool registrado = [](){ ... return true; }()
// 3. O construtor da lambda registra a CreatorFunction no map da factory
```

### FBOProvider Chain (FBOProvider.h)
```cpp
// Pool de CFBO com busca em chain ascendente
// Cada FBO tem: resolução, flags, color buffers, depth buffer
// FBOProvider resolve conflitos:
//   1. Procura no próprio provider
//   2. Se não achar, sobe para o provider parent (chain)
//   3. Se não achar em nenhum, cria novo
// Usado para efeitos em pipeline: cada efeito pode precisar de
// FBOs intermediários sem saber da configuração do efeito anterior

// Key: framebuffer_size + flags
// Parent chain: SceneFBOProvider → ImageFBOProvider → EffectFBOProvider
```

### DynamicValue with Listeners (DynamicValue.h)
```cpp
// Um DynamicValue<T> pode ter múltiplos listeners
// Quando o valor muda (via JSON parse ou runtime update),
// todos os listeners são notificados
//
// Usado para: UserSetting bindings, Property bindings, animation values
// Efeito: se o usuário muda "rate" no settings, o DynamicValue notifica
// quem precisa ser notificado sem polling

class DynamicValue<T> {
    // ...
    void addListener (std::function<void(const T&)> callback);
    void setValue (const T& newValue);  // notifica listeners
    // ...
};
```

### JSON Parsing Pipeline
```
project.json (string)
  → JSON::parse()     (JSON.cpp — parser single-pass)
    → ProjectParser    (extrai Wallpaper/Scene/Object/Effect/Material)
      → ObjectParser   (cria CImage, CParticle, CSound, CText)
        → EffectParser (cria CPass com shaders e parâmetros)
          → MaterialParser (parsa materiais, shaders, constantes)
```

### argparser Pattern
```cpp
// Uso de argparse: cada opção tem .action lambda
// Em vez de if-else gigante, cada arg registra sua ação
// Exemplo em ApplicationContext::loadSettingsFromArgv()
program.add_argument ("--volume")
    .help ("Sound volume (0-128)")
    .action ([this] (const std::string& value) -> void {
        this->settings.audio.volume = std::stoi (value);
    });
```

## Ideias reutilizáveis para MakaiCode
- **Factory registration automática**: Para adicionar novo tipo de objeto/efeito, só criar parser com `__attribute__((constructor))` — sem tocar em código central
- **FBOProvider chain**: Resolve automaticamente dependência de FBO entre efeitos — útil para pipelines de renderização complexas
- **DynamicValue com listeners**: Padrão reativo simples sem depender de signals/bibliotecas externas

## O que NÃO se aplica
- **Smart pointers**: O código usa `new`/`delete` explícito, não `std::shared_ptr`/`unique_ptr` — cuidado ao introduzir RAII
- **Exceptions pattern**: `sLog.exception()` lança `std::runtime_error` — não há tratamento granular de exceções por módulo
- **Thread safety**: ContextAware usa thread-local, mas o motor não é multi-threaded — o loop de render é single-thread
- **RTTI**: Desligado pelo CEF, mas o MakaiCode re-liga (`list(REMOVE_ITEM CEF_CXX_COMPILER_FLAGS -fno-rtti)`)
