# dwl Compositor

## Objetivo
Entender o dwl compositor (dwm para Wayland), minimalista por design, e como ele gerencia surfaces — insights para integração de wallpaper em compositors leves.

## Conceitos-chave
- dwl é um compositor Wayland baseado no dwm (dynamic window manager)
- Código minimalista (~2000 linhas C) — fácil de entender a arquitetura de um compositor Wayland
- Usa wl_compositor, wl_output, wl_surface, xdg_shell protocols
- Configurado via arquivo config.h (C source, recompilação para mudar config)
- Stacking-based (não tiling como Sway) — janelas flutuantes com stacking
- Não tem layer-shell nativo — wallpapereiros precisam de surface abaixo de todas as janelas

## Como funciona
1. dwl inicia uma instância Wayland no display especificado
2. Detecta outputs via anúncios wl_output
3. Cada output tem sua lista de surfaces (stack de janelas)
4. Render loop: preparar surfaces, calcular danças por output, commit buffers
5. Para wallpaper: precisa de surface na stack mais baixa — dwl não tem layer-shell, então wallpaper precisa trick de surface ordering
6. Configuração via C header (config.h): tags, gaps, borders, fonts, color schemes

## Ideias reutilizáveis para MakaiCode
- dwl (~2000 linhas C) é o compositor mais fácil de entender — ótimo para estudar a arquitetura básica
- Surface stacking (z-order) no dwl é importante para entender como wallpapers ficam "atrás" de janelas
- dwl não usa layer-shell — mostra a diferença entre compositors que suportam layer-shell vs que não suportam
- Minimalista C codebase do dwl é um bom modelo para entender o core de qualquer compositor Wayland
- wl_output detection pattern em dwl é similar ao que MakaiCode precisa para detecção de monitors

## O que NÃO se aplica
- dwl não é adequado para wallpapers em produção — não suporta layer-shell
- dwl exige recompilação para mudar configurações — workflow lento para desenvolvimento
- dwl é um compositor de estudo, não para uso diário em desktop
- Não tem suporte a XDG-shell extensions avançadas que compositores modernos têm
