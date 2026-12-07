## Objetivo

Orquestrar a criação e execução de ambientes containerizados isolados para aplicações Steam, gerenciando filesystem, namespaces do Linux e bibliotecas de runtime de forma transparente para o usuário e para o aplicativo.

## Conceitos-chave

- **Container runtime**: Pressure Vessel é o componente do Steam Runtime que monta e executa containers Linux. Usa namespaces (PID, mount, IPC, network) e cgroups para isolar processos.
- **Entry points**: Cada runtime tem um `_v2-entry-point` (bash) ou equivalente que carrega o ambiente e lança o processo dentro do container.
- **Filesystem overlay**: Usa overlayfs para sobrepor o filesystem do runtime ao host, minimizando cópia de dados e permitindo que bibliotecas do host sejam usadas quando compatíveis.
- **Hardlinks**: Pressure Vessel cria hardlinks (cópias por referência) do filesystem do runtime para operações temporárias. Problema conhecido com filesystems de rede (cephfs em HDDs: 40min para criar hardlinks).
- **Fallback de cópia**: Issue #552 reporta que deveria haver fallback para cópia normal ou overlayfs quando hardlinks falham (ex: filesystem de rede).
- **Integração com reaper**: O processo Steam reaper gerencia o ciclo de vida dos containers, coletando saídas e logs.

## Como funciona

1. Steam lança o jogo com o argumento de runtime (ex: `steam://install/4183110` para steamrt4).
2. Pressure Vessel é invocado com o caminho do container runtime.
3. Cria um novo namespace mount com tmpfs como root.
4. Monta o filesystem do runtime via overlay (lowerdir = runtime root, upperdir = tmpfs, workdir = tmpfs).
5. Configura namespaces PID, IPC, e opcionalmente network.
6. Executa o entry point do runtime dentro do container.
7. Entry point monta bibliotecas adicionais (wine, dxvk, vkd3d, etc.) e lança o processo do jogo.

## Ideias reutilizáveis para MakaiCode

- **Wallpaper sandbox**: Um container mínimo (como bubblewrap) para executar wallpapers com acesso restrito ao host — sem acesso à rede, sem acesso a dados pessoais, apenas acesso a /tmp e ao display/screen.
- **Overlayfs para assets WE**: Usar overlay para montar assets de shaders/texturas sem duplicar arquivos, permitindo que múltiplos wallpapers compartilhem um filesystem base.
- **Fallback de cópia para filesystem distribuído**: O problema de hardlinks em CephFS é relevante para setups de NAS ou rede — o MakaiCode poderia detectar e usar cópia ou overlay quando hardlinks falham.
- **Entry point pattern**: O padrão de ter um script entry-point que configura o ambiente antes de lançar o processo é um modelo reutilizável para o launcher MakaiCode Forge.
- **MakaiCode Time Runtime**: O projeto MakaiCode Time (`$HOME/Desktop/MakaiTime/`) substitui o pressure-vessel C++ da Valve por `makrun` em Python — mesmo pipeline (run → shim → bwrap → jogo) com Proton Intelligence, per-game profiles, anti-cheat relaxation, Gamescope e Discord IPC.

## O que NÃO se aplica ao nosso runtime

- Steam client dependency: Pressure Vessel é desenhado para funcionar dentro do ecossistema Steam. Nosso runtime seria independente.
- Gerenciamento de jogos: Pressure Vessel não lida com instalação de jogos ou progresso de download — nosso runtime foca apenas em execução.
- DRM e anti-cheat: Pressure Vessel não tem considerações especiais para DRM de jogos — nosso runtime é para wallpapers, não para jogos protegidos.
- Suporte a múltiplas APIs gráficas (D3D→Vulkan): Pressure Vessel apenas isola o ambiente; a tradução D3D→Vulkan é feita pelo DXVK/VKD3D separadamente.