# Padrões Rust + wgpu

## Objetivo
Documentar os padrões de renderização, gerenciamento de GPU e transpilação de shaders usados no MakaiCode Wallpaper Engine com Rust e wgpu/Vulkan.

## Conceitos-chave
- `WgpuContext` encapsula instance, device, queue e surface
- FBO pool para multi-pass rendering
- Swapchain recreation automática on resize
- `TextureCache` com LRU eviction e fallback para textura branca
- `.tex` decoder: LZ4 + DXT → RGBA8
- Pipeline cache por hash de configuração de shader
- Invalidação do cache quando uniforms mudam
- Rebuild lazy na próxima frame utilizada
- Detecção de `DeviceLost` via wgpu para recovery
- Transpilação WE dialect → GLSL 450 → WGSL
- Suporte a `[COMBO]` → `#define`, `#include` resolver, rewrite de funções

## Como funciona
O `WgpuContext` é inicializado uma vez e encapsula todos os recursos GPU (instance, device, queue, surface). O `TextureCache` gerencia texturas com LRU eviction e fornece fallback branco em caso de falha GPU. O `PipelineCache` armazena pipelines por hash da configuração do shader, invalidando quando uniforms mudam e fazendo rebuild lazy. O pipeline de render usa FBO pool para multi-pass rendering, recriando o swapchain automaticamente em resize. O recovery de `DeviceLost` detecta a perda, recria swapchain e pipelines, e mantém frame limbo a 1 FPS durante a reconstrução. A transpilação de shaders segue o fluxo WE dialect → GLSL 450 → WGSL, tratando `[COMBO]`, includes, e rewrites de funções como `mul`→`*`, `saturate`→`clamp`, `texSample2D`→`textureSample`.

## Ideias reutilizáveis para MakaiCode
- Manter FBO pool como recurso compartilhado — nunca criar FBOs por frame sem reaproveitamento
- Pipeline cache por hash é mais eficiente que recriar na cada frame — usar para todos os shaders
- Fallback de textura branca evita crashes visuais em falhas GPU — aplicar a todos os tipos de texture load
- DeviceLost recovery deve manter a app funcional em 1 FPS durante recria — nunca travar completamente
- A pipeline de transpilação (WE→GLSL→WGSL) pode ser adaptada para qualquer dialect GLSL→WGSL
- LRU eviction no cache de texturas evita OOM — definir limite baseado em VRAM disponível
- Swapchain recreation on resize deve ser síncrona para evitar flicker

## O que NÃO se aplica
- Não se aplica a OpenGL ou APIs de rendering legadas (não usar wgpu)
- Não se aplica a texturas 3D ou volume textures (MakaiCode usa apenas 2D)
- Não se aplica ao formato de asset PKG (parsing fica em compat/, não em renderer/)
- Não se aplica a compute shaders para GPU compute geral (apenas render pass)
- Não se aplica a gerenciamento de memória CPU-side (só GPU resources)