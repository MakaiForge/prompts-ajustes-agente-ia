# Template: Novo Serviço Electron (Main Process)

## Estrutura

```typescript
import { ipcMain, BrowserWindow } from 'electron'

export class NomeService {
  private win: BrowserWindow

  constructor(win: BrowserWindow) {
    this.win = win
  }

  registerIpcHandlers(): void {
    ipcMain.handle('nome:acao', async (_event, args: unknown) => {
      try {
        const resultado = await this.fazerAlgo(args)
        return { success: true, data: resultado }
      } catch (err) {
        return { success: false, error: (err as Error).message }
      }
    })
  }

  private async fazerAlgo(args: unknown): Promise<unknown> {
    return args
  }

  cleanup(): void {
    ipcMain.removeHandler('nome:acao')
  }
}
```

## Convenções MakaiCode UI
- Serviço recebe `BrowserWindow` no construtor
- `registerIpcHandlers()` chamado no startup
- `cleanup()` chamado no `will-quit`
- IPC handlers nomeados `dominio:acao` (ex: `wallpaper:apply`, `display:list`)
- Sempre retornar `{ success, data }` ou `{ success, error }` (nunca throw no IPC)
- `private` para métodos internos

## Checklist
- [ ] `cleanup()` remove todos os handlers registrados
- [ ] IPC handler trata erro (não deixa exception vazar)
- [ ] Registrado no serviço principal (`main.ts` ou `services/index.ts`)
- [ ] Tipo do args validado (Zod ou interface)

## Ideias reutilizáveis para MakaiCode
Para criar novo serviço, copie este template, registre em `main.ts` e adicione o router tRPC correspondente em `trpc/`.

## O que NÃO se aplica
- Serviços que não expõem IPC (puramente internos) não precisam de `registerIpcHandlers`
- Listeners de eventos (não IPC) — usar `EventEmitter` pattern diferente
