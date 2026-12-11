## Objetivo

Fornecer uma ferramenta de sandboxing leve, não-setuid, e unprivileged para Linux que usa user namespaces para criar ambientes isolados sem root, sendo a base de segurança para Flatpak e muitos sandboxes desktop modernos.

## Conceitos-chave

- **Unprivileged sandboxing**: bubblewrap não requer setuid ou root para criar namespaces isolados. Usa user namespaces do kernel Linux (CLONE_NEWUSER) para mapear o UID/GID dentro do container.
- **No setuid**: Diferente de ferramentas antigas como chroot, bubblewrap elimina o setuid bit completamente, reduzindo a superfície de ataque.
- **Sandbox security = arguments**: O nível de proteção depende inteiramente dos argumentos passados ao bwrap. Montar `--ro-bind` para readonly, `--dev` para dispositivos mínimos, `--unshare-pid` para isolar process list, etc.
- **PR_SET_NO_NEW_PRIVS**: Impeça que processos ganhem privilégios adicionais via setuid binaries ou capabilities. Bubblewrap ativa isso por padrão.
- **tmpfs root**: O root filesystem do container é um tmpfs (ram disk) vazio, completamente invisível do host. Só o que for explicitamente bind-mounted é visível.
- **Flatpak integration**: Flatpak usa bubblewrap como seu sandbox principal para executar aplicações sandboxed sem root.

## Como funciona

1. Processo pai invoca `bwrap`.
2. bwrap cria um novo user namespace, remapeando o UID/GID do processo para 0 (root inside) mas sem privilégios reais no host.
3. Cria um novo mount namespace com tmpfs como root.
4. Aplica bind mounts (`--ro-bind /usr /usr` para readonly, `--bind /home/user/.config /home/user/.config` para config).
5. Configura `/proc`, `/dev`, `/sys` dentro do namespace.
6. Aplica seccomp filters, network namespace (`--new-net`), PID namespace (`--unshare-pid`).
7. Executa o processo alvo (ex: Flatpak app) dentro do sandbox.
8. Processo alvo roda com visão limitada do sistema.

## Ideias reutilizáveis para MakaiCode

- **Wallpaper sandboxing**: Cada wallpaper rendered pelo MakaiCode poderia rodar dentro de um bubblewrap sandbox — sem acesso ao home do usuário, sem rede, apenas com acesso ao display (DRM/KMS ou X11/Wayland) e ao shader filesystem.
- **Flatpak model**: MakaiCode poderia ser empacotado como Flatpak usando bubblewrap internamente, seguindo o padrão de distribuição sandboxed do desktop Linux.
- **tmpfs for runtime**: Usar tmpfs como root temporário para o runtime do MakaiCode, garantindo que nenhum dado persistente do host vaze para o ambiente de renderização.
- **Seccomp for Vulkan**: Restringir syscalls do processo de renderização para apenas Vulkan + DRM + input — reduzindo risco de exploração em shaders maliciosos.

## O que NÃO se aplica ao nosso runtime

- Docker/OCI runtime: bubblewrap é um sandbox de aplicação, não um runtime de contêiner OCI. Não substitui runc ou crun para workloads de servidor.
- Systemd-nspawn: Necessita de privilégios root. MakaiCode foca em rootless execution.
- setuid root: bubblewrap eliminou setuid completamente — MakaiCode nunca precisará de binário setuid.
- Network proxying: bubblewrap pode criar namespace de rede vazio, mas não faz NAT ou routing — MakaiCode não precisa de networking para renderização.