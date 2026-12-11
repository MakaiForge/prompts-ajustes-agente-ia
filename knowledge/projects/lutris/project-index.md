# Lutris

## Objetivo
Documentar o Lutris, o gerenciador de jogos open-source para Linux que suporta múltiplos launchers e emuladores. Foi uma das inspirações para o MakaiCode Forge.

## O que é
Lutris é um gerenciador de jogos de código aberto para Linux que permite instalar e jogar jogos de múltiplas fontes:
- Steam, GOG, Epic Games, Humble Bundle
- Jogos nativos Linux
- Emuladores (RetroArch, DOSBox, Wine, etc.)
- Mais de 15.000 jogos no catálogo

## Arquitetura
- Escrito em Python com GTK para a interface
- Backend em Python com suporte a runners ( Wine, Proton, DOSBox, etc.)
- Sistema de installers declarativos (YAML) para instalação automatizada
- Registry system para detectar jogos instalados no sistema
- Web client para gestão remota

## Principais Recursos
- Instalação de jogos com um clique via installers
- Suporte a múltiplos motores de compatibilidade (Wine, Proton, DOSBox)
- Catálogo de jogos auto-descoberto
- Integração com repositórios de instaladores da comunidade
- Atualização automática de installers

## Inspiração para MakaiCode Forge
- Sistema de installers declarativos → MakaiCode Forge usa Installer API com classificação
- Detecção de jogos instalados → MakaiCode Forge detecta jogos Steam via VDF
- Catálogo multi-fonte → MakaiCode Forge combina Steam, GOG, Epic em um catálogo
- Gerenciamento de runners (Wine/Proton) → MakaiCode Forge usa Proton Tools catalog
- Interface unificada para múltiplos launchers → MakaiCode Forge oferece um launcher para todos os jogos

## Localização
- Fonte original: `$HOME/Downloads/lutris-0.5.22/`
- Website: https://lutris.net

## Documentação no Knowledge Base
- `projects/lutris/project-index.md` — este arquivo