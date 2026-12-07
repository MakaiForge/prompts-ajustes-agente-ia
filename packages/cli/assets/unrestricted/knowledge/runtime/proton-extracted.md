# Proton — Extracted from Upstream README

## Objetivo
Entender como o Proton funciona como ferramenta de compatibilidade Windows→Linux embutida no Steam Play.

## Conceitos-chave
- Proton = Wine + patches Valve + DXVK/vkd3d + Steam Runtime
- Monta um prefixo Wine dentro do container Steam Runtime
- Build ocorre dentro do Proton SDK container (não no host)
- Submódulos do git incluem Wine, dxvk, vkd3d, FAudio
- Compatibilidade com milhares de jogos Windows verificada via ProtonDB

## Como funciona
1. Jogador lança jogo Windows via Steam → Steam detecta que é Windows-only
2. Steam lança o Proton com o runtime container correto (scout/soldier/sniper/steamrt4)
3. Proton configura Wine prefix com DLL overrides (dxvk, vkd3d, FAudio)
4. Proton executa Wine dentro do container Steam Runtime com DLLs emuladoras D3D
5. Jogo roda com aceleração Vulkan via DXVK/vkd3d, traduzindo chamadas Direct3D para Vulkan
6. Entrada do jogador (mouse, teclado) passa pelo Steam Input e chega ao Wine/window
7. ProtonDB coleta feedback de compatibilidade da comunidade

## Ideias reutilizáveis para MakaiCode
- A arquitetura de "SDK containerizado" do Proton (build interno, output externo) é relevante para MakaiTime
- O uso de entrada unificada (Steam Input) via Wine é um pattern de compatibilidade de input worth noting
- ProtonDB como modelo de compatibilidade database pode inspirar o MakaiCode compability checker
- O modelo de submódulos git (Wine como submódulo) para gerenciar dependências upstream é um bom pattern

## O que NÃO se aplica
- Proton não é um emulador — é uma camada de compatibilidade nativa via Wine
- Não confundir Proton com Wine puro — Proton inclui patches Valve, DXVK, vkd3d, FAudio
- O "Proton SDK container" é diferente do Steam Runtime container — o primeiro é pra build, o segundo para runtime
