# Code Quality — Raciocínio Crítico

## 1. QUAL O PROBLEMA CENTRAL?
Código que funciona hoje mas é impossível de manter amanhã. Qualidade não é estética — é econômica: código limpo é mais barato de modificar, menos propenso a bugs, e mais fácil de passar para outro dev.

## 2. QUAIS AS ALTERNATIVAS E TRADE-OFFS?

| Alternativa | Prós | Contras | Quando usar |
|---|---|---|---|
| Refatoração contínua | Código sempre limpo, sem dívida técnica | Custo imediato, risco de quebrar | Projetos ativos |
| Big bang refactor | Limpeza radical de uma vez | Congela features, risco alto | Projetos com dívida técnica crítica |
| Code review | Detecta problemas antes de merge | Tempo do time, necessidade de padrão | Todo PR |
| Linting automático | Consistência, sem discussão | Não pega lógica, só estilo | CI obrigatório |

**Ver**: `knowledge/code-quality/code-smells.md`, `knowledge/code-quality/naming.md`, `knowledge/code-quality/logging.md`, `knowledge/code-quality/refactoring.md`

## 3. QUE OUTRAS CATEGORIAS SE CONECTAM?
- `architecture/` — porque má arquitetura gera code smells
- `testing/` — porque código testável é código de qualidade
- `git/` — porque qualidade inclui commits atômicos e mensagens claras
- `errors/` — porque código de qualidade trata erros explicitamente
- `reason/architecture.reason.md` — conexão direta

## 4. QUAL O ANTI-PADRÃO MAIS COMUM?

**Anti-padrão**: "Vou refatorar depois" (dívida técnica)
**Sintoma**: TODO no código, funções de 200 linhas, args booleanos
**Causa**: Pressa, falta de cultura de qualidade
**Solução**: Refatorar antes de adicionar nova feature (princípio do escoteiro)

**Anti-padrão**: Código morto
**Sintoma**: Arquivos que ninguém importa, funções sem callers
**Causa**: Refatoração incompleta, "vai que um dia precisa"
**Solução**: `grep -r "import.*arquivo" | grep -v node_modules` — se não achar, deleta

## 5. COMO VERIFICAR SE A IMPLEMENTAÇÃO ESTÁ CORRETA?
- [ ] `grep -r "TODO\|FIXME\|HACK"` tem menos de 5 resultados?
- [ ] Nenhum arquivo em `components/` tem mais de 300 linhas?
- [ ] Todos os componentes React têm menos de 200 linhas?
- [ ] `grep -c "any"` type annotations — qualquer tipo `any` tem justificativa?
