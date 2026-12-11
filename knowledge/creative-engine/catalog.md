# Creative Engine — Catálogo de Projetos (estudo para integração)

## Objetivo
Registrar avaliação realista dos projetos pedidos: o que servem, licença/risco, como integrar (ou não) no Makai.

## Regra de decisão
- **Nativo (no fork)**: manifesto de camadas, runtime de composição, renderers CSS/SVG/Canvas2D/WebGL2/WebGPU(fallback), perfis, segurança/sandbox, integração com wallpaper do desktop/app. Código do Makai.
- **MCP**: nenhum criado. Esses repos são libs/referências visuais, não serviços MCP.
- **Dependência opcional (lazy)**: libs JS pesadas só como adapter opcional, import dinâmico, nunca bundle obrigatório no boot.

## Status de estudo/integração
| Projeto | Licença observada (verificar repo) | Decisão | Integração real |
|---|---|---|---|
| Pixerate/flair | MIT (LICENSE presente) | referência de efeitos/shaders | padrões/ideias; sem dep |
| LalithK90/background-lab | sem LICENSE no clone parcial | referência | não vendorizar código sem licença clara |
| pbakaus/radiant | sem LICENSE no clone parcial | referência | não vendorizar |
| MRKNSTUDIO/shader-background | sem LICENSE no clone parcial | referência GLSL | não vendorizar |
| Okay-Babe/okaybabe-shaders | sem LICENSE no clone parcial | referência shaders | não vendorizar |
| DavidHDev/react-bits | MIT + Commons Clause (LICENSE.md) | **não instalar** (React-only + Commons Clause) | adaptar padrão visual manualmente p/ Solid |
| magicuidesign/magicui | verificar (repo não persistiu no /tmp) | referência React | não instalar direto (Solid) |
| ibelick/motion-primitives | verificar | referência React | não instalar direto (Solid) |
| pixijs/pixijs | MIT (conhecida) | adapter lazy futuro | não bundlado; usar quando cena 2D exigir |
| mrdoob/three.js | MIT (conhecida) | adapter lazy futuro | não bundlado; usar quando 3D exigir |
| tsparticles/tsparticles | MIT (LICENSE presente) | adapter lazy futuro | nativo Canvas2D cobre básico |
| hassanaboukhalil/DevsCanvas | verificar | referência UX | não runtime |
| Afif13/CSS-Pattern | sem LICENSE visível no clone | referência padrões CSS | usar como inspiração; não copiar em massa sem licença |
| kmikeym/motion-backgrounds | verificar | referência | não vendorizar sem licença |
| oframe/ogl | Unlicense/MIT-like (conhecida) | adapter lazy bom | referência; nativo WebGL2 já implementado |
| regl-project/regl | MIT (LICENSE presente) | adapter lazy | referência API funcional |
| patriciogonzalezvivo/glslCanvas | MIT (conhecida) | referência integração GLSL | nativo WebGL2 implementado |
| liabru/matter-js | MIT (conhecida) | adapter lazy futuro | só quando física 2D necessária |
| dimforge/rapier | MIT/Apache-2.0 (conhecida) | adapter lazy futuro | WASM pesado |
| airbnb/lottie-web | MIT (conhecida) | adapter lazy futuro | para animações vetoriais |
| rive-app/rive-wasm | licença Rive (restritiva) | **cuidado** | não redistribuir sem verificar termos |

## O que foi integrado nativamente (fork)
- `packages/app/src/shell/creative-engine/manifest.ts` — schema/normalização de camadas.
- `runtime.ts` — composição por camadas, lifecycle dispose/pause/resume, reduced-motion, fallback.
- `webgl.ts` — renderer WebGL2 GLSL (fragment shader), dispose de recursos.
- `webgpu.ts` — renderer WebGPU WGSL com fallback para WebGL2/CSS.
- `svg.ts` — camada SVG com sanitização básica.
- `presets.ts` — presets iniciais (nebula/matrix/cssAurora).
- Knowledge/rules/index/selector atualizados em runtime e assets (build).

## Pendências reais
- Renderer WebGL2 completo (texturas, uniforms custom, postfx chain).
- Sandbox iframe para preview de temas não confiáveis.
- Adapters lazy opcionais (three/pixi/tsparticles/lottie/rive/matter/rapier/ogl/regl) com import dinâmico e medição de bundle.
- UI de criação/edição de manifesto no Electron.
- Testes automatizados (typecheck/bun test) e medição FPS/memória.
