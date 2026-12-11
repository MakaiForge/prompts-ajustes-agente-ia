# Electron — Raciocínio Crítico

## 1. QUAL O PROBLEMA CENTRAL?
Comunicação entre processos (main ↔ renderer) com segurança, performance e tipagem. Dois processos isolados (Node.js + Chromium) precisam trocar dados sem expor o sistema a ataques ou deadlocks.

## 2. QUAIS AS ALTERNATIVAS E TRADE-OFFS?

| Alternativa | Prós | Contras | Quando usar |
|---|---|---|---|
| tRPC + IPC (electron-trpc) | Tipagem forte, queries/mutations/subscriptions, React Query integrado | Complexidade de setup, bundle maior | Aplicações com estado compartilhado complexo |
| contextBridge direto | Simples, sem dependências | Sem tipagem automática, propenso a erros | Comandos simples (maximize, open external) |
| IPC sinfónico (ipcMain/ipcRenderer) | Controle total, baixo overhead | Boilerplate manual, tipagem manual | Operações de baixa latência |
| Electron Forge + Vite | Build, packaging, atualizações integrados | Config complexa, vendor lock-in | Novos projetos |

**Ver**: `knowledge/electron/ipc.md`, `knowledge/electron/main-renderer.md`, `knowledge/electron/preload.md`

## 3. QUE OUTRAS CATEGORIAS SE CONECTAM?
- `security/` — porque cada canal IPC é uma superfície de ataque (ver `electron/security.md`)
- `testing/` — porque IPC precisa de mock nos testes (ver `testing/`)
- `architecture/` — porque a escolha IPC define os limites dos módulos
- `react/` — porque o renderer é React, e hooks como `useQuery` integram com IPC
- `reason/python.reason.md` — porque o main process frequentemente chama scripts Python via subprocess
- `wallpaper-engine/` — porque o motor C++/Rust é gerenciado pelo main process

## 4. QUAL O ANTI-PADRÃO MAIS COMUM?

**Anti-padrão**: `disable-gpu` + `no-sandbox` no entry point
**Sintoma**: UI lenta, animações travadas, segurança comprometida
**Causa**: Cópia cega de configs de exemplo sem entender o impacto
**Solução**: Ativar GPU (`app.disableHardwareAcceleration()` só se necessário), usar sandbox (`app.enableSandbox()`)

**Anti-padrão**: Dados hardcoded no lugar de IPC
**Sintoma**: `DisplaysPopup` com 2 monitores fixos em vez de buscar via tRPC
**Causa**: Preguiça de criar rota tRPC, pressa no desenvolvimento
**Solução**: Criar procedure tRPC `display.list` e usar `useQuery()`

**Anti-padrão**: Subscription sem cleanup
**Sintoma**: Memory leak ao navegar entre páginas
**Causa**: `trpc.X.useSubscription()` chamado fora de `useEffect`
**Solução**: React Query + `useSubscription` dentro de hook com cleanup

## 5. COMO VERIFICAR SE A IMPLEMENTAÇÃO ESTÁ CORRETA?
- [ ] `app.commandLine` tem flags de segurança? (`grep -r "no-sandbox\|disable-gpu" main/`)
- [ ] Cada subscription tRPC tem cleanup (`useEffect` return)?
- [ ] `contextBridge` expõe o mínimo necessário? (ver preload.ts)
- [ ] Dead code? (`grep -r "import.*tray-startup"` deve achar usos)
- [ ] `win.restore()` antes de `win.maximize()`?
