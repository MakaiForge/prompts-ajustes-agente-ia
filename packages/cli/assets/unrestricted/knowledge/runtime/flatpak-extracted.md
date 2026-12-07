# Flatpak — Extracted from Upstream README

## Objetivo
Entender como Flatpak usa bubblewrap para sandboxing de aplicações desktop no Linux.

## Conceitos-chave
- Sistema para build, distribuição e execução de apps sandboxed no Linux
- Usa bubblewrap internamente para sandbox (não root)
- Subprojects: bubblewrap, dbus-proxy, libusb, libGL, etc.
- Flathub como repositório central de aplicações
- Distro-agnostic (funciona em qualquer Linux com Flatpak suportado)

## Como funciona
1. App é build em um SDK (SDK Flatpak) com runtime do sistema
2. Runtime contém libs compartilhadas do sistema (ex: GLib, GTK)
3. App roda em sandbox criado por bubblewrap:
   - User namespace isolado
   - Bind mounts restritos
   - No acesso a arquivos do host (permissões explícitas via portal)
4. Flatpak uses XDG Desktop Portal para acesso a arquivos, audio, etc.
5. Apps distribuídos via Flathub ou repositórios customizados
6. Auto-update via Flatpak

## Ideias reutilizáveis para MakaiCode
- Flatpak's XDG Desktop Portal pattern é relevante para MakaiCode desktop integration (acesso a arquivos do sistema de forma segura)
- O modelo de runtime + SDK é similar ao Steam Runtime SDK model
- Sandbox via bubblewrap = mesmo padrão de isolamento da Steam Runtime container
- Portal system for file access é pattern worth studying para MakaiCode runtime file access

## O que NÃO se aplica
- Flatpak não é relevante para runtimes de jogos (é para apps desktop sandboxed)
- não substitui Proton/Steam Runtime — Flatpak apps não rodam jogos Windows
- Flatpak sandbox é mais restritivo que Steam Runtime container (apps têm menos acesso ao sistema)
