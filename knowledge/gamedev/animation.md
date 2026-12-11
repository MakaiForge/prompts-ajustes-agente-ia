# Animação

## Princípios
- Loops claros (idle/walk/run/attack).
- Timing por frame (ms) explícito.
- Separar lógica de animação do render.
- Para pixel art: pouca interpolação; frames desenhados.

## Validação
- Todo estado tem fallback.
- Transições não travam no último frame.
