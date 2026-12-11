# Asyncio em Python

## Objetivo
Executar operações assíncronas no Python usando asyncio para IPC, gestão de subprocessos e tratamento de timeouts no ecossistema MakaiCode.

## Conceitos-chave
- Event loop: loop de execução single-threaded para tarefas assíncronas
- Coroutines: funções definidas com `async def`
- Tasks: coroutines escalonadas no event loop
- Futures: resultado eventual de uma operação assíncrona
- Timeouts: `asyncio.wait_for` para limitar tempo de execução
- Subprocessos assíncronos: `asyncio.create_subprocess_exec`

## Como funciona
```python
import asyncio

class MakaiIPC:
    def __init__(self):
        self._reader: asyncio.StreamReader | None = None
        self._writer: asyncio.StreamWriter | None = None

    async def start(self):
        self._reader, self._writer = await asyncio.open_connection(
            host='127.0.0.1', port=8765
        )

    async def call(self, method: str, params: dict) -> dict:
        self._writer.write(json.dumps({'method': method, 'params': params}).encode())
        await self._writer.drain()
        response = await self._reader.readline()
        return json.loads(response.decode())

    async def close(self):
        if self._writer:
            self._writer.close()
            await self._writer.wait_closed()

try:
    result = await asyncio.wait_for(ipc.call(method, params), timeout=5.0)
except asyncio.TimeoutError:
    logger.warning(f"IPC timeout for {method}")
    result = fallback_value

proc = await asyncio.create_subprocess_exec(
    'python3', ['server.py', '--stdio'],
    stdin=asyncio.subprocess.PIPE,
    stdout=asyncio.subprocess.PIPE,
)
```

## Ideias reutilizáveis para MakaiCode
- IPC client assíncrono (MakaiIPC) para comunicação entre renderer e servidor Python sem bloquear a UI.
- Timeout obrigatório em todas as chamadas RPC para evitar hangs na interface.
- Gerenciar o servidor Python como subprocesso assíncrono no processo main do Electron.

## O que NÃO se aplica
- Tarefas CPU-bound (usar `multiprocessing` em vez de `asyncio`).
- Blocking I/O que não possui API assíncrona equivalente — nesse caso usar `run_in_executor`.