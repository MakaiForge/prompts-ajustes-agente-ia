## Objetivo

Documentar padrões de erro comuns em Electron (ContextBridge, WebContents, IPC Handlers, Preload) para diagnóstico rápido e resolução consistente.

## Conceitos-chave

- **ContextBridge TypeError**: Exposição de tipos não serializáveis (funções, Symbols) via context bridge — apenas objetos planos, strings, números e arrays devem ser expostos; nunca `window.require` ou `process`.
- **WebContents Not Found**: BrowserWindow fechado mas código tenta enviar para ele — verificar `webContents.isDestroy()` antes de usar, limpar listeners IPC no evento de fechamento.
- **IPC Handler Timeout**: Handler do main process que trava ou nunca responde — adicionar timeout a todo `ipcRenderer.invoke()`, garantir que o main process sempre responda (mesmo com erro).
- **Module Not Found (Preload)**: Caminho de preload incorreto ou `contextIsolation` ausente — definir `contextIsolation: true` e corrigir o caminho do preload em `webPreferences`.

## Como funciona

Cada erro segue o modelo de 4 etapas: Causa → Diagnóstico → Fix → Evitar. O diagnóstico prioriza verificações declarativas (`isDestroy()`, `webPreferences`, `dir()` do objeto exposto) antes de tentar correções. A prevenção estabelece regras rígidas sobre o que pode ser exposto pelo context bridge e como gerenciar o ciclo de vida de BrowserWindows.

## Ideias reutilizáveis para MakaiCode

Aplicar este formato de 4 etapas para documentar erros do tRPC router do MakaiCode (queries e mutations que falham no main/renderer boundary), erros de persistência com `electron-store`, e falhas no sistema de bootstrap de configuração. Criar `errors/electron-makai.md` específico para o MakaiCode.

## O que NÃO se aplica

Debugging de aplicativos Electron que não são o MakaiCode, problemas de renderização CSS/React que não envolvem IPC, falhas de build do Vite/Forge que são erros de ferramenta e não de runtime, e problemas de compatibilidade de versões do Electron que não afetam o MakaiCode diretamente.