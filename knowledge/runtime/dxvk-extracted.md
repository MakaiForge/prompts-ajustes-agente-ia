# DXVK — Extracted from Upstream README

## Objetivo
Entender o DXVK como camada de tradução Direct3D 8/9/10/11 → Vulkan para jogos Windows no Linux.

## Conceitos-chave
- Vulkan-based translation layer for Direct3D 8/9/10/11
- Permite rodar jogos 3D Windows no Linux via Wine
- Traduz chamadas D3D em chamadas Vulkan para aceleração nativa
- Atualizações de release disponíveis no GitHub Artifacts
- HUD (DXVK_HUD) para monitoramento de performance em tempo real

## Como funciona
1. Instala DXVK copiando DLLs para o Wine prefix
2. DLLs de 64-bit vão em `drive_c/windows/system32`
3. DLLs de 32-bit vão em `drive_c/windows/syswow64`
4. DLL overrides definidas no Wine config para d3d8, d3d9, d3d10core, d3d11, dxgi
5. Jogo roda com aceleração Vulkan via DXVK traduzindo D3D→Vulkan
6. Ferramentas como Steam Play, Lutris, Bottles, Heroic automatizam setup do DXVK
7. HUD (DXVK_HUD=1 ou DXVK_HUD=full) mostra FPS, frametimes, drawcalls, memory usage
8. Device filter permite selecionar GPU específica via Vulkan device UUID ou name

## Ideias reutilizáveis para MakaiCode
- DXVK usa Vulkan como backend de renderização — MakaiCode também usa Vulkan (wgpu/vulkan), compartilham o mesmo hardware path
- O padrão de DLL override (native, builtin, disabled) no Wine é um modelo de prioridade semântica relevante
- HUD system com métricas granular (drawcalls, submissions, memory, descriptor pools) pode inspirar profiling tools para MakaiCode
- O modelo de release artifacts CI/CD do DXVK é um bom exemplo de build pipeline

## O que NÃO se aplica
- DXVK não é um emulador — é uma camada de tradução nativa D3D→Vulkan
- Não modifica o jogo diretamente — intercepta chamadas D3D no processo Wine
- Não funciona sem Wine e Vulkan driver (requer ambas camadas)
