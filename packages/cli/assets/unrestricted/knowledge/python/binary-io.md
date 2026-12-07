# Python Binary I/O Patterns

## Objetivo
Documentar padrões de leitura e escrita de arquivos binários em Python, aplicáveis ao decoder .tex do MakaiCode (LZ4 + DXT → RGBA8) e ao gerenciamento de assets binários em pipeline de rendering.

## Conceitos-chave
- **`open(..., 'rb')`**: modo binário — lê bytes puros sem encoding/deencoding de texto. Essencial para arquivos .tex, .png, .safetensors.
- **`open(..., 'wb')`**: modo binário de escrita — escreve bytes sem conversão de newline.
- **`read(size)`**: lê `size` bytes do arquivo. `read()` sem argumento lê tudo de uma vez.
- **`readinto(buffer)`**: lê dados diretamente em um `bytearray` pré-alocado — evita alocação extra para arquivos grandes.
- **`struct.unpack(format, buffer)`**: decodifica bytes binários em valores Python (int, float, etc.) seguindo um formato C-equivalent. Essencial para parsing de headers de assets.
- **`struct.pack(format, *values)`**: codifica valores Python em bytes binários.
- **`struct.calcsize(format)`**: retorna o tamanho em bytes de um formato struct.
- **Formatos struct comuns**: `'<I'` (uint32 little-endian), `'<f'` (float32 LE), `'4s'` (4 bytes string), `'I I I'` (três uint32s).
- **`bytearray`**: buffer mutável de bytes. Alternativa a `bytes` quando é preciso modificar dados in-place.
- **`memoryview`**: visão zero-copy de um buffer existente. Permite slice de bytes sem copiar dados — crítico para assets grandes.
- **`mmap`**: memory-mapped file — mapeia um arquivo no espaço de endereçamento do processo. Evita carregar arquivo inteiro em RAM.
- **Chunked reading**: ler arquivo grande em blocos (ex: 64KB–1MB) para evitar OOM com assets grandes.
- **`lz4.frame.open()`**: LZ4 streaming decompression — leitura direta de arquivo LZ4 como se fosse texto normal.
- **`io.BytesIO`**: buffer de bytes em memória que se comporta como arquivo — útil para testes e parsing in-memory.
- **`io.BufferedReader`**: wrapping com buffering para I/O eficiente em leitura sequencial.
- **Endiandness**: `<` = little-endian, `>` = big-endian, `!` = network byte order (big-endian).
- **Header parsing**: padrão de ler bytes de header com `struct.unpack`, depois usar os campos para saber como ler o payload.
- **`hashlib`**: hashing de arquivos binários (SHA256 para integrity checks de assets).
- **`tempfile.NamedTemporaryFile`**: cria arquivo temporário para escrita de dados intermediários antes de mover para destino final.

## Como funciona

### Chunked reading (arquivo grande):
```python
CHUNK_SIZE = 1024 * 1024  # 1 MB chunks

def hash_file(path: str) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        while True:
            chunk = f.read(CHUNK_SIZE)
            if not chunk:
                break
            h.update(chunk)
    return h.hexdigest()
```

### Parsing header binário (padrão .tex):
```python
import struct

# Header: 4 bytes magic + 4 bytes width + 4 bytes height + 1 byte format
HEADER_FMT = "<4sIII B"  # little-endian
HEADER_SIZE = struct.calcsize(HEADER_FMT)

with open("texture.tex", "rb") as f:
    header_bytes = f.read(HEADER_SIZE)
    magic, width, height, depth, fmt = struct.unpack(HEADER_FMT, header_bytes)

    if magic != b"TEX1":
        raise ValueError(f"Invalid texture format: {magic}")

    # Read compressed payload
    compressed = f.read()
```

### Memory-mapped file para leitura eficiente:
```python
import mmap
import os

def read_header_mmap(path: str) -> dict:
    size = os.path.getsize(path)
    with open(path, "rb") as f:
        mm = mmap.mmap(f.fileno(), 0, access=mmap.ACCESS_READ)
        header = struct.unpack("<4sIII B", mm[:HEADER_SIZE])
        mm.close()
    return {"magic": header[0], "width": header[1], "height": header[2]}
```

### LZ4 decompression streaming (padrão .tex decoder):
```python
import lz4.frame

with lz4.frame.open("compressed.tex", "rb") as f:
    decompressed = f.read()
    # decompressed agora contém os dados RGBA8
```

### Writing binary output (pipeline de render):
```python
import struct
import hashlib
import tempfile
import shutil

def write_safety(path: str, data: bytes) -> None:
    tmp_fd, tmp_path = tempfile.mkstemp(dir=os.path.dirname(path))
    try:
        with os.fdopen(tmp_fd, "wb") as f:
            f.write(data)
        # Atomic move: substitui arquivo existente sem risco de corrupção
        shutil.move(tmp_path, path)
    except Exception:
        os.unlink(tmp_path)
        raise
```

## Ideias reutilizáveis para MakaiCode

- **Chunked reading para assets grandes**: o .tex decoder do MakaiCode deve usar chunked reading para texturas 8192×1024 ou maiores — evitar OOM ao ler .tex inteiro de uma vez.
- **Header parsing com struct**: o formato .tex do MakaiCode (header magic + dimensões + formato + payload comprimido) mapeia diretamente em `struct.unpack` com format little-endian `"<4sIII B"`.
- **`readinto()` para zero-copy**: ao passar dados descomprimidos para wgpu texture creation, `readinto()` evita copia extra de bytes para o buffer da GPU.
- **`memoryview` para slicing de buffers**: o renderer MakaiCode pode usar `memoryview` para acessar sub-regiões de uma textura sem copiar dados — aplicável a FBO blitting e render passes.
- **Atomic write pattern**: pipeline de compilação deve escrever resultados intermediários em temp file e fazer `shutil.move()` atômico — evita corromper assets durante crashes.
- **LZ4 streaming**: o preprocessor de shaders no MakaiCode já usa LZ4 — o padrão `lz4.frame.open()` permite leitura streaming sem descomprimir tudo em RAM.
- **`mmap` para scene.json**: quando o MakaiCode carrega scene.json de assets grandes, `mmap` evita carregar todo o JSON em RAM — crítico para scenes com texturas grandes.
- **`hashlib` para integrity**: assets de wallpaper devem ter checksum SHA256 verificado após download antes de serem usados — padrão usado em `safetensors` loading.
- **`tempfile` para intermediate results**: o batch compile pipeline gera assets intermediários (compiled shaders, cached textures) que devem ser escritos atomizicamente.

## O que NÃO se aplica

- **NÃO documentar padrões de descompressão de IA**: LZ4 é relevante para .tex, mas decompressão de modelos IA (GGUF, safetensors) é fora do escopo MakaiCode.
- **NÃO aplicar a rede**: patterns de I/O de rede (socket, HTTP streaming) são cobertos em outras categorias.
- **NÃO documentar formatos de imagem específicos**: PNG/JPEG têm bibliotecas dedicadas (Pillow) — o foco é I/O genérico de binários.
- **NÃO aplicar a Rust**: MakaiCode renderer é Rust — bin I/O Rust usa `std::fs::read` e `BufReader` nativamente, sem padrões Python.