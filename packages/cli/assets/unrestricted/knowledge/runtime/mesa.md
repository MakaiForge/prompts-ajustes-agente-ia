## Objetivo

Fornecer a implementação de código aberto da API gráfica OpenGL, Vulkan, EGL, e OpenCL no Linux, servindo como camada de abstração entre aplicações e drivers GPU (NVIDIA, AMD/RADV, Intel).

## Conceitos-chave

- **OpenGL implementation**: Mesa implementa OpenGL (e versões antigas como GL 2.1–4.6) via Gallium3D framework, com drivers por GPU (radeonsi para AMD, iris para Intel, nouveau para NVIDIA legacy).
- **Vulkan implementation (RADV)**: Mesa inclui o driver Vulkan para AMD GPU (RADV) via Vulkan ICD (Installable Client Driver). Completo, com suporte a Ray Tracing (VK_KHR_ray_query), mesh shaders, e Vulkan 1.3.
- **EGL**: Interface entre OpenGL/Vulkan e o sistema de janelas (X11, Wayland). Mesa fornece `libEGL` para integração de rendering com display server.
- **Gallium3D**: Framework de driver unificado do Mesa que abstrai hardware — novos drivers são adicionados implementando Gallium frontend, reutilizando backend comum.
- **D3D state tracker**: Mesa inclui um D3D9 state tracker (Gallium Nine) que permite jogos D3D9 rodarem via OpenGL sem Wine — obsoleto desde DXVK.
- **GPGPU**: Mesa suporta OpenCL via Clover (deprecated) e now Rusticl (novo driver compute).
- **Wayland compositor integration**: Mesa provê `wl_drm` e `xdg_output` protocols para que aplicações renderizem diretamente em superfícies Wayland sem X11.

## Como funciona

1. Aplicação chama `glDrawArrays()` (OpenGL) ou `vkCmdDraw()` (Vulkan).
2. Mesa intercepta via ICD (Vulkan) ou Gallium (OpenGL) e traduz para comandos GPU.
3. Para Vulkan: RADV (Mesa) traduz para AMD ISA; para NVIDIA: nvidia-driver (não Mesa) fornece ICD separado.
4. OpenGL: Gallium3D pipeline — shader frontend → TGSI/NIR IR → backend driver → hw commands.
5. Mesa usa DMA-BUF para compartilhar texturas entre processos e display servers (Wayland DRM).

## Ideias reutilizáveis para MakaiCode

- **Vulkan ICD model**: Mesa prova que múltiplos drivers Vulkan podem coexistir via ICD loading. MakaiCode pode usar o mesmo modelo para permitir que diferentes backends GPU sejam plugáveis.
- **NIR intermediate representation**: Mesa usa NIR (NIR = Next-gen Intermediate Representation) para otimizar shaders antes de compilar para hardware. MakaiCode poderia adotar NIR ou criar seu próprio IR para otimizar shaders WE antes de compilar para WGSL/Vulkan.
- **DMA-BUF for texture sharing**: A técnica de compartilhar buffers de textura entre processos via DMA-BUF é aplicável ao MakaiCode quando o motor de renderização precisar compartilhar texturas entre processos (ex: preview window vs final render).
- **Wayland DRM integration**: Mesa provê a camada `wl_drm` para rendering direto em Wayland — MakaiCode pode usar isso para renderizar wallpapers diretamente em superfícies Wayland sem X11 como fallback.
- **Rusticl (compute)**: O novo driver compute de Rust no Mesa sugere que compute shaders (como partículas do MakaiCode) podem ser altamente portáveis entre GPU vendors.

## O que NÃO se aplica ao nosso runtime

- OpenGL legacy: MakaiCode usa wgpu/Vulkan directamente — não precisa de OpenGL support.
- NVIDIA proprietary driver: Mesa é open-source (RADV). O driver NVIDIA proprietário não é Mesa (mas usa a mesma interface ICD do Vulkan).
- D3D state tracker: Gallium Nine está deprecated desde DXVK. MakaiCode não precisa de D3D→OpenGL translation.
- X11 DRI2/DRI3: X11-specific — MakaiCode focaria em Wayland primeiro, X11 como fallback.