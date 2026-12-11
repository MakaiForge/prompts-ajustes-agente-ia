# Seleção de Engine

## Regra
Escolher pela complexidade real, não por moda.

| Caso | Recomendação |
|---|---|
| Jogo browser simples | LittleJS ou Phaser |
| 2D com cenas/física/estrutura | Phaser ou Godot |
| Render 2D avançado/muitos sprites | PixiJS |
| UI interativa/efeitos | Canvas/SVG/CSS/PixiJS |
| Editor/export multiplataforma | Godot |

## Notas
- Phaser: MIT, maduro para 2D web.
- LittleJS: MIT, leve, bom para protótipo/jam.
- PixiJS: MIT, renderer 2D rápido (WebGL/WebGPU/Canvas).
- Godot: MIT, engine completa (2D/3D), projeto separado (não embed no Makai).
- LibreSprite: GPL-2.0 — ferramenta externa para arte; não incorporar código no fork sem compatibilidade de licença.
