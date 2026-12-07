# QuickJS Scripting Engine — MakaiCode Wallpaper Engine

## Objetivo
Documentar o sistema de scripting QuickJS do motor C++: como objetos C++ são expostos ao JavaScript dos wallpapers Scene, o sistema de módulos ES6, DynamicValue bridge, layer scripts para texto dinâmico, e o ciclo de vida dos scripts.

## Conceitos-chave
- **ScriptEngine**: central do sistema — cria `JSRuntime` + `JSContext`, expõe 5 objetos globais + 2 módulos C + builtins.js
- **6 objetos JS expostos**: `engine`, `input`, `thisScene`, `console`, `createScriptProperties()`, `shared`
- **DynamicValue bridge**: classe que conecta C++ (float, int, bool, string, vec2/3/4) aos scripts — `dynamicToJs()` e `jsToDynamicValue()`
- **Scripts como módulos ES6**: cada propriedade com script é avaliada como `JS_EVAL_TYPE_MODULE`
- **Layer scripts**: sistema separado para texto dinâmico (`CText`) com ciclo de vida persistente (init/tick/destroy) via IIFE
- **quickjs-ng fork**: QuickJS Next Generation (fork mantido), compilado como biblioteca estática **sem** `quickjs-libc` (sem IO/sem std)
- **Builtins.js**: código JS embutido via CMake `configure_file()` → string literal C++ (`SCENE_SCRIPT_BUILTINS`)
- **VectorAdapter (Vec2/Vec3/Vec4)**: objetos JS com propriedades `.x/.y/.z/.w` e 18 métodos de álgebra linear

## Como funciona

### Inicialização do ScriptEngine
```
ScriptEngine::ScriptEngine()
1. JS_NewRuntime() → m_runtime
2. JS_SetDumpFlags(runtime, JS_DUMP_LEAKS)
3. JS_NewContext(runtime) → m_context
4. Cria VectorAdapter<4/3/2> (Vec4/Vec3/Vec2)
5. Cria ScriptableObjectAdapter ("ILayer")
6. Cria 5 objetos JS: EngineObject, InputObject, SceneObject, ConsoleObject, ScriptPropertiesObject
7. Registra módulos C: "WEMath" (MathModule), "WEColor" (ColorModule)
8. JS_SetModuleLoaderFunc() — loader busca em m_modules por nome
9. installBuiltins() — avalia builtins.js (globalThis.__intervals, localStorage, MediaPlaybackEvent)
10. Vincula objetos ao globalThis:
    - globalThis.engine      → EngineObject  ("IEngine")
    - globalThis.input       → InputObject   ("IInput")
    - globalThis.thisScene   → SceneObject   ("IScene")
    - globalThis.console     → ConsoleObject ("IConsole")
    - globalThis.shared      → {} (objeto compartilhado vazio)
    - globalThis.createScriptProperties → CFunction
```

### DynamicValue bridge (Data/Model/DynamicValue.h)
```cpp
// Tipos suportados: Null, Vec4, Vec3, Vec2, Float, Int, Boolean, String

// C++ → JS
JSValue ScriptEngine::dynamicToJs(DynamicValue& value) {
    switch (value.getType()) {
        case Float:  return JS_NewFloat64(ctx, value.getFloat());
        case Int:    return JS_NewInt32(ctx, value.getInt());
        case Boolean: return JS_NewBool(ctx, value.getBool());
        case String: return JS_NewString(ctx, value.getString().c_str());
        case Vec2: case Vec3: case Vec4: return vecAdapter->instantiate(value);
        case Null:  return JS_NULL;
    }
}

// JS → C++
void ScriptEngine::jsToDynamicValue(JSValue val, DynamicValue& value) {
    if (JS_IsNumber(val)) {
        double d; JS_ToFloat64(ctx, &d, val);
        value.update(d, Script);
    } else if (JS_IsBool(val)) {
        value.update((bool)JS_ToBool(ctx, val), Script);
    } else if (JS_IsString(val)) {
        value.update(JS_ToCString(ctx, val), Script);
    } else if (JS_IsObject(val)) {
        // Extrai x, y, z, w → Vec2/Vec3/Vec4
    }
}
```

### Objetos expostos

**engine (IEngine)**
| Propriedade | Tipo | Descrição |
|---|---|---|
| `engine.frametime` | float | Delta time do frame |
| `engine.runtime` | float | Tempo total desde início |
| `engine.timeOfDay` | float | Hora do dia simulada |
| Métodos: `setInterval(fn, delay)` → retorna função de cancelamento, `setTimeout(fn, delay)` |

**input (IInput)**
| Propriedade | Tipo | Descrição |
|---|---|---|
| `input.cursorScreenPosition` | Vec2 | Mouse normalizado (0-1) |
| `input.cursorWorldPosition` | Vec3 | **STUB** — sempre zero |
| `input.cursorLeftDown` | bool | **STUB** — sempre false |

**thisScene (IScene)** — get-only (setter retorna exception)
| Propriedade | Fonte C++ |
|---|---|
| `thisScene.bloom`, `.bloomstrength`, `.bloomthreshold` | `scene.camera.bloom.*` |
| `thisScene.clearcolor`, `.ambientcolor`, `.skylightcolor` | `scene.colors.*` |
| `thisScene.fov`, `.nearz`, `.farz` | `scene.camera.projection.*` |
| `thisScene.camerafade`, `.camerashake*`, `.cameraparallax*` | `scene.camera.*` |
| Métodos: `getLayer(id)` (int ou string) → retorna `ILayer` (ScriptableObjectAdapter) |

**console (IConsole)**: `console.log(...args)`, `console.error(...args)`

**createScriptProperties()**: builder chain (`.addSlider()`, `.addCheckbox()`, `.addCombo()`, `.addColor()`, `.finish()`) — **todos stubs** (só retornam `this`). Propriedades reais vêm do DynamicValue.

**shared**: `{}` vazio para comunicação entre scripts

### Sistema de módulos ES6
- **Loader**: `scriptengine_module_loader()` busca em `m_modules` por nome
- **Módulos C** (nativos):
  - `"WEMath"`: `import { smoothStep, mix, deg2rad, rad2deg } from "WEMath"`
  - `"WEColor"`: `import { rgb2hsv, hsv2rgb, normalizeColor, expandColor } from "WEColor"`
- **Scripts de wallpaper**: avaliados como `JS_EVAL_TYPE_MODULE`
- **Apenas 2 módulos** importáveis — qualquer outro `import` resulta em erro

### Fluxo de script (por frame)
1. **Registro**: `ScriptableObject::registerProperty(name, value)` → `queueScript(key, value, object)`
2. **queueScript()**: avalia o `scriptSource` como módulo ES6, armazena em `m_scriptModules[key]`
3. **Tick** (a cada frame, chamado por `CScene::renderFrame()`):
   - `EngineObject::tick()` → processa intervals/timeouts
   - Para cada módulo: `dynamicToJs(value) → module.update(arg) → jsToDynamicValue(result, value)`

### Layer scripts (texto dinâmico para CText)
- **Criação**: `createLayerScript()` — cria IIFE com `thisLayer = { text }`, executa script, captura hooks `_init`, `_destroy`, `_tick`
- **Ciclo**: `init()` → `tick()` (a cada frame, atualiza `thisLayer.text`) → `destroy()`
- **Uso**: `CText::initScriptLayer()` (Render/Objects/CText.cpp)

### VectorAdapter (álgebra linear em JS, 1005 linhas)
Para Vec2/Vec3/Vec4:
- Propriedades: `.x`, `.y`, `.z`, `.w` — setters propagam ao DynamicValue
- Métodos: `copy()`, `equals()`, `length()`, `lengthSqr()`, `normalize()`, `add()`, `subtract()`, `multiply()`, `divide()`, `dot()`, `cross()` (3D), `mix()`, `min()`, `max()`, `abs()`, `sign()`, `round()`, `floor()`, `ceil()`, `toString()`

### Segurança
- **Sem sandboxing**: scripts têm acesso a `globalThis` completo
- **Sem IO**: `quickjs-libc` NÃO está linkado (sem `require('fs')` ou módulo `std`)
- **Sem eval() exposto**: `JS_Eval` disponível em C++ mas não exposto ao JS
- **Sem memory limit**: `JS_SetMemoryLimit()` não é chamado
- **Escopo**: scene scripts compartilham global; layer scripts têm IIFE isolada; `globalThis.shared` para comunicação explícita

### Arquivos chave
| Caminho | Descrição |
|---|---|
| `Scripting/ScriptEngine.h/.cpp` | Engine central (702 linhas) |
| `Scripting/ScriptableObject.h/.cpp` | Base para objetos expostos + queueScript |
| `Scripting/EngineObject.h/.cpp` | `engine` (timers, frametime) |
| `Scripting/SceneObject.h/.cpp` | `thisScene` (câmera, bloom, cores, getLayer) |
| `Scripting/InputObject.h/.cpp` | `input` (mouse) |
| `Scripting/ConsoleObject.h/.cpp` | `console.log/error` |
| `Scripting/ScriptPropertiesObject.h/.cpp` | `createScriptProperties()` |
| `Scripting/Adapters/VectorAdapter.h/.cpp` | Vec2/Vec3/Vec4 (1005 linhas) |
| `Scripting/Adapters/ScriptableObjectAdapter.h/.cpp` | ILayer adapter |
| `Scripting/Modules/MathModule.h/.cpp` | WEMath |
| `Scripting/Modules/ColorModule.h/.cpp` | WEColor |
| `Scripting/resources/builtins.js` | Builtins JS embutidos |
| `Data/Model/DynamicValue.h/.cpp` | Bridge C++ ↔ JS |
| `Render/Wallpapers/CScene.h/.cpp` | Scene → ScriptEngine lifecycle |
| `Render/Objects/CText.cpp` | Layer scripts para texto |
| `External/quickjs/` | quickjs-ng fork (biblioteca estática) |

## Ideias reutilizáveis para MakaiCode

- **VectorAdapter pattern**: classe C++ que expõe operações matemáticas como objeto JS — reutilizável para qualquer tipo de dado que precise ser manipulado por scripts
- **DynamicValue bridge** com listeners (`listen(callback)`) e `UpdateSource` enum: permite rastrear quem modificou o valor (Script vs User vs Initialization)
- **Module loader com fallback**: módulos C registrados em mapa, loader nulo para não-registrados — seguro e extensível
- **Builtins.js embed via CMake `configure_file`**: evita arquivo externo, embutido no binário — usar para shaders GLSL ou JSON de configuração
- **Layer script pattern**: IIFE + hooks (`init/tick/destroy`) + objeto mutável — reutilizável para qualquer objeto que precise de script com estado persistente

## O que NÃO se aplica
- **QuickJS sem libc**: não fornece `fetch`, `setTimeout` nativo, `require('fs')` — scripts não têm acesso a rede ou sistema de arquivos
- **Engine sem sandboxing**: diferente de V8 com contextos isolados — scripts têm acesso ao globalThis completo
- **Layer scripts ≠ módulos ES6**: layer scripts usam IIFE, não `export`/`import` — são isolados por closure mas não têm sistema de módulos
- **getLayer() com performance O(n)** para busca por string: itera todos os objetos por render order — não escalável para cenas com milhares de objetos
- **ScriptPropertiesObject stubs**: `addSlider()` etc. são no-ops — UI não reflete propriedades definidas em script
