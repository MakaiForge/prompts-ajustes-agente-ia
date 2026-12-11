# Node.js Module Patterns

## Objetivo
Padrões de módulos e utilitários em Node.js para scripts e ferramentas do ecossistema MakaiCode.

## Conceitos-chave
- ESM (`import`/`export`) como padrão
- CommonJS (`require`/`module.exports`) — legado, evitar
- Module resolution com `node_modules`
- Path operations com `path` module (cross-platform)
- File system operations com `fs/promises`
- Process management com `child_process`
- Environment variables com `process.env`

## Como funciona
1. Scripts no MakaiCode (batch_compile.py, build tools) rodam em Node.js
2. Usar `path.join()` para paths cross-platform (Linux, Windows, Mac)
3. `fs/promises` para I/O async — nunca bloquear o event loop
4. `child_process` para executar comandos externos (cargo, make, etc.)

### Exemplo de execução de comando
```ts
import { exec } from 'child_process'
import { promisify } from 'util'

const execAsync = promisify(exec)
const { stdout, stderr } = await execAsync('cargo build --release')
```

## Ideias reutilizáveis
- Sempre usar ESM — evitar CommonJS em novos códigos
- `path.join()` para qualquer manipulação de path — nunca concatenar strings direto
- `fs/promises` para I/O async — `await` antes de cada operação de file
- Wrap child_process em promisified utilities para uso com async/await

## O que NÃO se aplica
- Não usar `sync` versions of fs methods no main thread (bloqueia event loop)
- Não usar `__dirname` em ESM — usar `import.meta.url` para resolver paths
- Não hardcar paths do sistema — usar `os.homedir()`, `os.tmpdir()`, etc.