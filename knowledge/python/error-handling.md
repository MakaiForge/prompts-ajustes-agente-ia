# Python Error Handling Patterns

## Objetivo
Documentar padrões robustos de tratamento de erros em Python baseados em projetos open-source consolidados (requests, FastAPI, httpx), para aplicar em scripts, CLIs e ferramentas de build como o batch_compile.py do MakaiCode.

## Conceitos-chave
- **Exception hierarchy**: Python organiza erros em árvore — `BaseException` → `Exception` → subclasses específicas. Capturar genérico demais mascara bugs; capturar específico demais exige muitos blocos.
- **requests.exceptions hierarchy**: `RequestException` → `ConnectionError`, `HTTPError`, `Timeout`, `JSONDecodeError`. O padrão de herança permite retry em categorias amplas e tratamento específico em subclasses.
- **Custom exceptions**: definir `class MakaiError(Exception)` para erros do domínio MakaiCode, permitindo que callers catch `MakaiError` sem capturar erros de bibliotecas externas.
- **`raise from`**: `raise CustomError(...) from original_error` preserva a traceback original para debugging.
- **`try/except/else/finally`**: `else` executa só quando NÃO houve exceção (ideal para código de sucesso); `finally` executa sempre (ideal para cleanup de recursos).
- **`logging.exception()`**: registra traceback completo no nível ERROR dentro de um `except`. Melhor que `print(e)` para produção.
- **`contextlib.suppress()`**: suprime exceções específicas sem bloco `try/except` verboso. Útil para cleanup idempotente.
- **`ExceptionGroup`** (Python 3.11+): agrupa múltiplas exceções de operations paralelas em uma única exceção tratável.
- **`sys.exc_info()`**: acesso programático à exceção corrente (type, value, traceback) sem re-raise.
- **`traceback.print_exc()`**: imprime traceback formatado para stderr durante debugging.

## Como funciona

### Padrão requests (captura hierárquica):
```python
import requests
from requests.exceptions import RequestException, ConnectionError, Timeout, HTTPError

try:
    r = requests.get(url, timeout=10)
    r.raise_for_status()
except Timeout:
    logger.warning("Request timed out for %s", url)
except ConnectionError:
    logger.error("Connection failed for %s", url)
except HTTPError as e:
    logger.error("HTTP %d for %s", e.response.status_code, url)
except RequestException as e:
    logger.error("Request failed for %s: %s", url, e)
```

### Padrão MakaiCode (custom exceptions + logging):
```python
import logging
import sys

logger = logging.getLogger(__name__)

class MakaiError(Exception):
    """Base exception for all MakaiCode operations."""

class RenderError(MakaiError):
    """Error during shader compilation or rendering."""

class SceneError(MakaiError):
    """Error parsing or loading scene JSON."""

def load_scene(path: str) -> dict:
    try:
        with open(path, "rb") as f:
            data = f.read()
    except OSError as e:
        raise SceneError(f"Cannot read scene file: {path}") from e
    try:
        return json.loads(data)
    except json.JSONDecodeError as e:
        raise SceneError(f"Invalid JSON in scene file: {path}") from e
```

### Padrão cleanup com context managers:
```python
from contextlib import suppress

# Suppression idempotente (ex: fechar ficheiro que pode já estar fechado)
with suppress(OSError):
    os.remove(temp_file)

# Cleanup garantido com finally
resource = acquire_resource()
try:
    process(resource)
finally:
    release_resource(resource)
```

### Pattern de retry com backoff:
```python
import time

def retry(func, max_retries=3, base_delay=1.0):
    for attempt in range(max_retries):
        try:
            return func()
        except (ConnectionError, Timeout) as e:
            if attempt == max_retries - 1:
                raise
            delay = base_delay * (2 ** attempt)
            logger.warning("Retry %d/%d after %s: %s", attempt + 1, max_retries, delay, e)
            time.sleep(delay)
```

## Ideias reutilizáveis para MakaiCode

- **Hierarchical custom exceptions**: `MakaiError` → `RenderError`, `SceneError`, `RuntimeError` permite que callers catch níveis de granularidade diferentes no batch_compile.py.
- **Error chaining com `raise ... from`**: essencial quando Python chama o motor C++ (subprocess) — o erro do subprocess pode ser wrapped com contexto MakaiCode.
- **`logging.exception()` em vez de print**: o batch_compile.py deve usar logging para gerar relatórios de erro estruturados em vez de output solto no terminal.
- **Context managers para subprocess**: usar `subprocess.run()` com `check=True` e `try/except CalledProcessError` padrão do Python para chamar o motor C++.
- **Retry with backoff**: quando o motor C++ falha por race condition (ex: device lost crash), retry automático com backoff exponencial aumenta robustez.
- **`ExceptionGroup`** (Python 3.11+): quando compilar múltiplos shaders em batch, agrupar todos os erros de uma vez em vez de fail-fast permite reportar todos os erros num único report (já é o comportamento alvo do batch compile).
- **`traceback.print_exc()`**: útil no modo verbose do MakaiCode CLI para debugging de crashes no motor C++.

## O que NÃO se aplica

- **NÃO se aplica a Rust**: MakaiCode motor usa Rust com `Result<T, E>` — padrões de exceção Python não se aplicam ao código Rust.
- **NÃO se aplica a JavaScript/TypeScript**: a UI Electron usa try/catch do V8, não padrões Python.
- **NÃO se aplica a C++**: o motor usa exceptions C++ (ou `std::expected` em futuras versões).
- **NÃO documentar padrões de tratamento de erro de IA/GPGPU**: focus em Python application patterns, não em erros de runtime de shaders.