# Clean Architecture

## Objetivo
Definir o princípio de dependências direcionadas para dentro, garantindo que regras de negócio de alto nível não dependam de detalhes de baixo nível (I/O, frameworks, infraestrutura).

## Conceitos-chave
- Dependências fluem para dentro: camadas externas dependem da camada interna (Domain), nunca o contrário
- Domain (centro): entidades, regras de negócio, interfaces (ports)
- Application (orquestração): casos de uso, coordena entre camadas
- Infrastructure (externo): implementa interfaces definidas no Domain (DB, GPU, IPC, FS)
- Presentation (camada mais externa): UI, REST, CLI

## Como funciona
1. Camada Domain define interfaces que camadas externas implementam
2. Camada Application orquestra casos de uso e depende apenas de interfaces do Domain
3. Camada Infrastructure implementa as interfaces definidas no Domain
4. Nenhuma camada interna conhece detalhes de camadas externas

No MakaiCode Wallpaper Engine:
```
Domain (Portas de Interface)
    Interface: ShaderCompiler
    Interface: TextureLoader
    Interface: DesktopAdapter

Application (Casos de Uso)
    LoadWallpaper(scene, monitor)
    ApplyEffect(effect_name, params)
    RenderFrame()

Infrastructure (Implementações)
    WgpuCompiler implements ShaderCompiler
    GpuTextureLoader implements TextureLoader
    X11DesktopAdapter implements DesktopAdapter
```

## Ideias reutilizáveis para MakaiCode
- Trocar X11 por Wayland sem tocar no código de rendering
- Trocar API de GPU sem tocar na lógica de efeitos
- Testar efeitos sem GPU (mock do TextureLoader)
- Adicionar novos adaptadores de DE sem tocar no núcleo
- O núcleo do pipeline é testável isolando a Infrastructure

## O que NÃO se aplica
- Não se aplica a projetos onde toda a lógica está acoplada em um único módulo monolítico
- Não se aplica quando não há separação clara entre regras de negócio e infraestrutura
- Não se aplica a scripts utilitários simples que não possuem camadas de abstração