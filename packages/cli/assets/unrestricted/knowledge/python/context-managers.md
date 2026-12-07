# Python Context Managers

## Objetivo
Documentar padrões de context managers em Python como implementados em projetos open-source reais (SQLAlchemy, FastAPI, httpx, aiofiles, CPython contextlib), para gerenciamento de recursos no MakaiCode — subprocess do motor C++, sessões, arquivos, locks.

## Conceitos-chave
- **Class-based** (SQLAlchemy/httpx): `__enter__` retorna self, `__exit__` faz cleanup. Padrão mais simples e direto.
- **State machine guard** (httpx): enum `ClientState.UNOPENED → OPENED → CLOSED` previne reuso acidental.
- **Generator-based** (CPython contextlib): `@contextmanager` transforma um generator em context manager. `yield` separa setup de teardown.
- **Async context manager** (aiofiles/FastAPI): `__aenter__` / `__aexit__` para uso com `async with`. Pode ser criado com `@asynccontextmanager`.
- **ExitStack/AsyncExitStack** (CPython contextlib): gerenciamento dinâmico de N context managers. `enter_context()` empilha `__exit__` para LIFO cleanup.
- **suppress** (CPython contextlib): silencia exceções específicas — `with suppress(FileNotFoundError): os.remove(path)`.
- **Lifespan merge** (FastAPI): context managers aninhados que combinam estados em merge hierárquico.
- **LIFO cleanup** (ExitStack): callbacks de saída executados em ordem reversa de entrada.

## Como funciona

### SQLAlchemy — Session.__enter__/__exit__ minimalista (session.py:1851)
```python
def __enter__(self: _S) -> _S:
    return self

def __exit__(self, type_: Any, value: Any, traceback: Any) -> None:
    self.close()
```

A transação real é iniciada automaticamente (autobegin) na primeira operação SQL via `SessionTransaction`. O `__exit__` só chama `close()`.

### httpx — Client com state machine guard (client.py:1275)
```python
class Client(BaseClient):
    def __enter__(self: T) -> T:
        if self._state != ClientState.UNOPENED:
            msg = {
                ClientState.OPENED: "Cannot open a client more than once.",
                ClientState.CLOSED: "Cannot reopen a client once closed.",
            }[self._state]
            raise RuntimeError(msg)
        self._state = ClientState.OPENED
        self._transport.__enter__()
        for transport in self._mounts.values():
            if transport is not None:
                transport.__enter__()
        return self

    def __exit__(self, exc_type, exc_value, traceback):
        self._state = ClientState.CLOSED
        self._transport.__exit__(exc_type, exc_value, traceback)
        for transport in self._mounts.values():
            if transport is not None:
                transport.__exit__(exc_type, exc_value, traceback)
```

Propaga `exc_type`, `exc_value`, `traceback` para sub-recursos. Com state guard.

### httpx — stream() via @contextmanager (client.py:1356)
```python
@contextmanager
def stream(self, method, url, ...):
    request = self.build_request(...)
    response = self.send(request=request, ..., stream=True)
    try:
        yield response
    finally:
        response.close()
```

### FastAPI — @asynccontextmanager para lifespan (routing.py:191)
```python
class _AsyncLiftContextManager(AbstractAsyncContextManager[_T]):
    """Wraps sync context manager for use in async with."""
    def __init__(self, cm: AbstractContextManager[_T]) -> None:
        self._cm = cm

    async def __aenter__(self) -> _T:
        return self._cm.__enter__()

    async def __aexit__(self, exc_type, exc_value, traceback):
        return self._cm.__exit__(exc_type, exc_value, traceback)

def _merge_lifespan_context(original_context, nested_context):
    @asynccontextmanager
    async def merged_lifespan(app):
        async with original_context(app) as maybe_original_state:
            async with nested_context(app) as maybe_nested_state:
                if maybe_nested_state is None and maybe_original_state is None:
                    yield None
                else:
                    yield {**(maybe_nested_state or {}), **(maybe_original_state or {})}
    return merged_lifespan
```

### aiofiles — AiofilesContextManager (base.py:42)
```python
class AiofilesContextManager(Awaitable, AbstractAsyncContextManager):
    __slots__ = ("_coro", "_obj")

    def __init__(self, coro):
        self._coro = coro
        self._obj = None

    def __await__(self):
        if self._obj is None:
            self._obj = yield from self._coro.__await__()
        return self._obj

    async def __aenter__(self):
        return await self

    async def __aexit__(self, exc_type, exc_val, exc_tb):
        await get_running_loop().run_in_executor(
            None, self._obj._file.__exit__, exc_type, exc_val, exc_tb
        )
        self._obj = None
```

Implementa **ambos** `Awaitable` e `AbstractAsyncContextManager`. `__aenter__` aguarda coroutine que abre arquivo em thread pool.

### CPython — _GeneratorContextManager (contextlib.py)
```python
class _GeneratorContextManager(
    _GeneratorContextManagerBase, AbstractContextManager, ContextDecorator,
):
    def __enter__(self):
        try:
            return next(self.gen)
        except StopIteration:
            raise RuntimeError("generator didn't yield") from None

    def __exit__(self, typ, value, traceback):
        if typ is None:
            try:
                next(self.gen)
            except StopIteration:
                return False
            raise RuntimeError("generator didn't stop")
        else:
            if value is None:
                value = typ()
            try:
                self.gen.throw(value)  # envia exceção para o generator
            except StopIteration as exc:
                return exc is not value  # suprimiu? só se StopIteration original
            except BaseException as exc:
                if exc is not value:
                    raise
                return False
            raise RuntimeError("generator didn't stop after throw()")
```

### CPython — ExitStack (contextlib.py)
```python
class _BaseExitStack:
    def __init__(self):
        self._exit_callbacks = deque()

    def enter_context(self, cm):
        _enter = _lookup_special(cm, '__enter__', _sentinel)
        _exit = _lookup_special(cm, '__exit__', _sentinel)
        result = _enter()
        self._push_exit_callback(_exit)
        return result

    def push(self, exit):
        exit_method = _lookup_special(exit, '__exit__', exit)
        self._push_exit_callback(exit_method)
        return exit

    def callback(self, callback, /, *args, **kwds):
        _exit_wrapper = self._create_cb_wrapper(callback, *args, **kwds)
        self._push_exit_callback(_exit_wrapper)
        return callback
```

### CPython — suppress (contextlib.py)
```python
class suppress(AbstractContextManager):
    def __init__(self, *exceptions):
        self._exceptions = exceptions

    def __enter__(self):
        pass

    def __exit__(self, exctype, excinst, exctb):
        if exctype is None:
            return
        if issubclass(exctype, self._exceptions):
            return True
        if issubclass(exctype, BaseExceptionGroup):
            match, rest = excinst.split(self._exceptions)
            if rest is None:
                return True
            raise rest
        return False
```

## Ideias reutilizáveis para MakaiCode

- **httpx-style state machine**: `MakaiSessionState.UNOPENED → OPENED → CLOSED` para o lifecycle do motor C++ — previne start duplicado ou uso após kill.
- **httpx delegation pattern**: `Session.__enter__` chama `subprocess.__enter__()` para iniciar o motor C++; `__exit__` chama `subprocess.terminate()` com propagação de exc_type/exc_value/traceback.
- **aiofiles executor delegation**: delegar I/O do .tex decoder para thread pool no `__aexit__`, mantendo event loop responsivo.
- **FastAPI lifespan merge**: se o MakaiCode tiver múltiplos contextos de runtime (motor + cache + IPC), merge hierarchical pattern.
- **ExitStack para N arquivos**: carregar número variável de .tex/textures com `ExitStack.enter_context()` e garantir cleanup LIFO de todos.
- **@contextmanager para sessões**: `@contextmanager` simples para `with makai_session(scene_path) as session:` — `yield session` no meio, `kill()` no `finally`.
- **suppress**: `with suppress(FileNotFoundError): os.remove(cache_path)` para cleanup idempotente de cache.

## O que NÃO se aplica

- **NÃO usar `@asynccontextmanager` se for síncrono**: usar `@contextmanager` simples — async tem overhead desnecessário.
- **NÃO se aplica a Rust**: Rust usa `Drop` trait para RAII — conceito similar mas sem necessidade de context manager explícito.
- **NÃO substituir `subprocess.run()` simples**: para comandos one-shot, `subprocess.run()` com `check=True` é mais simples que context manager.
