# Patterns — Raciocínio Crítico

## 1. QUAL O PROBLEMA CENTRAL?
Reutilizar conhecimento arquitetural entre projetos. Patterns são soluções testadas para problemas recorrentes — mas só funcionam se você sabe QUANDO aplicar.

## 2. QUAIS AS ALTERNATIVAS E TRADE-OFFS?

| Alternativa | Prós | Contras | Quando usar |
|---|---|---|---|
| Architectural patterns | Visão macro, estrutura | Muito abstrato, difícil de aplicar | Início de projeto |
| Design patterns | Soluções específicas, catálogo | Pode ser overengineering | Problemas específicos |
| Idiomatic patterns (idiom) | Específico da linguagem | Não transferível | Código no dia a dia |
| Anti-patterns | Aprende com erros alheios | Só diz o que NÃO fazer | Code review |

**Ver**: `knowledge/patterns/architecture.md`, `knowledge/patterns/electron-ipc.md`, `knowledge/patterns/python-patterns.md`, `knowledge/patterns/rust-wgpu.md`

## 3. QUE OUTRAS CATEGORIAS SE CONECTAM?
- `design-patterns/` — porque patterns arquiteturais usam design patterns
- `architecture/` — porque patterns definem a arquitetura
- `code-quality/` — porque patterns previnem code smells
- `reason/architecture.reason.md` — conexão direta
- `reason/design-patterns.reason.md` — conexão direta

## 4. QUAL O ANTI-PADRÃO MAIS COMUM?

**Anti-padrão**: Pattern-driven development
**Sintoma**: Arquitetura com 5 patterns diferentes para um CRUD simples
**Causa**: Usar pattern como checklist em vez de solução
**Solução**: O menor código que funciona é melhor que o código mais "elegante"

**Anti-padrão**: Pattern mal aplicado
**Sintoma**: "Usei Singleton mas agora não consigo testar"
**Causa**: Pattern usado no contexto errado
**Solução**: Entender o PROBLEMA antes de escolher o pattern

## 5. COMO VERIFICAR SE A IMPLEMENTAÇÃO ESTÁ CORRETA?
- [ ] O pattern resolve um problema QUE REALMENTE EXISTE?
- [ ] Sem o pattern, o código seria mais simples?
- [ ] O pattern é reconhecível por outros devs? (nomenclatura padrão)
- [ ] Testabilidade melhorou ou piorou com o pattern?
