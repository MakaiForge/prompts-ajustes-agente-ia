# Renderização de Jogos

## Escolha
- Canvas2D: simples, compatível.
- WebGL/WebGPU: muitos sprites/efeitos/shaders.
- SVG/CSS: UI/efeitos vetoriais leves.

## Regras
- Um loop (`requestAnimationFrame`) com delta time.
- Pausar quando oculto/minimizado.
- Liberar texturas/buffers/áudio ao sair.
