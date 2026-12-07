# Hydra Launcher

## Objetivo
Documentar o Hydra Launcher, um launcher de jogos com foco em cloud sync, playtime tracking e integração com Steam Deck via Decky Loader. Foi a inspiração principal para o MakaiCode Forge.

## O que é
Hydra é um launcher de jogos que oferece:
- Sincronização de saves na nuvem (Hydra Cloud)
- Tracking de playtime para jogos Steam e não-Steam
- Integração com Steam Deck via plugin Decky Loader
- Gerenciamento de jogos de múltiplos launchers a partir de um único ponto
- Backup de saves e progresso de jogos

## Arquitetura
- Plugin Decky Loader para Steam Deck (intercepta o Game Mode da Valve)
- Serviço backend para cloud sync e storage
- API para login, tracking, e gerenciamento de backups

## Inspiração para MakaiCode Forge
- Cloud sync de saves → MakaiCode Forge implementa sync de cloud saves
- Playtime tracking → MakaiCode Forge registra sessões de jogo
- Multi-launcher gerenciamento → MakaiCode Forge gerencia jogos de Steam e Epic
- Decky Loader plugin pattern → inspiração para extensões do launcher

## Localização
- Fonte original: `$HOME/Downloads/Hydra/`
- Decky plugin: `https://hydra.la/decky`

## Documentação no Knowledge Base
- `projects/hydra/project-index.md` — este arquivo