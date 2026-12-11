## Objetivo

Implementar uma camada de tradução de Direct3D 12 para Vulkan, permitindo que jogos e aplicações Windows que usam D3D12 rodem em Linux com performance próxima ao nativo via drivers Vulkan.

## Conceitos-chave

- **D3D12 → Vulkan translation**: VKD3D-Proton implementa a API Direct3D 12 em Vulkan, mapeando cada conceito D3D12 (command lists, descriptor heaps, root signatures, pipeline states) para o equivalente Vulkan.
- **1:1 API mapping**: D3D12 foi desenho para ser de baixo nível e explícito, semelhante ao Vulkan — a tradução é mais direta que D3D9→Vulkan (DXVK), com menos overhead de abstração.
- **Root signatures**: D3D12 usa root signatures para binding de recursos (texturas, buffers, samplers). VKD3D-Proton mapeia isso para Vulkan descriptor sets e pipelines layouts.
- **Command lists**: D3D12 command lists (primary/secondary) são mapeados para Vulkan command buffers e command pools, com registro de comandos em secondary buffers para paralelismo de gravação.
- **Descriptor heaps**: heaps de descriptores D3D12 (CBV, SRV, UAV, Sampler) são mapeados para Vulkan descriptor sets com layouts de pool.
- **Pipeline state objects (PSO)**: D3D12 pré-compila PSOs (como DXVK cache). VKD3D-Proton faz o mesmo com Vulkan pipelines.
- **DXIL → SPIR-V**: Shaders D3D12 usam DXIL (LLVM IR). VKD3D-Proton compila DXIL para SPIR-V via dxc (DirectX Compiler) para uso com Vulkan.

## Como funciona

1. Jogo Windows cria dispositivo D3D12 (`CreateDevice`), command queue, command lists.
2. VKD3D-Proton intercepta chamadas D3D12 e cria equivalentes Vulkan (device, queue, command pool, command buffers).
3. Quando o jogo registra comandos (draw calls, barrier transitions, copies), VKD3D-Proton os traduz para Vulkan command buffer calls.
4. Shaders DXIL são compilados por DXC para SPIR-V e usados em Vulkan pipelines.
5. Descriptores (texturas, buffers) são alocados em Vulkan descriptor pools e mapeados para D3D12 heap slots.
6. Command buffers são submetidos ao queue Vulkan do driver GPU Linux.
7. Sincronização (fences, semaphores) é mapeada de D3D12 para Vulkan.

## Ideias reutilizáveis para MakaiCode

- **D3D12→Vulkan approach for WE**: Se o MakaiCode quiser suportar shaders com sintaxe D3D12 (como materiais futuros do Wallpaper Engine que usam DX12), VKD3D-Proton mostra o caminho de tradução D3D12→Vulkan.
- **Explicit API design**: D3D12 e Vulkan são ambos APIs explícitas (developer manages everything). O preprocessor de shaders MakaiCode (que vai de HLSL WE → GLSL → WGSL) pode aprender com o design explícito do D3D12 para melhorar a geração de código WGSL.
- **PSO caching**: VKD3D-Proton mostra o valor de pré-compilar e cachear estados de pipeline. MakaiCode poderia implementar caching de estados de renderização para efeitos WE complexos que usam múltiplos passes.
- **DXIL → SPIR-V path**: O pipeline DXC → SPIR-V é relevante se MakaiCode adicionar suporte para compilar shaders WE diretamente para Vulkan (pulando a etapa GLSL intermediária).

## O que NÃO se aplica ao nosso runtime

- D3D9/D3D10/D3D11: VKD3D-Proton foca apenas em D3D12. Para D3D9-11, DXVK é a ferramenta correta (já coberta em `dxvk.md`).
- Gaming first: VKD3D-Proton é otimizado para jogos Windows. MakaiCode não executa jogos, apenas renderiza wallpapers com shaders WE.
- DirectX SDK requirement: VKD3D-Proton depende do DXC (DirectX Compiler) — MakaiCode usa seu próprio preprocessor de shaders WE, não precisa do DXC.
- Windows D3D12 runtime: O runtime D3D12 do Windows (dxgi.dll, d3d12.dll) não faz parte do MakaiCode.