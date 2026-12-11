# Electron Performance for Wallpaper Engine

## Objetivo
Otimizar a performance da aplicação Electron para o MakaiCode Wallpaper Engine, minimizando uso de memória e maximizando responsividade.

## Conceitos-chave
- ASAR packing — empacotamento de assets com `electron-builder` para reduzir tempo de startup.
- Lazy-loading — carregar módulos pesados sob demanda, não na inicialização.
- `process.memoryUsage()` — monitorar consumo de memória do processo.
- GPU texture management — liberar texturas quando não são mais necessárias.
- Vazamento de listeners — limpar event listeners no `beforeunload` para evitar crescimento de memória.
- IPC batching — agrupar múltiplas chamadas IPC em uma única invocação.
- `SharedArrayBuffer` — transferência eficiente de dados binários grandes sem serialização.
- `webgl` — renderização GPU no renderer para previews.
- `offscreen canvas` — renderização em segundo plano sem bloquear a UI.
- `webContents.send()` — uso consciente para evitar sobrecarga de IPC.

## Como funciona
Na inicialização, usar `electron-builder` com ASAR packing para reduzir o tempo de startup. Lazy-load módulos pesados apenas quando necessários. Monitorar memória com `process.memoryUsage()` e liberar GPU textures quando o wallpaper é trocado ou a janela é fechada. Implementar limpeza de event listeners no evento `beforeunload` da janela. Para comunicação IPC, agrupar múltiplas chamadas em batch quando possível; usar `SharedArrayBuffer` para dados binários volumosos (frames de vídeo, texturas). Na estratégia de rendering, o Renderer (Electron) cuida apenas da UI, enquanto a renderização pesada acontece no binary Rust via IPC. Usar `webContents.send()` com consciência de volume — se alto, bater para batch. Preferir `ipcRenderer.invoke()` para padrões request/response.

## Ideias reutilizáveis para MakaiCode
- Renderer (Electron) apenas para UI — toda renderização pesada no binary Rust via IPC.
- Batch de atualizações de estado via `webContents.send()` para reduzir tráfego IPC.
- `SharedArrayBuffer` para transferir frames de vídeo entre Main e Renderer sem overhead de serialização.
- `ipcRenderer.invoke()` para request/response (configurações, status); `send` para stream de altas frequências.
- Lazy-load de módulos de wallpaper (shaders, texturas) apenas quando o usuário navega para a aba correspondente.
- Liberar GPU resources em `beforeunload` para evitar memory leaks entre sessões.

## O que NÃO se aplica
- Aplicações sem requisitos de performance crítica (sem rendering de wallpaper em tempo real).
- Apps sem GPU rendering (não há necessidade de `webgl` ou `offscreen canvas`).
- Comunicação IPC de baixa frequência onde batching não traz benefício.