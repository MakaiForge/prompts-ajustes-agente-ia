# Git — Raciocínio Crítico

## 1. QUAL O PROBLEMA CENTRAL?
Rastrear mudanças no código de forma que a história seja compreensível, reversível e útil. Git não é backup — é comunicação. Cada commit conta uma história.

## 2. QUAIS AS ALTERNATIVAS E TRADE-OFFS?

| Alternativa | Prós | Contras | Quando usar |
|---|---|---|---|
| Commits atômicos | Fácil de reverter, revisar | Muitos commits | Feature completa |
| Squash commits | História limpa | Perde contexto intermediário | Feature complexa |
| Conventional commits | Changelog automático, semver | Rigidez no formato | Projetos abertos (MakaiCode) |
| Commits grandes | Rápido, um commit por dia | Impossível de revisar/reverter | Protótipos pessoais |

**Ver**: `knowledge/git/conventional-commits.md`, `knowledge/git/workflow.md`

## 3. QUE OUTRAS CATEGORIAS SE CONECTAM?
- `projects/` — porque git estrutura define o workflow do time
- `testing/` — porque CI/CD dispara em commits
- `code-quality/` — porque mensagem de commit é documento
- `decisions/` — porque ADRs são commitados junto com código
- `reason/projects.reason.md` — conexão direta

## 4. QUAL O ANTI-PADRÃO MAIS COMUM?

**Anti-padrão**: "WIP" ou "fix" como mensagem
**Sintoma**: `git log` parece ruído branco
**Causa**: Pressa, falta de padrão
**Solução**: `feat(scope): mensagem` — tipo + escopo + verbo no imperativo

**Anti-padrão**: Commits gigantes (500+ arquivos)
**Sintoma**: "Esse commit adicionou a feature X e refatorou Y"
**Causa**: Trabalhou 3 dias sem commitar
**Solução**: `git add -p` + commits parciais. Cada commit = uma mudança lógica.

## 5. COMO VERIFICAR SE A IMPLEMENTAÇÃO ESTÁ CORRETA?
- [ ] `git log --oneline` mostra mensagens descritivas?
- [ ] Cada commit tem no máximo 10 arquivos modificados?
- [ ] Commits seguem conventional commits? (`feat|fix|chore|docs|refactor|test`)
- [ ] `git diff` mostra mudanças focadas (não reformatação + lógica no mesmo commit)?
