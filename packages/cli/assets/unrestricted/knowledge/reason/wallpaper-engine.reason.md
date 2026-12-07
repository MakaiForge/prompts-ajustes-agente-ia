# Wallpaper Engine — Raciocínio Crítico

## 1. QUAL O PROBLEMA CENTRAL?
Renderizar wallpapers animados/interativos do Wallpaper Engine no Linux, quebrando a dependência do runtime proprietário da Steam. Isso envolve: decodificar o formato proprietário (.tex, .pkg), interpretar a cena JSON, compilar shaders WE dialect → GLSL, gerenciar monitores (XRandR/wl_output) e desktop environment.

## 2. QUAIS AS ALTERNATIVAS E TRADE-OFFS?

| Alternativa | Prós | Contras | Quando usar |
|---|---|---|---|
| OpenGL 4.3+ (C++ MakaiCode) | Já implementado, compatível com GPUs Intel/NVIDIA/AMD no Linux | Sem ray tracing, driver Mesa inconsistente | Renderizador principal |
| wgpu (Rust) | Moderno, cross-platform, shader compilation via naga | Ecossistema jovem, debugging difícil | Descartado — C++ já funciona |
| Offscreen rendering + pipe | Isolamento total, sem janela | Latência, sincronização complexa | Background processing |
| Layer shell (Wayland) | Integração nativa com compositores | Só Wayland, sem suporte X11 | Wallpaper positioning |

**Ver**: `knowledge/wallpaper-engine/renderer.md`, `knowledge/wallpaper-engine/gpu.md`, `knowledge/wallpaper-engine/layer-shell.md`

## 3. QUE OUTRAS CATEGORIAS SE CONECTAM?
- `linux/` — porque cada DE (KDE, GNOME, XFCE, Hyprland) tem estratégias diferentes de wallpaper
- `makaicode/` — porque o MakaiCode engine C++ implementa o renderizador (shader preprocessing, texture cache)
- `runtime/` — porque o Steam Runtime influencia como os assets são acessados
- `python/` — porque os adapters de DE são Python (interface/IDs/)
- `testing/` — porque shaders precisam de snapshot testing (ver `python/testing.md`)
- `reason/electron.reason.md` — porque a UI Electron controla o engine via IPC
- `reason/linux.reason.md` — porque Wayland vs X11 muda toda a estratégia

## 4. QUAL O ANTI-PADRÃO MAIS COMUM?

**Anti-padrão**: Assumir que um DE funciona como outro
**Sintoma**: Wallpaper funciona no KDE mas não no GNOME
**Causa**: layer-shell não é universal; GNOME/Mutter não suporta
**Solução**: Detectar DE em runtime e usar adapter específico (ver interface/IDs/)

**Anti-padrão**: `glGetError()` em hot path
**Sintoma**: "O jogo roda a 15 FPS só com o wallpaper rodando"
**Causa**: `glGetError()` chamado a cada frame (flush síncrono da pipeline GL)
**Solução**: Usar `GL_KHR_no_error` extension onde possível, ou `glDebugMessageCallback` para logging assíncrono. `glGetError` só em debug builds.

**Anti-padrão**: Texture upload síncrono no frame loop
**Sintoma**: "Stutter toda vez que troca de wallpaper"
**Causa**: `glTexImage2D` + `glTexSubImage2D` chamados no thread principal, bloqueando a pipeline
**Solução**: Usar `glTexStorage2D` + `GL_MAP_PERSISTENT_BIT` com buffer streaming, ou upload em thread separada com `glGenTextures` + `glBindTexture` no contexto GL compartilhado. WE .tex decoder pode ser async.

**Anti-padrão**: Esquecer `glDeleteTextures` — VRAM leak
**Sintoma**: "Depois de 10 trocas de wallpaper o sistema trava"
**Causa**: Texturas velhas nunca liberadas — VRAM esgota
**Solução**: RAII wrapper C++ que chama `glDeleteTextures` no destructor. Cache de texturas com LRU e `glDeleteTextures` quando a textura sai do cache.

## 5. COMO VERIFICAR SE A IMPLEMENTAÇÃO ESTÁ CORRETTA?
- [ ] Contexto GL cria com fallback 4.6 → 3.3? (`glxinfo -B`)
- [ ] Monitor detection detecta hotplug? (XRandR events / wl_output)
- [ ] Shaders compilam com `makaicode --compile-all`? (486 shaders WE → GLSL)
- [ ] O .tex decoder lida com arquivos corrompidos? (try/catch no LZ4)
- [ ] Multi-monitor: wallpaper aparece no monitor correto após remover/adicionar?
- [ ] `glDeleteTextures` é chamado em todas as trocas de wallpaper? (valgrind --tool=drd)
