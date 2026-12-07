# Mutter (GNOME Compositor)

## Objetivo
Entender o compositor Mutter do GNOME Shell e suas limitações e estratégias para integração de wallpaper engines, incluindo layer shell e interfaces GNOME.

## Conceitos-chave
- Mutter é o compositor do GNOME Shell, baseado em Clutter (OpenGL)
- Suporte limitado ao protocolo layer shell — requer extensão GNOME Shell para funcionalidade completa
- GNOME 42+ tem suporte nativo melhorado a layer shell
- `org.gnome.Shell.Extensions` — API para wallpapers customizados
- `gsettings` — interface de configuração para wallpaper do GNOME
- `xdg-desktop-portal-gnome` — implementação GNOME do portal para screen recording
- `XDG Desktop Portal` é o caminho recomendado para screen capture em Wayland

## Como funciona
1. Configurar wallpaper via `gsettings` para o background padrão do GNOME
2. Para wallpapers customizados, usar `org.gnome.Shell.Extensions`
3. Para layer shell em Wayland, usar a extensão `gnome-shell-extension-layer-shell` (community)
4. Para screen recording (video wallpapers), usar xdg-desktop-portal via GNOME portal
5. Monitorar logs do Mutter via `journalctl`

```bash
# Definir wallpaper via gsettings
gsettings set org.gnome.desktop.background picture-uri "file:///path/to/wallpaper"
# Recarregar Mutter
busctl call org.gnome.Shell /org/gnome/Shell \
  org.gnome.Shell Eval s 'Meta.restart("Restarting…")'
```

## Ideias reutilizáveis para MakaiCode
- GNOME é target importante — muitos users usam GNOME
- xdg-desktop-portal-gnome é obrigatório para screen capture sem privilégios root
- Layer shell extension do GNOME é necessária para wallpapers não-plugin — track upstream
- gsettings pode ser usado para detectar/configurar wallpaper padrão
- Recarregar Mutter via DBus é útil para debug mas não para produção
- GNOME é mais restritivo que KDE/Cinnamon para janelas de desktop — requer cuidados especiais

## O que NÃO se aplica
- Não se aplica a KDE Plasma (KWin compositor — diferente)
- Não se aplica a Cinnamon (Muffin compositor — diferente)
- Não se aplica a Hyprland (wlroots compositor Wayland)
- Não se aplica a XFCE (XFwm4)
- Não se aplica a X11 puro (GNOME é primariamente Wayland)
- Não se aplica a plugins QML do Plasma (específico de KDE)
- Extensões GNOME Shell são específicas do GNOME — não funcionam em outros DEs
