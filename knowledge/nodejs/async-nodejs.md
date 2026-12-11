# Node.js Assíncrono

## Objetivo
Entender o event loop, async/await, streams e patterns de concorrência no Node.js — essencial para o main process do Electron.

## Conceitos-chave
- **Event Loop**: Node.js é single-thread. I/O assíncrono delega para libuv (thread pool do C). O loop processa: timers → I/O callbacks → idle → poll → check → close
- **`fs.readFileSync` bloqueia**: qualquer função Sync trava o event loop inteiro — a UI Electron para de responder
- **`fs.promises`** (async): delega para libuv, não bloqueia. Usar `await fs.promises.readFile`
- **`child_process.spawn` sem timeout**: processo filho pode travar para sempre — sempre usar `AbortSignal.timeout(5000)`
- **`process.on('exit')`**: não limpa async — usar `before-quit` no Electron para cleanup
- **Stream**: `fs.createReadStream` para arquivos grandes (evita carregar tudo em memória)
- **EventEmitter memory leak**: mais de 10 listeners num evento emite warning. Sempre remover listeners no cleanup

## Como funciona
1. **Async/await**: `const data = await fs.promises.readFile(path, 'utf8')` — não bloqueia
2. **Promise.all**: executar múltiplas I/O em paralelo: `await Promise.all([readFile(a), readFile(b)])`
3. **setTimeout zero**: `setTimeout(() => {}, 0)` — adia execução para o próximo tick do event loop
4. **AbortController**: `const ac = new AbortController(); spawn(cmd, { signal: ac.signal })` — timeout manual
5. **Stream pipeline**: `pipeline(readStream, transform, writeStream, (err) => ...)` — backpressure automática
6. **worker_threads**: para tarefas CPU-bound (não I/O) — processamento paralelo real (mas Electron já usa multi-process)

## Ideias reutilizáveis para MakaiCode
- Substituir `readFileSync` no service wallpaper por `fs.promises.readFile`
- Garantir que `child_process.spawn` do motor C++/Rust sempre tenha `AbortSignal.timeout(10000)`
- Limpar `ipcMain.handle` no `session.on('will-quit')` — evitar memory leak
- Usar `pipeline` para ler `.tex` em chunk (arquivos >100MB)
- `await Promise.all` para carregar configurações em paralelo na inicialização

## O que NÃO se aplica
- `worker_threads` não é necessário para I/O (event loop já é eficiente)
- CPU-bound puro (criptografia, compressão) deve ir para worker thread ou subprocesso
- Stream não substitui `readFile` para arquivos <1MB (overhead desnecessário)
