## Objetivo
Documentar o sistema de arquivos virtual (VFS) do motor MakaiCode: como arquivos de wallpaper são localizados, montados e lidos, incluindo o formato `.pkg`.

## Conceitos-chave
- **Container**: ponto central de acesso — gerencia mountpoints (path → Adapter) e factories
- **Adapter**: interface abstrata com `open(path)` → stream e `physicalPath(path)` → real path
- **Tipos de adapter**: `Directory` (pasta real), `Package` (.pkg), `Virtual` (memória), `MediaCover` (album art)
- **Mountpoints**: pares `(virtualPath, Adapter)` — ex: `("/", directoryAdapter)`, `("/", packageAdapter)`
- **PKG format**: `PKGV` magic → lista de `FileEntry` { name (sized string), offset (uint32), length (uint32) }
- **VFS em memória**: `VirtualAdapter::add(path, content)` — usado para injetar shaders/materiais personalizados do Linux

## Como funciona

### Setup de VFS por wallpaper
```cpp
// Em AssetLocator::setup():
container->mount(wallpaperPath, "/");           // diretório do wallpaper
container->mount(wallpaperPath / "scene.pkg", "/");  // pacote da cena
container->mount(wallpaperPath / "gifscene.pkg", "/"); // pacote de gif
container->mount(steamAssets, "/");             // assets globais do WE
container->mount(current_path(), "/");          // diretório atual
```

### PKG file format
```
[PKGV magic: 4 bytes]
[arquivos: repetido N vezes]
  [filename length: uint32]
  [filename: bytes]
  [offset: uint32]     ← offset no arquivo .pkg
  [length: uint32]     ← tamanho do conteúdo
```

### AssetLocator (ponte entre VFS e render)
- `texture(filename)` → lê textura (.tex) do VFS → retorna bytes
- `vertexShader(filename)` → lê `.vert`
- `fragmentShader(filename)` → lê `.frag`
- `includeShader(filename)` → lê `.h` (headers GLSL)
- `readString(path)` → lê arquivo como string (para JSON)
- Busca em ordem: pacotes montados → diretórios → assets globais

### VirtualAdapter (VFS em memória)
Usado para injetar assets que não existem no Windows:
```cpp
vfs.add("effects/wpenginelinux/bloomeffect.json", R"({...})");
vfs.add("shaders/commands/copy.frag", "uniform sampler2D g_Texture0; ...");
```

### MediaCoverAdapter
Adapter virtual que gera texturas de album art sob demanda:
- `open("$mediaThumbnail")` → retorna imagem do album atual (se disponível)
- `open("$mediaPreviousThumbnail")` → retorna capa anterior

### Código relevante
- `FileSystem/Container.cpp/.h` — mount, read, readString, physicalPath
- `FileSystem/Adapters/Directory.cpp/.h` — leitura de diretório real
- `FileSystem/Adapters/Package.cpp/.h` — parser + reader de .pkg
- `FileSystem/Adapters/Virtual.cpp/.h` — VFS em memória
- `FileSystem/Adapters/MediaCover.cpp/.h` — album art virtual
- `Assets/AssetLocator.cpp/.h` — AssetLocator com busca em múltiplas fontes

## Ideias reutilizáveis para MakaiCode
- **Mount priority**: últimos mounts têm prioridade — útil para override de assets
- **VFS injection**: permite adicionar efeitos/shaders que não existem no WE original (ex: bloom fix para Linux)
- **physicalPath()**: usado pelo MPV e CEF que precisam de caminhos reais no sistema de arquivos
- **MediaCoverAdapter**: gera textura virtual sem arquivo real — pattern útil para qualquer conteúdo gerado em runtime
- **BinaryReader + MemoryStream**: reutilizado em todo o parsing (.tex, .pkg, puppet mesh)

## O que NÃO se aplica
- **physicalPath() em .pkg**: não existe path real para arquivos dentro de pacotes — MPV/CEF não conseguem ler direto
- **AdapterFactory**: só `PackageFactory` e `DirectoryFactory` são registradas; `VirtualFactory` é usado diretamente
- **Escrita**: VFS é read-only — não há suporte a modificar arquivos no container
