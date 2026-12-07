# MakaiCode Wallpaper Engine

## Objetivo
Documentação do MakaiCode Wallpaper Engine — renderer Rust com wgpu/Vulkan, arquitetura modular 4-partes, pipeline de shaders GLSL→WGSL, desktop integration multi-DE, e UI Electron.

## O que é
MakaiCode é um motor de wallpaper animado com foco em performance modular e extensibilidade. Composto por 4 módulos principais que se comunicam via protocolo JSON-IPC.

## Módulos da Arquitetura

| Módulo | Responsabilidade | Documentação |
|---|---|---|
| `compat/` | Formatos Wallpaper Engine (PKG import, parsers, preprocessor) | `wallpaper-engine/` knowledge base |
| `runtime/` | Database em memória: textures, materials, pipelines, effect graphs | `runtime/` knowledge base |
| `renderer/` | wgpu: FrameGraph, passes, FBO pool, descriptors, swapchain | `wallpaper-engine/renderer.md` |
| `desktop/` | Adaptador por DE: XFCE, Cinnamon, KDE, GNOME, MATE | `linux/` knowledge base |

## Pipeline de Shaders
```
WE shader (.we) → Preprocessor → GLSL → Transpiler → WGSL → wgpu Render Pipeline
```
- `makaicode/shader-preprocessing.md` — detalhes do preprocessor
- `makaicode/playbook-shaders.md` — workflow de criação de shader

## Desktop Integration
- Wayland, X11, DRM/KMS — veja `linux/wayland.md`, `linux/x11.md`, `linux/drm-kms.md`
- EWMH, XShapeInput, layer-shell — veja `makaicode/desktop-integration.md`

## UI Electron
- Interface React + tRPC + TanStack Router
- `ui/` directory separado com ~214 arquivos

## Runtime / Steam Runtime
- `runtime/steam-runtime.md`, `runtime/proton.md`, `runtime/wine.md`, `runtime/dxvk.md`
- Relevante para executar o MakaiCode em ambientes Steam/Proton

## Modelos de IA (opcional — para AI wallpaper features)
- `stable-models/biglust.md` — checkpoint NSFW realistic SDXL
- `stable-models/cyberrealistic-pony.md` — hybrid Pony + CyberRealistic
- `stable-models/noobai-xl.md` — best anime NSFW model 2026
- `stable-models/wai-illustrious-sdxl.md` — top-rated NSFW anime
- `ai-workflows/character-sheet.md` — workflow criar personagem
- `ai-workflows/prompt-template.md` — template de prompt reutilizável
- `stable-models/biglust.md` — para conteúdo explicito
- `stable-models/cyberrealistic-pony.md` — para personagens realistas

## Ferramentas de Prompts (opcional)
- ComfyUI, Forge, ControlNet, InstantID, IP-Adapter, PuLID
- Veja `ai-tools/` e `ai-image-gen/` no knowledge base

## Documentos de Referência Externos
- Plano original: `05_plano_makai_render.md` (obsoleto)
- Arquitetura revisada: `06_arquitetura_revisada.md` (ativos, fases 0-7)

## Key Commands
```bash
cd $HOME/Documentos/Makai_wallpaper_engine/makaicode
cargo build --release
cargo test
cargo test dialect
```