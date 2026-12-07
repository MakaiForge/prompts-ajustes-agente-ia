# Cage Compositor

## Objetivo
Entender o Cage compositor Wayland, um compositor minimalista e seguro, e suas implicações para wallpaper engines em ambientes restritos.

## Conceitos-chave
- Cage é um compositor Wayland minimalista criado por Vlad Zahorodnii
- Foca em segurança — isolamento forte (sandboxing)
- Usa wl_compositor, xdg_shell, e protocolos essenciais de surface
- Não suporta layer-shell nativamente — limitação para wallpapers
- Renderização via GPU para máxima performance simples

## Como funciona
1. Cage inicia como um compositor Wayland isolado
2. Detecta outputs via wl_output announcements
3. Cada surface é gerenciada com z-ordering simples (por ordem de criação/request)
4. Sem suporte a layer-shell — wallpaper precisa usar surface abaixo de todas (z-order trick)
5. Cage não tem configuração de wallpaper embutida — depende de ferramentas externas
6. Ideal para sandboxes where segurança é prioridade sobre funcionalidade de desktop

## Ideias reutilizáveis para MakaiCode
- Cage mostra que compositores minimalistas não suportam layer-shell — MakaiCode precisa de fallback strategy
- A falta de layer-shell no Cage destaca a importância do protocolo para wallpapers
- Z-ordering trick em Cage (surface abaixo de todas) é técnica relevante para compositores sem layer-shell
- Segurança-first approach do Cage é relevante se MakaiCode for usado em sandboxes

## O que NÃO se aplica
- Cage não é para uso geral como DE compositor — é minimalista e focado em sandboxing
- Não suporta layer-shell — wallpaper requerem workarounds
- Não tem suporte a multi-monitor avançado — foco em single-output simples
