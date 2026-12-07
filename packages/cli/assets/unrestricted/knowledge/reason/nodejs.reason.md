# Node.js — Raciocínio Crítico

## 1. QUAL O PROBLEMA CENTRAL?
Executar JavaScript no lado do servidor (ou main process Electron) com I/O assíncrono, sistema de arquivos, subprocessos. Node.js é single-threaded — I/O é rápido, CPU é gargalo.

## 2. QUAIS AS ALTERNATIVAS E TRADE-OFFS?

| Alternativa | Prós | Contras | Quando usar |
|---|---|---|---|
| Electron main process | Acesso ao sistema, janelas, tray | Um por app | Desktop apps (MakaiCode UI) |
| Node.js puro (CLI) | Leve, sem Electron | Sem UI | Scripts, servidores |
| Bun | Rápido, TS nativo, APIs modernas | Ecossistema menor | Scripts de build, dev tools |
| Python subprocess | Bibliotecas científicas, FFI | Runtime separado, overhead | Chamadas de motor C++/Rust |

**Ver**: `knowledge/nodejs/`, `knowledge/electron/`

## 3. QUE OUTRAS CATEGORIAS SE CONECTAM?
- `electron/` — porque Node.js é o main process do Electron
- `testing/` — porque código Node.js precisa de teste (Vitest)
- `errors/` — porque erros de sistema (ENOENT, EACCES) são comuns
- `performance/` — porque Node.js single-thread exige cuidado com CPU
- `reason/electron.reason.md` — conexão direta

## 4. QUAL O ANTI-PADRÃO MAIS COMUM?

**Anti-padrão**: `fs.readFileSync` no event loop
**Sintoma**: UI trava quando lê arquivo grande
**Causa**: Síncrono bloqueia o event loop do main process
**Solução**: `fs.promises.readFile` (async) ou stream

**Anti-padrão**: spawn sem timeout
**Sintoma**: "O script do motor travou e o app não responde"
**Causa**: `child_process.spawn` sem `timeout` ou `AbortController`
**Solução**: `spawn(cmd, { signal: AbortSignal.timeout(5000) })`

## 5. COMO VERIFICAR SE A IMPLEMENTAÇÃO ESTÁ CORRETA?
- [ ] `fs.readFileSync` só em inicialização? (nunca em runtime)
- [ ] `child_process.spawn` tem timeout?
- [ ] `process.on('before-quit')` limpa subprocessos?
- [ ] Erros de sistema são tratados? (ENOENT, EACCES, EPERM)
