# Steam Runtime — Extracted from Upstream README

## Objetivo
Compreender a Steam Runtime pela documentação oficial da Valve, focando em como ela funciona como runtime containerizado para jogos Linux.

## Conceitos-chave
- Versões: scout (v1, LD_LIBRARY_PATH), soldier (v2, container), sniper (v3, container), steamrt4 (v4, container)
- Container runtime vs LD_LIBRARY_PATH runtime — container isola dependências, LD_LIBRARY_PATH injeta libs no processo
- SDK: compile jogos contra SDK do runtime (scout SDK, sniper SDK, steamrt4 SDK)
- A Steam Runtime é usada tanto por jogos nativos Linux quanto por jogos Windows (via Proton)
- Proton 11+ usa Steam Runtime 4 (container); Proton <11 usa versões anteriores (sniper, soldier)

## Como funciona
1. Jogos nativos targetam um SDK específico do Steam Runtime
2. A Steam lança jogos em um container com libs do runtime escolhido
3. LD_LIBRARY_PATH runtime adiciona libs ao path sem container
4. Container runtime usa namespaces do kernel para isolamento completo
5. Steam Runtime Tools (recompilado como `_v2-entry-point`) é o entrypoint do container
6. Para jogos nativos: desenvolvedor compila com SDK do runtime, seleciona runtime no Steamworks partner portal
7. Para jogos Windows: Proton faz o mesmo — lança Proton dentro do container Steam Runtime

## Ideias reutilizáveis para MakaiCode
- O conceito de container runtime isolado pode inspirar a sandboxing do MakaiCode runtime
- A ideia de SDK versionado (scout → soldier → sniper → steamrt4) é um padrão de versionamento que pode ser adaptado para o MakaiTime platform
- Estrutura de entrypoint (_v2-entry-point → shell script que carrega o runtime) é similar à arquitetura do MakaiTime
- MakaiTime já replica a estrutura da Steam Runtime (pressure-vessel, steamrt SDK, entrypoint)

## O que NÃO se aplica
- Docker não é relevante aqui — Steam Runtime usa namespaces do kernel, não containers Docker
- Não confundir Steam Runtime com Proton — Proton é uma camada WINE; Steam Runtime é o ambiente containerizado
