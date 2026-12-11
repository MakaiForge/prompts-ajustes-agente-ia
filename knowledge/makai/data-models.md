## Objetivo
Documentar o sistema de modelos de dados do Wallpaper Engine e o pipeline de parsing desde `project.json` até os objetos C++ usados na renderização.

## Conceitos-chave
- **Project**: raiz de tudo — tem `type` (Scene/Video/Web), `title`, `workshopId`, `properties`, `wallpaper`, `assetLocator`
- **Wallpaper** (hierarquia): base → `Scene`, `Video`, `Web`
- **Scene**: contém `SceneData` com `camera`, `colors`, `objects` (lista de Object)
- **Object** (hierarquia): base (id, name, parent, origin, scale, angle) → `Image`, `Sound`, `Particle`, `Text`
- **DynamicValue**: coração da animação — tipo polimórfico (Vec4/3/2/Float/Int/Boolean/String) com `UpdateSource` (Initialization/Script/User) e sistema de listeners
- **UserSetting**: liga um `DynamicValue` a uma `Property` (configurável pelo usuário) + condição de visibilidade
- **Property**: tipos `Slider`, `Boolean`, `Color`, `Combo`, `Text`, `SceneTexture`, `File`, `TextInput`
- **Effect**: contém `passes` (array de EffectPass) e `fbos` (array de FBO description)
- **Material**: contém `passes` (array de MaterialPass) com shader, blending, depth, culling, textures, combos
- **Model**: referencia um `Material` + metadados (width, height, fullscreen, solidlayer, passthrough, puppet mesh)

## Como funciona

### Parsing pipeline
```
project.json
  └→ ProjectParser::parse() → Project { type, title, workshopId, general.properties }
       └→ .file → WallpaperParser::parse()
            ├── type=scene → lê arquivo da cena (JSON)
            │    ├→ CameraParser: projection, bloom, parallax, fade
            │    ├→ ObjectParser (para cada objeto):
            │    │    ├→ detecta tipo por campos presentes (image/sound/particle/text)
            │    │    ├→ parseia propriedades dinâmicas
            │    │    └→ recursivo para children
            │    ├→ EffectParser::load() → busca arquivo de efeito externo
            │    └→ MaterialParser::load() → busca material JSON
            ├── type=video → Video { filename }
            └── type=web   → Web { filename }
```

### DynamicValue system
- `DynamicValue<T>` armazena: valor atual, `UpdateSource`, listeners, conexões, condições
- `setScriptSource(code)` — registra script JS que atualiza o valor a cada frame
- `listen(callback)` — retorna função de deregistro (usado pela UI para re-render)
- `connect(otherValue)` — um valor espelha outro (usado para propriedades vinculadas)
- `attachCondition(condition)` — só ativo quando condição é satisfeita

### Property types (configuráveis pelo usuário na UI)
```cpp
PropertySlider     → float min/max/step
PropertyBoolean    → true/false
PropertyColor      → RGB ou RGBA
PropertyCombo      → enum com opções
PropertyText       → string livre
PropertySceneTexture → seleciona textura da cena
PropertyFile       → seletor de arquivo
PropertyTextInput  → campo de texto multi-linha
```

### Efeitos e materiais
- `EffectParser::load()` lê `effect.json` → `Effect { name, group, passes[], fbos[] }`
- `MaterialParser::load()` lê `material.json` → `Material { passes[] }` cada pass com shader, blending, combos, textures
- Materiais podem ser: base (image), efeito (effect), util (compatibility), partícula, fonte, etc.

### Código relevante
- `Data/Model/Project.h` — struct Project com todos os campos
- `Data/Model/Wallpaper.h` — hierarquia Wallpaper → Scene/Video/Web
- `Data/Model/Object.h` — hierarquia Object → Image/Sound/Particle/Text
- `Data/Model/Effect.h` — Effect + EffectPass + FBO
- `Data/Model/Material.h` — Material + MaterialPass
- `Data/Model/DynamicValue.h` — sistema de valores dinâmicos com listeners
- `Data/Model/Property.h` — tipos de propriedade configuráveis
- `Data/Model/UserSetting.h` — ligação value ↔ property
- `Data/Parsers/*.cpp` — todos os parsers

## Ideias reutilizáveis para MakaiCode
- **DynamicValue com listeners**: ideal para binding UI↔engine sem polling. Cada valor notifica mudanças.
- **UserSetting + Property**: separa a definição (Property: slider 0-100) do valor runtime (DynamicValue: 42). Permite persistência e UI automática.
- **Parsing lazy via AssetLocator**: efeitos e materiais são carregados sob demanda quando referenciados — não tudo no startup.
- **Combo system**: variantes de compilação de shader definidas no JSON, descobertas automaticamente, com suporte a override por usuário.
- **Object hierarchy com parent chain**: objetos podem ter pais, herdando transformações. Útil para grupos de cena.

## O que NÃO se aplica
- **Light e VolumeLight**: existem na hierarquia mas não são implementados no motor MakaiCode
- **Material com comandos**: `command: "copy"` sem material é usado para passes virtuais (blit) — não é material real
- **Modelos 3D (assimp)**: makaicode não carrega modelos 3D (.obj, .mdl) — apenas quad 2D com textura
