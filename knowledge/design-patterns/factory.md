# Factory Pattern

## Objetivo
Explicar o padrão Factory e como ele é aplicado no MakaiCode engine para criação de efeitos de renderização, permitindo seleção runtime de efeitos a partir de configuração JSON sem acoplamento ao cliente.

## Conceitos-chave
- **Factory**: objeto/módulo responsável por criar instâncias de tipos sem expor a lógica de criação ao cliente
- **Trait `Effect`**: interface unificada com método `apply(&self, input: &Texture) -> Texture`
- **`EffectFactory`**: struct que mapeia `EffectType` enum para instâncias concretas via match
- **Runtime selection**: tipos de efeito escolhidos em tempo de execução a partir de configuração do projeto WE

## Como funciona
1. Definir a trait `Effect` com o método `apply`
2. Implementar structs concretas para cada efeito (`XrayEffect`, `BloomEffect`, `VhsEffect`, `TintEffect`, `GlitchEffect`)
3. Definir enum `EffectType` com todas as variantes de efeito suportadas
4. Implementar `EffectFactory::create(kind: EffectType) -> Box<dyn Effect>` com match por variante
5. O cliente chama `Factory::create` passando apenas o tipo — sem conhecer a struct concreta
6. A configuração do projeto WE especifica quais efeitos e com quais parâmetros — o parser converte em `EffectType` e o factory instancia

## Ideias reutilizáveis para MakaiCode
- O Factory pattern é usado no módulo `runtime` para instanciar efeitos a partir do IR — qualquer novo efeito precisa apenas de (a) struct concreta + trait impl, (b) variante em `EffectType`, (c) braço em `EffectFactory::create`
- Pattern aplicável também a outros factories no MakaiCode: `ShaderCompiler` poderia usar factory para criar `DialectRewriter` por tipo de shader, `TextureDecoder` poderia usar factory por formato (LZ4, DXT, etc.)
- Manter o factory como o único ponto de criação garante que efeitos com recursos especiais (ex.: FBO pool) sejam sempre inicializados corretamente

## O que NÃO se aplica
- Não se aplica à criação de structs simples sem lógica de inicialização complexa (usar `Default` trait do Rust)
- Não se aplica à criação de pipelines wgpu (isso é gerenciado pelo `PipelineBuilder` e `PipelineCache`)
- Não se aplica a factories de módulos completos (isso é decisão de composição em `app.rs`, não pattern de factory)
