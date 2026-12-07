## Objetivo

Fornecer um ambiente Linux consistente e binariamente compatível para executar aplicações — especialmente jogos Windows via Proton — em diferentes distribuições Linux, independentemente da idade ou configuração do sistema hospedeiro.

## Conceitos-chave

- **Bibliotecas padronizadas**: O runtime inclui versões específicas de glibc, libstdc++, mesa, pulseaudio, etc., empacotadas para garantir compatibilidade entre distribuições (Arch rolling vs Ubuntu LTS vs Fedora).
- **Isolamento por container**: A partir do Steam Runtime 2 (soldier), a Valve usa namespaces do Linux (PID, mount, IPC) para isolar o ambiente de execução do sistema hospedeiro.
- **Compatibilidade entre distribuições**: Uma app construída contra o SDK steamrt4 funciona em qualquer distro que suporte o runtime, sem necessidade de instalar dependências específicas da distro.
- **Integração com Proton**: Cada versão do Proton (5.0–11+) usa um runtime específico: scout (v1), soldier (v2), sniper (v3), steamrt4 (v4). Proton 11+ usa steamrt4.
- **Pressure Vessel**: A ferramenta de orquestração do container runtime que gerencia a criação do ambiente isolado, montagem de filesystem, e lançamento do processo.

## Como funciona

1. O Steam detecta que um jogo precisa de um runtime específico.
2. Baixa automaticamente o container runtime correspondente (Steam Linux Runtime).
3. Pressure Vessel cria um namespace de container isolado com o filesystem do runtime.
4. O processo do jogo é executado dentro desse container com LD_LIBRARY_PATH apontando para as bibliotecas do runtime.
5. Para jogos nativos Linux (steamrt4), o SDK contém toolchains completas (gcc, cmake, meson) para compilar dentro do container.

## Ideias reutilizáveis para MakaiCode

- **Runtime isolado para Wallpaper Engine**: Um contêiner leve com bibliotecas de renderização consistentes (mesa/vulkan), independente da versão do driver ou da distro do usuário. Garante que o motor Rust/wgpu funcione o mesmo em qualquer sistema.
- **Versionamento de runtime**: Assim como o Steam Runtime tem versões (scout → soldier → sniper → steamrt4), o MakaiCode poderia ter runtimes versionados que embutem toolchains específicas para evitar incompatibilidades de driver.
- **SDK para build consistente**: Um SDK containerizado (como o steamrt4 SDK) onde o motor MakaiCode é compilado, garantindo que o binário final use bibliotecas compatíveis com a maioria dos distros Linux.
- **Overlay filesystem**: Pressure Vessel usa overlayfs para montagens eficientes — técnica reutilizável para criar ambientes de renderização leves sem duplicar arquivos.

## O que NÃO se aplica ao nosso runtime

- Proton não é nosso — não lidamos com jogos Windows diretamente (embora o MakaiCode Forge possa usar Proton no futuro para jogos de compatibilidade).
- O Steam client é um launcher de terceiros — nossa integração é via runtime, não via Steam API.
- LD_LIBRARY_PATH como mecanismo primário — é a abordagem legada (scout). Para o MakaiCode, namespaces + container são o caminho correto.
- Distribuição de runtime via Steam: nosso runtime seria distribuído como parte do pacote MakaiCode ou via Flatpak/Snap.
