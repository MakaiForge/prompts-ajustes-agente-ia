# Linux — Raciocínio Crítico

## 1. QUAL O PROBLEMA CENTRAL?
Cada Desktop Environment (DE) no Linux gerencia wallpapers de forma diferente. Não existe uma API única. Wayland e X11 têm modelos de segurança radicalmente opostos. O MakaiCode precisa funcionar em qualquer DE sem exigir modificações no sistema.

## 2. QUAIS AS ALTERNATIVAS E TRADE-OFFS?

| Alternativa | Prós | Contras | Quando usar |
|---|---|---|---|
| layer-shell (Wayland) | Padrão, suportado por múltiplos compositores | Só Wayland, nem todo compositor implementa | Hyprland, KWin, Sway, River |
| _NET_WM_WINDOW_TYPE_DESKTOP (X11) | Universal no X11, funciona em qualquer DE | Legado, sem suporte Wayland | XFCE, MATE, Cinnamon, i3 |
| Periodic re-lower | Força o wallpaper a ficar atrás das janelas | Consome CPU, flickering | Fallback quando nada mais funciona |
| EWMH + ShapeInput | Input passthrough (cliques passam pelo wallpaper) | Complexidade X11, não funciona no Wayland | X11 com interação |

**Ver**: `knowledge/linux/x11.md`, `knowledge/linux/wayland.md`, `knowledge/linux/hyprland.md`, `knowledge/linux/kwin.md`, `knowledge/linux/mutter.md`, `knowledge/linux/cinnamon.md`

## 3. QUE OUTRAS CATEGORIAS SE CONECTAM?
- `wallpaper-engine/` — porque o renderizador precisa saber onde colocar a janela
- `runtime/` — porque Steam Runtime/Pressure Vessel afetam como o binário é executado
- `makaicode/desktop-integration.md` — porque implementa os adapters por DE
- `python/` — porque os adapters de DE são Python (`interface/IDs/`)
- `security/` — porque Wayland isola superfícies por segurança (sem screenshot global)
- `reason/wallpaper-engine.reason.md` — conexão direta com o problema central

## 4. QUAL O ANTI-PADRÃO MAIS COMUM?

**Anti-padrão**: Assumir que Wayland = layer-shell universal
**Sintoma**: Funciona no Hyprland, não funciona no GNOME
**Causa**: GNOME/Mutter não implementa layer-shell (usa extensões próprias)
**Solução**: Detectar compositor e usar adapter específico

**Anti-padrão**: ShapeInput vazio no X11 assume input passthrough
**Sintoma**: Cliques não passam pelo wallpaper
**Causa**: XShape combina região vazia com região completa
**Solução**: `XShapeCombineRectangles` com rect vazio (0,0,0,0)

## 5. COMO VERIFICAR SE A IMPLEMENTAÇÃO ESTÁ CORRETA?
- [ ] `$XDG_SESSION_TYPE` é detectado (wayland vs x11)
- [ ] layer-shell suportado? (`grep -r layer_shell protocol`)
- [ ] Fallback existe para DEs sem suporte?
- [ ] `pkill` usa SIGTERM, não SIGKILL?
- [ ] Adaptador Python cobre os 20 DEs? (ver `interface/IDs/`)
