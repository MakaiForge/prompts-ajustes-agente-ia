# Mega Man X overlay

Mini-jogo que roda por cima da interface do Makai Coder: um overlay transparente onde o X anda,
pula, escala as laterais da janela, carrega o buster e atira nas letras da tela.

## Como abrir

- Atalho: **Ctrl+Shift+M**
- Paleta de comandos: "Mega Man X"
- No composer: `/megaman`
- **ESC** fecha e restaura tudo.

## Controles

| Tecla | Ação |
|-------|------|
| A / D (ou ← / →) | Andar |
| W / Espaço (ou ↑) | Pular |
| Segurar K | Carregar o buster (aura cresce, som em loop) |
| Soltar K | Atirar (normal; carregado se segurar ~0,9s ou mais) |
| L | Dash no chão; no ar, air dash (um por salto) |
| Parede: segurar direção | Wall slide (escorrega devagar grudado na lateral) |
| W na parede | Wall jump (salta para cima e para longe; segure a direção para grudar de novo) |
| ESC | Sair |

## Arquivos

- `assets/megaman/*.png` — spritesheets reais (x.png é o principal, grid 13 colunas de 64x56).
- `assets/megaman/sounds/*.wav` — efeitos de som.
- `packages/app/src/shell/megaman/`:
  - `sprite.ts` — carrega o sheet e recorta um frame (pixel nítido, espelhado ao virar).
  - `animations.json` — sequências de frames e FPS por estado (dados, não código).
  - `audio.ts` — toca os WAVs via Web Audio (buffer em cache, charge em loop).
  - `megaman.tsx` — o overlay: loop único de `requestAnimationFrame`, física, tiro e a
    interação com as letras.

## Sons: o que cada ação usa

Mapeamento de `audio.ts` para os arquivos em `assets/megaman/sounds/`:

| Ação no jogo | Chave | Arquivo | Origem |
|---|---|---|---|
| Segurar K | `charge` | charge.wav | Internet Archive (MMX Chargeup) |
| Charge máximo | `chargeMax` | charge-max.wav | repo de sprites |
| Tiro normal | `shoot` | shoot.wav | Internet Archive (MMX regular shot) |
| Tiro carregado | `shootCharged` | shoot-charged.wav | Internet Archive (MMX Power shot) |
| Pulo | `jump` | jump.wav | repo de sprites |
| Aterrissar | `land` | land.wav | repo de sprites |
| Dash | `dash` | dash.wav | Internet Archive (MMX Dash) |
| Grudar na parede | `wallGrab` | wall-grab.wav | Internet Archive (MMX Wall Grab) |
| Acerto em letra | `enemyHit` | enemy-hit.wav | Internet Archive (MMX Enemy hit) |

### Como trocar/estender um som

1. Coloque o arquivo em `assets/megaman/sounds/` (WAV; normalizado para mono 32 kHz 16-bit).
2. Importe no topo de `audio.ts` e adicione na chave correspondente de `SOURCES`.
3. Use `playSound("minhaChave")` onde quiser no `megaman.tsx`.

Todos os WAVs foram normalizados com:
```sh
ffmpeg -i entrada.wav -ac 1 -ar 32000 -c:a pcm_s16le saida.wav
```

## Interação com as letras

O tiro usa `document.caretPositionFromPoint` para achar o caractere sob o projétil. Se o elemento
for pequeno (≤600px de largura e ≤160px de altura), ele é arremessado com física por 4 segundos e
depois volta ao estilo original. Campos de texto (input/textarea/contenteditable) são ignorados.

## Limitações conhecidas

- Parede e escada são coisas diferentes: a parede usa wall slide (fall 84-87) + wall jump (124-128),
  como nos jogos; a sequência de escada do sheet (130-135) fica reservada para escadas, que ainda
  não existem no overlay.
- Ao encostar na parede, o sprite é alinhado pela silhueta real (bounds.json), não pela caixa
  64x56, que tem margens vazias.
- O cano da Buster é a borda dianteira da silhueta do frame atual, na altura do braço.
- A página do The Sounds Resource bloqueia download automático (403); os sons vieram do Internet
  Archive e do repositório de sprites.
- O efeito de letras mexe no DOM real da interface: é reversível, mas durante os 4 segundos o
  elemento atingido fica deslocado.
