# Hexagonal Architecture (Ports & Adapters)

## Objetivo
Isolar a lógica de negócio do núcleo da aplicação, conectando-a ao mundo externo por meio de ports (interfaces) e adapters (implementações), permitindo que a lógica central seja testável e independente de frameworks e infraestrutura.

## Conceitos-chave
- Ports: interfaces no limite do domínio que definem contratos
  - Primary ports (driven by application): implementados por adapters externos
  - Secondary ports (drive the application): implementados pelo domínio
- Adapters: implementações concretas dos ports
  - Driving adapters (lado esquerdo): UI, CLI, integrações externas
  - Driven adapters (lado direito): GPU, filesystem, desktop, IPC
- Domain no centro: sem dependência de nada externo

## Como funciona
A lógica de negócio comunica-se apenas via interfaces (ports). Implementações concretas (adapters) são injetadas na inicialização. O domain não sabe se está rodando com GPU real, mock, ou em teste.

```
           ┌──────────────┐
           │  Application  │  (Casos de Uso)
           │   / Domain    │
           └──────┬───────┘
                  │ Ports (interfaces)
     ┌────────────┼────────────┐
     │            │            │
  Drivers    Primary    Secondary
             │ Adapter    Adapters
             │            │
     ┌───────▼────┐ ┌─────▼──────┐
     │  Electron   │ │  GPU, FS,  │
     │  UI/Renderer│ │  Desktop,  │
     │             │ │  IPC, etc. │
     └─────────────┘ └────────────┘
```

Exemplo de portas no MakaiCode:
```rust
trait RenderPort {
    fn render_frame(&self, scene: &Scene) -> Result<Frame>;
}

trait SceneLoader {
    fn load(&self, path: &str) -> Result<Scene>;
}
```

## Ideias reutilizáveis para MakaiCode
- Testar rendering sem GPU real (mock do RenderPort)
- Testar carregamento de cena com arquivos fixture (mock do SceneLoader)
- Trocar adaptadores de DE sem alterar o core de rendering
- Trocar backend de GPU sem alterar os efeitos
- Cada adapter de ES (GNOME, KDE, XFCE) implementa o mesmo DesktopAdapter port

## O que NÃO se aplica
- Não se aplica a aplicações simples onde não há necessidade de múltiplas implementações
- Não se aplica quando a lógica de negócio e a infraestrutura estão intrinsecamente acopladas
- Não se aplica a código temporário ou throwaway que não precisa de testabilidade