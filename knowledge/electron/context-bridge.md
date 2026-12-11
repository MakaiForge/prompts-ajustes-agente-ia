# Context Bridge Deep Dive

## Objetivo
Explorar o padrão `contextBridge` para expor APIs seguras do Main Process ao Renderer Process no Electron.

## Conceitos-chave
- `contextIsolation` — impede que o renderer acesse Node.js diretamente.
- `contextBridge.exposeInMainWorld` — única API segura para expor funções ao renderer.
- API superfície tipada — expor apenas funções tipadas, nunca objetos completos do Electron.
- `ipcRenderer` — acessível apenas no preload, nunca exposto diretamente ao renderer.
- Validação de dados — todo dado do renderer deve ser validado antes de processar.
- Zod / schema validation — usar para validação de entrada no preload.

## Como funciona
No preload script, importar `contextBridge` e `ipcRenderer` do Electron. Expor um objeto tipado via `contextBridge.exposeInMainWorld('namespace', { ... })` com métodos que internalmente chamam `ipcRenderer.invoke`, `ipcRenderer.send`, `ipcRenderer.on` e `ipcRenderer.removeListener`. No renderer, acessar via `window.namespace.metodo(...)`. Exemplo: `window.makaicode.invoke('wallpaper:load', path)` ou `window.makaicode.on('wallpaper:changed', callback)`. Regras: apenas funções tipadas expostas, nunca `ipcRenderer` diretamente, nunca `require`/`process`/`Buffer`, validar todos os dados do renderer, usar Zod para schema validation.

## Ideias reutilizáveis para MakaiCode
- Namespace `makaicode` para toda comunicação: `window.makaicode.invoke`, `window.makaicode.on`, `window.makaicode.send`.
- Métodos expostos: `wallpaper.load`, `wallpaper.set`, `wallpaper.list`, `settings.get`, `settings.set`, `display.getInfo`, `playlist.get`, `workshop.get`.
- Validação com Zod schemas para cada método antes de encaminhar ao Main Process.
- Usar `off` para remover listeners explicitamente quando o componente React é desmontado.
- Tipar o namespace no `preload.d.ts` com `declare global` para full type safety no renderer.

## O que NÃO se aplica
- Acesso direto a `ipcRenderer` no renderer (viola contextIsolation).
- Expor objetos completos do Electron (`ipcRenderer`, `app`, `shell`) sem wrapper.
- Comunicação entre renderer e processos de sistema sem o contextBridge como intermediário.