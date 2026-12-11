# VKD3D-Proton — Extracted from Upstream README

## Objetivo
Compreender o VKD3D como camada de tradução Direct3D 12 → Vulkan, essencial para jogos modernos no Linux.

## Conceitos-chave
- Fork do VKD3D focado em implementar D3D12 completo sobre Vulkan
- Desenvolvimento principal integrado com Proton (Valve)
- Prioriza performance e compatibilidade de jogos sobre backward compatibility
- Requer Vulkan 1.3 e features avançadas de drivers modernos

1. VKD3D intercepta chamadas D3D12 no processo host
2. Traduz cada chamada para equivalente Vulkan nativo
3. Gerenciamento de pipelines, descriptors e command buffers Vulkan
4. Compatibilidade com D3D12 Feature Level 12_1 em hardware Vulkan compatível
5. Works alongside DXVK (D3D9/10/11) para cobertura completa D3D→Vulkan

## Como funciona
1. VKD3D intercepta chamadas D3D12 no processo host
2. Traduz cada chamada para equivalente Vulkan nativo
3. Gerenciamento de pipelines, descriptors e command buffers Vulkan
4. Compatibilidade com D3D12 Feature Level 12_1 em hardware Vulkan compatível
5. Works alongside DXVK (D3D9/10/11) para cobertura completa D3D→Vulkan

## Ideias reutilizáveis para MakaiCode
- O padrão de feature-level requirements (Vulkan 1.3 + minimum descriptors) é relevante para MakaiCode runtime feature detection
- VKD3D demonstra o tradeoff entre backward compatibility e performance — útil para decisões de MakaiCode renderer
- Integração com Proton SDK (build/release process) é modelo para MakaiTime platform packaging
- Mesa RADV como driver AMD recomendado — mostra importância de driver selection no runtime

## O que NÃO se aplica
- VKD3D não é um emulador — é tradução D3D12→Vulkan nativa
- Não foca em D3D9/D3D10/D3D11 (DXVK cuida disso)
- Não visa compatibilidade com APIs D3D antigas (apenas D3D12)
