# Playbook: Shaders WE

## Objetivo
Documentar a estrutura de um shader do Wallpaper Engine (.wend) e os passos de verificação para garantir que shaders compilam corretamente no pipeline WE→WGSL do MakaiCode Engine.

## Conceitos-chave
- [COMBO] block para defines de compile time
- Metadata de uniforms via comentário `// {"material":"name","default":VAL}`
- Dialect WE com funções específicas (mul, saturate, texSample2D, frac, CAST3, attribute/varying, gl_FragColor)
- `#include "file.glsl"` resolvido pelo pré-processador
- 23 testes unitários no geral

## Como funciona
Estrutura de um shader WE:
1. `[COMBO]` block — defines de compile time
2. `// {"material":"name","default":VAL}` — uniform metadata
3. Corpo do shader com dialect WE:
   - `mul(a, b)` → `a * b`
   - `saturate(x)` → `clamp(x, 0.0, 1.0)`
   - `texSample2D(s, uv)` → `textureSample(s, uv)`
   - `frac(x)` → `fract(x)`
   - `CAST3(x)` → `vec3(x)`
   - `attribute`/`varying` → `in`/`out`
   - `gl_FragColor` → output struct
4. `#include "file.glsl"` resolvido pelo pré-processador

Verificação:
- 23 testes unitários no geral
- `cargo test` deve passar
- `cargo test dialect` roda apenas preprocessor tests
- Compilação batch: 486/486 shaders, 100% taxa de sucesso

## Ideias reutilizáveis para MakaiCode
- A estrutura de 4 partes (COMBO → metadata → corpo → includes) deve ser mantida para todos os novos shaders adicionados ao sistema.
- O dialect rewrite pode ser expandido com novas funções sem quebrar o pré-processador existente.
- O padrão de metadata em comentários JSON permite que editors e ferramentas leiam informações de uniforms automaticamente.
- A compilação batch de 486 shaders com 100% de sucesso é um benchmark confiável para detectar regressões no pipeline de shaders.
- O teste `cargo test dialect` permite rodar apenas os testes do pré-processador durante o desenvolvimento, acelerando o ciclo de feedback.

## O que NÃO se aplica
- Não se aplica a shaders escritos nativamente em WGSL (sem dialect WE).
- Não se aplica à runtime de efeitos (xray, bloom, etc.) — esses são executores, não transpiladores.
- Não se aplica à gestão de assets ou pacotes PKG.
- Não se aplica a projetos que não convertem shaders de uma DSL proprietária para WGSL.