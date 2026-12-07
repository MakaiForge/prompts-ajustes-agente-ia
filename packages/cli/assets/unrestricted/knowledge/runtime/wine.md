## Objetivo

Implementar uma camada de compatibilidade para executar aplicações Windows (APIs Win32, binaries PE/EXE) em Linux, traduzindo chamadas Windows para chamadas POSIX equivalentes.

## Conceitos-chave

- **Windows API emulation**: Wine (Wine Is Not an Emulator) implementa a API Win32 em userspace, mapeando chamadas Windows para equivalentes Linux (kernel32 → glibc, gdi32 → Cairo/X11, etc.).
- **PE/COFF loading**: Wine carrega executáveis Windows (PE format) e resolve DLLs (.dll, .sys) dentro de um prefixo de Wine (`~/.wine` por padrão, `WINEPREFIX` customizável).
- **Registry**: Wine emula o registro Windows (`registry` dentro do prefixo) para que aplicações encontrem configurações como fazem no Windows.
- **DDE, COM, RPC**: Wine implementa protocolos Windows avançados de comunicação entre processos, embora com suporte parcial.
- **DXVK integração**: Quando uma app Windows usa Direct3D 9/10/11, Wine com DXVK intercepta chamadas D3D e as traduz para Vulkan, usando o renderer GPU nativo do Linux.
- **Versions (wine-mono, wine-ge, wine-ukiyo)**: Wine tem várias variantes — upstream Wine (winehq), GE-Proton (GloriousEggroll com patches de compatibilidade), e UMU-Proton (Valve + Open-Wine-Components).

## Como funciona

1. Aplicação Windows carrega `kernel32.dll`, `user32.dll`, `gdi32.dll`, etc.
2. Wine intercepta essas chamadas via LD_PRELOAD (wine.dll).
3. wine.dll traduz chamadas Win32 para equivalentes POSIX/X11/Wayland.
4. Para gráficos: DirectDraw/D3D → DXVK → Vulkan → driver GPU Linux (Mesa/RADV/NVIDIA).
5. Arquivos de configuração e estado ficam no WINEPREFIX (`~/.wine/` ou outro).
6. Wine usa `wineserver` para gerenciar processos Windows (threads, sincronização, IPC).

## Ideias reutilizáveis para MakaiCode

- **Wine como referência de compatibilidade**: O padrão Wine de emular APIs de uma plataforma sobre outra é o modelo que MakaiCode pode seguir se precisar de compatibilidade com formatos de shader WE (direct3d HLSL → GLSL/WGSL).
- **Prefixo isolado**: O modelo WINEPREFIX de manter estado isolado por aplicação é útil para o MakaiCode Forge gerenciar múltiplos jogos/configurações separadas.
- **Interception via LD_PRELOAD**: A técnica de interceptar chamadas de biblioteca para traduzir APIs é aplicável ao MakaiCode quando precisar de compatibilidade com shaders ou formatos de arquivo WE antigos.
- **wineserver pattern**: O processo servidor que gerencia estado compartilhado entre múltiplos clientes é um padrão de arquitetura útil para o daemon MakaiCode.

## O que NÃO se aplica ao nosso runtime

- Execução de aplicações Windows: MakaiCode não executa apps Windows — foca em renderização de wallpapers com shaders WE nativos para Vulkan/wgpu.
- Windows registry: Não precisamos emular registry Windows.
- DDE/COM/RPC: Protocolos Windows avançados não são relevantes para wallpapers.
- Direct3D translation para jogos: DXVK existe para rodar jogos D3D no Linux via Proton — MakaiCode renderiza shaders WE nativos em Vulkan/wgpu.
- Wine upstream vs GE-Proton: A escolha de variantes do Wine é irrelevante para MakaiCode.