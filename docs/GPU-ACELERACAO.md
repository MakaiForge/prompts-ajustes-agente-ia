# GPU / aceleração no Electron (Makai Coder)

## Conclusão

Todas as versões do Electron têm GPU (é o Chromium embaixo). Nesta máquina o GL
**inicializa normalmente**: ANGLE sobre OpenGL com a NVIDIA RTX 3060, WebGL 2.0,
composição e rasterização aceleradas funcionando tanto em **X11** quanto em
**Wayland**.

O que desligava a GPU era só o flag `--disable-gpu` passado no launch. O
`abrir-makai.sh` foi ajustado para não desligar a GPU por padrão.

## Evidência

Sonda com uma janela real (`BrowserWindow` + canvas WebGL), Electron 44.9.1:

| Configuração | gpu_compositing | webgl | rasterization |
|---|---|---|---|
| X11 sem flags | enabled | enabled | enabled |
| Wayland sem flags | enabled | enabled | enabled |
| X11 `--ignore-gpu-blocklist` | enabled | enabled | enabled |
| Wayland `--ignore-gpu-blocklist` | enabled | enabled | enabled |
| X11 `--disable-gpu` | disabled_software | disabled | disabled_software |

Renderer WebGL reportado:

- X11: `ANGLE (NVIDIA Corporation, NVIDIA GeForce RTX 3060/PCIe/SSE2, OpenGL 4.5.0)`
- Wayland: `ANGLE (NVIDIA Corporation, NVIDIA GeForce RTX 3060/PCIe/SSE2, OpenGL ES 3.2)`

`FEATURE_STATUS` com GPU ativa: `2d_canvas/gpu_compositing/opengl/rasterization = enabled`,
`vulkan = disabled_off` (Vulkan continua desligado, mas isso não impede a aceleração
via OpenGL).

## Por que a sonda antiga mostrava `gl=none, angle=none`

A sonda anterior (`app.getGPUInfo('basic')` logo em `whenReady`, sem janela) roda antes
de o contexto GL ser criado. O GPU process ainda não inicializou o GL, então reporta
`(gl=none, angle=none)` e `initializationTime = 0`. Isso não significa "sem GPU": com
uma janela real o GL sobe e o WebGL funciona. Não é limitação de versão do Electron
nem do driver.

Observação: o processo do app em execução quando isso foi investigado usava
`--use-gl=disabled` (efeito de `--disable-gpu`).

## Mudança no `abrir-makai.sh`

- GPU acelerada por padrão (sem `--disable-gpu`) em X11 e Wayland.
- `MAKAI_DISABLE_GPU=1` força o modo antigo (CPU).
- `MAKAI_OZONE_PLATFORM=x11` força X11 (padrão: `wayland`).

```
MAKAI_DISABLE_GPU=1 ./abrir-makai.sh      # rasterização na CPU
MAKAI_OZONE_PLATFORM=x11 ./abrir-makai.sh # forçar X11
```

## Aplicação

A instância em execução durante a investigação ainda estava com `--disable-gpu`
(confirmado via CDP: `no-webgl`). Como este agente roda dentro dela (opencode-pty
spawnado pelo Electron), reiniciá-la encerraria a própria sessão: reinicie o app com
o script atualizado quando for conveniente.

## Relação com a otimização do Matrix

A otimização do Matrix (canvas + worker, ver `docs/OTIMIZACOES.md` item 10) vale
independentemente da GPU: ela reduz custo de CPU no main thread. Com a GPU ativa, o
ganho de composição é adicional.
