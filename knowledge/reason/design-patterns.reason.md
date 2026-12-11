# Design Patterns — Raciocínio Crítico

## 1. QUAL O PROBLEMA CENTRAL?
Resolver problemas recorrentes de design de software com soluções testadas, sem reinventar a roda. Patterns são uma LINGUAGEM compartilhada entre devs — "use um Adapter" é mais rápido que explicar a solução toda.

## 2. QUAIS AS ALTERNATIVAS E TRADE-OFFS?

| Alternativa | Prós | Contras | Quando usar |
|---|---|---|---|
| Adapter | Isola mudanças de interface, swap fácil | Uma interface a mais | Integração com APIs externas, DEs diferentes |
| Factory | Centraliza criação, desacopla caller | Complexidade extra | Objetos com criação complexa (shaders, textures) |
| Observer | Eventos, baixo acoplamento | Memory leak se não limpar | IPC, invalidação, notificações |
| Strategy | Troca de algoritmo em runtime | Muitas classes pequenas | Diferentes métodos de renderização |
| Singleton | Estado global único | Dificulta testes | Config, cache, logging |

**Ver**: `knowledge/design-patterns/adapter.md`, `knowledge/design-patterns/factory.md`, `knowledge/design-patterns/observer.md`

## 3. QUE OUTRAS CATEGORIAS SE CONECTAM?
- `architecture/` — porque patterns são os blocos da arquitetura
- `code-quality/` — porque anti-patterns são code smells
- `python/` — porque patterns se aplicam em qualquer linguagem (ver `python/decorators.md`)
- `makaicode/` — porque o motor Rust usa patterns específicos (Ownership, Builder)
- `reason/architecture.reason.md` — conexão direta

## 4. QUAL O ANTI-PADRÃO MAIS COMUM?

**Anti-padrão**: Pattern-driven development
**Sintoma**: "Vou usar um Factory + Adapter + Observer pra esse botão"
**Causa**: Usar pattern porque é "bonito", não porque resolve um problema real
**Solução**: Pattern é solução, não objetivo. Só use se o problema existir.

**Anti-padrão**: Singleton como variável global disfarçada
**Sintoma**: `class Config { private static instance }` — testar fica impossível
**Causa**: Singleton usado pra tudo que precisa ser "único"
**Solução**: Injeção de dependência (DI) resolve sem global state

## 5. COMO VERIFICAR SE A IMPLEMENTAÇÃO ESTÁ CORRETA?
- [ ] O pattern resolve um problema real, não é "decoração"?
- [ ] Sem o pattern, o código seria mais simples?
- [ ] Testabilidade: o pattern dificultou ou facilitou os testes?
- [ ] O nome do pattern está no código? (`Adapter`, `Factory`) — ajuda navegação
