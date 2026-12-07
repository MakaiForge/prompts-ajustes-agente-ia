# Naming Conventions

## Objetivo
Manter consistência na nomenclatura em todo o código MakaiCode — Rust, shaders e configurações — para reduzir a carga cognitiva e facilitar a leitura do código entre membros da equipe.

## Conceitos-chave
- **Types** (structs, enums, traits): PascalCase (`RenderPipeline`, `DesktopAdapter`)
- **Variables & Functions**: snake_case (`render_frame`, `compute_layer_vertices`)
- **Constants**: SCREAMING_SNAKE_CASE (`STATUS_BAR_HEIGHT`, `MAX_TEXTURE_SIZE`)
- **File Names**: snake_case (`render_pipeline.rs`, `glsl2wgsl.rs`)
- **Magic Numbers**: substituir por constantes nomeadas
- **Bool Returns**: prefixar com `is_`, `has_`, `can_` (nunca `check_`, `handle_`, `process_`)

## Como funciona
1. Ao criar um novo tipo, nomeá-lo em PascalCase sem abreviações obscuras
2. Ao criar uma função/método, usar snake_case com verbo de ação clara
3. Ao definir uma constante, usar SCREAMING_SNAKE_CASE com unit quando aplicável
4. Ao nomear um arquivo, usar snake_case do módulo principal que ele exporta
5. Ao encontrar um magic number no código, extrair para uma constante com nome descritivo antes de commitar

## Ideias reutilizáveis para MakaiCode
- Os nomes dos efeitos no IR (`xray`, `bloom`, `vhs`) devem seguir snake_case no runtime e PascalCase quando expostos como tipos Rust (`XrayEffect`, `BloomEffect`)
- Nomes de uniforms em shaders (WGSL) devem usar snake_case para consistência com nomes de variáveis Rust no lado do renderer
- Ao adicionar novos scopes de conventional commits, usar os nomes das pastas do módulo (rust, ui, preprocessor, effect, runtime, desktop, config)

## O que NÃO se aplica
- Não se aplica a nomes de arquivos de configuração do projeto (ex.: `Cargo.toml`, `package.json` são fixos)
- Não se aplica a nomes de variáveis internas de escopo temporário (ex.: iteradores `i`, `j` em loops curtos)
- Não se aplica a nomes de métodos de traits do wgpu (ex.: `create_render_pipeline`, `set_bind_group`)
