# Dependency Injection (DI)

## Objetivo
Permitir que dependências sejam fornecidas de fora para dentro, em vez de serem criadas internamente, tornando o código testável, flexível e com dependências explícitas.

## Conceitos-chave
- Inversão de controle de dependências: o componente não cria suas próprias dependências, recebe-as
- Dependências genéricas por trait/generic: permite trocar implementações sem alterar o consumidor
- Benefícios: testabilidade (mocks), substituição de implementações, clareza das dependências, eliminação de estado global mutável

## Como funciona
Em vez de instanciar dependências dentro de uma struct, as receba como parâmetro (constructor injection):

```rust
// ERRADO — dependência hardcoded internamente
struct WallpaperEngine {
    renderer: WgpuRenderer,
}

// CORRETO — dependência injetada via generic
struct WallpaperEngine<R: Renderer> {
    renderer: R,
}

// Qualquer implementação de Renderer funciona
let engine = WallpaperEngine {
    renderer: WgpuRenderer::new(device),
};
```

No MakaiCode Wallpaper Engine:
- O Pipeline recebe o renderer como parâmetro genérico
- O EffectGraph recebe fábricas de efeitos
- O Texture cache recebe o dispositivo GPU
- O Desktop adapter é injetado com base na detecção de DE

## Ideias reutilizáveis para MakaiCode
- Testar o pipeline com um renderer mock sem GPU real
- Trocar WGPU por Vulkan nativo trocando apenas a implementação de Renderer
- Injetar diferentes DesktopAdapter conforme o ambiente (X11, Wayland, etc.)
- Fábricas de efeitos injetáveis facilitam adicionar novos efeitos sem modificar o core

## O que NÃO se aplica
- Não se aplica a funções utilitárias puras que não possuem estado externo
- Não se aplica quando a dependência é singleton imutável e inerente ao domínio
- Não se aplica a scripts pontuais onde a complexidade da injeção não justifica o benefício