## Objetivo

Documentar padrões de erro comuns em applications Wayland (wl_surface, registry global, configure event, layer_shell) para diagnóstico rápido e resolução consistente, relevante para a integração desktop do MakaiCode em ambientes Wayland.

## Conceitos-chave

- **wl_surface Disappeared**: Cliente fechou mas o servidor ainda referenciava a surface — diagnosticar tratando o evento `wl_surface.done`, fix limpar recursos no callback de destroy da surface.
- **Registry Global Not Found**: Protocolo requisitado não é suportado pelo compositor — diagnosticar verificando se o compositor anuncia o protocolo no registry, fix fallback para implementação alternativa.
- **configure Event Not Received**: Compositor esperando por commit do cliente — diagnosticar verificando se `wl_surface.commit()` foi chamado, fix sempre fazer commit após alterar estado da surface.
- **layer_shell Unavailable**: Compositor não suporta `zwlr_layer_shell_v1` — diagnosticar verificando o registry pelo global de layer_shell, fix fallback para `xdg_shell` (sem capacidades de layering).

## Como funciona

Cada erro segue o modelo de 4 etapas: Causa → Diagnóstico → Fix → Evitar. O diagnóstico é centrado em eventos e callbacks específicos do protocolo Wayland (`done`, `destroy`, `configure`). O fix enfatiza padrões de fallback (layer_shell → xdg_shell) para garantir compatibilidade ampla com diferentes compositors. A prevenção trata na maioria dos casos por garantir que commits sejam sempre chamados após mudanças de estado.

## Ideias reutilizáveis para MakaiCode

O motor MakaiCode (wgpu/Vulkan) comunica-se com o display server indiretamente — estes padrões de fallback são aplicáveis ao sistema de detectar e adaptar-se a diferentes display servers (X11 vs Wayland) no módulo de desktop integration. Aplicar o padrão de fallback do layer_shell ao sistema de janelas do MakaiCode quando executado em compositors que não suportam layer shell. Documentar erros específicos do backend Vulkan/Wayland usando este mesmo formato.

## O que NÃO se aplica

Debugging de compositors Wayland específicos (Sway, GNOME Shell, KWin), problemas de X11/XFree86 (protocolo completamente diferente), protocolos Wayland não suportados pelo MakaiCode (data device, primary selection, idle notify), problemas de configuração de monitor via XRandR que são X11-specific, e otimizações de performance de rendering que não são erros de protocolo.