# Knowledge Base Index — Makai / OpenCode (Makai Coder)

## How to Use
See `selector.md` for task-based loading strategy. Never load all files at once.

**Regra de qualidade (obrigatória para código não-trivial):**  
Antes de implementar feature/refatorar/escolher abordagem, siga `protocols/confirmacao-entendimento.md` (entender → pesquisar → propor melhor solução → confirmar).  
Permissões e comunicação de mudanças: `agents/permissions.md`.

## Categories

### 🎨 Creative Engine (knowledge/creative-engine/)
| File | What it Covers |
|---|---|
| `creative-engine.md` | Engine modular de criação (CSS/SVG/Canvas2D/WebGL/WebGPU/GLSL/WGSL), manifesto por camadas, perfis, segurança, fallback |
| `catalog.md` | Avaliação dos projetos pedidos (licença/compat/peso), decisão nativo vs adapter lazy vs MCP (nenhum MCP) |
### 🎮 Grand Fantasia Graphics (packages/cli/assets/mcps/gf-gfx/)
| File | What it Covers |
|---|---|
| `docs/RELATORIO.md` | Análise do cliente GF 7.6.1 (Gamebryo/NIF/KF/SMP/FSM/DDS), viewer, plano remaster |
| `docs/formatos-gf.md` | Formatos proprietários SMP2.0/FSM (layout + parser) |
| `docs/particulas.md` | Sistema NiPSys e amostra real |
| `docs/validacao-completa.md` | Scan header-only completo (SMP 217/217, FSM 120/120, DDS 55493/55493, NIF/KF/KFM 13517/13517) |
| `scripts/gf_scan.py` | Scanner resiliente JSONL+checkpoint (header-only) |
| `scripts/nif_view.py` | Export NIF->OBJ (PyFFI) |




### 🧰 Dev Engine (knowledge/dev/)
| File | What it Covers |
|---|---|
| `INDEX.md` | mapa do Dev Engine |
| `architecture.md` | análise de arquitetura/acoplamento |
| `modularization.md` | modularização incremental segura |
| `ast-analysis.md` | ast-grep / refactor estrutural |
| `testing.md` | testes e regressão |
| `debugging.md` | debugging sistemático |
| `repomix.md` | empacotar repo/contar tokens |

### 🎮 GameDev Engine (knowledge/gamedev/)
| File | What it Covers |
|---|---|
| `INDEX.md` | mapa do GameDev Engine |
| `engines.md` | seleção Phaser/LittleJS/PixiJS/Godot |
| `pixel-art.md` | regras pixel art |
| `sprites.md` | spritesheets/frames |
| `animation.md` | animação |
| `rendering.md` | render 2D |
| `performance.md` | FPS/memória/fallback |

### 🔎 Research Engine (knowledge/research/)
| File | What it Covers |
|---|---|
| `INDEX.md` | mapa do Research Engine |
| `search-engines.md` | SearXNG/web search |
| `crawling.md` | Crawl4AI/Playwright/Unstructured |
| `github-research.md` | pesquisa de repositórios |
| `github-ops.md` | repo/remote/auth/push seguro (terminal) |
| `source-verification.md` | verificação de fontes |
| `citations.md` | citações |
| `coding-agent-rules-adoption.md` | adoção de padrões externos (cskwork/Ferrox/boscorat/opencode docs): incorporado/rejeitado/compatibilidade |

### 🧪 Prompt Engineering (knowledge/prompt-engineering/)
| File | What it Covers |
|---|---|
| `INDEX.md` | mapa |
| `techniques.md` | técnicas de prompting |
| `agent-design.md` | design de agentes/ferramentas |
| `skills.md` | formato SKILL.md |
| `prompt-injection.md` | injeção/defesa |
| `evaluation.md` | avaliação/red-team |

### 🤖 Agents & Tooling (knowledge/agents/)
| File | What it Covers |
|---|---|
| `INDEX.md` | mapa |
| `architecture.md` | arquitetura Makai (tools/skills/mcp) |
| `tool-registry.md` | tool nativa vs MCP |
| `permissions.md` | permissões/segurança |
| `context-management.md` | contexto/compaction |
| `session-continuity.md` | continuidade |

### 🎨 UI / Makai Glass (knowledge/ui/)
| File | What it Covers |
|---|---|
| `INDEX.md` | mapa visual UI |
| `design-system.md` | tokens/temas/arquivos reais |
| `transparency.md` | transparência TUI/Electron/limites |
| `terminal-ui.md` | TUI/bootstrap terminal |
| `electron-ui.md` | Electron/home/onboarding |
| `animations.md` | animações e reduced-motion |
| `activity-visualization.md` | indicadores reais (sem fake) |
| `performance.md` | desempenho/acessibilidade |
### 🧠 Makai Compaction (core)
| File | What it Covers |
|---|---|
| `makai-compaction-architecture.md` | Auditoria (ACM/ContextChef/Context Mode/Live Compaction), arquitetura alvo sem motores concorrentes, plano de integração/testes/risco (pré-implementação 2026-12-09) |
### 🌐 Universal Patterns (knowledge/patterns/)
| File | What it Covers |
|---|---|
| `architecture.md` | Clean architecture, separation of concerns |
| `electron-ipc.md` | IPC between renderer and main process |
| `python-patterns.md` | Python backend patterns |
| `rust-wgpu.md` | Rust + wgpu rendering patterns |

### 💻 Linux Systems (knowledge/linux/)
| File | What it Covers |
|---|---|
| `wayland.md` | Wayland protocol, compositor, layer shell |
| `x11.md` | X11 protocols, _NET_WM_WINDOW_TYPE, XShape |
| `drm-kms.md` | DRM/KMS direct display management |
| `pipewire.md` | Audio/video streaming |
| `dbus.md` | D-Bus system integration |
| `systemd.md` | Service management, suspend/resume |
| `hyprland.md` | Hyprland compositor, layer-shell, hyprctl |
| `kwin.md` | KWin KDE compositor, layer-shell, Plasma |
| `mutter.md` | Mutter GNOME compositor, extensions, gsettings |
| `cinnamon.md` | Cinnamon DE (Muffin compositor), periodic re-raise |
| `sway.md` | Sway tiling compositor, wl_output, swaybg wallpaper |
| `weston.md` | Weston reference compositor, layer-shell, DRM |
| `gamescope.md` | Gamescope (Valve), direct scanout, layer-shell |
| `dwl.md` | dwl (dwm-based) Wayland compositor |
| `wlroots.md` | wlroots library, base for many compositors, layer-shell |
| `wayfire.md` | Wayfire compositor, plugin-based, OpenGL |
| `niri.md` | Niri compositor (Rust), modern, multi-output wallpaper |
| `river.md` | River compositor, dynamic tiling, IPC control |
| `labwc.md` | Labwc compositor (Openbox-based), stacking WM |
| `awesome-wayland.md` | Awesome WM Wayland mode, Lua config, wlrootsbackend |
| `cage.md` | Cage minimal compositor, sandbox-focused |
| `xfwm4.md` | XFWM4 (XFCE), X11/XComposite, xfconf wallpaper |
| `lxqt.md` | LXQt DE, PCManFM-Qt desktop, Compton compositor |
| `gui-process-diagnosis.md` | Diagnóstico anti-loop de apps GUI desanexados (stdout vazio, logs reais, pgrep/journalctl, Steam) |
| `smithay.md` | Smithay library (Rust compositor base), Rust-safe wlroots |

### 🪟 Electron (knowledge/electron/)
| File | What it Covers |
|---|---|
| `ipc.md` | Electron IPC patterns |
| `main-renderer.md` | Main vs renderer process separation |
| `security.md` | Security best practices |
| `preload.md` | Preload script patterns |
| `ui-patterns.md` | React 19, tRPC, Jotai, TanStack Router, temas, IPC flow, componentes |

### 🐍 Python (knowledge/python/)
| File | What it Covers |
|---|---|
| `typing.md` | Type hints, protocols |
| `asyncio.md` | Async patterns, IPC over async |
| `dataclasses.md` | Dataclass patterns |
| `pathlib.md` | Path operations best practices |
| `error-handling.md` | Exception handling, retry patterns, logging |
| `ffi-cinterop.md` | ctypes/cffi patterns for C interop |
| `binary-io.md` | Binary file I/O, struct packing, chunked reading |
| `decorators.md` | Decorator patterns, functools.wraps, class/function decorators |
| `context-managers.md` | Context manager patterns, contextlib, ExitStack, resource management |
| `profiling.md` | Performance profiling, cProfile, py-spy, flamegraphs, memory profiling |
| `testing.md` | Testing with pytest, fixtures, mocking, parametrize, snapshots |
| `packing.md` | Packaging & distribution, PyInstaller, Nuitka, shiv, entry points |

### 🏗️ Architecture (knowledge/architecture/)
| File | What it Covers |
|---|---|
| `clean-architecture.md` | Dependency inversion, use cases |
| `solid.md` | SOLID principles |
| `hexagonal.md` | Ports and adapters |

### 🔧 Code Quality (knowledge/code-quality/)
| File | What it Covers |
|---|---|
| `refactoring.md` | Refactoring triggers and steps |
| `code-smells.md` | Common code smells and how to fix |
| `naming.md` | Naming conventions |
| `logging.md` | Logging best practices |

### 📋 Git (knowledge/git/)
| File | What it Covers |
|---|---|
| `workflow.md` | Branch strategy, commit conventions |
| `conventional-commits.md` | Commit message format |

### 🎨 Design Patterns (knowledge/design-patterns/)
| File | What it Covers |
|---|---|
| `factory.md` | Factory pattern for runtime object creation |
| `observer.md` | Event-driven patterns |
| `adapter.md` | DE adapter pattern |

### 📊 Error Patterns (knowledge/errors/)
| File | What it Covers |
|---|---|
| `python.md` | Python errors and solutions |
| `electron.md` | Electron errors and solutions |
| `wayland.md` | Wayland-specific errors |
| `api.md` | API timeout, connection, serialization errors |
| `sqlite.md` | SQLite locked/corrupted errors |
| `cpp-opengl.md` | C++/OpenGL/CMake errors: GLFW init, GLEW, CEF, FBO incomplete |

### 💡 Makai-Specific (knowledge/makai/)
| File | What it Covers |
|---|---|
| `arquitetura.md` | MakaiCode architecture: Application, Data, Scripting, FileSystem, Render, Audio, Input |
| `data-models.md` | Project, Scene, Object hierarchy, DynamicValue, UserSetting, parsing pipeline |
| `quickjs-scripting.md` | QuickJS engine profundo: ScriptEngine, 6 objetos JS, DynamicValue bridge, módulos ES6, layer scripts, builtins, VectorAdapter, segurança |
| `virtual-filesystem.md` | VFS Container, .pkg format, mountpoints, VirtualAdapter, MediaCoverAdapter |
| `video-playback.md` | MPV/GLPlayer integration, memory stream protocol, OpenGL render |
| `refatoracao.md` | Refactoring patterns applied |
| `shader-preprocessing.md` | WE → WGSL pipeline |
| `desktop-integration.md` | EWMH, ShapeInput, X11 |
| `build-system.md` | CMakeLists.txt, dependências, targets CEF, variáveis de compilação |
| `motor-integration.md` | Electron ↔ C++: spawn, CLI args, process lifecycle |
| `cpp-patterns.md` | C++20 patterns: ContextAware CRTP, sLog, DynamicValue, FBOProvider |
| `cef-integration.md` | CEF/Chromium: WebBrowserContext, BrowserApp, WPSchemeHandler, OnPaint→OpenGL, input forwarding |
| `audio-system.md` | Áudio SDL2 + PulseAudio: AudioStream FFmpeg, automute, FFT spectrum, thread model |
| `testing-cpp.md` | Testes C++: Catch2 3.11, RenderHarness, TestingOpenGLDriver, mocks, coordinate tests |
| `playbook-add-effect.md` | Como adicionar novo efeito de pós-processamento |

### 🔄 React (knowledge/react/)
| File | What it Covers |
|---|---|
| `react-basics.md` | JSX, props, state, hooks, component patterns for MakaiUI |
| `react-state-patterns.md` | Jotai atoms, atomFamily, selectors, async atoms |
| `react-hooks-patterns.md` | Custom hooks, tRPC wrappers, cleanup patterns |
| `react-performance.md` | React.memo, useMemo/useCallback, virtualization, Suspense |

### 📖 Playbooks (knowledge/makai/playbook-*.md)
| File | What it Covers |
|---|---|
| `playbook-criar-modulo.md` | Steps to add a new module |
| `playbook-debugging.md` | Known issues and diagnostics |
| `playbook-shaders.md` | Shader creation workflow |

### 🖥️ Wallpaper Engine (knowledge/wallpaper-engine/)
| File | What it Covers |
|---|---|
| `assets.md` | Complete asset structure (effects, materials, models, shaders, scenes) |
| `project-format.md` | project.json and scene.json format specification |
| `effects-system.md` | Effects pipeline: passes, FBOs, materials, blending, shaders |
| `effects-catalog.md` | All 32 effects cataloged: purpose, params, GLSL implementation |
| `shader-system.md` | COMBO system, declarations.json, 14 common headers, 30+ blend modes |
| `workshop-items.md` | 3 Steam Workshop items studied as case studies |
| `wayland-protocols.md` | Wayland protocols for wallpapers |
| `layer-shell.md` | zwlr_layer_shell_v1 deep dive |
| `monitor.md` | Monitor detection, XRandR, wl_output |
| `gpu.md` | GPU rendering strategies |
| `renderer.md` | Full rendering pipeline |
| `tex-decoder.md` | .tex texture decoding |

### 🎨 Stable Diffusion WebUI Plugins (knowledge/sd-webui/)
| File | What it Covers |
|---|---|
| `sd-webui-overview.md` | Forge platform overview (A1111 fork), architecture, backend, modules |
| `sd-webui-architecture.md` | Code architecture: backend/, modules/, modules_forge/, ldm_patched/, k_diffusion/ |
| `sd-webui-extensions.md` | All extensions (builtin + third-party), script callbacks, Forge Spaces |
| `sd-webui-promet-auto.md` | AI prompt automation system (PyQt5 GUI, model selector, error corrector) |
| `sd-webui-python-env.md` | Python venv setup, requirements, CUDA wheels, pyenv management |
| `sd-webui-recognised-models.md` | Model formats (checkpoints, LoRA, VAE, ControlNet, GGUF, ONNX, InsightFace) |
| `sd-webui-controlnet.md` | ControlNet plugin technical deep dive |
| `sd-webui-reactor.md` | ReActor face-swap plugin architecture |
| `sd-webui-wd14-tagger.md` | WD14 Tagger for automated image tagging |
| `sd-webui-regional-prompter.md` | Regional Prompter for spatial prompt control |
| `sd-webui-openpose-editor.md` | OpenPose editor for pose editing |
| `sd-webui-multidiffusion.md` | Multidiffusion Upscaler tiled rendering |
| `sd-webui-tutorials.md` | Tutorials from BetterWaifu and other sources |
| `build-prompt.md` | Construtor de payloads — 3 modos (solo/casal/grupo) para Forge Couple + ADetailer |
| `read-wildcard.md` | Leitura de conteúdo de wildcards (não nomes de arquivo) |
| `validate-prompt.md` | Validador pré-geração (0s CPU) — check de wildcards, personagens, posições |
| `adetailer-api.md` | ADetailer extension documentation — API usage, tab config, REST API format |
| `forge-overview.md` | Forge WebUI fork overview — architecture, features, extension system, API |
| `sd-webui-controlnet-api.md` | ControlNet API documentation — integration with Forge, batch mode, preprocessor reference |
| `sd-webui-api.md` | A1111/Forge REST API documentation — txt2img, img2img, alwayson_scripts, endpoints |
| `wd14-comfyui-tag.md` | WD14 tagger ComfyUI plugin — interrogation, model variants, feedback loop integration |
| `quick-preview.md` | Preview 8 steps + WD14 check antes de renderizar lote completo |
| `adetailer-pipeline.md` | Pipeline ADetailer 3 tabs (rosto + olhos + mãos) |
| `hires-fix.md` | Hires Fix — upscale 1.5x para refinar anatomia sem artefatos |
| `group-generation.md` | Geração com 3+ personagens sem Forge Couple |
| `wildcard-system.md` | Estrutura completa dos wildcards + inventário de ~320 arquivos JSON |
| `wd14-filter.md` | WD14 Tagger — quality filtering com tags automático pós-geração |
| `forge-couple-setup.md` | Configuração do Forge Couple para 2 personagens com template |
| `prompt-transformation.md` | Alteração de prompt DURANTE a geração — técnica `[A : B : N]` |
| `qa-guide-summary.md` | Resumo de erros por cenário + correções implementadas |
| `estouro-cores-negativo.md` | Estouro de cores por termos raros + pesos altos no negative prompt — metodologia A/B, pesos seguros, métricas de saturação |
| `negative-prompt-guide.md` | Pesquisa sobre negative prompts para SDXL (6 fontes documentadas) |
| `plano-wildcards.md` | Plano de expansão completo dos wildcards + inventário + status |
| `dupla-cfg-regional-reactor.md` | Dupla de personagens (Lila+Betty) sem ControlNet: Forge Couple CFG regional + ReActor duplo + refine YOLO/img2img — descoberta do face_index ordenado por X e fix do vertical |
| `reactor-architecture.md` | ReActor INTERNOS: arquitetura do /reactor/image, face_index, inswapper_128, hash-cache, máscara BiSeNet, otimizações — manual interno (fontes v1.0.8a) |
| `batch-pipeline-internals.md` | Pipeline de geração em lote INTERNOS: betty.sh → gerar-lote-reforge.py (preview WD14, hand-fix, ReActor, FC, ADetailer), 3 camadas (lote/posicoes/duol), wildcards, receitas .md5 — o "aplicativo" completo (scripts reais) |
| `treino-lora-internals.md` | Treino de LoRA INTERNOS (sd-scripts/kohya): fluxo real do lila_v1 — gerar variedade → analisar (WD14+hash) → montar balanceado por cena → treinar (configs, 396 steps, fp8, buckets) → instalar; como treinar nova persona (Betty) e armadilhas (caminhos quebrados, trigger) |
| `forge-couple-internals.md` | Forge Couple INTERNOS: patch de atenção, máscaras H/V, tiles img2img, normalização por soma, ordem das regiões, limitações — manual interno (fontes v6.0.1) |
| `extensions/wd14-tagger/wd14-tagger-internals.md` | WD14 Tagger INTERNOS: pipeline interrogator, ratings, modelos V1/V2/V3, API /tagger/v1, batch placeholders, dbimutils — manual interno (fontes wd14-tagger-master) |
 | `extensions/adetailer/adetailer-internals.md` | ADetailer INTERNOS: pipeline detecção→máscara→inpainting, YOLO/MediaPipe, ADetailerArgs, denoise dinâmico, tokens [SEP]/[SKIP]/[PROMPT], API REST, XYZ — manual interno (fontes adetailer-main) |
| `extensions/dynamic-prompts/dynamic-prompts-internals.md` | Dynamic Prompts INTERNOS: reescrita de p.all_prompts, GeneratorBuilder, combinatorial, Magic Prompt, Jinja2, seeds, wrappers A1111, cache de wildcards — manual interno (fontes sd-dynamic-prompts-main) |
| `extensions/regional-prompter/regional-prompter-internals.md` | Regional Prompter INTERNOS: keywords ADDROW/ADDCOL/ADDBASE/ADDCOMM/BREAK, modos Matrix/Mask/Prompt, hook CrossAttention (Attention) vs reorder latent+LoRA por região (Latent), masks por atenção, Differential rps.py — manual interno (fontes sd-webui-regional-prompter-main) |
| `extensions/controlnet/controlnet-internals.md` | ControlNet INTERNOS: controlnet_main_entry, UnetHook (12 camadas, escalas 0.825^(12-i), marcação ±1024), forward manual do UNet (forward_webui), build_model_by_guess, unidades em args.py (ControlNetUnit), pré-processadores, API REST /controlnet, settings globais — manual interno (fontes sd-webui-controlnet-main v1.1.455) |

### 🚀 Runtime Ecosystem (knowledge/runtime/)
| File | What it Covers |
|---|---|
| `steam-runtime.md` | Steam Runtime: purpose, layout, SDK variants, runtime versions |
| `pressure-vessel.md` | Pressure Vessel: container setup, FUSE, hardlinks, overlayfs |
| `proton.md` | Proton: Wine-based compatibility layer, versions, Proton-GE |
| `wine.md` | Wine: Windows API implementation, prefixes, configuration |
| `container.md` | Container basics: namespaces, cgroups, chroot |
| `bubblewrap.md` | Bubblewrap: sandboxing, namespaces, seccomp |
| `dxvk.md` | DXVK: DirectX → Vulkan translation layer |
| `vkd3d.md` | VKD3D: DirectX 12 → Vulkan translation layer |
| `mesa.md` | Mesa: OpenGL/Vulkan drivers, Gallium, state trackers |
| `pipewire.md` | PipeWire: audio/video streaming, screen capture |
| `RUNTIME_LINKS.md` | Links to all runtime docs and cross-references |

### 💻 TypeScript/JavaScript (knowledge/js-ts/)
| File | What it Covers |
|---|---|
| `typescript-basics.md` | Types, interfaces, generics, type guards |
| `async-patterns.md` | Promises, async/await, concurrency, timeouts |
| `modules.md` | ESM, paths aliases, barrel files |
| `error-handling.md` | Custom errors, Result pattern, error boundaries |
| `generics.md` | Type parameters, constraints, utility types |

### 🎨 CSS/Styling (knowledge/css/)
| File | What it Covers |
|---|---|
| `tailwind.md` | Tailwind utilities, responsive, dark mode, theming |
| `css-layouts.md` | Flexbox, Grid, responsive layouts, spacing tokens |

### 📦 Node.js (knowledge/nodejs/)
| File | What it Covers |
|---|---|
| `express.md` | Fastify/Express, middleware, streams, routing |
| `nodejs-modules.md` | ESM, path operations, fs/promises, child_process |

### 🤖 AI Tools (knowledge/ai-tools/)
| File | What it Covers |
|---|---|
| `comfyui.md` | ComfyUI overview (original) |
| `comfyui-deep.md` | ComfyUI execution engine: DynamicPrompt, TopologicalSort, subgraph expansion, caching, model auto-detection, API |
| `forge.md` | Forge WebUI overview (original) |
| `forge-inference.md` | Forge inference pipeline: txt2img flow, model patching, 19 samplers, Forge Spaces, backend/ modular architecture |
| `sd-scripts.md` | Training scripts overview (original) |
| `sd-scripts-deep.md` | sd-scripts architecture: 6 pipelines, strategy pattern, LoRA (DyLoRA/LoHa/LoKr/OFT), dataset pipeline |
| `controlnet.md` | ControlNet overview (original) |
| `controlnet-deep.md` | ControlNet + IP-Adapter + InstantID + PuLID: 4 técnicas de condicionamento visual comparadas |
| `instantid.md` | InstantID overview (original) |
| `ip-adapter.md` | IP-Adapter overview (original) |
| `pulid.md` | PuLID overview (original) |
| `sd-training-pipeline.md` | Pipeline completo de treino SD: 7-stage flow, DreamBooth vs Fine-Tune vs LoRA, noise injection |
| `comfyui-manager-deep.md` | ComfyUI Manager: arquitetura de gerenciamento, instalação de custom nodes, download de modelos, snapshots, segurança, registry, feature flags |
| `comfyui-cas-setup.md` | ComfyUI CAS (setup do PC): portable no Arch, venv, extra_model_paths.yaml, API REST, nós nativos, port Forge→ComfyUI, paridade de parâmetros, WD14/YOLO local, troubleshooting |

### 📦 Makai delivery (knowledge/makai/)
| File | What it Covers |
|---|---|
| `delivery-locations.md` | Onde entregar skills/agents/knowledge (assets versionados), nunca em pasta pessoal ou runtime gerado |

### 🧠 Makai Persistent Context (knowledge/makai/)
| File | What it Covers |
|---|---|
| `memory-anchor.md` | Memory Anchor: manifest determinístico (regras/decisões/todos/arquivos/tools/erros) que sobrevive ao compaction e é injetado no contexto LLM via `to-llm-message` |
| `memory-anchor-verify.md` | Ferramenta reprodutível de verificação do anchor (`selftest`/`e2e`/`verify`) + saídas reais |
| `tools/run-anchor-verify.ts` | Runner anexado ao knowledge que localiza o repo e executa o verificador canônico |

### 🎨 Fluxos de imagem com IA (knowledge/ai-workflows/)
| File | What it Covers |
|---|---|
| `character-sheet.md` | Ficha de personagem consistente entre gerações |
| `controlnet.md` | ControlNet: pose, depth, canny, composição guiada |
| `instantid.md` | InstantID: rosto consistente a partir de uma referência |
| `ip-adapter.md` | IP-Adapter: transferir estilo/imagem como condicionamento |
| `lora-training.md` | Treinar LoRA próprio |
| `prompt-engineering.md` | Engenharia de prompt para modelos de imagem |
| `prompt-template.md` | Templates de prompt reutilizáveis |
| `pulid.md` | PuLID: preservar identidade facial no condicionamento |

### 🧰 Tool protocols (knowledge/protocols/)
> Regra de terminal/sudo/pacman também está no `AGENTS.md` (contrato global da raiz do pack) → "Uso de ferramentas do sistema".

| File | What it Covers |
|---|---|
| `tool-usage.md` | Regras de uso/parada/fallback por tool nativa (dados, texto, segurança, rede, avatar 3D/VTuber) |
| `anti-loop.md` | Anti-loop de execução |
| `never-stop.md` | Nunca parar: timeout, fallback entre tools, shell robusto (job longo em background) |
| `tool-contracts.md` | Contrato por tool + teste de estresse (red-team da tool) |
| `tool-resilience.md` | Contrato global: timeout, estados OK/PARTIAL/TIMEOUT/ERROR/MUTE, fallback em cadeia, erro legível, log e encerramento |
| `background-jobs.md` | Jobs background reais (start/list/status/output/wait/cancel/cleanup), notificação real e retomada automática ao terminar |
| `mcp-contextual.md` | MCPs ativados por contexto da conversa; reavaliar ao recompilar; usar `mcp_suggest`/`mcp_focus` |
| `mcp-backup-rollback.md` | Backup/rastreabilidade/rollback do sistema MCP: fonte vs. gerado, segredos, hashes, rollback em 6 passos, teste em cópia isolada |
| `SYSTEM-PROMPT-resilience-mcp.md` | Bloco pronto de system prompt consolidando resiliência + MCP contextual |
| `PROMPT-resolver-pendencias-port-baseline.md` | Prompt operacional: baseline CLI/rea-mcp, relink real e aplicação de resiliência |

### 🎨 Stable Checkpoint Models (knowledge/stable-models/)
| File | What it Covers |
|---|---|
| `biglust.md` | Big Lust v16 — NSFW realistic SDXL checkpoint, merge of bigASP + LUSTIFY |
| `cyberrealistic-pony.md` | CyberRealistic Pony v18.0 — Pony V6 XL + CyberRealistic photorealism hybrid |
| `hassaku-xl.md` | Hassaku XL v21 — Bright anime style, merge fix with new characters |
| `illustrious-realism-by-klaabu.md` | Illustrious Realism v1.0 — Cinematic realism fine-tune, VAE baked-in |
| `illustrious-xl10.md` | Illustrious XL 1.0 — Original ILXL, zero aesthetic bias, 1536px native |
| `illustrious-xl20.md` | Illustrious XL 2.0 — Refined ILXL, community LoRA parent model |
| `ilustmix.md` | iLustMix v11.1 — Semi-realistic merge with exceptional hands and ADetailer |
| `noobai-xl.md` | NoobAI XL v10 — 13M Danbooru images, V-Pred, strongest NSFW tag vocabulary |
| `uncanny-valley-noob3d.md` | Uncanny Valley Noob 3d V3 — 3D anime/CG style, improved low-light |
| `wai-illustrious-sdxl.md` | WAI Illustrious SDXL v17 — Top-rated NSFW anime, 5058 character select app |

### 🎨 AI Image Generation (knowledge/ai-image-gen/)
| File | What it Covers |
|---|---|
| `stable-diffusion-nsfw.md` | Complete beginner guide: setup, models, LoRAs, embeddings, prompting, Hires Fix |
| `nsfw-prompts.md` | Prompt techniques for SD 1.5, SDXL, Pony XL, Illustrious XL with ready-to-use examples |
| `models.md` | Catalog of NSFW models by base (SD 1.5, Pony, Illustrious, Flux) with popularity rankings |
| `loras.md` | LoRA reference: what they are, how to install, best NSFW LoRAs catalog |
| `automatic1111-guide.md` | A1111 WebUI setup guide for SD 1.5 (ChilloutMix, DarkSushiMix, Pony Realism) |
| `stable-diffusion-cpu.md` | Running SD on CPU with OpenVINO: setup, miniconda, pyGUI, queue system |
| `danbooru-tags-ai.md` | Danbooru tag groups for AI generation (body, hair, clothing, composition, sex, world) |
| `training-nsfw-lora.md` | Training NSFW LoRAs with Kohya_ss: dataset, captioning, SD/SDXL/FLUX |
| `wan-video-generation.md` | Wan 2.1 video generation: ComfyUI setup, 720p, optimizations (fp16_fast, TeaCache, Sage) |
| `negative-prompts.md` | Negative prompting guide: universal lists, weighting, SD vs SDXL negatives |
| `stable-diffusion-tokens.md` | Understanding AI image tokens: tokenization, CLIP, embeddings, weight, limits |
| `site-guide.md` | BetterWaifu site guide: structure, navigation, content categories |
| `midjourney-anime.md` | Midjourney Niji mode for anime: commands, parameters, styling, NSFW workflow |
| `pony-diffusion-guide.md` | Pony Diffusion prompting: Danbooru tags, trigger words, rating, quality tags |
| `beginner-prompt-guide.md` | Beginner prompting for SD: steps, CFG, seed, samplers, upscaling basics |
| `stable-diffusion-animation.md` | AnimateDiff and Deforum: motion modules, loops, frame interpolation |
| `stable-diffusion-nudify.md` | Nudify technique using inpainting: masks, denoising, ControlNet, multi-pass |
| `multiple-characters.md` | Multi-character scenes: composition, tags, ControlNet, SDXL advantage |
| `public-exposure.md` | Public exposure prompts: scenarios, reactions, setting tags |
| `novelai-sex-prompts.md` | Sex prompts for NovelAI: positions, reactions, prompts per position |
| `novelai-bj.md` | Blowjob prompts for NovelAI: positions, reactions, outfit state |
| `flux-nsfw.md` | FLUX NSFW guide: FLUX 1.1 Pro, dual encoder, guidance, Fill/Redux |
| `machine-bondage.md` | Machine bondage prompts: restraint tags, positions, settings |
| `illustrious-guide.md` | Ilustrious XL premium model: checkpoints, CFG, LoRA compatibility, mix models |
| `futanari-ai-prompts.md` | Futanari prompts: character tags, positions, settings, outfit state |
| `ai-pose-prompts.md` | Pose prompts: composition, camera angle, ControlNet, SDXL vs SD 1.5 |
| `flux-tutorial.md` | FLUX local setup: ComfyUI, GGUF, CUDA 12, VRAM requirements, T5/CLIP |
| `forge-couple.md` | Forge Couple regional prompting: `<c:...>`, `Region N:`, Common Prompts, Global Effect, sintaxe para múltiplos personagens |
| `dynamic-prompts-wildcards.md` | Dynamic Prompts wildcards: `__wildcard__`, formatos `.txt`/`.yaml`/`.json`, wildcard tree, variantes, aninhamento, combinatorial mode |
| `adetailer-prompt-syntax.md` | ADetailer prompt syntax: `[SEP]`, `[SKIP]`, `[PROMPT]` tokens, multi-face com `[SEP]`, fallback do último prompt, configurações por alvo |
| `modular-prompt-architecture.md` | Arquitetura modular de prompts: JSON traits → Wildcards → Forge Couple → ADetailer, pipeline completo, script gerador Python |

### 🔌 API Design (knowledge/api/)
| File | What it Covers |
|---|---|
| `api-rest.md` | REST API design: resources, endpoints, HTTP methods, status codes, pagination, filtering, sorting |
| `api-trpc.md` | tRPC: type-safe RPC for Electron apps, router setup, procedures, mutations, queries, error handling |
| `api-validation.md` | Validation with Zod, request/response validation, error formatting |

### 🧪 Testing (knowledge/testing/)
| File | What it Covers |
|---|---|
| `testing-jest.md` | Jest runner, describe/it, mocks, snapshot testing |
| `testing-vitest.md` | Vitest: Vite-native test runner, HMR for tests, ESM |
| `testing-playwright.md` | Playwright: E2E testing, fixtures, page objects |
| `testing-patterns.md` | Test pyramid, TDD basics, mocking strategies |

### 💾 Database (knowledge/database/)
| File | What it Covers |
|---|---|
| `database-sqlite.md` | SQLite: embedded DB, connection, migrations for Electron |
| `database-postgres.md` | PostgreSQL: connection pooling, Prisma, Drizzle ORM |
| `database-patterns.md` | ORM patterns, migrations, query optimization, seeding |

### 🔒 Security (knowledge/security/)
| File | What it Covers |
|---|---|
| `electron-security.md` | Electron: context isolation, CSP, nodeIntegration, safe storage |
| `web-security.md` | XSS, CSRF, CORS, sanitization, HTTPS |

### 🔄 CI/CD (knowledge/cicd/)
| File | What it Covers |
|---|---|
| `github-actions.md` | Workflows, matrix builds, caches, secrets, releases |

### ⚡ Performance (knowledge/performance/)
| File | What it Covers |
|---|---|
| `bundle.md` | Code splitting, lazy loading, virtualization, tree shaking |
| `onnxruntime-model-serving.md` | ONNX Runtime + insightface: providers, ModelRouter, PickableInferenceSession, SCRFD/ArcFace/INSwapper, singletons, threading, perf — manual interno (fontes v0.7.3, facexlib 0.3.0) |

### 🖼️ Image Processing (knowledge/image-processing/)
| File | What it Covers |
|---|---|
| `opencv-numpy-optimization.md` | Otimização OpenCV+NumPy: carga (dbimutils), blob/normalização, aspect-ratio padding, affine/align, máscaras BiSeNet, fusão com feathering, reflect-pad — manual interno (fontes wd14, insightface, facexlib, ReActor) |

### 🟢 OpenGL (knowledge/opengl/)
| File | What it Covers |
|---|---|
| `glfw-context.md` | Criação de contexto OpenGL 3.3 core via GLFW + X11 desktop atoms |
| `glsl-shaders.md` | Pipeline de shaders GLSL: dialect WE, #include, #require, combo system, glslang+SPIRV-Cross |
| `textures.md` | CTexture, DXT→GL format mapping, TextureCache, upload, video textures |
| `fbo.md` | Framebuffer Objects: CFBO, FBOProvider, ping-pong, transparência, aliasing |
| `rendering-pipeline.md` | Frame loop, CWallpaper render, CImage passes, blit, multi-viewport |
| `egl-wayland.md` | Driver Wayland+EGL: contexto EGL, layer-shell, wl_output, input tracking |

### 💀 Lessons Learned (knowledge/lessons/)
| File | What it Covers |
|---|---|
| `2026-07-28-memory-bootstrap.md` | Bootstrap architecture decision |

### 📝 Architecture Decisions (knowledge/decisions/)
| File | What it Covers |
|---|---|
| `ADR-001.md` | Why Rust + wgpu |
| `ADR-002.md` | Why JSON-IPC |
| `ADR-003.md` | Why modular IR architecture |

### 🧪 Examples (knowledge/examples/)
| Directory | What it Covers |
|---|---|
| `python/` | async_server, ipc_client, config, logging, plugins, cache |

### 🎮 Projects — MakaiCode Forge (projects/makai-forge/)
| File | What it Covers |
|---|---|
| `project-index.md` | Overview of MakaiCode Forge launcher (Electron + Python RPC + bwrap container) |
| `architecture.md` | Full 4-layer architecture: Renderer → Main → Python RPC → Container |
| `container-runtime.md` | MakaiCode Time container (bwrap replacement for Steam Runtime/pressure-vessel) |
| `steam-integration.md` | Steam discovery, Proton Tools catalog, matched.json recommendation |
| `emulators.md` | 31 emulators across 8 categories, RetroArch/libretro, auto-install |
| `installer-api.md` | Mod installer classification + extraction (archive, SFX, Inno, ISO, Wine fallback) |
| `mod-deployment.md` | FOMOD XML parser, symlink deploy, conflict detection |
| `game-launching.md` | Full launch flow: Play → IPC → container → game → logs → exit |
| `site-themes.md` | Theme system (site2 web editor, .makaitheme format, makaicode:// protocol)

### 🎮 Projects — Inspiration (projects/hydra/, projects/lutris/, projects/protonplus/)
| Directory | What it Covers |
|---|---|
| `hydra/` | Hydra Launcher — cloud sync, playtime tracking, Steam Deck integration |
| `lutris/` | Lutris — open-source Linux game manager with multi-launcher support |
| `protonplus/` | ProtonPlus — modern compatibility tools manager (Proton, Wine, DXVK) |

### 🧠 Reasoning (knowledge/reason/)
| File | What it Covers |
|---|---|
| `framework.md` | Template universal de raciocínio crítico (5 perguntas por categoria) |
| `index.md` | Índice remissivo — orquestrador que mapeia problemas → categorias |
| `{categoria}.reason.md` | Um arquivo de raciocínio por categoria (31 cobertas) |

### 📋 Playbooks (knowledge/playbooks/)
| File | What it Covers |
|---|---|
| `playbook-debugging.md` | Roteiro passo-a-passo: "meu código não funciona" |
| `playbook-performance.md` | Diagnóstico de lentidão: profile → gargalo → otimizar |
| `playbook-security.md` | Revisão de segurança pré-deploy |
| `playbook-treinar-lora.md` | Treinar LoRA do zero: dataset → captions → config → treino → teste |
| `playbook-gerar-imagem-script.md` | Gerar imagem com script Python (sd-scripts, Forge API, ComfyUI API) |
| `playbook-workflow-comfyui.md` | Criar workflow ComfyUI básico: nós, conexões, LoRA, ControlNet |
| `playbook-comfyui-pipeline.md` | Pipeline ComfyUI CAS: gerar-lote.py (CLI completa), preview+QA WD14, full, hand-fix YOLO, checkpoint/resume, metadados, recuperação |

### ✅ Checklists (knowledge/checklists/)
| File | What it Covers |
|---|---|
| `pre-commit.md` | Verificações antes de cada commit |
| `pre-release.md` | Verificações antes de lançar versão |
| `pre-deploy.md` | Verificações antes de subir pra produção |
| `checklist-pre-treino.md` | Verificações antes de treinar LoRA/fine-tune |
| `checklist-pre-geracao.md` | Verificações antes de gerar imagem |
| `checklist-pre-publicacao.md` | Verificações antes de publicar/compartilhar |

### 🔀 Decision Trees (knowledge/decision-trees/)
| File | What it Covers |
|---|---|
| `dt-error-handling.md` | try/catch vs Either vs Effect — critérios de escolha |
| `dt-state-management.md` | Jotai vs Zustand vs Context vs useState |
| `dt-rendering.md` | wgpu vs Canvas2D vs DOM — qual tecnologia usar |

### 📐 Templates (knowledge/templates/)
| File | What it Covers |
|---|---|
| `template-react-component.md` | Estrutura padrão pra novo componente React |
| `template-rust-module.md` | Estrutura padrão pra novo módulo Rust |
| `template-electron-service.md` | Estrutura padrão pra novo serviço Electron |
| `template-script-inferencia.md` | Script Python de inferência (sd-scripts, Forge API, ComfyUI API) |
| `template-config-treino.md` | Config TOML de treino (SDXL LoRA, FLUX LoRA, DreamBooth) |

### 🤖 Inferência Local (knowledge/ai-local-inference/)
| File | What it Covers |
|---|---|
| `index.md` | Visão geral da arquitetura de inferência local (llama.cpp + ponte própria) |
| `tokens-e-contexto.md` | Perfil de contexto/saída por IA (leve/inicial/amplo), mesmo valor no `-c` e no provider, override no `local-ai.json` |
| `interface-e-limites.md` | Uma IA por vez e por quê, lista de todas as IAs × motor servindo uma, limites por IA, resposta vazia e "motor encerrou ao carregar" |
| `llama-server-setup.md` | Build do llama.cpp e uso do `llama-server` (flags: ctx-size, ngl, numa, parallel, KV cache) |
| `llama-cpp-python-bridge.md` | Ponte própria FastAPI + llama-cpp-python (app do usuário, `/v1/chat/completions`) |
| `opencode-integration.md` | Config `opencode.json` (provider `@ai-sdk/openai-compatible`, limits, tool_call) |
| `model-qwen3-coder-30b.md` | Qwen3-Coder-30B-A3B: quants, download, tool calling, fix Unsloth |
| `performance-numa.md` | Orçamento de RAM/KV cache, tok/s, NUMA dual-socket |
| `troubleshooting.md` | Problemas conhecidos (Ollama truncado, tool calling, OOM, ctx desalinhado) |

### 🖥️ Setup Real Qwen3-Coder (knowledge/qwen3-coder-setup/)
Setup EXECUTADO e validado na máquina real em 03/08/2026 — complementa a categoria teórica `ai-local-inference/` com o que de fato funcionou.
| File | What it Covers |
|---|---|
| `index.md` | Passo a passo resumido: pasta, hardware, tabela de testes validados, próximos passos (config opencode.json) |
| `instalacao.md` | Instalação real: venv Python 3.14, wheel cu132 (NÃO cu124), download GGUF, custos de VRAM medidos |
| `server-real.md` | `server.py` real: auto-CPU/NUMA, auto-offload GPU (`detect_gpu_layers`), parsing XML Qwen3→tool_calls, streaming, env vars, endpoints, decision log |
| `armadilhas-llama-cpp-python.md` | 9 armadilhas reais da 0.3.34: `n_gpu_layers=-1`=OOM, `type_k/v=8` (ints), sem `create_chat_completion_stream`, XML não parseado, primeiro chunk só role, etc. |
| `openai-compatible-curl.md` | Comandos curl de validação com respostas reais: healthz, texto, tool call, streaming texto/tool |

### 🎯 Knowledge Selector (knowledge/selector.md)
Task-based file selection rules. Always use this first.


## Dev Intelligence
- Registro completo (o que/como/links/provas): `docs/MAKAI-FORK-IMPLEMENTACAO-REGISTRO.md` (no repo).
- `protocols/dev-intelligence.md` — regras de uso (dev-intel/eng-tools/gf-gfx): evidência, read-only, sem hardcode, seleção contextual, fluxos.
- `dev-intel` MCP: inventario de repo, busca codigo/simbolos, diagnosticos (ruff/pyright/biome/eslint/tsc/semgrep/git quando presentes), preview de diff (nao aplica), memoria persistente JSONL e learning com evidencia. Escrita so em `$MAKAICODE_DATA_DIR/dev-intel/`.

- docs/MCP-INTELLIGENCE-ENGINE.md — MCP Intelligence Engine (progressive discovery, ranking/budget/session isolation, testes).
- `mcp-intelligence-uso.md` — regras operacionais: Catalog→Inspect→Execute, budget, sessão isolada, pinned/in-flight, segurança.
