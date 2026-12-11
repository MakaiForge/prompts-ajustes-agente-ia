## Objetivo

Fornecer uma camada de compatibilidade integrada para executar jogos Windows no Linux, combinando Wine (compatibilidade Win32), DXVK (D3D9/D3D10/D3D11 → Vulkan), VKD3D-Proton (D3D12 → Vulkan), e FAudio (XAudio2 → Linux), empacotados como uma ferramenta pronta para uso dentro do ecossistema Steam.

## Conceitos-chave

- **Toolchain integrado**: Proton não é apenas Wine — é um pacote que inclui Wine + DXVK + VKD3D-Proton + FAudio + Steam Runtime + patches de compatibilidade, tudo pré-configurado para funcionar juntos.
- **Steam Runtime dependency**: Proton 5.13+ roda dentro do Steam Runtime container (soldier → sniper → steamrt4). O runtime fornece bibliotecas base (glibc, mesa, pulseaudio, etc.) que o Proton precisa para funcionar.
- **Compatibilidade games-first**: Proton tem um sistema de `PROTON_COMPAT_CONFIG` que permite ao Steam aplicar configurações específicas por jogo (ex: `PROTON_USE_WINED3D=1`, `PROTON_NO_D3D11=1`, `PROTON_HIDE_NVIDIA_GPU=1`).
- **ProtonDB**: Comunidade que reporta compatibilidade de jogos com Proton (gold/bronze/silver/gold/platinum), similar a um database de compatibilidade.
- **GE-Proton e UMU-Proton**: Forks comunitários que adicionam patches extras de compatibilidade sobre o Proton da Valve.
- **Runtime config options**: Proton suporta 30+ opções de configuração em tempo de execução via variáveis de ambiente.

## Como funciona

1. Jogo Windows é lançado pelo Steam.
2. Steam inicia o Proton com as configurações de compatibilidade do jogo.
3. Proton configura o WINEPREFIX e carrega Wine.
4. Wine executa o binário do jogo Windows.
5. Quando o jogo chama D3D9/10/11, DXVK intercepta e traduz para Vulkan.
6. Quando o jogo chama D3D12, VKD3D-Proton intercepta e traduz para Vulkan.
7. Som (XAudio2) é traduzido por FAudio para ALSA/PulseAudio/PipeWire.
8. Tudo roda dentro do Steam Runtime container para garantir bibliotecas consistentes.
9. Logs e depuração são exportados via `PROTON_LOG` e `PROTON_WAIT_ATTACH`.

## Ideias reutilizáveis para MakaiCode

- **Toolchain empacotado**: Proton é um exemplo de como empacotar múltiplas ferramentas (Wine + DXVK + Vulkan + runtime) como uma unidade coesa. MakaiCode pode seguir este modelo para empacotar o motor Rust + wgpu + runtime Vulkan como um único binário cross-distribution.
- **Compatibilidade config por app**: O sistema de `STEAM_COMPAT_CONFIG` com variáveis de ambiente é um modelo para MakaiCode configurar comportamento por tipo de wallpaper/efeito.
- **Community compatibility DB**: ProtonDB é um banco de dados comunitário de compatibilidade — MakaiCode poderia ter um database similar para shaders/effects reportando compatibilidade com versões do runtime.
- **Contêiner de runtime**: O padrão de rodar dentro de um container isolado (Steam Runtime) é o modelo ideal para MakaiCode garantir que shaders WE funcionem consistentemente em qualquer Linux.
- **Logs de debug exportáveis**: O sistema de `PROTON_LOG=1` que gera logs detalhados por app é aplicável ao MakaiCode para debugging de wallpapers específicos.

## O que NÃO se aplica ao nosso runtime

- Games First: Proton é focado em jogos (instalação, saves, Achievements, overlay). MakaiCode foca em wallpapers — não precisa de save system ou achievement system.
- Steamworks API: Proton depende de Steam API para autenticação, cloud saves, overlay. MakaiCode não tem dependência Steam.
- D3D12 translation para jogos: VKD3D-Proton faz D3D12→Vulkan, mas MakaiCode não executa jogos D3D12.
- ProtonDB/Multiplayer fixes: Compatibilidade de rede multiplayer não é relevante para wallpapers.