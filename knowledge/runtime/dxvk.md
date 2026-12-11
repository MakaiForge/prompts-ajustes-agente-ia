## Objetivo

Implementar uma camada de tradução de Direct3D 9/10/11 para Vulkan, permitindo que aplicações Windows que usam APIs gráficas DirectX rodem nativamente em Linux via drivers Vulkan (Mesa RADV, NVIDIA proprietary).

## Conceitos-chave

- **D3D → Vulkan translation**: DXVK intercepta chamadas D3D9, D3D10, D3D11 no nível Wine e as traduz para chamadas Vulkan equivalentes, usando o driver Vulkan nativo do Linux.
- **HLSL → GLSL/NIR**: DXVK compila shaders HLSL (direto do jogo) para GLSL/NIR, que são então compilados pelo driver Vulkan para código GPU nativo.
- **Pipeline cache**: DXVK mantém um cache de pipelines Vulkan compilados (`dxvk-cache`) para evitar recompilação de shaders a cada lançamento de jogo. Cache persistente entre sessões.
- **D3D9 (Legacy)**: DXVK implementa D3D9 via Gallium Nine-like approach, traduzindo chamadas D3D9 para Vulkan draw calls com state tracking completo.
- **D3D10/D3D11 (Modern)**: Implementação completa de D3D10 e D3D11 em Vulkan, incluindo render targets, blend states, depth-stencil, multisampling, e geometry shaders.
- **Performance**: DXVK geralmente oferece performance comparável ou superior ao D3D9/D3D11 no Windows, graças à eficiência do Vulkan driver no Linux (RADV no Mesa).
- **dxvk.conf**: Arquivo de configuração para ajustar comportamento (dxgi.maxFrameRate, shaderDebug, dxr11.enabled, etc.).

## Como funciona

1. Jogo Windows carrega `d3d9.dll`, `dxgi.dll`, `d3d10.dll`, `d3d11.dll` (fornecidas por DXVK via Wine).
2. DXVK intercepta chamadas D3D e registra estado interno.
3. Quando um drawing operation é solicitado, DXVK mapeia para equivalente Vulkan (cmdBeginRenderPass, cmdDrawIndexed, etc.).
4. Shaders HLSL são compilados com DXC para SPIR-V/Vulkan (via DXC → GLSL → NIR pipeline).
5. Pipeline Vulkan é criado (ou recuperado do cache).
6. Comandos são submetidos ao queue Vulkan do driver GPU Linux.
7. Results são apresentados na superfície de renderização (X11 window ou Wayland surface).

## Ideias reutilizáveis para MakaiCode

- **Shader compilation cache**: O padrão de cache de pipelines Vulkan do DXVK é diretamente aplicável ao MakaiCode — compilar shaders WE uma vez e reutilizar o cache, evitando stuttering em wallpapers com múltiplos efeitos.
- **HLSL → WGSL/NIR pipeline**: DXVK mostra um caminho viável de HLSL (direct3d) → GLSL → Vulkan SPIR-V. MakaiCode já faz HLSL → GLSL → WGSL no preprocessor; o caminho HLSL → Vulkan direto é uma alternativa a explorar.
- **State tracking**: DXVK mantém um robusto state tracker do D3D → Vulkan. MakaiCode pode aplicar técnicas similares de state tracking para otimizar render passes no efeito graph.
- **dxvk.conf equivalent**: Um arquivo de configuração similar para MakaiCode, permitindo ajustar maxFPS, shader caching, e debug options por wallpaper.
- **Cross-platform shader compilation**: DXVK prova que é viável compilar shaders de uma API para outra (D3D→Vulkan). MakaiCode faz o mesmo (WE HLSL → GLSL → WGSL), e DXVK é a prova de conceito independente.

## O que NÃO se aplica ao nosso runtime

- Wine/DLL interception: DXVK depende do Wine para ser carregado como DLL replacement. MakaiCode não usa Wine — shaders WE são compilados nativamente no preprocessor.
- Windows application compatibility: DXVK permite rodar apps Windows D3D no Linux, mas MakaiCode não precisa de compatibilidade Windows.
- D3D12 translation: DXVK não faz D3D12 (VKD3D-Proton faz). MakaiCode não lida com D3D12 jogos.
- Gaming overlay (DXVK overlays): O overlay de performance do DXVK é para jogos; MakaiCode não precisa de HUD de FPS para wallpapers.