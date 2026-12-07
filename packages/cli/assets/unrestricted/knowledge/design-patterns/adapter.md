# Adapter Pattern

## Objetivo
Explicar o padrão Adapter e como ele é aplicado no MakaiCode engine para integração com diferentes Desktop Environments (DEs), permitindo que o core do renderer permaneça agnóstico ao ambiente de desktop.

## Conceitos-chave
- **Adapter**: wrapper que converte a interface de uma classe/sistema em outra interface esperada pelo cliente
- **DesktopAdapter** (trait MakaiCode): interface unificada com métodos `setup`, `set_wallpaper`, `make_input_passthrough`, `keep_below`, `handle_events`
- **Concrete Adapters**: `XfceAdapter`, `CinnamonAdapter`, `KwinAdapter`, `MutterAdapter` — cada um implementa a trait com DE-specific logic
- **DE Detection**: detectar o DE em runtime e instanciar o adapter correto

## Como funciona
1. Detectar o Desktop Environment em execução (via `/etc/os-release`, `$XDG_CURRENT_DESKTOP`, etc.)
2. Mapear o DE para a struct adapter correspondente (`Xfce` → `XfceAdapter`, etc.)
3. Criar instância do adapter e chamá-lo via trait `DesktopAdapter`
4. O core do renderer interage apenas com a trait — sem conhecer detalhes de DE específicos
5. Para adicionar suporte a um novo DE ou novo servidor gráfico (ex.: Wayland), basta criar um novo adapter

## Ideias reutilizáveis para MakaiCode
- O Adapter pattern é essencial para a separação definida no ADR-003 — o módulo `desktop` é puramente composto de adapters
- Cada DE adapter pode ser testado independentemente com mocks da trait `DesktopAdapter`
- Pattern aplicável também a outros pontos de variação no MakaiCode (ex.: diferentes backends de captura de monitor, diferentes sistemas de notificação)

## O que NÃO se aplica
- Não se aplica a adaptação de formatos de arquivo (isso é responsabilidade do módulo `compat`)
- Não se aplica a adaptação de APIs wgpu entre backends gráficos (wgpu já abstrai isso)
- Não se aplica a adapters de comunicação entre processos (IPC já usa JSON-lines, padrão definido em ADR-002)
