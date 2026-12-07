# Layer Shell — Superfície em Camadas no Desktop

## Objetivo
Documentar o protocolo `zwlr_layer_shell_v1` e a hierarquia de camadas para posicionar surfaces em diferentes profundidades do desktop, com foco em wallpapers.

## Conceitos-chave
- 4 camadas disponíveis: `BACKGROUND`, `BOTTOM`, `TOP`, `OVERLAY`
- `BACKGROUND` — camada mais baixa, usada para wallpaper de desktop
- `BOTTOM` — abaixo das janelas, para painéis e docks
- `TOP` — acima das janelas, para overlays de widgets
- `OVERLAY` — camada mais alta, para lock screen e similares
- Ancoragem (`anchor`): `TOP`, `BOTTOM`, `LEFT`, `RIGHT` podem ser combinadas (ex: `TOP|LEFT` = canto superior esquerdo) e há âncora especial `FULLSCREEN`
- Zona exclusiva (`exclusive_zone`): `-1` = tela cheia sem reserva, `0` = automático pelo compositor, positivo = N pixels reservados para painéis
- Fluxo de configuração Wayland: create → configure → set size/anchor → commit → ack_configure

## Como funciona
1. Cliente cria layer surface via `get_layer_surface` e recebe o primeiro configure.
2. Cliente define tamanho e âncoras, recebe novo configure event.
3. Cliente faz commit e a surface aparece na camada correta.
4. Se a configuração muda (novo monitor, resize), chega novo configure event — cliente deve responder com `ack_configure` contendo o serial.
5. Para wallpapers: usar camada `BACKGROUND`, âncora `FULLSCREEN`, zona exclusiva `-1` ocupa todo o monitor sem interferir com painéis.

| Camada | Caso de uso | Âncora | Zona exclusiva |
|---|---|---|---|
| BACKGROUND | Wallpaper de desktop | FULLSCREEN | -1 |
| BOTTOM | Wallpaper por monitor em multi-monitor | por monitor | -1 |
| TOP | Widgets de overlay | FULLSCREEN | -1 |

## Ideias reutilizáveis para MakaiCode
- O modelo de 4 camadas do layer_shell pode mapear para o conceito de camadas de renderização do MakaiCode: background (wallpaper), bottom (dock/panels), top (overlay widgets), overlay (lock screen/system).
- A zona exclusiva como estratégia de layout: o MakaiCode pode respeitar zonas exclusivas para não cobrir painéis do usuário no multi-monitor.
- O ack_configure como padrão de confirmação explícita pode ser adaptado para validação de configurações de renderização no pipeline.

## O que NÃO se aplica
- Não se aplica a X11, onde o equivalente é `_NET_WM_WINDOW_TYPE_DESKTOP` e não há protocolo de camadas.
- Não se aplica a aplicações regulares que precisam de janela com decoração e foco do usuário.
- Não se aplica a protocolos de composição de janelas como `xdg_shell` para apps de produção.