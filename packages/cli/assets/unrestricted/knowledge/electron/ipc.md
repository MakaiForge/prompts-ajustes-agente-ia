# Electron IPC Patterns

## Objetivo
Padrões de comunicação entre os processos Main e Renderer no Electron usando tRPC e IPC nativo.

## Conceitos-chave
- `ipcRenderer.invoke` — chamada assíncrona com retorno de resultado
- `ipcRenderer.send` — fire-and-forget sem resposta
- `ipcRenderer.on` — listener de eventos do Main
- `webContents.send` — envio do Main para um Renderer específico
- tRPC router — API tipada no lado do Main
- tRPC subscription — broadcast de eventos do Main para Renderers
- Try/catch em chamadas IPC — tratamento de erros
- Timeout handler — evitar chamadas travadas
- SharedArrayBuffer — transferência eficiente de dados binários grandes

## Como funciona
- **Renderer → Main**: usar `ipcRenderer.invoke('method', ...args)` quando se espera um resultado; usar `ipcRenderer.send('channel', ...args)` para notificações sem retorno; usar `ipcRenderer.on('channel', handler)` para escutar eventos.
- **Main → Renderer**: usar `webContents.send('channel', ...args)` para enviar a uma janela específica; usar tRPC subscription para broadcast.
- **Setup tRPC**: definir router com procedimentos assíncronos (wallpaper, settings, displays) no processo Main; expor via preload.
- **Error Handling**: envolver chamadas IPC em try/catch; implementar timeout para chamadas que demoram; usar valores fallback para chamadas falhas; serializar erros sem referências circulares.
- **Performance**: agrupar múltiplas chamadas IPC quando possível; usar `invoke` (não `send`) quando precisa de resultado; evitar enviar objetos grandes pelo IPC com frequência; usar `SharedArrayBuffer` para dados binários volumosos.

## Ideias reutilizáveis para MakaiCode
- Usar `invoke` para request/response entre UI e Rust binary (ex: carregar wallpaper, obter configurações).
- Agrupar atualizações de estado em batch para reduzir tráfego IPC.
- Implementar timeout handler genérico para todas as chamadas IPC ao Rust.
- Usar `SharedArrayBuffer` para transferir frames de vídeo entre processos sem serialização.
- Definir sub-routers tRPC por domínio (wallpaper, settings, display, playlists) para organizar a API.

## O que NÃO se aplica
- Comunicação entre processos do sistema operacional (não se aplica a IPC do Electron).
- Chamadas HTTP/REST entre serviços externos.
- Integração direta entre renderer e módulos Node.js sem contextBridge.