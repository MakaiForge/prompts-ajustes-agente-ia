# OpenCoach / Makai Creative Engine

## Objetivo
Infraestrutura modular para a IA **criar** (não só selecionar) wallpapers, fundos animados, efeitos visuais e composições gráficas. O engine combina camadas CSS/SVG/Canvas2D/WebGL/WebGPU/imagem/vídeo com perfis de desempenho e fallback seguro.

## Conceitos-chave
- **Criação, não catálogo fixo**: o catálogo de efeitos é biblioteca de recursos; a IA pode gerar código CSS/JS/SVG/GLSL/WGSL novo sob demanda.
- **Composição por camadas**: cada composição é um manifesto com camadas ordenadas; cada camada tem tipo, opacidade, posição/escala/rotação, velocidade, blend, visibilidade, interatividade e parâmetros.
- **Renderizador certo para o trabalho**: CSS/SVG para estático/leve; Canvas2D para partículas 2D; WebGL2 para shaders; WebGPU só quando disponível e com ganho real; Three.js para 3D; PixiJS para 2D scene graph. Não carregar dois motores pesados se um basta.
- **Perfis**: `economy` (CSS/SVG), `balanced` (Canvas moderado), `advanced` (WebGL/shaders), `max` (máxima qualidade, ainda com limites de segurança). Respeitar `prefers-reduced-motion`.
- **Segurança**: tema/wallpaper é conteúdo não confiável. Preview isolado (iframe sandbox / sem acesso a Node/Electron IPC). Sem execução de comandos, sem acesso a credenciais/APIs internas. Validar SVG/HTML/recursos externos.
- **Integração no Makai**: desktop (Electron) já possui rotação de wallpaper (`packages/desktop/src/main/ipc-handlers/app.ts` + `wallpaper-order.ts`) e UI (`packages/app/src/shell/wallpaper.tsx`); o Creative Engine estende isso com manifesto de camadas e geração procedural.

## Arquitetura (módulos)
- `manifest` — schema/versionamento do pacote (metadados, licença, deps, camadas, params, compat, requisitos gráficos).
- `layers` — tipos: `css`, `svg`, `canvas2d`, `webgl`, `webgpu`, `image`, `video`, `particles`, `postfx`.
- `runtime` — loader seletivo (lazy import/code-split), lifecycle (init/render/pause/resume/dispose), clock/FPS cap.
- `renderer-css` — gradientes/filters/masks/blend/parallax/3D transforms (preferido para economy).
- `renderer-canvas2d` — partículas/ondas/simulações; um canvas por composição quando possível.
- `renderer-webgl` — GLSL fragment/vertex, SDF/raymarch/postfx; fallback para CSS/Canvas.
- `renderer-webgpu` — WGSL compute/render; fallback WebGL2/Canvas (feature-detect `navigator.gpu`).
- `adapters` — pixijs/three/tsparticles/ogl/regl/glslCanvas/lottie/rive/matter/rapier (opcionais, lazy).
- `presets` — efeitos prontos como ponto de partida (não limite).
- `security` — sanitização SVG/HTML, sandbox preview, CSP.
- `perf` — medição FPS/frame time/memória, quality scaling, pausa offscreen/minimizada.

## Manifesto (exemplo)
```json
{
  "name": "nebula-portal",
  "version": "1.0.0",
  "license": "MIT",
  "engine": ">=1.0.0",
  "profile": "advanced",
  "fps": { "target": 30, "max": 60 },
  "reducedMotion": { "fallback": "static-poster" },
  "layers": [
    { "id": "bg", "type": "css", "opacity": 1, "blend": "normal", "params": { "gradient": "radial" } },
    { "id": "stars", "type": "canvas2d", "opacity": 0.9, "params": { "count": 800, "seed": 42 } },
    { "id": "portal", "type": "webgl", "opacity": 1, "blend": "screen", "shader": "sdf-portal.frag" }
  ]
}
```

## Como funciona (geração pela IA)
1. Entender pedido (tema, humor, movimento, cores, performance alvo).
2. Escolher perfil/tecnologia mínima que entrega o efeito.
3. Gerar manifesto + código de camada(s). Preferir CSS/SVG; subir para Canvas/WebGL só quando necessário.
4. Validar: sem APIs inventadas, sem acesso a Node/privilegios, loops com cancelamento (`requestAnimationFrame` + dispose), limites de partículas/resolução.
5. Preview em sandbox; medir FPS/memória; degradar qualidade se necessário.

## Padrões de código (obrigatórios)
- Canvas2D: `const ctx = canvas.getContext('2d')`; limpar com `clearRect`; estado por objeto; `cancelAnimationFrame` no dispose.
- WebGL2: checar `canvas.getContext('webgl2')`; compilar/linkar shaders com log de erro; `getUniformLocation` após link; limpar buffers/texturas/programas no dispose.
- GLSL: precisão explícita (`precision highp float;`), uniforms tipados, evitar branches pesadas por pixel sem necessidade.
- WebGPU: feature-detect `if (!navigator.gpu) fallback`; `requestAdapter/device`; tratar perda de device; fallback obrigatório.
- SVG: animar com CSS/SMIL leve ou JS controlado; sanitizar (remover scripts/foreignObject/on*).
- CSS: preferir `transform/opacity` (compositor) a propriedades layout; `will-change` com parcimônia; `prefers-reduced-motion`.

## Perfis e limites
| Perfil | Tech padrão | FPS alvo | Partículas (ref) | Resolução interna |
|---|---|---:|---:|---:|
| economy | CSS/SVG | 30 | 0-200 | 1x (CSS) |
| balanced | CSS+Canvas2D | 30 | 200-1500 | 1x |
| advanced | WebGL2/Canvas | 60 | 1500-8000 | 1x-1.5x |
| max | WebGL/WebGPU | 60 | sob medição | até device |

## Segurança
- Nunca `eval` de código não confiável fora de sandbox; nunca expor `require`/IPC/Electron bridge ao wallpaper.
- SVG/HTML: remover `<script>`, `on*`, `javascript:`, `foreignObject` quando não necessário; CSP restritiva.
- Recursos remotos: allowlist/opt-in; sem exfiltração.

## Fallback
- WebGPU -> WebGL2 -> Canvas2D -> CSS/imagem estática.
- `prefers-reduced-motion: reduce` -> render estático ou animação mínima.
- Perda de contexto WebGL -> recriar recursos; falha -> fallback.
