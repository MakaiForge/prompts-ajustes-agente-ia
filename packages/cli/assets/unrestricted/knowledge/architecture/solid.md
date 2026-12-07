# SOLID Principles

## Objetivo
Fornecer cinco princípios fundamentais de design de software que guiam a criação de sistemas mantíveis, extensíveis e de baixo acoplamento, especialmente aplicáveis a motores de renderização como o MakaiCode.

## Conceitos-chave
- **S — Single Responsibility**: cada módulo/deve ter apenas UM motivo para mudar
- **O — Open/Closed**: aberto para extensão, fechado para modificação
- **L — Liskov Substitution**: implementações de uma interface são intercambiáveis
- **I — Interface Segregation**: interfaces pequenas e focadas são melhores que uma interface gigante
- **D — Dependency Inversion**: dependa de abstrações, não de concretos

## Como funciona
Cada princípio é aplicado separadamente para reduzir o acoplamento e aumentar a coesão do sistema:

**S — Single Responsibility**
```rust
// ERRADO — struct faz tudo
struct WallpaperEngine {
    // rendering + filesystem + IPC + config
}

// CORRETO — separado
struct Renderer { /* apenas rendering */ }
struct ConfigLoader { /* apenas config */ }
struct IpcBridge { /* apenas IPC */ }
```

**O — Open/Closed**
Extensão via traits: novos efeitos são novas impls, sem alterar código existente
```rust
trait Effect {
    fn apply(&self, input: &Texture) -> Texture;
}
// Novo efeito = nova impl, sem mudança no código existente
struct VhsEffect;
impl Effect for VhsEffect { fn apply(&self, input: &Texture) -> Texture { ... } }
```

**L — Liskov Substitution**
Qualquer implementação de trait é substituível no ponto de uso
```rust
let adapter: &dyn DesktopAdapter = get_adapter();
adapter.setup(); // funciona seja X11 ou Wayland
```

**I — Interface Segregation**
Traits pequenos e focados em vez de um trait gigante
```rust
// ERRADO
trait WallpaperEngine {
    fn render(&self); fn compile(&self); fn monitor(&self); fn ipc(&self); fn config(&self);
}

// CORRETO
trait Renderer { fn render(&self); }
trait ShaderCompiler { fn compile(&self); }
trait DesktopManager { fn setup(&self); }
```

**D — Dependency Inversion**
Dependa de traits (abstrações), não de structs concretas
```rust
trait TextureLoader {
    fn load(&self, path: &str) -> Result<Texture>;
}
struct GpuTextureLoader { /* implementação */ }
impl TextureLoader for GpuTextureLoader { ... }
// Uso via abstração
struct WallpaperApp<L: TextureLoader> { loader: L, }
```

## Ideias reutilizáveis para MakaiCode
- `Renderer` separado de `Compiler` facilita trocar GPU API sem mudar transpilador
- `Effect` como trait permite adicionar novos efeitos (vhs, bloom, tint) sem modificar o pipeline
- `DesktopAdapter` por DE (X11/Wayland/KDE/GNOME) segue LSP — qualquer adapter é intercambiável
- `TextureLoader` como abstração permite swap entre GPU upload, CPU fallback e rede
- Cada fase do pipeline (shader, texture, scene, render) deve ter SRP e interfaces próprias

## O que NÃO se aplica
- Não se aplica a scripts de automação simples onde os 5 princípios são excesso de engenharia
- Não se aplica quando o escopo do projeto não sustenta a complexidade que os princípios exigem
- Não se aplica a código legado sem refatoração planejada — aplique incrementalmente, não reescreva tudo