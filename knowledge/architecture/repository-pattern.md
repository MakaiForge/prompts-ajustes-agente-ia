# Repository Pattern

## Objetivo
Abstrair o acesso a dados (ou recursos) por trás de uma interface consistente, desacoplando a lógica de negócio da origem e do formato dos dados.

## Conceitos-chave
- Interface Repository (domain): define contratos de acesso a dados sem especificar como
- Implementação concreta (infrastructure): executa o acesso real (GPU cache, filesystem, DB)
- Separação de responsabilidades: business logic não sabe onde os dados vêm
- Pattern aplicável a texturas, configs, caches, e qualquer recurso gerenciado

## Como funciona
O domain define uma trait com operações CRUD. A infraestrutura implementa essa trait com a lógica real de persistência ou acesso ao recurso.

```rust
// Interface (domínio)
trait TextureRepository {
    fn get(&self, id: TextureId) -> Result<Texture>;
    fn save(&mut self, texture: &Texture) -> Result<()>;
    fn list(&self) -> Result<Vec<Texture>>;
}

// Implementação (infraestrutura)
struct GpuTextureRepository {
    cache: HashMap<TextureId, GpuTexture>,
    device: wgpu::Device,
}

impl TextureRepository for GpuTextureRepository {
    fn get(&self, id: TextureId) -> Result<Texture> {
        self.cache.get(&id)
            .cloned()
            .ok_or(TextureError::NotFound(id))
    }

    fn save(&mut self, texture: &Texture) -> Result<()> {
        let gpu_tex = upload_to_gpu(&self.device, texture)?;
        self.cache.insert(texture.id, gpu_tex);
        Ok(())
    }
}
```

## Ideias reutilizáveis para MakaiCode
- Swap de backend de texture (GPU cache → CPU fallback → network stream) sem tocar na lógica de scenes
- Mock de repository para testes unitários de efeitos e pipelines
- Padrão aplicável ao TextureCache, PipelineCache e SceneStore no MakaiCode
- Facilita adicionar persistência de configurações sem alterar o resto do sistema

## O que NÃO se aplica
- Não se aplica a cenários onde o repositório é trivial (acesso direto sem lógica de negócio)
- Não se aplica quando a fonte de dados é imutável e não necessita de abstração
- Não se aplica a aplicações sem camada de domain que justifique o desacoplamento