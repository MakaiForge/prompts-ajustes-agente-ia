# Python-C Interop: FFI Patterns with ctypes and cffi

## Objetivo
Documentar padrões de comunicação Python ↔ C usando ctypes e cffi, para integrar o motor C++ do MakaiCode com scripts Python (CLI, batch compile, IPC).

## Conceitos-chave
- **ctypes**: módulo stdlib Python para chamar funções em bibliotecas compartilhadas (.so/.dll). Carrega C libraries dinamicamente sem compilação prévia.
- **cffi**: pacote externo (`pip install cffi`) para FFI mais performático que ctypes. Suporta interface em modo `ABI` (ctypes-like) e modo `API` (compilação C inline).
- **CDLL**: carrega biblioteca com convenção de chamada C padrão. Funções usam `argtypes` e `restype` para tipagem.
- **`argtypes`**: tupla de tipos ctypes que define os argumentos esperados. Atribuição incorreta causa segfault silencioso.
- **`restype`**: tipo de retorno da função C. Padrão é `c_int`; funções que retornam ponteiros precisam de `restype = POINTER(...)`.
- **Structs**: `ctypes.Structure` com `_fields_` para representar structs C em Python. Essencial para passar dados estruturados ao motor C++.
- **`byref()`**: passa argumentos por referência (ponteiro). Equivalente a `&var` em C.
- **`POINTER()`**: tipo ponteiro ctypes. `POINTER(c_char)` = `char*`, `POINTER(c_uint8)` = `uint8_t*`.
- **`create_string_buffer()`**: cria buffer de caracteres mutável (equivalente a `char[]` em C). Útil para strings de output de C.
- **`CFUNCTYPE`**: cria tipos de função callback para passar funções Python como callbacks para C.
- **`LibraryLoader`**: padrão usado pelo próprio ctypes para carregar bibliotecas dinamicamente (`cdll.LoadLibrary`).
- **`_check_size()`**: validação interna do ctypes que verifica `sizeof(ctypes_type) == struct.calcsize(typecode)`. Prevents silently broken layouts.
- **`memmove` / `memset`**: funções C essenciais expostas por ctypes para manipulação de memória em buffers.

## Como funciona

### Carregando e chamando uma library:
```python
from ctypes import CDLL, c_int, c_char_p, POINTER, byref

lib = CDLL("./libmakai.so")

# Definir tipos
lib.makai_render.argtypes = [c_char_p, c_int, POINTER(c_int)]
lib.makai_render.restype = c_int

# Chamar
width = c_int(0)
result = lib.makai_render(b"scene.json", 1, byref(width))
if result != 0:
    raise RuntimeError(f"Render failed with code {result}")
```

### Passando Struct C para Python:
```python
from ctypes import Structure, c_uint32, c_char, POINTER

class TextureHeader(Structure):
    _fields_ = [
        ("width", c_uint32),
        ("height", c_uint32),
        ("format", c_uint32),
        ("data_size", c_uint32),
    ]

lib.makai_get_texture_header.argtypes = [c_int, POINTER(TextureHeader)]
lib.makai_get_texture_header.restype = c_int

header = TextureHeader()
lib.makai_get_texture_header(texture_id, byref(header))
```

### Callback C → Python:
```python
from ctypes import CFUNCTYPE, c_int, c_void_p

UPDATE_CALLBACK = CFUNCTYPE(None, c_int, c_void_p)

def on_progress(percent: int, user_data: c_void_p) -> None:
    print(f"Progress: {percent}%")

cb = UPDATE_CALLBACK(on_progress)
lib.makai_set_progress_callback(cb)
```

### Padrão MakaiCode (Python CLI → C++ Motor):
```python
import subprocess
import logging

logger = logging.getLogger(__name__)

def run_motor(args: list[str]) -> int:
    try:
        result = subprocess.run(
            [MOTOR_BINARY] + args,
            capture_output=True,
            text=True,
            timeout=300,
            check=True,
        )
        logger.info("Motor output: %s", result.stdout)
        return 0
    except subprocess.CalledProcessError as e:
        logger.error("Motor exited with code %d: %s", e.returncode, e.stderr)
        raise RenderError(f"Motor failed: {e.stderr}") from e
    except subprocess.TimeoutExpired as e:
        logger.error("Motor timed out after %ds", e.timeout)
        raise RenderError("Motor timed out") from e
    except FileNotFoundError as e:
        logger.error("Motor binary not found: %s", MOTOR_BINARY)
        raise SceneError(f"Motor binary missing: {MOTOR_BINARY}") from e
```

## Ideias reutilizáveis para MakaiCode

- **Subprocess pattern para motor C++**: quando o MakaiCode CLI chama o motor compilado (`makai-wallpaperengine`), o padrão `subprocess.run(check=True, timeout=N, capture_output=True)` é a forma correta de lidar com erros.
- **Struct mapping para IPC**: quando o motor C++ expõe structs via shared memory ou IPC, `ctypes.Structure` com `_fields_` permite mapeamento direto em Python sem serialização.
- **Callback pattern**: o motor pode chamar Python para notificar progresso de renderização usando `CFUNCTYPE` callbacks — relevante para a UI Electron receber updates em tempo real.
- **Error chaining**: `raise CustomError(...) from e` preserva contexto quando Python chama C++ (via subprocess) ou bibliotecas C (via ctypes).
- **`argtypes`/`restype` enforcement**: sempre definir tipos em ctypes para evitar segfaults silenciosos — padrão crítico para o MakaiCode quando integrar com o C++ renderer.
- **`logging.exception()`**: o batch_compile.py do MakaiCode deve usar logging estruturado para gerar reports de erro quando múltiplos shaders falham.
- **Retry with backoff**: quando o motor C++ falha por race condition (ex: device lost crash após 1 FPS com textura grande), retry automático aumenta robustez.

## O que NÃO se aplica

- **Não aplicar a Rust**: MakaiCode motor é Rust com wgpu, não C com ctypes. Rust tem FFI próprio (`extern "C"`, `libc` crate).
- **Não aplicar a geração de IA**: ctypes/cffi são para integração C, não para modelos de IA.
- **Não documentar cffi modo API**: modo API requer compilação C inline e é mais relevante para projetos que constroem extensões C para Python.
- **Não aplicar a scripts de shell**: o webui.sh usa bash, não Python ctypes.