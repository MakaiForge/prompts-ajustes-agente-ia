# Architecture — Raciocínio Crítico

## 1. QUAL O PROBLEMA CENTRAL?
Organizar código de forma que mudanças sejam locais, testes sejam possíveis e o sistema evolua sem quebrar. O problema é sempre o mesmo: **acoplamento** — quando uma parte do código depende de detalhes internos de outra.

## 2. QUAIS AS ALTERNATIVAS E TRADE-OFFS?

| Alternativa | Prós | Contras | Quando usar |
|---|---|---|---|
| Clean Architecture | Separação clara, testável, independente de framework | Boilerplate inicial, overengineering para apps pequenos | Projetos com múltiplas camadas (UI, domínio, infra) |
| Modular (feature folders) | Coesão, fácil de navegar, fácil de deletar | Pode duplicar lógica entre módulos | Projetos médios com features bem definidas |
| Flat (sem camadas) | Rápido de começar, sem abstração | Código espaguete, difícil de testar | Protótipos, < 5k linhas |
| Hexagonal / Ports & Adapters | Desacoplamento total de infra, swap de implementações | Muitas interfaces, complexidade | Sistemas que trocam de banco/UI frequentemente |

**Ver**: `knowledge/architecture/clean-architecture.md`, `knowledge/architecture/hexagonal.md`, `knowledge/design-patterns/adapter.md`

## 3. QUE OUTRAS CATEGORIAS SE CONECTAM?
- `design-patterns/` — porque cada padrão arquitetural usa patterns específicos (Factory, Adapter, Observer)
- `code-quality/` — porque arquitetura ruim gera code smells (ver `code-quality/code-smells.md`)
- `decisions/` — porque as decisões arquiteturais devem ser registradas como ADRs
- `testing/` — porque a testabilidade é o termômetro da arquitetura
- `python/` e `electron/` — porque cada runtime impõe restrições arquiteturais
- `reason/electron.reason.md` — porque a arquitetura de Electron (main vs renderer) define os limites

## 4. QUAL O ANTI-PADRÃO MAIS COMUM?

**Anti-padrão**: Inversão de dependência entre camadas
**Sintoma**: `components/` importa de `interface/` (shared → feature)
**Causa**: Componente compartilhado precisa de algo específico da feature
**Solução**: Extrair o componente específico para a feature, ou criar uma abstração na camada shared

**Anti-padrão**: Dead code por falta de barril
**Sintoma**: Arquivo de 236 linhas que ninguém importa
**Causa**: Código criado para "um dia usar" ou sobrou de refatoração
**Solução**: `grep -r "import.*sidebar" | grep -v node_modules` ANTES de criar o arquivo

**Anti-padrão**: Dependência circular
**Sintoma**: A importa B que importa A
**Causa**: Responsabilidades mal divididas entre módulos
**Solução**: Extrair a parte comum para um terceiro módulo ou inverter a direção

## 5. COMO VERIFICAR SE A IMPLEMENTAÇÃO ESTÁ CORRETA?
- [ ] Direção das dependências: `shared/` → `components/` → `interface/`, nunca o contrário
- [ ] Testabilidade: cada módulo pode ser testado isoladamente?
- [ ] Dead code: `grep -r "import.*arquivo" | grep -v node_modules` mostra usos reais?
- [ ] Cada barrel (`index.ts`) existe e exporta o necessário?
- [ ] `mod.ts:CATEGORIES` inclui a categoria se for conhecimento?
