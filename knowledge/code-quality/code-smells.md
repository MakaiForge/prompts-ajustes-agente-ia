# Code Smells & How to Fix Them

## Objetivo
Identificar os principais code smells encontrados no código Rust do MakaiCode e aplicar correções sistemáticas para manter a base limpa e evolutiva.

## Conceitos-chave
- **Duplicação**: mesma lógica em 2+ lugares — extrair função ou usar genéricos/traits
- **Long Function**: função com mais de 300 linhas — extrair helpers com responsabilidade única
- **Large Class/Module**: módulo com mais de 500 linhas — separar por responsabilidade
- **Primitive Obsession**: usar strings/floats em vez de tipos dedicados (ex.: `TextureId`, `MonitorId`)
- **Shotgun Surgery**: uma mudança exige edições em 5+ arquivos — introduzir abstração
- **Feature Envy**: um método usa mais dados de outra classe que os próprios — mover o método
- **Data Clumps**: grupos de parâmetros que sempre aparecem juntos — criar struct dedicada
- **Long Parameter List**: função com mais de 4 parâmetros — agrupar em struct ou usar builder

## Como funciona
1. Identificar o smell aplicando os sintomas acima durante revisão de código
2. Aplicar a correção correspondente (extrair, mover, agrupar)
3. Executar `cargo test` e `bun run build` para validar
4. Commit com mensagem descritiva do refatoração aplicada

## Ideias reutilizáveis para MakaiCode
- Sempre que um novo efeito (xray, bloom, vhs) for adicionado, avaliar se ele não introduz duplication com efeitos existentes
- O módulo `render/pipeline.rs` (324 linhas) foi mantido enxuto aplicando esses smells como guia — usar como referência para arquivos futuros
- Para o preprocessor de shaders (`glsl2wgsl.rs`, `dialect.rs`), aplicar `Long Function` como critério de split ao atingir 150 linhas

## O que NÃO se aplica
- Não se aplica a decisão de arquitetura de módulos (isso é coberto por ADR-003)
- Não se aplica a escolha de linguagem ou runtime (isso é coberto por ADR-001)
- Não se aplica a detalhes de implementação de efeitos individuais
