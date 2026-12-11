# Electron Main vs Renderer

## Objetivo
Entender a diferença entre Main Process e Renderer Process no Electron e como eles interagem no MakaiCode Wallpaper Engine.

## Conceitos-chave
- **Main Process**: ambiente Node.js com acesso completo ao filesystem, capacidade de spawnar processos filhos (Python, Rust CLI), gerencia janelas, tray e eventos do sistema, roteia IPC.
- **Renderer Process**: ambiente de navegador (Chromium), sem Node.js por padrão, renderiza UI via React, usa tRPC client para chamadas ao Main, gerencia estado via Jotai.
- **Preload Script**: roda em contexto isolado antes do renderer carregar, expõe API segura via contextBridge, nunca expõe `require` ou `process.env` brutos.

## Como funciona
O Main Process inicializa a aplicação, cria a janela principal com `BrowserWindow`, configura o `webPreferences` com `contextIsolation: true` e `preload` apontando para o script de preload. Ele registra os roteadores tRPC que expõem os métodos disponíveis (wallpaper, settings, displays). O Renderer Process carrega a UI React, instancia o cliente tRPC que se comunica com o Main via preload bridge. O Preload Script intercepta as chamadas e as encaminha com segurança entre os dois processos.

## Ideias reutilizáveis para MakaiCode
- Manter o Main Process leve — só orquestração, I/O e IPC. Nunca bloquear com operações pesadas (usar worker threads).
- Usar janela hidden do Electron para comunicação com o binary Rust (IPC bidirecional sem UI visível).
- Janelas preview transparentes e sem frame (390×230) para cada monitor, renderizando thumbnails de wallpapers.
- Separar estado da UI (Jotai no Renderer) do estado do sistema (Main Process) — sincronizar via tRPC.

## O que NÃO se aplica
- Aplicações web tradicionais sem IPC entre processos.
- Aplicações mobile (não há Electron em iOS/Android).
- Comunicação direta entre processos do sistema operacional sem o middleware Electron.