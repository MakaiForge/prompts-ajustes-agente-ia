# umu-launcher — Extracted from Upstream README

## Objetivo
Compreender o umu como launcher unificado para jogos Windows no Linux (externo ao Steam).

## Conceitos-chave
- Unifica Steam Runtime Tools + Steam Linux Runtime + Proton para uso fora do Steam
- Usa `umu-run` como entrypoint similar ao `_v2-entry-point` do Steam Runtime
- Nome "umu" = forno vulcânico Polynésio (preparar pressure vessel como fogão pressure cooker)
- Automatiza download do Steam Runtime necessário baseado no Proton version

## Como funciona
1. `umu-run` recebe: WINEPREFIX, GAMEID, STORE, PROTONPATH, executável do jogo e args
2. Resolve PROTONPATH: pode ser versão específica ou "GE-Proton" para auto-download latest GE
3. Busca GAMEID no umu-database online para encontrar fixes específicos de loja
4. Usa STORE para procurar script de fix no protonfixes (separado por loja)
5. Aplica fixes antes de executar o jogo
6. Lança Proton + jogo dentro do container Steam Runtime já instalado
7. Não requer Steam ou Steam binaries instalados

- O conceito de `umu-run` como entrypoint unificado é modelo para MakaiTime launch architecture
- Database-driven game fixes (umu-database) é pattern relevante para MakaiCode compatibility checker
- O modelo de auto-download de runtime (Steam Runtime) pelo launcher é o mesmo pattern do MakaiTime
- Integração STORE→FIX mapping (por loja) é modelo para MakaiCode DE adapter selection

## Ideias reutilizáveis para MakaiCode
- O conceito de `umu-run` como entrypoint unificado é modelo para arquitetura de launch do MakaiTime
- Database-driven game fixes (umu-database) é pattern relevante para MakaiCode compatibility checker
- O modelo de auto-download de runtime (Steam Runtime) pelo launcher é o mesmo pattern do MakaiTime
- Integração STORE→FIX mapping (por loja) é modelo para MakaiCode DE adapter selection

## O que NÃO se aplica
- umu não substitui Proton — ele usa Proton por baixo dos panos
- umu é launcher, não runtime container (o runtime é o Steam Linux Runtime)
- Não funciona bem sem Wine prefix configurado (WINEPREFIX é obrigatório)
