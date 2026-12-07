## Objetivo

Definir o conceito de container Linux como tecnologia de isolamento de processos usando namespaces, cgroups e filesystem layers, fornecendo ambientes de execução reprodutíveis e consistentes sem dependência de máquina virtual completa.

## Conceitos-chave

- **Linux Namespaces**: Mecanismo do kernel que isola visão de recursos por processo — PID (visão de processos), Mount (visão de filesystem), Network (visão de rede), IPC (comunicação entre processos), UTS (hostname), User (UID/GID).
- **cgroups**: Control groups limitam o uso de recursos (CPU, memória, I/O, devices) por grupo de processos. Usado por containers para limitar quanto de recurso um container pode consumir.
- **OverlayFS**: Filesystem de união que combina múltiplos diretórios (layers) em uma visão unificada. Lowerdir (readonly), Upperdir (readwrite), Workdir (metadados). Base para containers leves (Docker, Flatpak, Steam Runtime).
- **seccomp**: Filtro de syscall que restringe quais chamadas de sistema um processo pode fazer. Nível adicional de segurança para containers.
- **Capabilities**: Divisão dos privilégios root em unidades granular (CAP_NET_BIND_SERVICE, CAP_SYS_ADMIN, etc.). Containers rodam com capacidades mínimas.
- **Unprivileged containers**: Contêineres que rodam sem root, usando user namespaces para mapear UID/GID do container para o host. Ex: bubblewrap, podman rootless, Docker rootless.

## Como funciona

1. Processo pai (container runtime) cria namespaces usando `clone()` com flags (`CLONE_NEWPID`, `CLONE_NEWNS`, `CLONE_NEWNET`, etc.).
2. Configura cgroups para limitar CPU/memória do container.
3. Monta filesystem usando OverlayFS (ou bind mounts para simplicidade).
4. Aplica filtros seccomp para restringir syscalls.
5. Aplica capabilities mínimas (caixa de areia sem root).
6. Executa o processo alvo dentro do namespace isolado.
7. Processo alvo vê apenas sua visão do sistema (filesystem, PIDs, rede).

## Ideias reutilizáveis para MakaiCode

- **Wallpaper sandbox**: Um container mínimo (como bubblewrap) para executar wallpapers com acesso restrito ao host — sem acesso ao home do usuário, sem rede, apenas com acesso ao display (DRM/KMS ou X11/Wayland) e ao shader filesystem.
- **OverlayFS para assets WE**: Usar overlay para montar assets de shaders/texturas sem duplicar arquivos, permitindo que múltiplos wallpapers compartilhem um filesystem base.
- **seccomp para render**: Restringir syscalls do pipeline de renderização para evitar acesso indevido a hardware (somente Vulkan + input devices).
- **Rootless execution**: Todos os contêineres do MakaiCode podem rodar sem root, seguindo o padrão de bubblewrap + Flatpak para distribuição segura.

## O que NÃO se aplica ao nosso runtime

- Docker daemon: MakaiCode não precisa de Docker daemon ou containerd. Contêineres do MakaiCode seriam criados por processes individuais (como bwrap) sem necessidade de orquestrador.
- Kubernetes/Helm: Deploy de containers em cloud não é relevante para um runtime desktop de wallpaper.
- AppImage format: Embora AppImage use mount namespaces, não é o foco do MakaiCode (Flatpak ou wrapper standalone).
- Multi-tenant isolation: Container não precisa isolar múltiplos "tenant" — cada wallpaper roda em seu próprio processo, não em container separado (pode compartilhar namespace com o launcher).