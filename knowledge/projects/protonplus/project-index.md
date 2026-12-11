# ProtonPlus

## Objetivo
Documentar o ProtonPlus, um gerenciador moderno de ferramentas de compatibilidade para Linux. Foi uma das inspirações para o sistema de Proton Tools do MakaiCode Forge.

## O que é
ProtonPlus é um gerenciador de ferramentas de compatibilidade (Proton, Wine, DXVK, VKD3D) para Linux, construído com GTK4 e Libadwaita. Permite gerenciar e atualizar ferramentas de compatibilidade em múltiplos launchers a partir de uma interface unificada.

## Arquitetura
- **UI**: GTK4 + Libadwaita (GNOME native look)
- **Backend**: Python com Flatpak (com.vysp3r.ProtonPlus)
- **Suporte a múltiplos launchers**: Steam, Lutris, Heroic, Bottles
- **CLI**: Gerenciamento de ferramentas pelo terminal também
- **Flatpak**: Instalado como Flatpak para isolamento

## Principais Recursos
- Gerenciamento de Proton, Wine, DXVK, VKD3D em um só lugar
- Multi-launcher support: Steam, Lutris, Heroic, Bottles
- Steam integration: altera compat tools e launch options diretamente
- Atualizações one-click para ferramentas instaladas
- CLI support para gerenciamento pelo terminal
- UI moderna com GTK4/Libadwaita (consistente com GNOME)
- Traduções para 20+ idiomas

## Inspiração para MakaiCode Forge
- Catálogo de ferramentas Proton → MakaiCode Forge usa Proton Tools catalog
- Gerenciamento de Proton forks (Proton-GE, CachyOS, etc.) → MakaiCode Forge detecta e lista compat tools
- Multi-launcher support → MakaiCode Forge gerencia jogos Steam e Epic
- System tray / background service concept → MakaiCode Forge roda como serviço de fundo
- One-click updates para ferramentas → MakaiCode Forge permite atualizar Proton forks
- Modern UI paradigm → MakaiCode Forge usa Electron/React para UI moderna

## Localização
- Fonte original: `$HOME/Downloads/ProtonPlus-0.5.20/`
- Website: https://protonplus.vysp3r.com
- Flatpak: `com.vysp3r.ProtonPlus`

## Documentação no Knowledge Base
- `projects/protonplus/project-index.md` — este arquivo