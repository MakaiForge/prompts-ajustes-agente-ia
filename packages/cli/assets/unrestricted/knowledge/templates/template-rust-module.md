# Template: Novo Módulo Rust (MakaiCode Motor)

## Estrutura

```rust
use anyhow::Result;

pub struct Nome {
    campo1: String,
    campo2: u32,
}

impl Nome {
    pub fn new(campo1: String, campo2: u32) -> Self {
        Self { campo1, campo2 }
    }

    pub fn processar(&self) -> Result<()> {
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_novo() {
        let n = Nome::new("teste".into(), 42);
        assert!(n.processar().is_ok());
    }
}
```

## Convenções MakaiCode Motor
- `anyhow::Result` para funções que podem falhar (não `Box<dyn Error>`)
- `thiserror::Error` para erros de domínio
- Testes inline no módulo (não separados)
- Nomes em inglês (o projeto é em inglês)
- `pub` só o necessário — mínimo de API pública

## Checklist
- [ ] `pub struct` com campos privados
- [ ] `pub fn new()` — construtor
- [ ] Testes unitários (`#[cfg(test)]`)
- [ ] `cargo clippy` sem warnings
- [ ] `cargo test` passa

## Ideias reutilizáveis para MakaiCode
Para adicionar novo módulo no motor, crie o arquivo, adicione `mod nome;` no `lib.rs` ou `mod.rs`, e implemente o trait adequado se necessário.

## O que NÃO se aplica
- Bibliotecas (não binários) — não usam `anyhow`, usam `thiserror` + `Result<T, E>` custom
- Módulos de teste de integração — ficam em `tests/` no crate raiz
