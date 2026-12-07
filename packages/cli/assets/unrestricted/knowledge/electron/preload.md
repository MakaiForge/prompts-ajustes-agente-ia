# Preload Script Patterns

## Objetivo
Definir padrões para scripts de preload que bridgeiam a comunicação segura entre o Main Process e o Renderer Process no Electron.

## Conceitos-chave
- `contextBridge.exposeInMainWorld` — expõe API tipada ao renderer em contexto isolado
- `ipcRenderer` — módulo Electron para comunicação IPC (disponível apenas no preload)
- Contexto isolado — o preload roda em ambiente separado do renderer, impedindo acesso direto ao Node.js
- Tipagem — interfaces TypeScript declaradas em `preload.d.ts` para segurança completa
- `invoke` vs `send` — `invoke` para request/response, `send` para eventos unidirecionais
- Limpeza de listeners — remover listeners no fechamento da janela para evitar vazamento de memória
- Validação de dados — validar toda entrada do renderer antes de repassar ao Main

## Como funciona
O script de preload é injetado antes do renderer carregar. Ele importa `contextBridge` e `ipcRenderer` do Electron, define funções tipadas que envolvem chamadas IPC e as expõe via `contextBridge.exposeInMainWorld`. O renderer acessa essas funções pela `window` global (ex: `window.makaicode.invoke(...)`). Os tipos são declarados em um arquivo `preload.d.ts` com `declare global` para estender a interface `Window`. Ao fechar a janela, todos os listeners de IPC são removidos via `ipcRenderer.removeAllListeners`.

## Ideias reutilizáveis para MakaiCode
- Namespace `makaicode` para toda a API exposta: `window.makaicode.invoke(...)`.
- Métodos específicos: `wallpaper.load`, `wallpaper.set`, `wallpaper.list`, `settings.get`, `settings.set`, `display.getInfo`, `playlist.get`, `workshop.get`.
- Tipos de retorno consistentes: sempre retornar `Promise<T>` para invocations, usar callbacks tipados para eventos.
- Usar Zod para validar dados do renderer no preload antes de encaminhar ao Main.
- Limpar todos os listeners no evento `beforeunload` da janela.

## O que NÃO se aplica
- Expor módulos Node.js nativos (`require`, `fs`, `path`) diretamente ao renderer.
- Passar `process.env` ou qualquer variável de ambiente sem allowlist explícita.
- Usar `ipcRenderer` fora do contexto do preload (no renderer).