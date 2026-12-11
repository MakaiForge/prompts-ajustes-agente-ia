# Árvore de Decisão: Estratégia de Renderização

## Objetivo
Escolher a tecnologia certa pra cada tipo de visualização. Não use GPU pra desenhar um botão.

## Critérios

```
O que você quer renderizar?
├── UI (botões, texto, lista) → DOM / React
│   Ex: MakaiCode UI Electron, qualquer aplicativo desktop
├── Imagem estática / 2D simples → Canvas2D
│   Ex: preview de wallpaper, thumbnail, gráfico
├── 2D animado (30fps+) → Canvas2D ou WebGL
│   Ex: partículas simples, visualizador de áudio
├── 3D com shaders → wgpu / WebGPU / Vulkan
│   Ex: MakaiCode motor (wallpaper effects: xray, bloom, water)
└── Vídeo → <video> element ou ffmpeg pipe
    Ex: wallpaper de vídeo (mp4, webm)
```

## Comparação

| Tecnologia | Prós | Contras | Caso de uso |
|---|---|---|---|
| DOM + React | Acessível, DevTools, flexível | Lento para animações 60fps | UI MakaiCode |
| Canvas2D | Simples, rápido para 2D | Sem aceleração GPU real | Preview, thumbnail |
| WebGL | GPU, shaders, 60fps | API complexa, sem compute shaders | Efeitos 2D avançados |
| wgpu (Rust) | GPU moderno, cross-platform, compute | Curva de aprendizado, async | Motor MakaiCode |
| Vulkan raw | Máximo controle | 10x mais código que wgpu | Só se precisar (quase nunca) |
| ffmpeg pipe | Qualquer formato vídeo | Latência de pipe, sem controle granular | Wallpaper vídeo |

## Anti-padrão
- wgpu para UI — desperdício de GPU, complexidade desnecessária
- DOM para animação 60fps — `requestAnimationFrame` com DOM é lag
- Canvas2D para 3D — você vai basicamente implementar um software renderer

## Ideias reutilizáveis para MakaiCode
- Motor: wgpu (já implementado) — correto
- UI: React DOM (já implementado) — correto
- Preview de wallpaper: Canvas2D (renderizar frame atual em <canvas>)
- Thumbnail de workshop: imagem estática (img tag)

## O que NÃO se aplica
- Three.js é abstração sobre WebGL — útil mas não substitui wgpu para compute shaders
- `<video>` não é renderização programática — é decodificação por hardware
