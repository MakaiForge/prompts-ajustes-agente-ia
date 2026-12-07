# Detecção e Gerenciamento de Monitores

## Objetivo
Documentar como detectar, enumerar e gerenciar múltiplos monitores em X11 (XRandR) e Wayland (wl_output) para suporte multi-monitor em wallpaper engine.

## Conceitos-chave
- **XRandR (X11)**: API de extensão do X11 para gerenciar modos de saída, crrc (CRTC) e recursos de tela
- **wl_output (Wayland)**: eventos de geometria (nome, posição), modo (resolução, taxa de atualização), escala (fator DPI)
- **Modo de monitor**: resolução (largura × altura) + taxa de atualização + flags (interlaced, preferred)
- **Multi-monitor strategies**: wallpaper único em todos os monitores, wallpapers diferentes por monitor, wallpaper spanning todos os monitores
- **Hotplug**: monitores podem ser adicionados/removidos em tempo real — é preciso reagir a eventos de mudança de layout

## Como funciona
### X11 (XRandR)
1. Obter recursos de tela com `XRRGetScreenResources(display, root)`.
2. Iterar sobre CRTCs para obter dimensões e posição (`crtc->width`, `crtc->height`, `crtc->x`, `crtc->y`).
3. Liberar recursos com `XRRFreeCrtcInfo` e `XRRFreeScreenResources`.
4. Para hotplug: ouvir eventos de mudança de tela (XRRChangeNotify).

### Wayland (wl_output)
1. Registrar listener no registry global para `wl_output`.
2. Tratar eventos: `geometry` (nome, posição), `mode` (resolução, refresh), `scale` (DPI).
3. Para hotplug: escutar mudanças no registry de globals quando novos outputs são anunciados.

### Estratégias Multi-Monitor
| Estratégia | Implementação |
|---|---|
| Wallpaper único em todos | Renderizar framebuffer combinado, apresentar em cada monitor |
| Diferente por monitor | Criar surface separada por monitor |
| Wallpaper spanning | Criar surface que abrange todos os monitores |

## Ideias reutilizáveis para MakaiCode
- Abstração unificada de detecção de monitor: criar trait/módulo `monitor` no MakaiCode que esconde XRandR vs wl_output detalhes, com enum `Monitor { x11(XrandrInfo), wayland(WlOutputInfo) }`.
- Hotplug como evento no render loop: quando um monitor muda, recalcular layout, redimensionar FBOs e reposicionar surfaces — já existe `PipelineBuilder::resize()` no MakaiCode.

## O que NÃO se aplica
- Não se aplica a sistemas com único monitor estático — as estratégias multi-monitor se tornam desnecessárias.
- Não se aplica a APIs de janela de nível superior como GTK/Wayland compositor protocols que não lidam com wallpaper positioning.